import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Bib } from '@/components/ligue-parts';
import { Button, Card, Chips, Loading, Row, Screen, T } from '@/components/ui';
import { C, R, S } from '@/constants/theme';
import { confirm, toast, useAdminGuard } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { fmtFiveDate } from '@/lib/fives';
import {
  buildSchedule,
  cyclesFor,
  defaultSetup,
  getLeague,
  makeTeams,
  matchesPerTeam,
  PLAY_MINUTES,
  saveTeams,
  slotsPerCycle,
  startLeague,
  teamLevel,
  type LeagueBundle,
  type LeaguePlayer,
  type LeagueTeam,
} from '@/lib/ligue';

/** Président et admins : faire les équipes de la soirée et lancer la FIFAC League. */
export default function LigueEquipes() {
  const ok = useAdminGuard('staff');
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data } = useLoad(() => getLeague(id), [id]);
  if (!ok || !data) return <Loading />;
  return <Builder data={data} />;
}

function Builder({ data }: { data: LeagueBundle }) {
  const { b, careers, league } = data;
  const id = b.five.id;
  const players = b.confirmed;
  const def = defaultSetup(players.length);
  const [count, setCount] = useState(league?.teams.length ?? def.teams);
  const [fields, setFields] = useState(league?.fields ?? def.fields);
  const [minutes, setMinutes] = useState(league?.minutes ?? def.minutes);
  const [cycles, setCycles] = useState(league?.cycles ?? cyclesFor(def.teams, def.fields, def.minutes));
  const [teams, setTeams] = useState<LeagueTeam[]>(() => league?.teams ?? makeTeams(players, careers, def.teams));
  const [sel, setSel] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const fieldsOk = Math.min(fields, Math.floor(count / 2));
  const slots = slotsPerCycle(count, fieldsOk) * cycles;
  const perTeam = matchesPerTeam(count, fieldsOk, cycles);
  const play = slots * minutes;
  const inTeams = new Set(teams.flatMap((t) => t.players.map((p) => p.s)));
  const missing: LeaguePlayer[] = players.filter((p) => !inTeams.has(p.id)).map((p) => ({ s: p.id, u: p.user_id, n: p.pseudo }));

  const regenerate = (n = count, f = fieldsOk, min = minutes) => {
    setTeams(makeTeams(players, careers, n));
    setCycles(cyclesFor(n, Math.min(f, Math.floor(n / 2)), min));
    setSel(null);
  };

  const move = (to: number) => {
    if (!sel) return;
    const p = teams.flatMap((t) => t.players).find((x) => x.s === sel) ?? missing.find((x) => x.s === sel);
    if (!p) return;
    setTeams((ts) =>
      ts.map((t, i) => {
        const players = t.players.filter((x) => x.s !== sel);
        return { ...t, players: i === to ? [...players, p] : players, keeper: t.keeper === sel && i !== to ? null : t.keeper };
      }),
    );
    setSel(null);
  };

  const toggleKeeper = (ti: number, s: string) =>
    setTeams((ts) => ts.map((t, i) => (i === ti ? { ...t, keeper: t.keeper === s ? null : s } : t)));

  const setup = () => ({ teams, fields: fieldsOk, minutes, cycles });

  const act = async (fn: () => Promise<void>, done: () => void) => {
    setBusy(true);
    try {
      await fn();
      done();
    } catch (e) {
      toast('Erreur', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const started = league && league.status !== 'equipes';

  return (
    <Screen>
      <T style={{ color: C.muted, textTransform: 'capitalize' }}>{fmtFiveDate(b.five.date)}</T>
      <T variant="h2">{players.length} joueurs inscrits</T>

      {started ? (
        <Card>
          <T style={{ color: C.muted }}>La soirée a déjà commencé : les équipes ne bougent plus.</T>
        </Card>
      ) : (
        <Card style={{ gap: S.md }}>
          <T variant="label">Réglages de la soirée</T>
          <Line label="Équipes">
            <Chips<string>
              value={String(count)}
              onChange={(v) => {
                setCount(+v);
                regenerate(+v);
              }}
              options={['2', '3', '4'].map((v) => ({ value: v, label: v }))}
            />
          </Line>
          <Line label="Terrains">
            <Chips<string>
              value={String(fieldsOk)}
              onChange={(v) => {
                setFields(+v);
                setCycles(cyclesFor(count, Math.min(+v, Math.floor(count / 2)), minutes));
              }}
              options={['1', '2'].map((v) => ({ value: v, label: v }))}
            />
          </Line>
          {count < 4 && fields > 1 && (
            <T variant="small" style={{ color: C.faint }}>
              Avec {count} équipes, un seul match à la fois : le 2e terrain ne sert pas.
            </T>
          )}
          <Line label="Durée d'un match">
            <Stepper
              value={`${minutes} min`}
              onMinus={() => {
                const v = Math.max(6, minutes - 1);
                setMinutes(v);
                setCycles(cyclesFor(count, fieldsOk, v));
              }}
              onPlus={() => {
                const v = Math.min(20, minutes + 1);
                setMinutes(v);
                setCycles(cyclesFor(count, fieldsOk, v));
              }}
            />
          </Line>
          <Line label="Tours">
            <Stepper
              value={String(cycles)}
              onMinus={() => setCycles(Math.max(1, cycles - 1))}
              onPlus={() => setCycles(Math.min(8, cycles + 1))}
            />
          </Line>
          <View style={styles.summary}>
            <T style={{ fontWeight: '800' }}>
              {buildSchedule(count, fieldsOk, cycles).length} matchs · chaque équipe joue {perTeam} fois
            </T>
            <T variant="small" style={{ color: play > PLAY_MINUTES + 5 ? C.live : C.muted }}>
              {play} min de jeu{play > PLAY_MINUTES + 5 ? ' : attention, ça dépasse le créneau' : ' (le créneau fait 1 h 30 max)'}
            </T>
          </View>
        </Card>
      )}

      {!started && (
        <Row style={{ justifyContent: 'space-between' }}>
          <T variant="label">Les équipes</T>
          <Pressable onPress={() => confirm('Refaire les équipes ?', 'Tes changements seront perdus.', () => regenerate())} hitSlop={8}>
            <Row style={{ gap: 4 }}>
              <Ionicons name="shuffle" size={16} color={C.gold} />
              <T variant="small" style={{ color: C.gold }}>
                Refaire équilibré
              </T>
            </Row>
          </Pressable>
        </Row>
      )}
      {!started && (
        <T variant="small" style={{ color: C.faint }}>
          Touche un joueur puis « Mettre ici » pour le changer d&apos;équipe. Touche 🧤 pour choisir le gardien (ou aucun).
        </T>
      )}

      {missing.length > 0 && !started && (
        <Card style={{ gap: 6, borderColor: C.live }}>
          <T variant="label" style={{ color: C.live }}>
            Sans équipe ({missing.length})
          </T>
          {missing.map((p) => (
            <PlayerRow key={p.s} p={p} on={sel === p.s} onPress={() => setSel(sel === p.s ? null : p.s)} />
          ))}
        </Card>
      )}

      {teams.map((t, ti) => {
        const here = t.players.some((p) => p.s === sel);
        return (
          <View key={ti} style={[styles.team, { borderLeftColor: t.color }]}>
            <Row style={{ justifyContent: 'space-between', marginBottom: 4 }}>
              <Row style={{ gap: 8 }}>
                <Bib color={t.color} size={14} />
                <T style={{ fontWeight: '900', fontSize: 17 }}>{t.name}</T>
                <T variant="small" style={{ color: C.muted }}>
                  {t.players.length} joueurs · niveau {teamLevel(t, careers)}
                </T>
              </Row>
              {!!sel && !here && !started && (
                <Pressable onPress={() => move(ti)} style={styles.here}>
                  <Text style={styles.hereTxt}>Mettre ici</Text>
                </Pressable>
              )}
            </Row>
            {t.players.map((p) => (
              <PlayerRow
                key={p.s}
                p={p}
                on={sel === p.s}
                keeper={t.keeper === p.s}
                disabled={!!started}
                onPress={() => setSel(sel === p.s ? null : p.s)}
                onKeeper={() => toggleKeeper(ti, p.s)}
              />
            ))}
            {!t.keeper && (
              <T variant="small" style={{ color: C.faint, marginTop: 2 }}>
                Sans gardien fixe : pas de clean sheet pour le meilleur gardien
              </T>
            )}
          </View>
        );
      })}

      {!started && (
        <>
          <Button
            title="Lancer la soirée"
            icon="play"
            variant="five"
            loading={busy}
            disabled={missing.length > 0}
            onPress={() =>
              confirm('Lancer la soirée ?', 'Le programme des matchs est créé. Les équipes ne pourront plus changer.', () =>
                act(
                  () => startLeague(id, setup()),
                  () => router.replace({ pathname: '/ligue/[id]', params: { id } }),
                ),
              )
            }
          />
          <Button
            title="Publier les équipes sans lancer"
            icon="eye-outline"
            variant="ghost"
            loading={busy}
            onPress={() =>
              act(
                () => saveTeams(id, setup()),
                () => toast('Équipes publiées ✅', 'Tout le monde peut les voir dans la FIFAC League.'),
              )
            }
          />
        </>
      )}
      <View style={{ height: S.lg }} />
    </Screen>
  );
}

function Line({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <Row style={{ justifyContent: 'space-between', gap: S.md }}>
      <T style={{ fontWeight: '700' }}>{label}</T>
      {children}
    </Row>
  );
}

function Stepper({ value, onMinus, onPlus }: { value: string; onMinus: () => void; onPlus: () => void }) {
  return (
    <Row style={{ gap: 6 }}>
      <Pressable style={styles.step} onPress={onMinus}>
        <Ionicons name="remove" size={18} color={C.gold} />
      </Pressable>
      <Text style={styles.stepVal}>{value}</Text>
      <Pressable style={styles.step} onPress={onPlus}>
        <Ionicons name="add" size={18} color={C.gold} />
      </Pressable>
    </Row>
  );
}

function PlayerRow({
  p,
  on,
  keeper,
  disabled,
  onPress,
  onKeeper,
}: {
  p: LeaguePlayer;
  on: boolean;
  keeper?: boolean;
  disabled?: boolean;
  onPress: () => void;
  onKeeper?: () => void;
}) {
  return (
    <Row style={[styles.player, on && { backgroundColor: C.goldSoft, borderColor: C.gold }]}>
      <Pressable style={{ flex: 1, paddingVertical: 8 }} disabled={disabled} onPress={onPress}>
        <T style={{ fontWeight: on ? '900' : '600' }}>{p.n}</T>
      </Pressable>
      {onKeeper && (
        <Pressable
          onPress={onKeeper}
          disabled={disabled}
          hitSlop={8}
          style={[styles.glove, keeper && { backgroundColor: C.goldSoft, borderColor: C.gold }]}>
          <Text style={{ fontSize: 15, opacity: keeper ? 1 : 0.35 }}>🧤</Text>
        </Pressable>
      )}
    </Row>
  );
}

const styles = StyleSheet.create({
  summary: { backgroundColor: C.cardAlt, borderRadius: R.sm, padding: S.md, gap: 2 },
  team: {
    backgroundColor: C.glass,
    borderRadius: R.md,
    borderWidth: 1,
    borderColor: C.border,
    borderLeftWidth: 5,
    padding: S.md,
    gap: 2,
  },
  here: { backgroundColor: C.gold, borderRadius: R.pill, paddingHorizontal: 12, paddingVertical: 6 },
  hereTxt: { color: C.bg, fontWeight: '900', fontSize: 13 },
  player: { borderRadius: R.sm, borderWidth: 1, borderColor: 'transparent', paddingHorizontal: 8, gap: 8 },
  glove: {
    width: 34,
    height: 30,
    borderRadius: R.sm,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  step: {
    width: 36,
    height: 34,
    borderRadius: R.sm,
    backgroundColor: C.cardAlt,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepVal: { color: C.text, fontWeight: '900', fontSize: 16, minWidth: 56, textAlign: 'center' },
});
