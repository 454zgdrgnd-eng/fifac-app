import { Stack, useLocalSearchParams } from 'expo-router';

import { CareerView } from '@/components/career-view';
import { Button, Empty, Loading, Screen } from '@/components/ui';
import { confirm, toast } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { getMe } from '@/lib/api';
import { getCareers } from '@/lib/career';
import { removeCardPhoto, setCardPhoto } from '@/lib/player-photo';

export default function Joueur() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, loading, reload } = useLoad(getCareers);
  const me = useLoad(getMe);
  if (loading && !data) return <Loading />;
  const c = data?.find((x) => x.profile.id === id);
  if (!c) return <Empty title="Joueur introuvable" />;
  // Seul le président change la photo des cartes joueurs.
  const canEdit = !!me.data?.isAdmin;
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
      {canEdit && !!c.photo && (
        <Button
          title="Retirer la photo de la carte"
          icon="trash-outline"
          variant="danger"
          onPress={() =>
            confirm('Retirer la photo ?', 'La carte reprend les initiales du joueur.', async () => {
              await removeCardPhoto(c.profile.id);
              reload();
            })
          }
        />
      )}
    </Screen>
  );
}
