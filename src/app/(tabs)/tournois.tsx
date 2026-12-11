import { TournamentCard } from '@/components/cards';
import { DemoBanner, Empty, ErrorBox, Loading, Screen, SectionTitle, T } from '@/components/ui';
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
      {upcoming.length > 0 && <SectionTitle>À venir</SectionTitle>}
      {upcoming.map((t) => (
        <TournamentCard key={t.id} t={t} />
      ))}
      {past.length > 0 && <SectionTitle>Palmarès</SectionTitle>}
      {past.map((t) => (
        <TournamentCard key={t.id} t={t} />
      ))}
    </Screen>
  );
}
