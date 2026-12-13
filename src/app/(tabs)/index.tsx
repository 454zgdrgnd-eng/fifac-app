import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { StyleSheet, Text, View } from 'react-native';

import { ArticleCard, MatchCard } from '@/components/cards';
import { FiveCard } from '@/components/five-card';
import { MonthlyCard } from '@/components/monthly-card';
import { WeeklyPitch } from '@/components/weekly-pitch';
import { Button, Card, DemoBanner, ErrorBox, Loading, Logo, Row, Screen, SectionTitle, T } from '@/components/ui';
import { TWITCH_URL } from '@/config';
import { C, S } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { daysUntil, fmtDate, getHome } from '@/lib/api';
import { getNextFive } from '@/lib/fives';
import { fmtChance, getSeason } from '@/lib/season';

export default function Home() {
  const { data, error, loading, refreshing, refresh } = useLoad(getHome, [], 30_000);
  const five = useLoad(getNextFive, [], 30_000);
  const season = useLoad(getSeason);

  if (loading && !data) return <Loading />;

  const next = data?.tournaments
    .filter((t) => t.status !== 'termine' && t.date)
    .sort((a, b) => (a.date! < b.date! ? -1 : 1))[0];
  const openReg = data?.tournaments.filter((t) => t.registrations_open) ?? [];
  const d = next ? daysUntil(next.date) : null;

  return (
    <Screen topInset refreshing={refreshing} onRefresh={refresh}>
      <View style={{ alignItems: 'center', gap: 6, paddingVertical: S.md }}>
        <Logo width={230} />
        <Text style={styles.tagline}>FOOT SANS FILTRE</Text>
      </View>
      <DemoBanner />
      {error && <ErrorBox message={error} />}

      {next && (
        <Card gold onPress={() => router.push(`/tournoi/${next.id}`)} style={{ padding: S.xl }}>
          <T variant="label" style={{ color: C.gold }}>
            Prochain rendez-vous
          </T>
          <T variant="h1">{next.name}</T>
          <T style={{ color: C.muted }}>
            {fmtDate(next.date)}
            {next.location ? ` · ${next.location}` : ''}
          </T>
          {d !== null && d > 0 && (
            <Row style={{ marginTop: S.sm, alignItems: 'baseline' }}>
              <Text style={styles.countdown}>J-{d}</Text>
              <T style={{ color: C.muted }}>avant le coup d&apos;envoi</T>
            </Row>
          )}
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

      {!!season.data?.ballonDor.length && (
        <>
          <SectionTitle action="Classements" onAction={() => router.push('/classements')}>
            Course au Ballon d&apos;Or
          </SectionTitle>
          <Card onPress={() => router.push('/classements')} style={{ gap: S.md }}>
            {season.data.ballonDor.slice(0, 3).map((p, i) => (
              <Row key={p.key} style={{ justifyContent: 'space-between' }}>
                <Row style={{ flex: 1 }}>
                  <Text style={[styles.podium, i === 0 && { color: C.gold }]}>{i + 1}</Text>
                  <T style={{ fontWeight: i === 0 ? '800' : '600' }} numberOfLines={1}>
                    {p.name}
                  </T>
                </Row>
                <T style={{ color: C.gold, fontWeight: '900' }}>{fmtChance(p.chance)}</T>
              </Row>
            ))}
            <T variant="small" style={{ color: C.muted }}>
              Chances de gagner à l&apos;instant T
            </T>
          </Card>
        </>
      )}

      {data?.weekly && (
        <>
          <SectionTitle action="Historique" onAction={() => router.push('/equipe-semaine')}>
            Équipe de la semaine
          </SectionTitle>
          <Card onPress={() => router.push('/equipe-semaine')} style={{ padding: S.sm, gap: S.sm }}>
            <Row style={{ justifyContent: 'space-between', paddingHorizontal: S.sm, paddingTop: S.xs }}>
              <T variant="h3">{data.weekly.title ?? 'Five'}</T>
              <T variant="small" style={{ color: C.muted }}>
                {fmtDate(data.weekly.date)}
              </T>
            </Row>
            <WeeklyPitch team={data.weekly} />
          </Card>
        </>
      )}

      {!!data?.monthly.length && (
        <>
          <SectionTitle action="Historique" onAction={() => router.push('/equipe-semaine')}>
            Joueur et gardien du mois
          </SectionTitle>
          <MonthlyCard awards={data.monthly} />
        </>
      )}

      {openReg.length > 0 && (
        <Card onPress={() => router.push('/inscription')}>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1, gap: 2 }}>
              <T variant="h3">Inscriptions ouvertes</T>
              <T variant="small" style={{ color: C.muted }}>
                {openReg.map((t) => t.name).join(' · ')}
              </T>
            </View>
            <Ionicons name="chevron-forward" size={20} color={C.gold} />
          </Row>
        </Card>
      )}

      {data?.article && (
        <>
          <SectionTitle action="Tout le journal" onAction={() => router.push('/journal')}>
            À la une
          </SectionTitle>
          <ArticleCard a={data.article} big />
        </>
      )}

      {!!data?.recent.length && (
        <>
          <SectionTitle action="Tournois" onAction={() => router.push('/tournois')}>
            Derniers résultats
          </SectionTitle>
          {data.recent.map((m) => (
            <MatchCard key={m.id} match={m} teams={data.teams} />
          ))}
        </>
      )}

      {!!TWITCH_URL && (
        <Button title="Regarder le live sur Twitch" icon="logo-twitch" variant="ghost" onPress={() => WebBrowser.openBrowserAsync(TWITCH_URL)} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  podium: { color: C.muted, width: 22, fontWeight: '900', fontSize: 16 },
  tagline: { color: C.gold, fontSize: 11, fontWeight: '700', letterSpacing: 3.5 },
  countdown: { color: C.gold, fontSize: 44, fontWeight: '900', letterSpacing: -1 },
});
