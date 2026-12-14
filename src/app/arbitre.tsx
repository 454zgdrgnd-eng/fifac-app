import { router } from 'expo-router';
import { View } from 'react-native';

import { MatchCard } from '@/components/cards';
import { Button, DemoBanner, Empty, Loading, Screen, SectionTitle, T } from '@/components/ui';
import { C } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { getMe, getTournamentBundle } from '@/lib/api';

/** Espace arbitre : les feuilles de match des compétitions où l'on est désigné. */
export default function Arbitre() {
  const { data, loading, refresh, refreshing } = useLoad(async () => {
    const me = await getMe();
    const bundles = await Promise.all(me.refTournaments.map((t) => getTournamentBundle(t)));
    return bundles.filter((b) => !!b);
  });
  if (loading && !data) return <Loading />;
  if (!data?.length) return <Empty icon="flag-outline" title="Aucune compétition à arbitrer" text="La FIFAC te désignera pour la prochaine." />;

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <DemoBanner />
      <T style={{ color: C.muted }}>Touche un match : coup d&apos;envoi, chrono, buts, cartons et homme du match. L&apos;écran géant s&apos;affiche en paysage, à recopier sur une télé.</T>
      {data.map((b) => (
        <View key={b.tournament.id} style={{ gap: 12 }}>
          <SectionTitle>{b.tournament.name}</SectionTitle>
          <Button title="Écran géant (télé)" icon="tv-outline" variant="ghost" onPress={() => router.push(`/ecran/${b.tournament.id}`)} />
          {b.matches.length ? (
            b.matches.map((m) => <MatchCard key={m.id} match={m} teams={b.teams} href={`/admin/match/${m.id}`} />)
          ) : (
            <T style={{ color: C.muted }}>Les matchs ne sont pas encore programmés.</T>
          )}
        </View>
      ))}
    </Screen>
  );
}
