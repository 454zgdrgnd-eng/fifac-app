import { Stack, useLocalSearchParams } from 'expo-router';

import { CareerView } from '@/components/career-view';
import { SupporterView } from '@/components/supporter-view';
import { MySeason } from '@/components/my-season';
import { Button, Empty, Loading, Screen } from '@/components/ui';
import { confirm, toast } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { getMe } from '@/lib/api';
import { findCareer, getCareersCached } from '@/lib/career';
import { removeCardPhoto, setCardPhoto } from '@/lib/player-photo';

export default function Joueur() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, loading, reload } = useLoad(getCareersCached);
  const me = useLoad(getMe);
  if (loading && !data) return <Loading />;
  // Lien vers un compte, ou vers un nom de l'historique (« n:nom ») : on retrouve aussi le compte relié à ce nom
  const c =
    data?.find((x) => x.profile.id === id) ??
    (data && id?.startsWith('n:') ? findCareer(data, { name: id.slice(2) }) : null) ??
    (data && id ? findCareer(data, { name: id, profile_id: id }) : null);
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
      <Stack.Screen options={{ title: c.cardName || c.profile.pseudo }} />
      {c.supporter ? <SupporterView c={c} /> : <CareerView c={c} onPhoto={canEdit ? changePhoto : undefined} />}
      {/* Sa saison : visible par le Président et les admins seulement */}
      {!!me.data?.isStaff && c.hasAccount && me.data.userId !== c.profile.id && <MySeason c={c} userId={c.profile.id} own={false} />}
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
