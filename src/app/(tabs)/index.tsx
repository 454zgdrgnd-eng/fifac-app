import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { MatchCard } from '@/components/cards';
import { FiveCard } from '@/components/five-card';
import { MonthlyCard } from '@/components/monthly-card';
import { Card, Carousel, DemoBanner, ErrorBox, Loading, Logo, Row, Screen, SectionTitle, T, TeamDot } from '@/components/ui';
import { C, R, S } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { daysUntil, fmtDate, getHome } from '@/lib/api';
import { getNextFive } from '@/lib/fives';
import { tap } from '@/lib/haptics';
import type { Match, Team, WeeklyTeam } from '@/lib/types';

const TILE = 280;

export default function Home() {
  const { data, error, loading, refreshing, refresh } = useLoad(getHome, [], 30_000);
  const five = useLoad(getNextFive, [], 30_000);

  if (loading && !data) return <Loading />;

  const next = data?.tournaments.filter((t) => t.status !== 'termine' && t.date).sort((a, b) => (a.date! < b.date! ? -1 : 1))[0];
  const openReg = data?.tournaments.filter((t) => t.registrations_open) ?? [];
  const d = next ? daysUntil(next.date) : null;
  const hasWeek = !!data?.weekly || !!data?.monthly.length;

  return (
    <Screen
      topInset
      refreshing={refreshing}
      onRefresh={() => {
        refresh();
        five.reload();
      }}>
      <Logo width={120} />
      <DemoBanner />
      {error && <ErrorBox message={error} />}

      {next && (
        <Card gold onPress={() => router.push(`/tournoi/${next.id}`)}>
          <Row style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
            <View style={{ flex: 1, gap: 2 }}>
              <T variant="label" style={{ color: C.gold }}>
                Prochain rendez-vous
              </T>
              <T variant="h2" numberOfLines={1}>
                {next.name}
              </T>
              <T variant="small" style={{ color: C.muted }}>
                {fmtDate(next.date)}
              </T>
            </View>
            {d !== null && d > 0 && <Text style={styles.countdown}>J-{d}</Text>}
          </Row>
        </Card>
      )}

      {!!data?.live.length && (
        <>
          <SectionTitle>
            <Text style={{ color: C.live }}>●</Text> En direct
          </SectionTitle>
          {data.live.map((m) => (
            <MatchCard key={m.id} match={m} teams={data.teams} />
          ))}
        </>
      )}

      {five.data && <FiveCard b={five.data} onChange={five.reload} compact />}

      {openReg.length > 0 && (
        <Pressable
          onPress={() => {
            tap();
            router.push('/inscription');
          }}
          style={({ pressed }) => [styles.reg, pressed && { opacity: 0.8 }]}>
          <Ionicons name="create" size={18} color={C.green} />
          <Text style={styles.regText} numberOfLines={1}>
            Inscriptions ouvertes · {openReg.map((t) => t.name).join(', ')}
          </Text>
          <Ionicons name="chevron-forward" size={16} color={C.faint} />
        </Pressable>
      )}

      {hasWeek && data && (
        <>
          <SectionTitle action="Tout voir" onAction={() => router.push('/equipe-semaine')}>
            Les meilleurs
          </SectionTitle>
          <Carousel itemWidth={TILE}>
            {data.weekly && <WeeklyMini team={data.weekly} />}
            {!!data.monthly.length && (
              <Pressable
                style={{ width: TILE }}
                onPress={() => {
                  tap();
                  router.push('/equipe-semaine');
                }}>
                <MonthlyCard awards={data.monthly} compact />
              </Pressable>
            )}
          </Carousel>
        </>
      )}

      {!!data?.recent.length && (
        <>
          <SectionTitle action="Tournois" onAction={() => router.push('/tournois')}>
            Résultats
          </SectionTitle>
          <Carousel itemWidth={200}>
            {data.recent.map((m) => (
              <ScoreTile key={m.id} match={m} teams={data.teams} />
            ))}
          </Carousel>
        </>
      )}
    </Screen>
  );
}

/** Équipe de la semaine en petit : 6 photos, l'homme du five en or. */
function WeeklyMini({ team }: { team: WeeklyTeam }) {
  const players = team.players.filter((p) => p?.name && p.name !== '—');
  return (
    <Card style={{ width: TILE, gap: S.md }} onPress={() => router.push('/equipe-semaine')}>
      <View>
        <T variant="h3">Équipe de la semaine</T>
        <T variant="small" style={{ color: C.muted }}>
          {[team.title, fmtDate(team.date)].filter(Boolean).join(' · ')}
        </T>
      </View>
      <View style={styles.grid}>
        {players.map((p, i) => {
          const star = team.star_index === team.players.indexOf(p);
          return (
            <View key={i} style={styles.cell}>
              <View>
                <Avatar name={p.name} url={p.photo_url} size={52} gold={star} />
                {star && (
                  <View style={styles.star}>
                    <Ionicons name="star" size={10} color={C.bg} />
                  </View>
                )}
              </View>
              <Text style={[styles.cellName, star && { color: C.gold }]} numberOfLines={1}>
                {p.name}
              </Text>
            </View>
          );
        })}
      </View>
    </Card>
  );
}

/** Score d'un match, en petite tuile. */
function ScoreTile({ match, teams }: { match: Match; teams: Team[] }) {
  const line = (id: string, score: number, win: boolean) => {
    const t = teams.find((x) => x.id === id);
    return (
      <Row style={{ justifyContent: 'space-between' }}>
        <Row style={{ flex: 1 }}>
          <TeamDot color={t?.color} />
          <Text style={[styles.team, !win && { color: C.muted, fontWeight: '500' }]} numberOfLines={1}>
            {t?.name ?? '?'}
          </Text>
        </Row>
        <Text style={[styles.score, !win && { color: C.muted }]}>{score}</Text>
      </Row>
    );
  };
  const homeWin = match.home_score > match.away_score || (match.home_score === match.away_score && penHome(match.penalties));
  return (
    <Card style={{ width: 200, gap: 6 }} onPress={() => router.push(`/match/${match.id}`)}>
      <T variant="small" style={{ color: C.muted }} numberOfLines={1}>
        {match.stage}
        {match.penalties ? ' · tab' : ''}
      </T>
      {line(match.home_team_id, match.home_score, homeWin)}
      {line(match.away_team_id, match.away_score, !homeWin)}
    </Card>
  );
}

const penHome = (p?: string | null) => {
  const m = p?.match(/(\d+)\s*[–-]\s*(\d+)/);
  return !!m && Number(m[1]) > Number(m[2]);
};

const styles = StyleSheet.create({
  countdown: { color: C.gold, fontSize: 34, fontWeight: '900', letterSpacing: -1 },
  reg: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: S.sm,
    backgroundColor: C.card,
    borderRadius: R.md,
    borderWidth: 1,
    borderColor: C.border,
    paddingHorizontal: S.md,
    paddingVertical: 12,
  },
  regText: { flex: 1, color: C.text, fontSize: 14, fontWeight: '600' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: S.md },
  cell: { width: '33.33%', alignItems: 'center', gap: 4 },
  cellName: { color: C.text, fontSize: 12, fontWeight: '700', maxWidth: 80 },
  star: {
    position: 'absolute',
    right: -2,
    top: -2,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: C.gold,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: C.bg,
  },
  team: { color: C.text, fontSize: 15, fontWeight: '800', flexShrink: 1 },
  score: { color: C.text, fontSize: 18, fontWeight: '900' },
});
