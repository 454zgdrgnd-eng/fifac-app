import { Stack, useLocalSearchParams } from 'expo-router';

import { CareerView } from '@/components/career-view';
import { Empty, Loading, Screen } from '@/components/ui';
import { toast } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { getMe } from '@/lib/api';
import { getCareers } from '@/lib/career';
import { setCardPhoto } from '@/lib/player-photo';

export default function Joueur() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, loading, reload } = useLoad(getCareers);
  const me = useLoad(getMe);
  if (loading && !data) return <Loading />;
  const c = data?.find((x) => x.profile.id === id);
  if (!c) return <Empty title="Joueur introuvable" />;
  // Le président peut mettre une photo sur la carte de n'importe quel joueur ; chacun peut changer la sienne.
  const canEdit = !!me.data?.isAdmin || me.data?.userId === c.profile.id;
  const changePhoto = async () => {
    try {
      if (await setCardPhoto(c.profile.id)) reload();
    } catch (e) {
      toast('Photo', e instanceof Error ? e.message : String(e));
    }
  };
  return (
    <Screen>
      <Stack.Screen options={{ title: c.profile.pseudo }} />
      <CareerView c={c} onPhoto={canEdit ? changePhoto : undefined} />
    </Screen>
  );
}
