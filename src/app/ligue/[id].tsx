import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { LigueResultPoster } from '@/components/ligue-share';
import { Bib, LigueHeader, ligueStyles, MatchClock, PickerSheet, StandingsTable } from '@/components/ligue-parts';
import { Button, Card, DemoBanner, Empty, Loading, Pill, Row, Screen, SectionTitle, T } from '@/components/ui';
import { C, R, S } from '@/constants/theme';
import { confirm, toast } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { getMe } from '@/lib/api';
import { fmtFiveDate } from '@/lib/fives';
import {
  addGoal,
  endMatch,
  finishLeague,
  getLeague,
  removeGoal,
  reopenMatch,
  scoreOf,
  setMatchKeeper,
  startMatch,
  type LeagueBundle,
  type LeagueMatch,
} from '@/lib/ligue';

type Pick = { kind: 'goal' | 'keeper'; match: LeagueMatch; side: 'home' | 'away' } | null;

/** La soirée de FIFAC League d'un five officiel : en direct pour tout le monde, scores rentrés par le Président et les admins. */
export default function LigueScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, loading, reload, refresh, refreshing } = useLoad(() => getLeague(id), [id], 10_000);
  const me = useLoad(getMe);
  const [pick, setPick] = useState<Pick>(null);
  const [busy, setBusy] = useState(false);

  if (loading && !data) return <Loading />;
  if (!data) return <Empty title="Five introuvable" />;
  // Président, admins, et l'arbitre désigné pour ce five
  const staff = !!me.data?.isStaff || !!me.data?.refFives.includes(id);
  // Faire les équipes et lancer la soirée : le Président seulement
  const president = !!me.data?.isAdmin;
  const { b, league, matches } = data;
  const dateLabel = fmtFiveDate(b.five.date).split(' · ')[0];

  const run = async (fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try {
      await fn();
      await reload();
    } catch (e) {
      toast('Erreur', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  if (!league) {
    return (
      <Screen refreshing={refreshing} onRefresh={refresh}>
        <DemoBanner />
        <LigueHeader title={cap(dateLabel)} sub={`${b.confirmed.length} joueurs inscrits`} />
        <Empty
          icon="people-outline"
          title="Les équipes ne sont pas encore faites"
          text="Elles seront faites sur place, au début du five."
        />
        {president ? (
          <Button title="Faire les équipes" icon="shuffle" onPress={() => router.push({ pathname: '/admin/ligue/[id]', params: { id } })} />
        ) : (
          staff && <RefereeWait />
        )}
      </Screen>
    );
  }

  const live = matches.filter((m) => m.status === 'en_cours');
  const allDone = matches.length > 0 && matches.every((m) => m.status === 'fini');
  const nextUp = matches.filter((m) => m.status === 'a_venir');
  // Prochain match à lancer sur chaque terrain libre
  const ready = [1, 2]
    .slice(0, league.fields)
    .filter((f) => !live.some((m) => m.field === f))
    .map((f) => nextUp.find((m) => m.field === f || league.fields === 1))
    .filter((m, i, a): m is LeagueMatch => !!m && a.indexOf(m) === i);
  const winner = league.status === 'fini' ? data.standings[0] : null;

  const pickTeam = pick ? league.teams[pick.side === 'home' ? pick.match.home : pick.match.away] : null;

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <DemoBanner />
      <LigueHeader
        title={cap(dateLabel)}
        sub={`${league.teams.length} équipes · ${league.fields} terrain${league.fields > 1 ? 's' : ''} · matchs de ${league.minutes} min`}
        right={
          league.status === 'direct' ? (
            <Pill label="EN DIRECT" color={C.live} dot />
          ) : league.status === 'fini' ? (
            <Pill label="TERMINÉE" color={C.muted} />
          ) : (
            <Pill label="ÉQUIPES PRÊTES" color={C.gold} />
          )
        }
      />

      {winner && <LigueResultPoster data={data} />}

      {league.status === 'equipes' && (
        <>
          <T style={{ color: C.muted, textAlign: 'center' }}>Les équipes sont prêtes. Le programme démarre au coup d&apos;envoi.</T>
          {president ? (
            <Button
              title="Modifier les équipes / lancer"
              icon="create-outline"
              onPress={() => router.push({ pathname: '/admin/ligue/[id]', params: { id } })}
            />
          ) : (
            staff && <RefereeWait />
          )}
        </>
      )}

      {live.map((m) => (
        <LiveMatch
          key={m.id}
          m={m}
          data={data}
          staff={staff}
          onGoal={(side) => setPick({ kind: 'goal', match: m, side })}
          onKeeper={(side) => setPick({ kind: 'keeper', match: m, side })}
          onUndo={(gid) => confirm('Annuler ce but ?', '', () => run(() => removeGoal(gid)))}
          onEnd={() => run(() => endMatch(m.id))}
        />
      ))}

      {staff && league.status === 'direct' && ready.length > 0 && (
        <Card style={{ gap: S.sm }}>
          <T variant="label">Prochain match</T>
          {ready.map((m) => (
            <Row key={m.id} style={{ justifyContent: 'space-between' }}>
              <MatchLine m={m} data={data} />
              <Button
                title="Coup d'envoi"
                icon="play"
                variant="five"
                onPress={() => run(() => startMatch(m.id))}
                style={{ paddingHorizontal: S.md }}
              />
            </Row>
          ))}
        </Card>
      )}

      {staff && league.status === 'direct' && allDone && (
        <Button
          title="Clôturer la soirée"
          icon="flag"
          onPress={() => confirm('Clôturer la soirée ?', 'Le classement du soir devient définitif.', () => run(() => finishLeague(id)))}
        />
      )}
      {!!me.data?.isStaff && league.status === 'fini' && b.five.kind !== 'entrainement' && (
        <Button title="Noter les joueurs (sur 10)" icon="star-outline" onPress={() => router.push(`/admin/notes/${id}`)} />
      )}

      {league.status !== 'equipes' && (
        <>
          <SectionTitle>Classement du soir</SectionTitle>
          <Card>
            <StandingsTable rows={data.standings} teams={league.teams} />
          </Card>

          <SectionTitle>Programme</SectionTitle>
          <Card style={{ gap: 0, paddingVertical: S.xs }}>
            {matches.map((m, i) => (
              <Pressable
                key={m.id}
                disabled={!staff || m.status !== 'fini' || league.status === 'fini'}
                onLongPress={() => confirm('Rouvrir ce match ?', 'Pour corriger un score.', () => run(() => reopenMatch(m.id)))}
                style={[styles.progRow, i > 0 && styles.sep]}>
                <Text style={styles.n}>{m.n}</Text>
                <MatchLine m={m} data={data} />
                {league.fields > 1 && <Text style={styles.field}>T{m.field}</Text>}
              </Pressable>
            ))}
          </Card>

          {data.scorers.length > 0 && (
            <>
              <SectionTitle>Buteurs du soir</SectionTitle>
              <Card style={{ gap: S.sm }}>
                {data.scorers.slice(0, 10).map((s, i) => (
                  <Row key={s.s} style={{ justifyContent: 'space-between' }}>
                    <Row style={{ gap: 10, flex: 1 }}>
                      <Text style={[styles.n, i === 0 && { color: C.gold }]}>{i + 1}</Text>
                      <Bib color={league.teams[s.team]?.color ?? C.faint} size={10} />
                      <T style={{ fontWeight: '700' }}>{s.name}</T>
                    </Row>
                    <Text style={styles.goals}>{s.goals} ⚽</Text>
                  </Row>
                ))}
              </Card>
            </>
          )}
        </>
      )}

      <SectionTitle>Les équipes</SectionTitle>
      <View style={styles.teams}>
        {league.teams.map((t, i) => {
          // Mon équipe ressort : c'est elle qu'on cherche en arrivant depuis la notification
          const mine = !!me.data?.userId && t.players.some((p) => p.u === me.data?.userId);
          return (
            <View key={i} style={[styles.teamCard, { borderTopColor: t.color }, mine && styles.mineCard]}>
              {mine && (
                <View style={styles.mineBadgeWrap}>
                  <View style={styles.mineBadge}>
                    <Text style={styles.mineBadgeText}>TON ÉQUIPE</Text>
                  </View>
                </View>
              )}
              <Row style={{ gap: 8, marginBottom: 6 }}>
                <Bib color={t.color} />
                <T style={{ fontWeight: '900' }}>{t.name}</T>
              </Row>
              {t.players.map((p) => (
                <Row key={p.s} style={{ gap: 6, paddingVertical: 2 }}>
                  <T
                    variant="small"
                    style={[
                      { color: C.text, flex: 1 },
                      !!me.data?.userId && p.u === me.data.userId && { fontWeight: '900', color: C.gold },
                    ]}
                    numberOfLines={1}>
                    {p.n}
                  </T>
                  {t.keeper === p.s && <Text style={{ fontSize: 12 }}>🧤</Text>}
                </Row>
              ))}
              {!t.keeper && (
                <T variant="small" style={{ color: C.faint, marginTop: 4 }}>
                  Sans gardien fixe
                </T>
              )}
            </View>
          );
        })}
      </View>
      {staff && league.status === 'direct' && (
        <T variant="small" style={{ color: C.faint, textAlign: 'center' }}>
          Erreur sur un match terminé ? Appuie longtemps dessus dans le programme pour le rouvrir.
        </T>
      )}
      <View style={{ height: S.lg }} />

      <PickerSheet
        open={!!pick}
        title={pick?.kind === 'goal' ? `But des ${pickTeam?.name ?? ''}` : `Gardien des ${pickTeam?.name ?? ''}`}
        color={pickTeam?.color}
        players={pickTeam?.players ?? []}
        extra={
          pick?.kind === 'goal'
            ? { label: 'Contre son camp / on ne sait pas', icon: 'help-circle-outline' }
            : { label: 'Pas de gardien', icon: 'remove-circle-outline' }
        }
        onClose={() => setPick(null)}
        onPick={(p) => {
          const cur = pick;
          setPick(null);
          if (!cur) return;
          const team = cur.side === 'home' ? cur.match.home : cur.match.away;
          run(() => (cur.kind === 'goal' ? addGoal(cur.match, team, p) : setMatchKeeper(cur.match.id, cur.side, p?.s ?? null)));
        }}
      />
    </Screen>
  );
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function MatchLine({ m, data }: { m: LeagueMatch; data: LeagueBundle }) {
  const t = data.league!.teams;
  const sc = scoreOf(m, data.goals);
  const played = m.status !== 'a_venir';
  const hw = m.status === 'fini' && sc.home > sc.away;
  const aw = m.status === 'fini' && sc.away > sc.home;
  return (
    <Row style={{ flex: 1, gap: 8 }}>
      <Row style={{ flex: 1, justifyContent: 'flex-end', gap: 6 }}>
        <T style={{ fontWeight: hw ? '900' : '600', color: played && !hw && aw ? C.muted : C.text }}>{t[m.home]?.name}</T>
        <Bib color={t[m.home]?.color ?? C.faint} size={10} />
      </Row>
      <View style={[styles.scoreBox, m.status === 'en_cours' && { borderColor: C.live }]}>
        <Text style={[styles.scoreTxt, !played && { color: C.faint }]}>{played ? `${sc.home} - ${sc.away}` : 'vs'}</Text>
      </View>
      <Row style={{ flex: 1, gap: 6 }}>
        <Bib color={t[m.away]?.color ?? C.faint} size={10} />
        <T style={{ fontWeight: aw ? '900' : '600', color: played && !aw && hw ? C.muted : C.text }}>{t[m.away]?.name}</T>
      </Row>
    </Row>
  );
}

function LiveMatch({
  m,
  data,
  staff,
  onGoal,
  onKeeper,
  onUndo,
  onEnd,
}: {
  m: LeagueMatch;
  data: LeagueBundle;
  staff: boolean;
  onGoal: (side: 'home' | 'away') => void;
  onKeeper: (side: 'home' | 'away') => void;
  onUndo: (goalId: string) => void;
  onEnd: () => void;
}) {
  const league = data.league!;
  const sc = scoreOf(m, data.goals);
  const goals = data.goals.filter((g) => g.match_id === m.id);
  const side = (s: 'home' | 'away') => {
    const team = league.teams[s === 'home' ? m.home : m.away];
    const keeperS = s === 'home' ? m.home_keeper : m.away_keeper;
    const keeper = team?.players.find((p) => p.s === keeperS);
    return (
      <View style={{ flex: 1, alignItems: 'center', gap: 6 }}>
        <View style={[styles.bigBib, { backgroundColor: team?.color }]} />
        <Text style={ligueStyles.teamName}>{team?.name}</Text>
        <Pressable disabled={!staff} onPress={() => onKeeper(s)} hitSlop={6}>
          <T variant="small" style={{ color: keeper ? C.muted : C.faint }}>
            🧤 {keeper ? keeper.n : 'aucun'}
          </T>
        </Pressable>
        {staff && (
          <Pressable onPress={() => onGoal(s)} style={({ pressed }) => [styles.goalBtn, pressed && { opacity: 0.6 }]}>
            <Ionicons name="football" size={16} color={C.bg} />
            <Text style={styles.goalBtnTxt}>But</Text>
          </Pressable>
        )}
      </View>
    );
  };
  return (
    <Card gold style={{ gap: S.md }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Row style={{ gap: 6 }}>
          <View style={styles.liveDot} />
          <Text style={styles.liveTxt}>
            MATCH {m.n}
            {league.fields > 1 ? ` · TERRAIN ${m.field}` : ''}
          </Text>
        </Row>
        {!!m.started_at && <MatchClock startedAt={m.started_at} minutes={league.minutes} />}
      </Row>
      <Row style={{ alignItems: 'flex-start' }}>
        {side('home')}
        <Row style={{ gap: 4, paddingTop: 10 }}>
          <Text style={ligueStyles.score}>{sc.home}</Text>
          <Text style={[ligueStyles.score, { color: C.faint, minWidth: 12 }]}>-</Text>
          <Text style={ligueStyles.score}>{sc.away}</Text>
        </Row>
        {side('away')}
      </Row>
      {goals.length > 0 && (
        <View style={{ gap: 4 }}>
          {goals.map((g) => {
            const team = league.teams[g.team];
            const who = team?.players.find((p) => p.s === g.scorer)?.n ?? 'CSC / inconnu';
            const home = g.team === m.home;
            return (
              <Pressable key={g.id} disabled={!staff} onLongPress={() => onUndo(g.id)}>
                <Row style={{ justifyContent: home ? 'flex-start' : 'flex-end', gap: 6 }}>
                  {home && <Text>⚽</Text>}
                  <T variant="small" style={{ color: C.text }}>
                    {who}
                  </T>
                  {!home && <Text>⚽</Text>}
                </Row>
              </Pressable>
            );
          })}
        </View>
      )}
      {staff && (
        <>
          <Button title="Fin du match" icon="stop-circle-outline" variant="ghost" onPress={onEnd} />
          <T variant="small" style={{ color: C.faint, textAlign: 'center' }}>
            Appuie longtemps sur un but pour l&apos;annuler. Touche 🧤 pour changer de gardien.
          </T>
        </>
      )}
    </Card>
  );
}

/** Arbitre (ou admin) avant le lancement : c'est le Président qui fait les équipes et lance la soirée. */
function RefereeWait() {
  return (
    <Card style={{ gap: 6, alignItems: 'center' }}>
      <Ionicons name="hourglass-outline" size={22} color={C.gold} />
      <T style={{ fontWeight: '800', textAlign: 'center' }}>Le Président lance la soirée</T>
      <T variant="small" style={{ color: C.muted, textAlign: 'center' }}>
        Dès que c&apos;est lancé, le programme apparaît ici : tu choisis ton match, tu le démarres, tu notes les buts et tu le termines.
      </T>
    </Card>
  );
}

const styles = StyleSheet.create({
  progRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10 },
  sep: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.border },
  n: { color: C.faint, width: 18, fontWeight: '800', fontVariant: ['tabular-nums'] },
  field: { color: C.faint, fontSize: 11, fontWeight: '800', width: 20, textAlign: 'right' },
  scoreBox: {
    minWidth: 58,
    paddingVertical: 3,
    paddingHorizontal: 6,
    borderRadius: R.sm,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: 'center',
  },
  scoreTxt: { color: C.text, fontWeight: '900', fontVariant: ['tabular-nums'] },
  goals: { color: C.gold, fontWeight: '900' },
  teams: { flexDirection: 'row', flexWrap: 'wrap', columnGap: S.sm, rowGap: S.lg, paddingTop: S.sm },
  teamCard: {
    flexBasis: '47%',
    flexGrow: 1,
    backgroundColor: C.glass,
    borderRadius: R.md,
    borderWidth: 1,
    borderColor: C.border,
    borderTopWidth: 4,
    padding: S.md,
  },
  // Mon équipe : cadre doré, et l'étiquette posée au milieu du bord du haut
  mineCard: { borderColor: C.gold, borderWidth: 2, borderTopWidth: 4, backgroundColor: C.goldSoft },
  mineBadgeWrap: { position: 'absolute', top: -12, left: 0, right: 0, alignItems: 'center', pointerEvents: 'none' },
  mineBadge: { backgroundColor: C.gold, borderRadius: R.pill, paddingHorizontal: 10, paddingVertical: 3 },
  mineBadgeText: { color: C.bg, fontSize: 10, fontWeight: '900', letterSpacing: 1.2 },
  bigBib: { width: 34, height: 34, borderRadius: 17, borderWidth: 2, borderColor: '#fff3' },
  goalBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: C.gold,
    borderRadius: R.pill,
    paddingHorizontal: 16,
    paddingVertical: 8,
    marginTop: 4,
  },
  goalBtnTxt: { color: C.bg, fontWeight: '900' },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.live },
  liveTxt: { color: C.live, fontSize: 12, fontWeight: '900', letterSpacing: 1 },
});
