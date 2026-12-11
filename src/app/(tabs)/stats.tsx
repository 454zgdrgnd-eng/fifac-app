import { useState } from 'react';

import { AwardsView } from '@/components/tournament-views';
import { Chips, DemoBanner, Empty, ErrorBox, Loading, Screen, T } from '@/components/ui';
import { useLoad } from '@/hooks/use-load';
import { getTournamentBundle, getTournaments } from '@/lib/api';

export default function Stats() {
  const list = useLoad(getTournaments);
  const [picked, setTid] = useState<string | null>(null);
  // Par défaut : le dernier tournoi joué
  const tid = picked ?? (list.data?.find((t) => t.status !== 'a_venir') ?? list.data?.[0])?.id ?? null;

  const bundle = useLoad(() => (tid ? getTournamentBundle(tid) : Promise.resolve(null)), [tid]);

  if (list.loading && !list.data) return <Loading />;

  return (
    <Screen topInset refreshing={bundle.refreshing} onRefresh={bundle.refresh}>
      <T variant="h1">Stats</T>
      <DemoBanner />
      {list.error && <ErrorBox message={list.error} />}
      {!!list.data?.length && (
        <Chips value={tid} onChange={setTid} options={list.data.map((t) => ({ value: t.id, label: t.name }))} />
      )}
      {bundle.loading && !bundle.data ? null : bundle.data ? (
        <AwardsView b={bundle.data} />
      ) : (
        <Empty icon="stats-chart-outline" title="Pas encore de stats" />
      )}
    </Screen>
  );
}
