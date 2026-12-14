import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button, Card, Loading, Screen, T } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { confirm, toast, useAdminGuard } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { getMe } from '@/lib/api';
import { success } from '@/lib/haptics';
import { createTestCompetition, deleteTestCompetition, getTestCompetition } from '@/lib/test-competition';

/** Président : une compétition inventée de A à Z pour essayer le mode arbitre, puis l'effacer. */
export default function TestArbitre() {
  const ok = useAdminGuard();
  const me = useLoad(getMe);
  const { data: test, loading, reload } = useLoad(getTestCompetition);
  const [busy, setBusy] = useState<'create' | 'delete' | null>(null);
  if (!ok || loading) return <Loading />;

  const create = async () => {
    if (!me.data?.userId) return;
    setBusy('create');
    try {
      await createTestCompetition(me.data.userId);
      success();
      await reload();
      router.push('/arbitre');
    } catch (e) {
      toast('Erreur', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  const remove = () =>
    confirm('Effacer la Coupe Test ?', 'Les équipes, matchs, buts et votes saisis dessus partent avec.', async () => {
      setBusy('delete');
      try {
        await deleteTestCompetition();
        toast('Effacée', 'Plus aucune trace de la Coupe Test.');
        await reload();
      } finally {
        setBusy(null);
      }
    });

  return (
    <Screen>
      <Card gold style={{ gap: S.md }}>
        <T variant="h3" style={{ textAlign: 'center' }}>
          Coupe Test · Simulation
        </T>
        <T style={{ color: C.muted, textAlign: 'center' }}>
          Une compétition inventée : 4 équipes (Les Lions du 93, Atlético Banlieue, Real Mozzarella, Inter Mi-Temps), 20 joueurs, 6 matchs
          de poule et une finale. Tu es désigné arbitre.
        </T>
        <View style={{ gap: 4 }}>
          <T variant="small" style={{ color: C.muted }}>
            • Le 1er match est déjà terminé (exemple de feuille remplie).
          </T>
          <T variant="small" style={{ color: C.muted }}>
            • Le 2e est en direct : ajoute des buts, change le score, termine-le.
          </T>
          <T variant="small" style={{ color: C.muted }}>
            • Les autres sont à arbitrer de A à Z, finale comprise (avec le vote de l&apos;homme du match).
          </T>
        </View>
        <T variant="small" style={{ color: C.gold, textAlign: 'center' }}>
          Elle ne compte nulle part : ni stats, ni classements, ni palmarès, ni pronos.
        </T>
      </Card>

      {test ? (
        <>
          <Button title="Ouvrir l'espace arbitre" icon="flag" onPress={() => router.push('/arbitre')} />
          <Button title="Écran géant (télé)" icon="tv-outline" variant="ghost" onPress={() => router.push(`/ecran/${test.id}`)} />
          <Button title="Voir la compétition" icon="trophy-outline" variant="ghost" onPress={() => router.push(`/tournoi/${test.id}`)} />
          <Button title="Repartir de zéro" icon="refresh" variant="ghost" onPress={create} loading={busy === 'create'} disabled={!!busy} />
          <Button
            title="Effacer la Coupe Test"
            icon="trash-outline"
            variant="danger"
            onPress={remove}
            loading={busy === 'delete'}
            disabled={!!busy}
          />
        </>
      ) : (
        <Button title="Créer la Coupe Test" icon="sparkles" onPress={create} loading={busy === 'create'} />
      )}
    </Screen>
  );
}
