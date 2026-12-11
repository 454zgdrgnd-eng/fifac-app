import { Stack, useLocalSearchParams } from 'expo-router';

import { CareerView } from '@/components/career-view';
import { Empty, Loading, Screen } from '@/components/ui';
import { useLoad } from '@/hooks/use-load';
import { getCareers } from '@/lib/career';

export default function Joueur() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, loading } = useLoad(getCareers);
  if (loading && !data) return <Loading />;
  const c = data?.find((x) => x.profile.id === id);
  if (!c) return <Empty title="Joueur introuvable" />;
  return (
    <Screen>
      <Stack.Screen options={{ title: c.profile.pseudo }} />
      <CareerView c={c} />
    </Screen>
  );
}
