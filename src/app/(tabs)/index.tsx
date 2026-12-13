import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { ArticleCard, MatchCard } from '@/components/cards';
import { DraftFaceOff } from '@/components/draft-face-off';
import { FiveCard } from '@/components/five-card';
import { Laurel } from '@/components/laurel';
import { MonthlyCard } from '@/components/monthly-card';
import { Card, Carousel, DemoBanner, ErrorBox, Loading, Logo, Row, Screen, SectionTitle, T } from '@/components/ui';
import { C, R, S } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { daysUntil, fmtDate, getChampions, getHome, getNextDraft, type Champion } from '@/lib/api';
import { getNextFive } from '@/lib/fives';
import { tap } from '@/lib/haptics';
import type { WeeklyTeam } from '@/lib/types';

const TILE = 280;

export default function Home() {
  const { data, error, loading, refreshing, refresh } = useLoad(getHome, [], 30_000);
  const five = useLoad(getNextFive, [], 30_000);
  const champs = useLoad(() => getChampions(1, /coupe du monde/i));
  const draft = useLoad(getNextDraft, [], 60_000);

  if (loading && !data) return <Loading />;

  const next = data?.tournaments.filter((t) => t.status !== 'termine' && t.date).sort((a, b) => (a.date! < b.date! ? -1 : 1))[0];
  const d = next ? daysUntil(next.date) : null;
  const hasWeek = !!data?.weekly || !!data?.monthly.length;

  return (
    <Screen
      topInset
      refreshing={refreshing}
      onRefresh={() => {
        refresh();
        five.reload();
        champs.reload();
        draft.reload();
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

      {draft.data && draft.data.tournament.id === next?.id && (
        <DraftFaceOff teams={draft.data.teams} players={draft.data.players} tournamentId={draft.data.tournament.id} compact />
      )}

      {five.data && <FiveCard b={five.data} onChange={five.reload} compact />}

      {data?.article && (
        <>
          <SectionTitle action="Le Journal" onAction={() => router.push('/journal')}>
            À la une
          </SectionTitle>
          <ArticleCard a={data.article} big />
        </>
      )}

      {data && (
        <>
          <SectionTitle action="Tout voir" onAction={() => router.push('/equipe-semaine')}>
            Équipe de la semaine
          </SectionTitle>
          {!hasWeek && (
            <Card onPress={() => router.push('/equipe-semaine')} style={{ alignItems: 'center', paddingVertical: S.xl }}>
              <Ionicons name="people" size={28} color={C.gold} />
              <T style={{ color: C.muted }}>Publiée après le prochain five</T>
            </Card>
          )}
          {hasWeek && (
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
          )}
        </>
      )}

      {!!champs.data?.[0] && (
        <>
          <SectionTitle action="Tournois" onAction={() => router.push('/tournois')}>
            Dernier champion du monde
          </SectionTitle>
          <ChampionCard c={champs.data[0]} />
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

/** Vainqueur d'une compétition, dans une couronne de laurier. */
function ChampionCard({ c }: { c: Champion }) {
  return (
    <Card gold style={{ alignItems: 'center', gap: 2, paddingVertical: S.lg }} onPress={() => router.push(`/tournoi/${c.tournament.id}`)}>
      <Laurel size={200}>
        <Ionicons name="trophy" size={18} color={C.gold} />
        <Text style={styles.champ} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7}>
          {c.team}
        </Text>
      </Laurel>
      <Text style={styles.champT} numberOfLines={1}>
        {c.tournament.name}
      </Text>
      {!!c.tournament.edition && (
        <T variant="small" style={{ color: C.muted }}>
          {c.tournament.edition}
        </T>
      )}
    </Card>
  );
}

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
  champ: { color: C.text, fontSize: 20, fontWeight: '900', textAlign: 'center', marginTop: 4 },
  champT: { color: C.gold, fontSize: 13, fontWeight: '800', letterSpacing: 0.5, textTransform: 'uppercase' },
});
