import { router } from 'expo-router';
import { View } from 'react-native';

import { PhotoImage } from '@/components/photo-ui';
import { VideoPlayer } from '@/components/video-player';
import { Button, Card, Empty, Loading, Row, Screen, SectionTitle, T } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { toast, useAdminGuard } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { backend } from '@/lib/backend';
import { deletePhoto, dismissPhotoReports, getPhotoReports } from '@/lib/photos';
import { dismissReports, getReports } from '@/lib/social';

/** Commentaires et photos signalés : supprimer ou garder. */
export default function Moderation() {
  const ok = useAdminGuard('staff');
  const comments = useLoad(getReports);
  const photos = useLoad(getPhotoReports);
  if (!ok || !comments.data || !photos.data) return <Loading />;
  if (!comments.data.length && !photos.data.length)
    return <Empty icon="shield-checkmark-outline" title="Aucun signalement" text="Tout est propre 👌" />;

  const run = async (fn: () => Promise<void>) => {
    try {
      await fn();
      comments.reload();
      photos.reload();
    } catch (e) {
      toast('Erreur', String(e));
    }
  };
  const count = (n: number) => `${n} signalement${n > 1 ? 's' : ''}`;

  return (
    <Screen
      refreshing={comments.refreshing}
      onRefresh={() => {
        comments.refresh();
        photos.refresh();
      }}>
      {!!photos.data.length && <SectionTitle>Photos</SectionTitle>}
      {photos.data.map(({ photo: p, reports }) => (
        <Card key={p.id} style={{ gap: S.md }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T style={{ fontWeight: '800' }}>{p.name}</T>
            <T variant="small" style={{ color: C.live }}>
              {count(reports)}
            </T>
          </Row>
          {p.media_type === 'video' ? (
            <VideoPlayer uri={p.image_url} ratio={p.video_ratio} poster={p.poster_url} maxHeight={360} />
          ) : (
            <PhotoImage url={p.image_url} />
          )}
          {!!p.caption && <T>« {p.caption} »</T>}
          <Row style={{ gap: S.sm }}>
            <View style={{ flex: 1 }}>
              <Button title="Supprimer" variant="danger" icon="trash-outline" onPress={() => run(() => deletePhoto(p.id))} />
            </View>
            <View style={{ flex: 1 }}>
              <Button title="Garder" variant="ghost" onPress={() => run(() => dismissPhotoReports(p.id))} />
            </View>
          </Row>
        </Card>
      ))}

      {!!comments.data.length && <SectionTitle>Commentaires</SectionTitle>}
      {comments.data.map(({ comment: c, reports }) => (
        <Card key={c.id} style={{ gap: S.md }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T style={{ fontWeight: '800' }}>{c.pseudo}</T>
            <T variant="small" style={{ color: C.live }}>
              {count(reports)}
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
