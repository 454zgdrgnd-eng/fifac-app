import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useRef, useState } from 'react';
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

/** Président, admins et arbitre du five : faire les équipes de la soirée et lancer la FIFAC League. */
export default function LigueEquipes() {
  const { id } = useLocalSearchParams<{ id: string }>();
  // Seul le Président fait les équipes et lance la soirée (les arbitres tiennent ensuite les matchs)
  const ok = useAdminGuard('president');
  const { data } = useLoad(async () => {
    const [league, draft] = await Promise.all([getLeague(id), readDraft(id)]);
    return league ? { league, draft } : null;
  }, [id]);
  if (!ok || !data) return <Loading />;
  return <Builder data={data.league} draft={data.draft} />;
}

/* Brouillon des équipes, gardé sur ce téléphone à chaque changement : rien n'est perdu, rien n'est publié. */
interface Draft {
  count: number;
  fields: number;
  minutes: number;
  cycles: number;
  teams: LeagueTeam[];
  at: string;
}
const draftKey = (fiveId: string) => `fifac.ligue.brouillon.${fiveId}`;
async function readDraft(fiveId: string): Promise<Draft | null> {
  try {
    return JSON.parse((await AsyncStorage.getItem(draftKey(fiveId))) ?? 'null');
  } catch {
    return null;
  }
}
const clearDraft = (fiveId: string) => AsyncStorage.removeItem(draftKey(fiveId)).catch(() => {});

function Builder({ data, draft }: { data: LeagueBundle; draft: Draft | null }) {
  const { b, careers, league } = data;
  const id = b.five.id;
  const players = b.confirmed;
  const def = defaultSetup(players.length);
  // Le brouillon de ce téléphone passe avant les équipes publiées s'il est plus récent
  const fromDraft = !!draft && (!league || league.status === 'equipes') && (!league?.updated_at || draft.at > league.updated_at);
  const start = fromDraft ? draft : null;
  const stillHere = new Set(players.map((p) => p.id));
  const [count, setCount] = useState(start?.count ?? league?.teams.length ?? def.teams);
  const [fields, setFields] = useState(start?.fields ?? league?.fields ?? def.fields);
  const [minutes, setMinutes] = useState(start?.minutes ?? league?.minutes ?? def.minutes);
  const [cycles, setCycles] = useState(start?.cycles ?? league?.cycles ?? cyclesFor(def.teams, def.fields, def.minutes));
  const [teams, setTeams] = useState<LeagueTeam[]>(() =>
    // Un joueur désinscrit entre-temps sort des équipes ; un nouvel inscrit arrive sur le banc
    (start?.teams ?? league?.teams ?? makeTeams(players, careers, def.teams)).map((t) => ({
      ...t,
      players: t.players.filter((p) => stillHere.has(p.s)),
      keeper: t.keeper && stillHere.has(t.keeper) ? t.keeper : null,
    })),
  );
  const [busy, setBusy] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(fromDraft ? draft.at : null);
  const touched = useRef(false);

  // Enregistre le brouillon à chaque changement (seulement sur ce téléphone)
  useEffect(() => {
    if (!touched.current) {
      touched.current = true;
      return;
    }
    const at = new Date().toISOString();
    AsyncStorage.setItem(draftKey(id), JSON.stringify({ count, fields, minutes, cycles, teams, at } satisfies Draft))
      .then(() => setSavedAt(at))
      .catch(() => {});
  }, [id, count, fields, minutes, cycles, teams]);

  const fieldsOk = Math.min(fields, Math.floor(count / 2));
  const slots = slotsPerCycle(count, fieldsOk) * cycles;
  const perTeam = matchesPerTeam(count, fieldsOk, cycles);
  const play = slots * minutes;
  const inTeams = new Set(teams.flatMap((t) => t.players.map((p) => p.s)));
  const missing: LeaguePlayer[] = players.filter((p) => !inTeams.has(p.id)).map((p) => ({ s: p.id, u: p.user_id, n: p.pseudo }));

  // Nombre de joueurs visé par équipe (ex. 18 joueurs / 3 équipes = 6)
  const target = Math.ceil(players.length / Math.max(1, count));

  const regenerate = (n = count, f = fieldsOk, min = minutes) => {
    setTeams(makeTeams(players, careers, n));
    setCycles(cyclesFor(n, Math.min(f, Math.floor(n / 2)), min));
  };

  /** Tout le monde sur le banc : on place ensuite chaque joueur d'une touche. */
  const benchAll = (n = count) => setTeams(makeTeams([], careers, n));

  /** Place un joueur dans l'équipe `to` (ou sur le banc si `to` vaut -1). */
  const move = (p: LeaguePlayer, to: number) =>
    setTeams((ts) =>
      ts.map((t, i) => {
        const rest = t.players.filter((x) => x.s !== p.s);
        return { ...t, players: i === to ? [...rest, p] : rest, keeper: t.keeper === p.s && i !== to ? null : t.keeper };
      }),
    );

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
        <Row style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: S.sm }}>
          <T variant="label">Les équipes</T>
          <Row style={{ gap: S.md }}>
            <Pressable onPress={() => confirm('Refaire les équipes ?', 'Tes changements seront perdus.', () => regenerate())} hitSlop={8}>
              <Row style={{ gap: 4 }}>
                <Ionicons name="shuffle" size={16} color={C.gold} />
                <T variant="small" style={{ color: C.gold }}>
                  Équilibré
                </T>
              </Row>
            </Pressable>
            <Pressable
              onPress={() => confirm('Tout mettre sur le banc ?', 'Tu places ensuite chaque joueur toi-même.', () => benchAll())}
              hitSlop={8}>
              <Row style={{ gap: 4 }}>
                <Ionicons name="people-outline" size={16} color={C.gold} />
                <T variant="small" style={{ color: C.gold }}>
                  Partir de zéro
                </T>
              </Row>
            </Pressable>
          </Row>
        </Row>
      )}
      {!started && (
        <T variant="small" style={{ color: C.faint }}>
          Touche la pastille d&apos;une couleur pour mettre le joueur dans cette équipe, ↓ pour le remettre sur le banc. 🧤 = gardien.
        </T>
      )}
      {!started && (
        <T variant="small" style={{ color: savedAt ? C.green : C.faint }}>
          {savedAt
            ? `💾 Brouillon enregistré sur ce téléphone à ${new Date(savedAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })} · pas encore visible par les joueurs`
            : '💾 Tes changements sont enregistrés tout seuls sur ce téléphone'}
        </T>
      )}

      {missing.length > 0 && !started && (
        <Card style={{ gap: 6, borderColor: C.live }}>
          <T variant="label" style={{ color: C.live }}>
            Banc · à placer ({missing.length})
          </T>
          {missing.map((p) => (
            <PlayerRow key={p.s} p={p} teams={teams} current={-1} onMove={(to) => move(p, to)} />
          ))}
        </Card>
      )}

      {teams.map((t, ti) => {
        const over = t.players.length > target;
        return (
          <View key={ti} style={[styles.team, { borderLeftColor: t.color }]}>
            <Row style={{ justifyContent: 'space-between', marginBottom: 4 }}>
              <Row style={{ gap: 8 }}>
                <Bib color={t.color} size={14} />
                <T style={{ fontWeight: '900', fontSize: 17 }}>{t.name}</T>
                <Text style={{ color: over ? C.live : t.players.length === target ? C.green : C.muted, fontWeight: '800', fontSize: 13 }}>
                  {t.players.length}/{target}
                  {over ? ' · trop' : ''}
                </Text>
              </Row>
              <T variant="small" style={{ color: C.muted }}>
                niveau {teamLevel(t, careers)}
              </T>
            </Row>
            {t.players.map((p) => (
              <PlayerRow
                key={p.s}
                p={p}
                teams={teams}
                current={ti}
                keeper={t.keeper === p.s}
                disabled={!!started}
                onMove={(to) => move(p, to)}
                onKeeper={() => toggleKeeper(ti, p.s)}
              />
            ))}
            {!t.players.length && (
              <T variant="small" style={{ color: C.faint }}>
                Personne pour l&apos;instant
              </T>
            )}
            {!!t.players.length && !t.keeper && (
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
                  () => {
                    clearDraft(id);
                    router.replace({ pathname: '/ligue/[id]', params: { id } });
                  },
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
                () => {
                  clearDraft(id);
                  setSavedAt(null);
                  toast('Équipes publiées ✅', 'Chaque joueur reçoit une notification avec son équipe (la première fois).');
                },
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
  teams,
  current,
  keeper,
  disabled,
  onMove,
  onKeeper,
}: {
  p: LeaguePlayer;
  teams: LeagueTeam[];
  /** Équipe actuelle du joueur, -1 = sur le banc */
  current: number;
  keeper?: boolean;
  disabled?: boolean;
  onMove: (to: number) => void;
  onKeeper?: () => void;
}) {
  return (
    <Row style={styles.player}>
      <T style={{ flex: 1, fontWeight: '600', paddingVertical: 8 }} numberOfLines={1}>
        {p.n}
      </T>
      {!disabled && (
        <Row style={{ gap: 5 }}>
          {teams.map((t, i) =>
            i === current ? null : (
              <Pressable
                key={i}
                onPress={() => onMove(i)}
                hitSlop={4}
                accessibilityLabel={`Mettre ${p.n} chez les ${t.name}`}
                style={[styles.dot, { backgroundColor: t.color }]}>
                <Text style={styles.dotTxt}>{t.name.slice(0, 1)}</Text>
              </Pressable>
            ),
          )}
          {current >= 0 && (
            <Pressable onPress={() => onMove(-1)} hitSlop={4} accessibilityLabel={`Remettre ${p.n} sur le banc`} style={styles.benchBtn}>
              <Ionicons name="arrow-down" size={15} color={C.muted} />
            </Pressable>
          )}
        </Row>
      )}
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
  dot: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  dotTxt: { color: '#0B1220', fontWeight: '900', fontSize: 12 },
  benchBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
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
