import { MonthlyBrowser } from '@/components/monthly-card';
import { DemoBanner, Loading, Screen } from '@/components/ui';
import { useLoad } from '@/hooks/use-load';
import { getMonthlyAwards } from '@/lib/player-photo';

/** Joueurs du mois, mois par mois (le mois en cours d'abord). */
export default function JoueursDuMois() {
  const { data, loading, refreshing, refresh } = useLoad(getMonthlyAwards);
  if (loading && !data) return <Loading />;
  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <DemoBanner />
      <MonthlyBrowser awards={data ?? []} />
    </Screen>
  );
}
