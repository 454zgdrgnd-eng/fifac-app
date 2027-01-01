import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, Vibration, View } from 'react-native';

import { Button, Card, Empty, Loading, Row, Screen, SectionTitle, T, TeamDot, type IconName } from '@/components/ui';
import { C, R, S } from '@/constants/theme';
import { confirm, toast } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { castOrganizerVote, getMatchBundle, getMe, isEightVsEight, isFinal, tallyVotes, type MatchBundle } from '@/lib/api';
import { backend } from '@/lib/backend';
import { applyOps, cacheBundle, cachedBundle, enqueue, newId, onSync, syncState, takeError } from '@/lib/referee-sync';
import {
  atHalfTime,
  clockRunning,
  durationOf,
  DURATIONS,
  elapsedMs,
  fmtClock,
  HALF_MIN,
  isHalves,
  minuteOf,
  remainingMs,
} from '@/lib/clock';
import { tap } from '@/lib/haptics';
import type { MatchPrivate, Player } from '@/lib/types';

export default function AdminMatch() {
  const me = useLoad(getMe);
  const { id } = useLocalSearchParams<{ id: string }>();
  // Feuille du serveur (rechargée toutes les 5 s) + dernière feuille gardée sur le téléphone (ouverture sans réseau)
  const { data: fresh, reload } = useLoad(
    async () => {
      const fetchedAt = Date.now();
      const bundle = await getMatchBundle(id);
      if (bundle) cacheBundle(bundle);
      return bundle ? { bundle, fetchedAt } : null;
    },
    [id],
    5_000,
  );
  const [cached, setCached] = useState<MatchBundle | null>(null);
  useEffect(() => {
    cachedBundle(id).then(setCached);
  }, [id]);
  // Actions en attente d'envoi (réseau coupé) : l'écran se met à jour quand la file change
  const [sync, setSync] = useState(syncState);
  useEffect(
    () =>
      onSync(() => {
        setSync(syncState());
        const err = takeError();
        if (err) toast('Action refusée par le serveur', err);
      }),
    [],
  );
  const b = fresh ? applyOps(fresh.bundle, fresh.fetchedAt) : cached ? applyOps(cached, 0) : null;
  const now = useNow(250);
  const [mode, setMode] = useState<Mode>('but');
  const [cscFor, setCscFor] = useState<string | null>(null);
  const buzzed = useRef<string | null>(null);
  const live = b?.match.status === 'en_direct';
  useKeepAwakeWhen(live);

  // Fin du temps : vibration (une seule fois par match)
  const over = !!b && live && clockRunning(b.match) && remainingMs(b.match, now) <= 0;
  useEffect(() => {
    if (!over || !b || buzzed.current === b.match.id) return;
    buzzed.current = b.match.id;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    Vibration.vibrate([0, 500, 200, 500, 200, 500]);
  }, [over, b]);

  // Sans réseau, le profil ne se charge pas : la feuille gardée sur le téléphone suffit (déjà ouverte par cet arbitre)
  if ((!me.data && !me.error) || !b) return <Loading />;
  const { match: m, home, away, players, goals, votes } = b;
  const isAdmin = me.data?.isAdmin ?? false;
  // Accès : admins, ou arbitre désigné pour cette compétition
  if (me.data && !isAdmin && !me.data.refTournaments.includes(m.tournament_id)) {
    return (
      <Empty
        icon="lock-closed-outline"
        title="Accès réservé"
        text="Seuls les arbitres de cette compétition et la FIFAC peuvent tenir la feuille de match."
      />
    );
  }

  const run = async (fn: () => Promise<void>) => {
    try {
      await fn();
      reload();
    } catch (e) {
      toast('Erreur', e instanceof Error ? e.message : String(e));
    }
  };

  // Actions de la feuille : appliquées tout de suite, envoyées au serveur dès que le réseau le permet
  const act = (values: Record<string, unknown>) => enqueue({ matchId: m.id, k: 'update', table: 'matches', rowId: m.id, values });

  const running = clockRunning(m);
  const rem = remainingMs(m, now);
  const minute = m.status === 'a_venir' ? null : minuteOf(m, now);
  const ownGoals = m.own_goals ?? [];
  const cards = m.cards ?? [];
  const teamOf = (pid: string) => players.find((p) => p.id === pid)?.team_id;
  const nameOf = (pid: string) => players.find((p) => p.id === pid)?.name ?? '?';
  const scoreKey = (teamId: string) => (teamId === m.home_team_id ? 'home_score' : 'away_score');

  /* Chrono */
  // 8 contre 8 : deux mi-temps de 45 minutes
  const halves = !!b.tournament && isEightVsEight(b.tournament.name);
  const halfTime = atHalfTime(m);
  const kickoff = () =>
    act({
      status: 'en_direct',
      clock_started_at: new Date().toISOString(),
      clock_elapsed_ms: 0,
      ...(halves ? { duration_min: 2 * HALF_MIN, half: 1 } : {}),
    });
  // Fin de la 1re mi-temps : le chrono s'arrête, la 2e repartira de 45:00 (le temps additionnel n'est pas compté deux fois)
  const toHalfTime = () =>
    confirm('Mi-temps ?', `${home?.name ?? ''} ${m.home_score} – ${m.away_score} ${away?.name ?? ''}`, () =>
      act({ clock_started_at: null, clock_elapsed_ms: HALF_MIN * 60_000, half: 2 }),
    );
  const pause = () => act({ clock_started_at: null, clock_elapsed_ms: elapsedMs(m) });
  const resume = () => act({ clock_started_at: new Date().toISOString() });
  const finish = () =>
    confirm('Fin du match ?', `${home?.name ?? ''} ${m.home_score} – ${m.away_score} ${away?.name ?? ''}`, () =>
      act({ status: 'termine', clock_started_at: null, clock_elapsed_ms: elapsedMs(m) }),
    );

  /* Actions sur un joueur */
  const tapPlayer = (p: Player) => {
    tap();
    if (cscFor) {
      // Contre son camp : le but compte pour l'autre équipe, pas pour le buteur
      const benefit = p.team_id === m.home_team_id ? m.away_team_id : m.home_team_id;
      const key = scoreKey(benefit);
      setCscFor(null);
      return act({
        own_goals: [...ownGoals, { player_id: p.id, team_id: benefit, minute }],
        [key]: m[key] + 1,
        status: m.status === 'a_venir' ? 'en_direct' : m.status,
      });
    }
    if (mode === 'but') {
      const key = scoreKey(p.team_id);
      return enqueue(
        {
          matchId: m.id,
          k: 'insert',
          table: 'goals',
          values: { id: newId(), match_id: m.id, player_id: p.id, team_id: p.team_id, minute },
        },
        {
          matchId: m.id,
          k: 'update',
          table: 'matches',
          rowId: m.id,
          values: { [key]: m[key] + 1, status: m.status === 'a_venir' ? 'en_direct' : m.status },
        },
      );
    }
    setMode('but');
    toast(mode === 'jaune' ? '🟨 Carton jaune' : '🟥 Carton rouge', `${p.name}${minute ? ` · ${minute}e` : ''}`);
    return act({ cards: [...cards, { player_id: p.id, color: mode === 'jaune' ? 'J' : 'R', minute }] });
  };

  const removeGoal = (goalId: string, teamId: string) => {
    const key = scoreKey(teamId);
    enqueue(
      { matchId: m.id, k: 'remove', table: 'goals', rowId: goalId },
      { matchId: m.id, k: 'update', table: 'matches', rowId: m.id, values: { [key]: Math.max(0, m[key] - 1) } },
    );
  };
  const removeOwnGoal = (i: number) => {
    const g = ownGoals[i];
    const key = scoreKey(g.team_id);
    return act({ own_goals: ownGoals.filter((_, k) => k !== i), [key]: Math.max(0, m[key] - 1) });
  };
  const removeCard = (i: number) => act({ cards: cards.filter((_, k) => k !== i) });
  const setScore = (side: 'home' | 'away', delta: number) => {
    const key = side === 'home' ? 'home_score' : 'away_score';
    return act({ [key]: Math.max(0, m[key] + delta) });
  };

  // Feuille de match : buts, CSC et cartons dans l'ordre
  const events = [
    ...goals.map((g) => ({
      k: `g${g.id}`,
      minute: g.minute,
      icon: '⚽',
      text: nameOf(g.player_id),
      team: g.team_id,
      undo: () => removeGoal(g.id, g.team_id),
    })),
    ...ownGoals.map((g, i) => ({
      k: `o${i}`,
      minute: g.minute,
      icon: '⚽',
      text: `${nameOf(g.player_id)} (CSC)`,
      team: g.team_id,
      undo: () => removeOwnGoal(i),
    })),
    ...cards.map((c, i) => ({
      k: `c${i}`,
      minute: c.minute,
      icon: c.color === 'J' ? '🟨' : '🟥',
      text: nameOf(c.player_id),
      team: teamOf(c.player_id),
      undo: () => removeCard(i),
    })),
  ].sort((x, y) => (x.minute ?? 0) - (y.minute ?? 0));

  // 8v8 : un seul match, mais c'est l'homme du match (pas de MVP de la finale)
  const final = isFinal(m.stage) && !halves;
  const knockout = isFinal(m.stage) || /demi|barrage|quart|8e|huiti|petite/i.test(m.stage);
  const tally = tallyVotes(votes);
  const ranked = final ? [...players].sort((a, z) => (tally.get(z.id) ?? 0) - (tally.get(a.id) ?? 0)) : players;
  const goalsOf = (pid: string) => goals.filter((g) => g.player_id === pid).length;
  const cardsOf = (pid: string) => cards.filter((c) => c.player_id === pid);
  const pens = /(\d+)\s*[–-]\s*(\d+)/.exec(m.penalties ?? '');
  const tab = { home: pens ? Number(pens[1]) : 0, away: pens ? Number(pens[2]) : 0 };
  const setTab = (side: 'home' | 'away', d: number) => {
    const next = { ...tab, [side]: Math.max(0, tab[side] + d) };
    return act({ penalties: next.home || next.away ? `${next.home}–${next.away} aux tirs au but` : null });
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: m.stage }} />

      {/* Réseau coupé : les actions sont gardées et partiront toutes seules */}
      {sync.pending > 0 && (
        <View style={[styles.syncBar, sync.offline && styles.syncBarOff]}>
          <Ionicons name={sync.offline ? 'cloud-offline' : 'cloud-upload'} size={16} color={sync.offline ? '#FFB347' : C.muted} />
          <Text style={styles.syncText}>
            {sync.offline
              ? `Pas de réseau · ${sync.pending} action${sync.pending > 1 ? 's' : ''} gardée${sync.pending > 1 ? 's' : ''}, envoi automatique dès le retour du réseau`
              : `Envoi de ${sync.pending} action${sync.pending > 1 ? 's' : ''}…`}
          </Text>
        </View>
      )}

      {/* Tableau d'affichage : score et chrono */}
      <View style={styles.board}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text style={styles.stage}>{m.stage.toUpperCase()}</Text>
          {m.status === 'en_direct' ? (
            <Text style={styles.livePill}>● EN DIRECT</Text>
          ) : m.status === 'termine' ? (
            <Text style={styles.donePill}>TERMINÉ</Text>
          ) : (
            <Text style={styles.waitPill}>À JOUER</Text>
          )}
        </Row>
        {[home, away].map((t, i) => {
          const side = i === 0 ? 'home' : 'away';
          return (
            <View key={side} style={[styles.teamRow, { borderLeftColor: t?.color ?? C.gold }]}>
              <Text style={styles.teamName} numberOfLines={2}>
                {t?.name ?? '?'}
              </Text>
              <Pressable hitSlop={6} onPress={() => setScore(side, -1)} style={styles.mini} accessibilityLabel="Retirer un but">
                <Ionicons name="remove" size={16} color="#C9C4B9" />
              </Pressable>
              <Text style={styles.bigScore}>{i === 0 ? m.home_score : m.away_score}</Text>
            </View>
          );
        })}
        <Row style={{ justifyContent: 'space-between', marginTop: S.sm }}>
          <Text style={[styles.clock, m.status === 'en_direct' && rem <= 0 && !halfTime && styles.clockOver, halfTime && { fontSize: 30 }]}>
            {m.status === 'termine' ? 'FIN' : halfTime ? 'MI-TEMPS' : rem < 0 ? `+${fmtClock(-rem)}` : fmtClock(rem)}
          </Text>
          {m.status === 'a_venir' && halves && (
            <View style={styles.durs}>
              <View style={[styles.dur, styles.durOn]}>
                <Text style={[styles.durText, { color: '#1B1405' }]}>45′ + 45′</Text>
              </View>
            </View>
          )}
          {m.status === 'a_venir' && !halves && (
            <View style={styles.durs}>
              {DURATIONS.map((d) => {
                const on = durationOf(m) === d;
                return (
                  <Pressable key={d} onPress={() => act({ duration_min: d })} style={[styles.dur, on && styles.durOn]}>
                    <Text style={[styles.durText, on && { color: '#1B1405' }]}>{d}′</Text>
                  </Pressable>
                );
              })}
            </View>
          )}
          {m.status === 'en_direct' && (
            <Text style={styles.clockSub}>
              {isHalves(m)
                ? halfTime
                  ? '2e mi-temps à lancer'
                  : `${m.half === 1 ? '1re' : '2e'} mi-temps · ${running ? `${minute}e minute` : 'en pause'}`
                : `${running ? `${minute}e minute` : 'Chrono en pause'} · ${durationOf(m)} min`}
            </Text>
          )}
        </Row>
        <Row style={{ gap: S.sm, marginTop: S.md }}>
          {m.status === 'a_venir' && <BoardButton label="Coup d'envoi" icon="play" go onPress={kickoff} />}
          {m.status === 'en_direct' &&
            (halfTime ? (
              <BoardButton label="2e mi-temps" icon="play" go onPress={resume} />
            ) : running ? (
              <BoardButton label="Pause" icon="pause" onPress={pause} />
            ) : (
              <BoardButton label="Reprendre" icon="play" go onPress={resume} />
            ))}
          {m.status === 'en_direct' && m.half === 1 && <BoardButton label="Mi-temps" icon="cafe" onPress={toHalfTime} />}
          {m.status === 'en_direct' && m.half !== 1 && !halfTime && <BoardButton label="Fin du match" icon="flag" onPress={finish} />}
          {m.status === 'termine' && <BoardButton label="Rouvrir le match" icon="refresh" onPress={() => act({ status: 'en_direct' })} />}
        </Row>
      </View>

      {/* Où j'en suis : avant, pendant, après le match, avec la consigne du moment */}
      <PhaseGuide status={m.status} />

      {/* Avant le coup d'envoi : les compositions, sans rien pouvoir toucher par erreur */}
      {m.status === 'a_venir' && (
        <View style={styles.teams}>
          {[home, away].map((t) =>
            t ? (
              <View key={t.id} style={{ flex: 1, gap: 6 }}>
                <Row style={{ gap: 6 }}>
                  <TeamDot color={t.color} />
                  <Text style={styles.colTitle} numberOfLines={2}>
                    {t.name}
                  </Text>
                </Row>
                {players
                  .filter((p) => p.team_id === t.id)
                  .map((p) => (
                    <Text key={p.id} style={styles.lineup} numberOfLines={1}>
                      {p.name}
                    </Text>
                  ))}
              </View>
            ) : null,
          )}
        </View>
      )}

      {/* Pendant le match : un appui = un but (ou un carton) */}
      {m.status === 'en_direct' && (
        <>
          <View style={styles.modes}>
            {(
              [
                ['but', '⚽ But'],
                ['jaune', '🟨 Jaune'],
                ['rouge', '🟥 Rouge'],
              ] as const
            ).map(([v, label]) => (
              <Pressable
                key={v}
                onPress={() => {
                  setMode(v);
                  setCscFor(null);
                }}
                style={[styles.mode, mode === v && (v === 'but' ? styles.modeOn : v === 'jaune' ? styles.modeJ : styles.modeR)]}>
                <Text style={[styles.modeText, mode === v && { color: v === 'rouge' ? '#fff' : C.bg }]}>{label}</Text>
              </Pressable>
            ))}
          </View>
          <T variant="small" style={{ color: cscFor ? C.live : C.muted, textAlign: 'center' }}>
            {cscFor
              ? 'Touche le joueur qui a marqué contre son camp.'
              : mode === 'but'
                ? `Touche le buteur : le but s'ajoute${minute ? ` à la ${minute}e minute` : ''}.`
                : `Touche le joueur qui prend un carton ${mode}.`}
          </T>
          <View style={styles.teams}>
            {[home, away].map((t) =>
              t ? (
                <View key={t.id} style={{ flex: 1, gap: 6 }}>
                  <Row style={{ gap: 6 }}>
                    <TeamDot color={t.color} />
                    <Text style={styles.colTitle} numberOfLines={2}>
                      {t.name}
                    </Text>
                  </Row>
                  {players
                    .filter((p) => p.team_id === t.id)
                    .map((p) => {
                      const n = goalsOf(p.id);
                      const pc = cardsOf(p.id);
                      const dim = !!cscFor && cscFor !== t.id;
                      return (
                        <Pressable
                          key={p.id}
                          disabled={dim}
                          onPress={() => tapPlayer(p)}
                          style={({ pressed }) => [
                            styles.player,
                            { borderLeftColor: t.color ?? C.gold },
                            mode === 'jaune' && !cscFor && { borderColor: '#F2C230' },
                            mode === 'rouge' && !cscFor && { borderColor: '#D0202E' },
                            cscFor === t.id && { borderColor: C.live },
                            dim && { opacity: 0.35 },
                            pressed && { opacity: 0.6 },
                          ]}>
                          <Text style={styles.playerName} numberOfLines={2}>
                            {p.name}
                          </Text>
                          {pc.map((c, i) => (
                            <View key={i} style={[styles.card, { backgroundColor: c.color === 'J' ? '#F2C230' : '#D0202E' }]} />
                          ))}
                          {n > 0 && <Text style={styles.goalsBadge}>{n}</Text>}
                        </Pressable>
                      );
                    })}
                  {mode === 'but' && (
                    <Pressable
                      onPress={() => setCscFor(cscFor === t.id ? null : t.id)}
                      style={[styles.csc, cscFor === t.id && { borderColor: C.live }]}>
                      <Text style={{ color: cscFor === t.id ? C.live : C.muted, fontWeight: '700', fontSize: 13 }}>
                        {cscFor === t.id ? 'Annuler CSC' : 'CSC (contre son camp)'}
                      </Text>
                    </Pressable>
                  )}
                </View>
              ) : null,
            )}
          </View>
        </>
      )}

      {m.status === 'termine' && (
        <T variant="small" style={{ color: C.muted, textAlign: 'center' }}>
          Un but ou un carton oublié ? Touche « Rouvrir le match » en haut pour corriger.
        </T>
      )}

      {events.length > 0 && (
        <>
          <SectionTitle>Feuille de match</SectionTitle>
          <Card style={{ gap: 0, paddingVertical: S.xs }}>
            {events.map((e, i) => (
              <Row key={e.k} style={[styles.event, i > 0 && { borderTopWidth: 1, borderTopColor: C.border }]}>
                <Text style={styles.eventMin}>{e.minute != null ? `${e.minute}′` : '–'}</Text>
                <Text style={{ fontSize: 16 }}>{e.icon}</Text>
                <T style={{ flex: 1, fontWeight: '600' }} numberOfLines={1}>
                  {e.text}
                </T>
                <TeamDot color={[home, away].find((t) => t?.id === e.team)?.color} />
                <Pressable hitSlop={10} onPress={() => confirm('Annuler ?', e.text, e.undo)} accessibilityLabel="Annuler">
                  <Ionicons name="close-circle-outline" size={20} color={C.live} />
                </Pressable>
              </Row>
            ))}
          </Card>
        </>
      )}

      {/* Tirs au but : seulement une fois le temps réglementaire écoulé */}
      {knockout && m.home_score === m.away_score && (m.status === 'termine' || (m.status === 'en_direct' && rem <= 0 && !halfTime)) && (
        <>
          <SectionTitle>Tirs au but</SectionTitle>
          <Card style={{ gap: S.sm }}>
            {[home, away].map((t, i) => {
              const side = i === 0 ? 'home' : 'away';
              return (
                <Row key={side} style={{ justifyContent: 'space-between' }}>
                  <Row style={{ flex: 1 }}>
                    <TeamDot color={t?.color} />
                    <T style={{ fontWeight: '700', flex: 1 }} numberOfLines={1}>
                      {t?.name}
                    </T>
                  </Row>
                  <Stepper icon="remove" onPress={() => setTab(side, -1)} />
                  <Text style={styles.tab}>{tab[side]}</Text>
                  <Stepper icon="add" onPress={() => setTab(side, 1)} />
                </Row>
              );
            })}
          </Card>
        </>
      )}

      {m.status === 'termine' && (
        <>
          <SectionTitle>{final ? 'MVP de la finale · vote des organisateurs' : "Homme du match (choix de l'arbitre)"}</SectionTitle>
          {final && !isAdmin ? (
            <Card>
              <T style={{ color: C.muted }}>Le MVP de la finale est voté par les organisateurs de la FIFAC.</T>
            </Card>
          ) : (
            <Card style={{ gap: S.md }}>
              <T variant="small" style={{ color: C.muted }}>
                {final
                  ? `Touche un joueur pour voter (1 voix par organisateur, modifiable). ${votes.length} vote${votes.length > 1 ? 's' : ''} pour l'instant.`
                  : "Touche le joueur choisi par l'arbitre."}
              </T>
              <View style={styles.motmGrid}>
                {ranked.map((p) => {
                  const on = m.motm_player_id === p.id;
                  const mine = final && votes.some((v) => v.voter_id === me.data?.userId && v.player_id === p.id);
                  const n = tally.get(p.id) ?? 0;
                  return (
                    <Pressable
                      key={p.id}
                      onPress={() =>
                        run(() =>
                          final ? castOrganizerVote(m.id, p.id) : backend.update('matches', m.id, { motm_player_id: on ? null : p.id }),
                        )
                      }
                      style={[styles.pick, styles.motmTile, (final ? mine : on) && { borderColor: C.gold, backgroundColor: C.goldSoft }]}>
                      <Row style={{ gap: 6 }}>
                        {on && <Ionicons name="star" size={14} color={C.gold} />}
                        <T style={{ fontWeight: on || mine ? '800' : '600', flex: 1 }} numberOfLines={1}>
                          {p.name}
                        </T>
                      </Row>
                      {(mine || (final && n > 0)) && (
                        <T variant="small" style={{ color: C.gold }}>
                          {mine ? 'mon vote' : ''}
                          {final && n > 0 ? `${mine ? ' · ' : ''}${n} voix` : ''}
                        </T>
                      )}
                    </Pressable>
                  );
                })}
              </View>
              {final && ranked[0] && (tally.get(ranked[0].id) ?? 0) > 0 && (
                <Button
                  title={m.motm_player_id === ranked[0].id ? `MVP validé : ${ranked[0].name}` : `Valider le MVP : ${ranked[0].name}`}
                  icon="star"
                  variant={m.motm_player_id === ranked[0].id ? 'ghost' : 'gold'}
                  onPress={() => run(() => backend.update('matches', m.id, { motm_player_id: ranked[0].id }))}
                />
              )}
            </Card>
          )}

          <PrivatePicks matchId={m.id} players={ranked} />
        </>
      )}

      {isAdmin && (
        <Button
          title="Supprimer le match"
          variant="danger"
          icon="trash-outline"
          onPress={() =>
            confirm('Supprimer ce match ?', 'Buts et votes seront supprimés.', () => run(() => backend.remove('matches', m.id)))
          }
        />
      )}
    </Screen>
  );
}

/** Les 3 temps de l'arbitre, avec la consigne du moment. */
function PhaseGuide({ status }: { status: string }) {
  const steps = [
    { k: 'a_venir', label: 'Avant', tip: "Vérifie les équipes et la durée, puis appuie sur « Coup d'envoi ». Le chrono part tout seul." },
    {
      k: 'en_direct',
      label: 'Pendant',
      tip: 'Choisis ⚽ But, 🟨 ou 🟥, puis touche le joueur. Une erreur ? La croix dans la feuille de match annule.',
    },
    { k: 'termine', label: 'Après', tip: "Choisis l'homme du match. C'est tout, tout est déjà enregistré !" },
  ];
  const cur = Math.max(
    0,
    steps.findIndex((x) => x.k === status),
  );
  return (
    <View style={styles.guide}>
      <Row style={{ gap: 6 }}>
        {steps.map((x, i) => (
          <View key={x.k} style={[styles.guideStep, i === cur && styles.guideOn, i < cur && styles.guideDone]}>
            <Text style={[styles.guideText, i === cur && { color: C.bg }]}>
              {i < cur ? '✓ ' : `${i + 1}. `}
              {x.label}
            </Text>
          </View>
        ))}
      </Row>
      <T variant="small" style={{ color: C.text, textAlign: 'center' }}>
        {steps[cur].tip}
      </T>
    </View>
  );
}

/** Défenseur et gardien du match : comptent dans les classements, jamais affichés aux joueurs. */
function PrivatePicks({ matchId, players }: { matchId: string; players: Player[] }) {
  const { data, reload } = useLoad(() => backend.get<MatchPrivate>('match_private', matchId), [matchId]);
  const save = async (field: 'defender_id' | 'keeper_id', playerId: string) => {
    try {
      const next = data?.[field] === playerId ? null : playerId;
      await backend.upsert('match_private', {
        id: matchId,
        defender_id: data?.defender_id ?? null,
        keeper_id: data?.keeper_id ?? null,
        [field]: next,
      });
      reload();
    } catch (e) {
      toast('Erreur', e instanceof Error ? e.message : String(e));
    }
  };
  return (
    <>
      <SectionTitle>Défenseur et gardien du match</SectionTitle>
      <Card style={{ gap: S.md }}>
        <Row>
          <Ionicons name="lock-closed" size={14} color={C.gold} />
          <T variant="small" style={{ color: C.gold, flex: 1 }}>
            Privé : compte dans les classements, jamais affiché aux joueurs.
          </T>
        </Row>
        {(
          [
            ['defender_id', 'Défenseur du match', 'shield-outline'],
            ['keeper_id', 'Gardien du match', 'hand-left-outline'],
          ] as const
        ).map(([field, label, icon]) => (
          <View key={field} style={{ gap: S.sm }}>
            <Row>
              <Ionicons name={icon} size={16} color={C.muted} />
              <T style={{ fontWeight: '700' }}>{label}</T>
            </Row>
            <View style={styles.wrap}>
              {players.map((p) => {
                const on = data?.[field] === p.id;
                return (
                  <Pressable
                    key={p.id}
                    onPress={() => save(field, p.id)}
                    style={[styles.chip, on && { borderColor: C.gold, backgroundColor: C.goldSoft }]}>
                    <Text style={{ color: on ? C.gold : C.text, fontWeight: on ? '800' : '500', fontSize: 13 }}>{p.name}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ))}
      </Card>
    </>
  );
}

type Mode = 'but' | 'jaune' | 'rouge';

/** L'heure qui avance (pour le chrono). */
function useNow(ms: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

/** Écran toujours allumé pendant le match. */
function useKeepAwakeWhen(on: boolean) {
  useEffect(() => {
    if (!on) return;
    activateKeepAwakeAsync('feuille-de-match').catch(() => {});
    return () => {
      deactivateKeepAwake('feuille-de-match').catch(() => {});
    };
  }, [on]);
}

function BoardButton({ label, icon, go, onPress }: { label: string; icon: IconName; go?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.bbtn, go && { backgroundColor: '#D0202E' }, pressed && { opacity: 0.7 }]}>
      <Ionicons name={icon} size={18} color="#fff" />
      <Text style={styles.bbtnText}>{label}</Text>
    </Pressable>
  );
}

function Stepper({ icon, onPress }: { icon: 'add' | 'remove'; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.stepper, pressed && { opacity: 0.6 }]}>
      <Ionicons name={icon} size={22} color={C.gold} />
    </Pressable>
  );
}

const NIGHT = '#0D0D0E';
const PAPER = '#F3EFE6';
const GOLD = '#D8B25A';

const styles = StyleSheet.create({
  guide: { gap: S.sm, padding: S.md, borderRadius: R.md, backgroundColor: C.card, borderWidth: 1, borderColor: C.border },
  guideStep: { flex: 1, paddingVertical: 6, borderRadius: 8, alignItems: 'center', backgroundColor: C.cardAlt },
  guideOn: { backgroundColor: C.gold },
  guideDone: { backgroundColor: C.goldSoft },
  guideText: { color: C.muted, fontWeight: '800', fontSize: 13 },
  lineup: { color: C.text, fontSize: 14, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 8, backgroundColor: C.card },
  motmGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: S.sm },
  motmTile: { width: '48.5%' },
  syncBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: S.sm,
    padding: S.sm,
    borderRadius: R.md,
    backgroundColor: 'rgba(255,255,255,0.05)',
    marginBottom: S.sm,
  },
  syncBarOff: { backgroundColor: 'rgba(255,179,71,0.12)', borderWidth: 1, borderColor: 'rgba(255,179,71,0.35)' },
  syncText: { color: C.text, fontSize: 12, flex: 1 },
  board: { backgroundColor: NIGHT, borderRadius: R.md, padding: S.lg, borderBottomWidth: 4, borderBottomColor: '#D0202E', gap: 6 },
  stage: { color: '#A39E93', fontWeight: '800', fontSize: 12, letterSpacing: 1.4 },
  livePill: {
    color: '#fff',
    backgroundColor: '#D0202E',
    fontWeight: '900',
    fontSize: 11,
    letterSpacing: 1,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 3,
    overflow: 'hidden',
  },
  donePill: {
    color: '#1B1405',
    backgroundColor: GOLD,
    fontWeight: '900',
    fontSize: 11,
    letterSpacing: 1,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 3,
    overflow: 'hidden',
  },
  waitPill: {
    color: '#A39E93',
    borderWidth: 1,
    borderColor: '#3A3A3E',
    fontWeight: '900',
    fontSize: 11,
    letterSpacing: 1,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 3,
  },
  teamRow: { flexDirection: 'row', alignItems: 'center', gap: S.sm, borderLeftWidth: 5, paddingLeft: S.md, paddingVertical: 2 },
  teamName: { flex: 1, color: PAPER, fontSize: 20, fontWeight: '900', textTransform: 'uppercase', letterSpacing: 0.3 },
  mini: { width: 28, height: 28, borderRadius: 14, borderWidth: 1, borderColor: '#3A3A3E', alignItems: 'center', justifyContent: 'center' },
  bigScore: { color: PAPER, fontSize: 46, fontWeight: '900', fontVariant: ['tabular-nums'], minWidth: 44, textAlign: 'right' },
  clock: { color: GOLD, fontSize: 48, fontWeight: '900', fontVariant: ['tabular-nums'] },
  clockOver: { color: '#FF4B55' },
  clockSub: { color: '#A39E93', fontSize: 13, fontWeight: '700', textAlign: 'right', flexShrink: 1 },
  durs: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'flex-end', flexShrink: 1 },
  dur: {
    minWidth: 42,
    height: 36,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: 'rgba(243,239,230,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  durOn: { backgroundColor: GOLD, borderColor: GOLD },
  durText: { color: PAPER, fontWeight: '800' },
  bbtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 50,
    borderRadius: 6,
    backgroundColor: 'rgba(243,239,230,0.12)',
  },
  bbtnText: { color: '#fff', fontWeight: '900', fontSize: 16 },
  modes: { flexDirection: 'row', gap: 6 },
  mode: {
    flex: 1,
    minHeight: 44,
    borderRadius: R.sm,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeOn: { backgroundColor: C.gold, borderColor: C.gold },
  modeJ: { backgroundColor: '#F2C230', borderColor: '#F2C230' },
  modeR: { backgroundColor: '#D0202E', borderColor: '#D0202E' },
  modeText: { color: C.text, fontWeight: '800', fontSize: 14 },
  teams: { flexDirection: 'row', gap: S.sm, alignItems: 'flex-start' },
  colTitle: { flex: 1, color: C.text, fontWeight: '900', fontSize: 14, textTransform: 'uppercase' },
  player: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 52,
    paddingHorizontal: S.sm,
    paddingVertical: 6,
    borderRadius: R.sm,
    borderWidth: 1.5,
    borderColor: C.border,
    borderLeftWidth: 5,
    backgroundColor: C.card,
  },
  playerName: { flex: 1, color: C.text, fontWeight: '700', fontSize: 14 },
  goalsBadge: {
    minWidth: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#D0202E',
    color: '#fff',
    fontWeight: '900',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 24,
    overflow: 'hidden',
  },
  card: { width: 11, height: 16, borderRadius: 2 },
  csc: {
    minHeight: 40,
    borderRadius: R.sm,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: C.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  event: { gap: S.sm, paddingVertical: S.sm },
  eventMin: { width: 34, color: C.muted, fontWeight: '800', fontVariant: ['tabular-nums'] },
  tab: { color: C.text, fontSize: 28, fontWeight: '900', minWidth: 34, textAlign: 'center' },
  score: { color: C.text, fontSize: 56, fontWeight: '900', fontVariant: ['tabular-nums'] },
  stepper: {
    width: 48,
    height: 44,
    borderRadius: R.sm,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.cardAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: R.pill,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: C.cardAlt,
  },
  pick: { borderWidth: 1, borderColor: C.border, borderRadius: R.sm, padding: S.md, backgroundColor: C.cardAlt },
});
