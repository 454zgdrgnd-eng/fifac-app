import Ionicons from '@expo/vector-icons/Ionicons';
import { LiveClock } from '@/components/live-clock';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { MatchStatusPill } from '@/components/cards';
import { Face } from '@/components/face';
import { PlayerHighlight } from '@/components/player-highlight';
import { Card, Empty, ErrorBox, Loading, Row, Screen, SectionTitle, T } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { fmtDate, getMatchBundle, isFinal } from '@/lib/api';
import { tap } from '@/lib/haptics';
import { normName } from '@/lib/names';
import type { Team } from '@/lib/types';

export default function MatchScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: b, error, loading, refreshing, refresh } = useLoad(() => getMatchBundle(id), [id], 5_000);
  if (loading && !b) return <Loading />;
  if (!b) return error ? <ErrorBox message={error} /> : <Empty title="Match introuvable" />;

  const { match: m, home, away, players, goals } = b;
  const played = m.status !== 'a_venir';
  const official = players.find((p) => p.id === m.motm_player_id);
  const final = isFinal(m.stage);
  // Buts et buts contre son camp, dans l'ordre (un CSC s'affiche du côté de l'équipe qui en profite)
  const timeline = [
    ...goals.map((g) => ({ id: g.id, player_id: g.player_id, team_id: g.team_id, minute: g.minute, own: false })),
    ...(m.own_goals ?? []).map((g, i) => ({ id: `csc${i}`, player_id: g.player_id, team_id: g.team_id, minute: g.minute, own: true })),
  ].sort((x, y) => (x.minute ?? 0) - (y.minute ?? 0));

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <Stack.Screen options={{ title: m.stage }} />

      <Card style={{ alignItems: 'center', paddingVertical: S.xl, gap: S.md }}>
        <MatchStatusPill match={m} />
        <LiveClock match={m} style={{ fontSize: 28 }} />
        <Row style={{ width: '100%', justifyContent: 'space-between' }}>
          <TeamBlock team={home} />
          <Text style={styles.bigScore}>{played ? `${m.home_score} - ${m.away_score}` : 'vs'}</Text>
          <TeamBlock team={away} />
        </Row>
        {!!m.penalties && <T style={{ color: C.gold, fontWeight: '800' }}>{m.penalties}</T>}
        <T variant="small" style={{ color: C.muted }}>
          {[b.tournament?.name, b.tournament?.edition].filter(Boolean).join(' · ')}
          {m.kickoff ? ` · ${fmtDate(m.kickoff, true)}` : ''}
        </T>
      </Card>

      {timeline.length > 0 && (
        <>
          <SectionTitle>Buteurs</SectionTitle>
          {/* Frise centrée : buts de l'équipe à domicile à gauche, minute au milieu, l'autre équipe à droite */}
          <Card style={{ gap: S.sm }}>
            {timeline.map((g) => {
              const p = players.find((x) => x.id === g.player_id);
              const isHome = g.team_id === m.home_team_id;
              const who = (
                <Pressable
                  onPress={() => p && openPlayer(p)}
                  style={[styles.scorer, { justifyContent: isHome ? 'flex-end' : 'flex-start' }]}>
                  {!isHome && <Face name={p?.name ?? '?'} id={p?.profile_id} size={28} />}
                  <T style={{ fontWeight: '700', flexShrink: 1, textAlign: isHome ? 'right' : 'left' }} numberOfLines={2}>
                    {p?.name ?? '?'}
                    {g.own ? ' (csc)' : ''}
                  </T>
                  {isHome && <Face name={p?.name ?? '?'} id={p?.profile_id} size={28} />}
                </Pressable>
              );
              return (
                <Row key={g.id} style={{ gap: S.sm }}>
                  {isHome ? who : <View style={{ flex: 1 }} />}
                  <View style={styles.minute}>
                    <Ionicons name="football" size={12} color={C.gold} />
                    <Text style={styles.minuteText}>{g.minute != null ? `${g.minute}'` : ''}</Text>
                  </View>
                  {!isHome ? who : <View style={{ flex: 1 }} />}
                </Row>
              );
            })}
          </Card>
        </>
      )}

      {official && (
        <PlayerHighlight
          label={final ? 'MVP de la finale' : 'Homme du match'}
          icon="star"
          name={official.name}
          id={official.profile_id}
          sub={final ? 'Voté par les organisateurs' : "Désigné par l'arbitre"}
          onPress={() => openPlayer(official)}
        />
      )}
    </Screen>
  );
}

function openPlayer(p: { name: string; profile_id?: string | null }) {
  tap();
  router.push({ pathname: '/joueur/[id]', params: { id: p.profile_id ?? `n:${normName(p.name)}` } });
}

function TeamBlock({ team }: { team: Team | null }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', gap: 8 }}>
      <View style={[styles.crest, { borderColor: team?.color ?? C.border }]}>
        <Text style={styles.crestText}>{team?.name.slice(0, 3).toUpperCase() ?? '?'}</Text>
      </View>
      <T variant="h3" numberOfLines={1}>
        {team?.name ?? '?'}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  scorer: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  minute: {
    width: 48,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 3,
    backgroundColor: C.cardAlt,
    borderRadius: 999,
    paddingVertical: 3,
  },
  minuteText: { color: C.muted, fontSize: 12, fontWeight: '800' },
  bigScore: { color: C.text, fontSize: 40, fontWeight: '900', fontVariant: ['tabular-nums'], paddingHorizontal: S.sm },
  crest: {
    width: 58,
    height: 58,
    borderRadius: 29,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.cardAlt,
  },
  crestText: { color: C.text, fontWeight: '900', fontSize: 15 },
});
