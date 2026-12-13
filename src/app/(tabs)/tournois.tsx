import { router } from 'expo-router';

import { TournamentCard } from '@/components/cards';
import { DemoBanner, Empty, ErrorBox, ListGroup, ListRow, Loading, Screen, T } from '@/components/ui';
import { C } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { getTournaments } from '@/lib/api';

export default function Tournois() {
  const { data, error, loading, refreshing, refresh } = useLoad(getTournaments);
  if (loading && !data) return <Loading />;

  const upcoming = data?.filter((t) => t.status !== 'termine') ?? [];
  const past = data?.filter((t) => t.status === 'termine') ?? [];

  return (
    <Screen topInset refreshing={refreshing} onRefresh={refresh}>
      <T variant="h1">Tournois</T>
      <DemoBanner />
      {error && <ErrorBox message={error} />}
      {!data?.length && <Empty title="Aucun tournoi pour l'instant" />}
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
