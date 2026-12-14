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
import { BET_TEMPLATES, createBet, getBets, getPlayerChoices, ruleOf, type BetView } from '@/lib/bets';
import { success } from '@/lib/haptics';
import type { BetCategory, Team } from '@/lib/types';

const CATS = Object.keys(BET_TEMPLATES) as BetCategory[];

/** Président : créer les paris des Pronos FIFAC et les suivre (ouverts, à régler, terminés). */
export default function AdminParis() {
  const ok = useAdminGuard();
  const { data, reload, refresh, refreshing } = useLoad(getBets);
  const tournaments = useLoad(getTournaments);
  const [cat, setCat] = useState<BetCategory | null>(null);
  const [title, setTitle] = useState('');
  const [count, setCount] = useState(1);
  const [points, setPoints] = useState('');
  const [closes, setCloses] = useState('');
  const [tid, setTid] = useState<string | null>(null);
  const [optionsText, setOptionsText] = useState('');
  const [odds, setOdds] = useState<Record<string, number>>({});
  const players = useLoad(getPlayerChoices);
  const [busy, setBusy] = useState(false);
  if (!ok || !data) return <Loading />;

  const tpl = cat ? BET_TEMPLATES[cat] : null;
  const optionList = optionsText
    .split('\n')
    .map((x) => x.trim())
    .filter(Boolean);
  const base = Math.max(1, parseInt(points, 10) || tpl?.points || 1);
  const choose = (c: BetCategory) => {
    const t = BET_TEMPLATES[c];
    setCat(c);
    setTitle(t.title);
    setCount(t.pick_count);
    setPoints(String(t.points));
    setOptionsText('');
    setTid(null);
    setOdds({});
  };

  // Vainqueur d'un tournoi : on reprend ses équipes (on peut en ajouter à la main si elles ne sont pas encore connues)
  const pickTournament = async (id: string) => {
    setTid(id);
    const t = tournaments.data?.find((x) => x.id === id);
    if (cat === 'winner' && t) setTitle(`Vainqueur · ${[t.name, t.edition].filter(Boolean).join(' · ')}`);
    if (cat === 'winner') {
      const teams = await backend.list<Team>('teams', { eq: { tournament_id: id } });
      if (teams.length) setOptionsText(teams.map((x) => x.name).join('\n'));
    }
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
        pick_count: tpl.kind === 'players' ? count : 1,
        points: base,
        odds: Object.keys(keep).length ? keep : null,
        options,
        closes_at: parseLocalDateTime(closes),
        tournament_id: tid,
      });
      success();
      toast('Pari créé', 'Il est en ligne dans Jeux > Pronos FIFAC.');
      setCat(null);
      setCloses('');
      reload();
    } catch (e) {
      toast('Erreur', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const open = data.bets.filter((b) => b.open);
  const toSettle = data.bets.filter((b) => !b.open && b.bet.status !== 'regle');
  const done = data.bets.filter((b) => b.bet.status === 'regle');

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <SectionTitle>Nouveau pari</SectionTitle>
      <View style={styles.grid}>
        {CATS.map((c) => {
          const t = BET_TEMPLATES[c];
          const on = cat === c;
          return (
            <Pressable key={c} onPress={() => choose(c)} style={[styles.tile, on && styles.tileOn]}>
              <Ionicons name={t.icon as IconName} size={20} color={on ? C.bg : C.gold} />
              <Text style={[styles.tileText, on && { color: C.bg }]} numberOfLines={2}>
                {t.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {tpl && cat && (
        <Card gold style={{ gap: S.md }}>
          <T variant="small" style={{ color: C.muted }}>
            {tpl.hint}
          </T>
          <Field label="Titre affiché" value={title} onChangeText={setTitle} placeholder="Ex. Équipe de la semaine · five du 18 déc." />

          {(cat === 'winner' || cat === 'award' || cat === 'selection') && !!tournaments.data?.length && (
            <>
              <T variant="small" style={{ color: C.muted }}>
                Tournoi (facultatif)
              </T>
              <Chips
                value={tid}
                onChange={pickTournament}
                options={tournaments.data
                  .filter((t) => !t.test)
                  .slice(0, 8)
                  .map((t) => ({ value: t.id, label: [t.name, t.edition].filter(Boolean).join(' · ') }))}
              />
            </>
          )}

          {tpl.kind === 'players' ? (
            <Row style={{ justifyContent: 'space-between' }}>
              <T style={{ fontWeight: '700' }}>Nombre de joueurs à choisir</T>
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
          ) : (
            <Field
              label={cat === 'winner' ? 'Équipes (une par ligne)' : 'Réponses possibles (une par ligne)'}
              value={optionsText}
              onChangeText={setOptionsText}
              multiline
              placeholder={cat === 'winner' ? "L'équipe de Rami\nL'équipe d'Imad" : 'Oui\nNon'}
            />
          )}

          <Field label="Points de base (pour chaque bon choix)" value={points} onChangeText={setPoints} keyboardType="number-pad" />
          <T variant="label" style={{ color: C.gold }}>
            Points par {tpl.kind === 'players' ? 'joueur' : tpl.kind === 'team' ? 'équipe' : 'réponse'}
          </T>
          <OddsEditor
            items={
              tpl.kind === 'players' ? (players.data ?? []).map((p) => ({ ...p, face: true })) : optionList.map((o) => ({ id: o, name: o }))
            }
            base={base}
            value={odds}
            onChange={setOdds}
          />
          <DateField label="Fin des paris (facultatif)" value={closes} onChangeText={setCloses} preview={previewDateTime(closes)} />
          <Button title="Mettre le pari en ligne" icon="send" onPress={create} loading={busy} disabled={!title.trim()} />
        </Card>
      )}

      <List title="À régler (paris fermés)" items={toSettle} hint="Donne la bonne réponse pour distribuer les points." />
      <List title="Ouverts" items={open} />
      <List title="Terminés" items={done} />
    </Screen>
  );
}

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
        <Card key={b.bet.id} onPress={() => router.push({ pathname: '/jeux/pari/[id]', params: { id: b.bet.id } })} style={{ gap: 4 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T variant="small" style={{ color: C.gold }}>
              {BET_TEMPLATES[b.bet.category].label}
            </T>
            <T variant="small" style={{ color: C.muted }}>
              {b.players} pari{b.players > 1 ? 's' : ''}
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
