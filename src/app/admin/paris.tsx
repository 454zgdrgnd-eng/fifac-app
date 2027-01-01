import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { OddsEditor } from '@/components/odds-editor';
import { Button, Card, Chips, DateField, Field, Loading, Row, Screen, SectionTitle, T, type IconName } from '@/components/ui';
import { C, R, S } from '@/constants/theme';
import { parseLocalDateTime, previewDateTime, toast, useAdminGuard } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { fmtDate, getTournaments } from '@/lib/api';
import { backend } from '@/lib/backend';
import { BET_TEMPLATES, createBet, getBets, getPlayerChoices, ruleOf, TEMPLATE_SECTIONS, type BetView } from '@/lib/bets';
import { getFives } from '@/lib/fives';
import { success } from '@/lib/haptics';
import type { BetCategory, Team, Tournament } from '@/lib/types';

/** Président : créer les paris des Pronos FIFAC et les suivre (ouverts, à régler, terminés). */
export default function AdminParis() {
  const ok = useAdminGuard('staff');
  const { data, reload, refresh, refreshing } = useLoad(getBets);
  const ctx = useLoad(getContexts);
  const [cat, setCat] = useState<BetCategory | null>(null);
  const [title, setTitle] = useState('');
  const [count, setCount] = useState(1);
  const [points, setPoints] = useState('');
  const [closes, setCloses] = useState('');
  const [tid, setTid] = useState<string | null>(null);
  const [fid, setFid] = useState<string | null>(null);
  const [optionsText, setOptionsText] = useState('');
  const [odds, setOdds] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);
  // Joueurs proposés : ceux de la compétition ou du five choisi, sinon ceux de la saison
  const players = useLoad(
    () => (cat ? getPlayerChoices({ category: cat, tournament_id: tid, five_id: fid }) : Promise.resolve([])),
    [cat, tid, fid],
  );
  if (!ok || !data || !ctx.data) return <Loading />;

  const tpl = cat ? BET_TEMPLATES[cat] : null;
  const optionList = optionsText
    .split('\n')
    .map((x) => x.trim())
    .filter(Boolean);
  const base = Math.max(1, parseInt(points, 10) || tpl?.points || 1);
  const tName = (t: Tournament) => [t.name, t.edition].filter(Boolean).join(' · ');

  const choose = (c: BetCategory) => {
    const t = BET_TEMPLATES[c];
    setCat(c);
    setTitle(t.title);
    setCount(t.pick_count);
    setPoints(String(t.points));
    setOptionsText((t.options ?? []).join('\n'));
    setTid(null);
    setFid(null);
    setOdds({});
  };

  // Compétition choisie : titre complété, et ses équipes comme choix pour les paris sur les équipes
  const pickTournament = async (id: string) => {
    setTid(id);
    setOdds({});
    const t = ctx.data!.tournaments.find((x) => x.id === id);
    if (!t || !tpl) return;
    // Le pari est rangé sous la compétition : pas besoin de la répéter dans le titre
    setTitle(tpl.title);
    if (tpl.kind === 'team') {
      const teams = await backend.list<Team>('teams', { eq: { tournament_id: id } });
      setOptionsText(teams.map((x) => x.name).join('\n'));
    }
  };
  const pickFive = (id: string) => {
    setFid(fid === id ? null : id);
    setOdds({});
    const f = ctx.data!.fives.find((x) => x.id === id);
    if (f && tpl) setTitle(fid === id ? tpl.title : `${tpl.title} · ${fiveLabel(f.date)}`);
  };

  const create = async () => {
    if (!tpl || !cat) return;
    setBusy(true);
    try {
      const options = tpl.kind === 'players' ? null : optionList;
      // On ne garde que les points réglés des choix qui existent encore
      const keep = Object.fromEntries(
        Object.entries(odds).filter(([k, v]) => v !== base && (tpl.kind === 'players' || optionList.includes(k))),
      );
      await createBet({
        category: cat,
        kind: tpl.kind,
        title,
        pick_count: tpl.kind === 'choice' ? 1 : count,
        points: base,
        odds: Object.keys(keep).length ? keep : null,
        options,
        closes_at: parseLocalDateTime(closes),
        tournament_id: tid,
        five_id: fid,
      });
      success();
      toast('Prono créé', 'Il est en ligne dans Jeux > Pronos FIFAC.');
      setCat(null);
      setCloses('');
      reload();
    } catch (e) {
      toast('Erreur', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const needsTournament = tpl?.scope === 'tournament' && !tid;
  const open = data.bets.filter((b) => b.open);
  const toSettle = data.bets.filter((b) => !b.open && b.bet.status !== 'regle');
  const done = data.bets.filter((b) => b.bet.status === 'regle');

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      {TEMPLATE_SECTIONS.map((sec) => (
        <View key={sec.title} style={{ gap: S.sm }}>
          <SectionTitle>{sec.title}</SectionTitle>
          <View style={styles.grid}>
            {sec.cats.map((c) => {
              const t = BET_TEMPLATES[c];
              const on = cat === c;
              return (
                <Pressable key={c} onPress={() => choose(c)} style={[styles.tile, on && styles.tileOn]}>
                  <Ionicons
                    name={t.icon as IconName}
                    size={20}
                    color={on ? C.bg : c === 'first_red' ? '#D0202E' : c === 'first_yellow' ? '#F2C230' : C.gold}
                  />
                  <Text style={[styles.tileText, on && { color: C.bg }]} numberOfLines={2}>
                    {t.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}

      {tpl && cat && (
        <Card gold style={{ gap: S.md }}>
          <T variant="small" style={{ color: C.muted }}>
            {tpl.hint}
          </T>

          {tpl.scope === 'tournament' &&
            (ctx.data.tournaments.length ? (
              <>
                <T variant="small" style={{ color: C.muted }}>
                  Compétition (à venir ou en cours)
                </T>
                <Chips
                  value={tid}
                  onChange={pickTournament}
                  options={ctx.data.tournaments.map((t) => ({ value: t.id, label: tName(t) }))}
                />
              </>
            ) : (
              <T style={{ color: C.live }}>Aucune compétition à venir : crée-la d&apos;abord dans Compétitions.</T>
            ))}

          {tpl.scope === 'five' && !!ctx.data.fives.length && (
            <>
              <T variant="small" style={{ color: C.muted }}>
                Five concerné (ses inscrits seront proposés)
              </T>
              <Chips value={fid} onChange={pickFive} options={ctx.data.fives.map((f) => ({ value: f.id, label: fiveLabel(f.date) }))} />
            </>
          )}

          <Field label="Titre affiché" value={title} onChangeText={setTitle} placeholder="Ex. Premier carton jaune du 8v8" />

          {tpl.kind !== 'choice' && (
            <Row style={{ justifyContent: 'space-between' }}>
              <T style={{ fontWeight: '700', flex: 1 }}>
                {tpl.kind === 'players' ? 'Nombre de joueurs à choisir' : "Nombre d'équipes à choisir"}
              </T>
              <Row style={{ gap: S.sm }}>
                <Pressable style={styles.step} onPress={() => setCount(Math.max(1, count - 1))}>
                  <Ionicons name="remove" size={18} color={C.gold} />
                </Pressable>
                <Text style={styles.num}>{count}</Text>
                <Pressable style={styles.step} onPress={() => setCount(Math.min(20, count + 1))}>
                  <Ionicons name="add" size={18} color={C.gold} />
                </Pressable>
              </Row>
            </Row>
          )}

          {tpl.kind !== 'players' && (
            <Field
              label={tpl.kind === 'team' ? 'Équipes (une par ligne)' : 'Réponses possibles (une par ligne)'}
              value={optionsText}
              onChangeText={setOptionsText}
              multiline
              placeholder={tpl.kind === 'team' ? "L'équipe de Rami\nL'équipe d'Imad" : 'Oui\nNon'}
            />
          )}

          <Field label="Points de base (pour chaque bon choix)" value={points} onChangeText={setPoints} keyboardType="number-pad" />
          {!needsTournament && (
            <>
              <T variant="label" style={{ color: C.gold }}>
                Points par {tpl.kind === 'players' ? 'joueur' : tpl.kind === 'team' ? 'équipe' : 'réponse'}
              </T>
              {tpl.kind === 'players' && !players.data?.length ? (
                <T variant="small" style={{ color: C.muted }}>
                  {tpl.scope === 'five' ? 'Personne ne s’est encore inscrit à ce five.' : 'Aucun joueur inscrit pour l’instant.'}
                </T>
              ) : (
                <OddsEditor
                  items={
                    tpl.kind === 'players'
                      ? (players.data ?? []).map((p) => ({ ...p, face: true }))
                      : optionList.map((o) => ({ id: o, name: o }))
                  }
                  base={base}
                  value={odds}
                  onChange={setOdds}
                />
              )}
            </>
          )}
          <DateField label="Fin des pronos (facultatif)" value={closes} onChangeText={setCloses} preview={previewDateTime(closes)} />
          <Button
            title="Mettre le prono en ligne"
            icon="send"
            onPress={create}
            loading={busy}
            disabled={!title.trim() || needsTournament}
          />
        </Card>
      )}

      <List title="À régler (pronos fermés)" items={toSettle} hint="Donne la bonne réponse pour distribuer les points." />
      <List title="Ouverts" items={open} />
      <List title="Terminés" items={done} />
    </Screen>
  );
}

/** Compétitions à venir ou en cours, et fives à venir. */
async function getContexts() {
  const [tournaments, fives] = await Promise.all([getTournaments(), getFives()]);
  const since = Date.now() - 86_400_000;
  return {
    tournaments: tournaments
      .filter((t) => t.status !== 'termine')
      .sort((a, b) => Number(!!a.test) - Number(!!b.test) || (a.date ?? '').localeCompare(b.date ?? '')),
    fives: fives.filter((f) => new Date(f.date).getTime() > since).sort((a, b) => a.date.localeCompare(b.date)),
  };
}

const fiveLabel = (iso: string) =>
  `five du ${new Date(iso).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })}`;

function List({ title, items, hint }: { title: string; items: BetView[]; hint?: string }) {
  if (!items.length) return null;
  return (
    <>
      <SectionTitle>{title}</SectionTitle>
      {!!hint && (
        <T variant="small" style={{ color: C.muted }}>
          {hint}
        </T>
      )}
      {items.map((b) => (
        <Card
          key={b.bet.id}
          chevron
          onPress={() => router.push({ pathname: '/jeux/pari/[id]', params: { id: b.bet.id } })}
          style={{ gap: 4 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T variant="small" style={{ color: C.gold }}>
              {BET_TEMPLATES[b.bet.category].label}
            </T>
            <T variant="small" style={{ color: C.muted }}>
              {b.players} prono{b.players > 1 ? 's' : ''}
            </T>
          </Row>
          <T style={{ fontWeight: '800' }}>{b.bet.title}</T>
          <T variant="small" style={{ color: C.muted }}>
            {ruleOf(b.bet)}
            {b.bet.closes_at && b.open ? ` · jusqu'au ${fmtDate(b.bet.closes_at, true)}` : ''}
          </T>
        </Card>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: S.sm },
  tile: {
    width: '31.5%',
    alignItems: 'center',
    gap: 6,
    paddingVertical: S.md,
    paddingHorizontal: 4,
    borderRadius: R.md,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.glass,
  },
  tileOn: { backgroundColor: C.gold, borderColor: C.gold },
  tileText: { color: C.text, fontSize: 12, fontWeight: '700', textAlign: 'center' },
  step: { width: 34, height: 34, borderRadius: R.sm, backgroundColor: C.cardAlt, alignItems: 'center', justifyContent: 'center' },
  num: { color: C.text, fontSize: 22, fontWeight: '900', minWidth: 28, textAlign: 'center' },
});
