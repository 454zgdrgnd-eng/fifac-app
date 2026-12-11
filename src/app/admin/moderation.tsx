import { router } from 'expo-router';
import { View } from 'react-native';

import { Button, Card, Empty, Loading, Row, Screen, T } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { toast, useAdminGuard } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { backend } from '@/lib/backend';
import { dismissReports, getReports } from '@/lib/social';

/** Commentaires signalés : supprimer ou garder. */
export default function Moderation() {
  const ok = useAdminGuard();
  const { data, reload, refresh, refreshing } = useLoad(getReports);
  if (!ok || !data) return <Loading />;
  if (!data.length) return <Empty icon="shield-checkmark-outline" title="Aucun signalement" text="Tout est propre 👌" />;

  const run = async (fn: () => Promise<void>) => {
    try {
      await fn();
      reload();
    } catch (e) {
      toast('Erreur', String(e));
    }
  };

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      {data.map(({ comment: c, reports }) => (
        <Card key={c.id} style={{ gap: S.md }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T style={{ fontWeight: '800' }}>{c.pseudo}</T>
            <T variant="small" style={{ color: C.live }}>
              {reports} signalement{reports > 1 ? 's' : ''}
            </T>
          </Row>
          <T>« {c.body} »</T>
          <Row style={{ gap: S.sm }}>
            <View style={{ flex: 1 }}>
              <Button
                title="Supprimer"
                variant="danger"
                icon="trash-outline"
                onPress={() =>
                  run(async () => {
                    await backend.remove('article_comments', c.id);
                    await dismissReports(c.id);
                  })
                }
              />
            </View>
            <View style={{ flex: 1 }}>
              <Button title="Garder" variant="ghost" onPress={() => run(() => dismissReports(c.id))} />
            </View>
          </Row>
          <Button title="Voir l'article" variant="ghost" onPress={() => router.push(`/article/${c.article_id}`)} />
        </Card>
      ))}
    </Screen>
  );
}
