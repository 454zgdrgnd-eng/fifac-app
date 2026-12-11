import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ArticleCard } from '@/components/cards';
import { PhotoPost, showMenu, type MenuOption } from '@/components/photo-ui';
import { Button, Card, Chips, DemoBanner, Empty, ErrorBox, Loading, Row, Screen, T } from '@/components/ui';
import { C, Fonts, R, S } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { toast } from '@/hooks/use-admin';
import { fmtDate, getArticles, getMe } from '@/lib/api';
import { deletePhoto, getFeed, reportPhoto, togglePhotoLike, type PhotoView } from '@/lib/photos';
import { getCounts, hideUser } from '@/lib/social';
import type { Article } from '@/lib/types';

type Section = 'photos' | 'journal' | 'fsf';

const TITLES: Record<Section, [string, string]> = {
  photos: ['Le Fil FIFAC', 'Vos photos · Événements · Fives'],
  journal: ['Le Journal FIFAC', 'Communiqués · Unes · Satire'],
  fsf: ['Foot Sans Filtre', 'Les meilleurs moments des lives'],
};

export default function Journal() {
  const { data, error, loading, refreshing, refresh } = useLoad(() => getArticles());
  const counts = useLoad(getCounts);
  const feed = useLoad(getFeed);
  const me = useLoad(getMe);
  const [section, setSection] = useState<Section>('photos');
  if (loading && !data) return <Loading />;

  const like = async (p: PhotoView) => {
    if (!me.data?.profile) return router.push('/profil');
    try {
      await togglePhotoLike(p.id);
      feed.reload();
    } catch (e) {
      toast('Oups', e instanceof Error ? e.message : String(e));
    }
  };
  const menu = (p: PhotoView) => {
    const mine = p.user_id === me.data?.userId;
    const opts: MenuOption[] = [];
    if (mine || me.data?.isAdmin)
      opts.push({ label: 'Supprimer la photo', destructive: true, run: () => deletePhoto(p.id).then(feed.reload) });
    if (!mine) {
      opts.push({
        label: 'Signaler',
        destructive: true,
        run: () =>
          reportPhoto(p.id)
            .then(() => toast('Merci', 'La photo a été signalée à la FIFAC.'))
            .catch((e) => toast('Oups', e instanceof Error ? e.message : String(e))),
      });
      opts.push({ label: `Masquer les publications de ${p.pseudo}`, run: () => hideUser(p.user_id).then(feed.reload) });
    }
    showMenu(p.pseudo, opts);
  };
  const publish = () => (me.data?.profile ? router.push('/photo/nouvelle') : router.push('/profil'));

  const list = (data ?? []).filter((a) => (section === 'fsf' ? a.category === 'fsf' : a.category !== 'fsf'));
  const c = (id: string) => counts.data?.get(id) ?? { likes: 0, comments: 0 };

  return (
    <Screen
      topInset
      refreshing={refreshing}
      onRefresh={() => {
        refresh();
        feed.reload();
      }}>
      <View style={styles.masthead}>
        <Text style={styles.title}>{TITLES[section][0]}</Text>
        <Text style={styles.sub}>{TITLES[section][1]}</Text>
      </View>
      <Chips<Section>
        value={section}
        onChange={setSection}
        options={[
          { value: 'photos', label: '📸 Photos' },
          { value: 'journal', label: 'Le Journal' },
          { value: 'fsf', label: '🎥 Foot Sans Filtre' },
        ]}
      />
      <DemoBanner />
      {error && <ErrorBox message={error} />}
      {section === 'photos' && (
        <>
          <Button title={me.data?.profile ? 'Publier une photo' : 'Connecte-toi pour publier'} icon="camera" onPress={publish} />
          {feed.data?.map((p) => <PhotoPost key={p.id} p={p} onLike={() => like(p)} onMenu={() => menu(p)} />)}
          {feed.data && !feed.data.length && (
            <Empty icon="camera-outline" title="Pas encore de photo" text="Un five, un tournoi, un but de légende : sois le premier à publier." />
          )}
        </>
      )}
      {section !== 'photos' && !list.length && (
        <Empty
          icon={section === 'fsf' ? 'videocam-outline' : 'newspaper-outline'}
          title={section === 'fsf' ? 'Pas encore de vidéo' : "Aucune une pour l'instant"}
        />
      )}
      {section === 'photos'
        ? null
        : section === 'journal'
        ? list.map((a, i) => <ArticleCard key={a.id} a={a} big={i === 0} counts={c(a.id)} />)
        : list.map((a) => <VideoCard key={a.id} a={a} counts={c(a.id)} />)}
    </Screen>
  );
}

function VideoCard({ a, counts }: { a: Article; counts: { likes: number; comments: number } }) {
  return (
    <Card onPress={() => router.push(`/article/${a.id}`)} style={{ padding: 0, overflow: 'hidden', gap: 0 }}>
      <View style={styles.thumb}>
        <View style={styles.play}>
          <Ionicons name="play" size={28} color={C.bg} style={{ marginLeft: 3 }} />
        </View>
        <Text style={styles.badge}>{a.video_url ? 'VIDÉO' : 'CLIP'}</Text>
      </View>
      <View style={{ padding: S.lg, gap: 6 }}>
        <T variant="h3">{a.title}</T>
        <Row style={{ justifyContent: 'space-between' }}>
          <T variant="small" style={{ color: C.muted }}>
            {fmtDate(a.published_at)}
          </T>
          <Row style={{ gap: S.lg }}>
            <Row style={{ gap: 4 }}>
              <Ionicons name="heart-outline" size={15} color={C.muted} />
              <T variant="small" style={{ color: C.muted }}>
                {counts.likes}
              </T>
            </Row>
            <Row style={{ gap: 4 }}>
              <Ionicons name="chatbubble-outline" size={14} color={C.muted} />
              <T variant="small" style={{ color: C.muted }}>
                {counts.comments}
              </T>
            </Row>
          </Row>
        </Row>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  masthead: { alignItems: 'center', borderTopWidth: 3, borderBottomWidth: 1, borderColor: C.gold, paddingVertical: 12, gap: 4 },
  title: { color: C.text, fontFamily: Fonts.serif, fontSize: 30, fontWeight: '700' },
  sub: { color: C.gold, fontSize: 11, letterSpacing: 2, textTransform: 'uppercase', fontWeight: '700' },
  thumb: { aspectRatio: 16 / 9, backgroundColor: '#050505', alignItems: 'center', justifyContent: 'center' },
  play: { width: 60, height: 60, borderRadius: 30, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center' },
  badge: {
    position: 'absolute',
    top: S.md,
    left: S.md,
    color: C.bg,
    backgroundColor: C.gold,
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: R.sm,
    overflow: 'hidden',
  },
});
