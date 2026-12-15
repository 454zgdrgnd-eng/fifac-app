import { router } from 'expo-router';

import { TournamentCard } from '@/components/cards';
import { CompIcon } from '@/components/comp-icon';
import { FiveCard } from '@/components/five-card';
import { DemoBanner, Empty, ErrorBox, ListGroup, ListRow, Loading, Screen, SectionTitle, T } from '@/components/ui';
import { useLoad } from '@/hooks/use-load';
import { getPalmares, getTournaments } from '@/lib/api';
import { getNextFive } from '@/lib/fives';

export default function Tournois() {
  const { data, error, loading, refreshing, refresh } = useLoad(getTournaments);
  const five = useLoad(getNextFive, [], 30_000);
  const palmares = useLoad(getPalmares);
  if (loading && !data) return <Loading />;

  // Le plus proche en premier.
  const upcoming = (data?.filter((t) => t.status !== 'termine') ?? []).sort((a, b) => ((a.date ?? '9') < (b.date ?? '9') ? -1 : 1));

  return (
    <Screen
      topInset
      refreshing={refreshing}
      onRefresh={() => {
        refresh();
        five.reload();
        palmares.reload();
      }}>
      <T variant="h1">Saison</T>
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
      {/* Palmarès rangé par compétition : prochaines éditions en tête, puis les vainqueurs, du plus récent au plus ancien */}
      {!!palmares.data?.length && <SectionTitle>Palmarès</SectionTitle>}
      {palmares.data?.map((g) => (
        <ListGroup key={g.name} title={g.title ? g.name : `${g.name} (hors titres)`}>
          {g.editions.map(({ tournament: t, winner, upcoming }) => (
            <ListRow
              key={t.id}
              left={<CompIcon name={t.name} />}
              title={
                upcoming
                  ? ['Prochainement', t.edition].filter(Boolean).join(' · ')
                  : [t.edition, t.date ? String(new Date(t.date).getFullYear()) : null].filter(Boolean).join(' · ') || t.name
              }
              subtitle={
                upcoming
                  ? `📅 ${t.date ? new Date(t.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : 'Date à venir'}`
                  : winner
                    ? `🏆 ${winner}`
                    : null
              }
              onPress={() => router.push(`/tournoi/${t.id}`)}
            />
          ))}
        </ListGroup>
      ))}
    </Screen>
  );
}
