import { router } from 'expo-router';

import { TournamentCard } from '@/components/cards';
import { FiveCard } from '@/components/five-card';
import { DemoBanner, Empty, ErrorBox, ListGroup, ListRow, Loading, Screen, SectionTitle, T } from '@/components/ui';
import { C } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { getTournaments } from '@/lib/api';
import { getNextFive } from '@/lib/fives';

export default function Tournois() {
  const { data, error, loading, refreshing, refresh } = useLoad(getTournaments);
  const five = useLoad(getNextFive, [], 30_000);
  if (loading && !data) return <Loading />;

  // Le plus proche en premier.
  const upcoming = (data?.filter((t) => t.status !== 'termine') ?? []).sort((a, b) => ((a.date ?? '9') < (b.date ?? '9') ? -1 : 1));
  const past = data?.filter((t) => t.status === 'termine') ?? [];

  return (
    <Screen
      topInset
      refreshing={refreshing}
      onRefresh={() => {
        refresh();
        five.reload();
      }}>
      <T variant="h1">Tournois</T>
      <DemoBanner />
      {error && <ErrorBox message={error} />}
      {five.data && (
        <>
          <SectionTitle>Le five de la semaine</SectionTitle>
          <FiveCard b={five.data} onChange={five.reload} compact />
        </>
      )}
      {!data?.length && <Empty title="Aucun tournoi pour l'instant" />}
      {upcoming.length > 0 && <SectionTitle>Compétitions</SectionTitle>}
      {upcoming.map((t) => (
        <TournamentCard key={t.id} t={t} />
      ))}
      {past.length > 0 && (
        <ListGroup title="Palmarès">
          {past.map((t) => (
            <ListRow
              key={t.id}
              icon="trophy"
              iconBg={/coupe du monde/i.test(t.name) ? C.gold : C.goldSoft}
              iconColor={/coupe du monde/i.test(t.name) ? C.bg : C.gold}
              title={[t.name, t.edition].filter(Boolean).join(' · ')}
              value={t.date ? String(new Date(t.date).getFullYear()) : null}
              onPress={() => router.push(`/tournoi/${t.id}`)}
            />
          ))}
        </ListGroup>
      )}
    </Screen>
  );
}
