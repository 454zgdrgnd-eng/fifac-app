import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { usePreventScreenCapture } from 'expo-screen-capture';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ArticleSocialBlock } from '@/components/article-social';
import { ArticleCard } from '@/components/cards';
import { PhotoPost, showMenu, type MenuOption } from '@/components/photo-ui';
import { Button, Card, DemoBanner, Empty, ErrorBox, Loading, Row, Screen, Segmented, T } from '@/components/ui';
import { C, Fonts, R, S } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { confirm, toast } from '@/hooks/use-admin';
import { backend } from '@/lib/backend';
import { fmtDate, getArticles, getMe } from '@/lib/api';
import { deletePhoto, getFeed, reportPhoto, togglePhotoLike, type PhotoView } from '@/lib/photos';
import { tap } from '@/lib/haptics';
import { callupHeadline, getRecentCallup } from '@/lib/callups';
import { getCounts, hideUser } from '@/lib/social';
import type { Article } from '@/lib/types';
import { VideoPlayer } from '@/components/video-player';

type Section = 'photos' | 'journal' | 'fsf';

export default function Journal() {
  const { data, error, loading, refreshing, refresh } = useLoad(() => getArticles());
  const counts = useLoad(getCounts);
  const feed = useLoad(getFeed);
  const me = useLoad(getMe);
  const callup = useLoad(getRecentCallup);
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
    if (mine || me.data?.isStaff)
      opts.push({
        label: p.media_type === 'video' ? 'Supprimer la vidéo' : 'Supprimer la photo',
        destructive: true,
        run: () => deletePhoto(p.id).then(feed.reload),
      });
    if (!mine) {
      opts.push({
        label: 'Signaler',
        destructive: true,
        run: () =>
          reportPhoto(p.id)
            .then(() => toast('Merci', 'La publication a été signalée à la FIFAC.'))
            .catch((e) => toast('Oups', e instanceof Error ? e.message : String(e))),
      });
      opts.push({ label: `Masquer les publications de ${p.name}`, run: () => hideUser(p.user_id).then(feed.reload) });
    }
    showMenu(p.name, opts);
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
        callup.reload();
      }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <T variant="h1">Actu</T>
        {section === 'fsf' && me.data?.isStaff && (
          // Temps forts : le Président et les admins publient
          <Pressable
            onPress={() => {
              tap();
              router.push('/admin/video');
            }}
            style={styles.add}
            accessibilityLabel="Publier un temps fort">
            <Ionicons name="add" size={24} color={C.bg} />
          </Pressable>
        )}
        {section === 'photos' && (
          <Pressable
            onPress={() => {
              tap();
              publish();
            }}
            style={styles.add}
            accessibilityLabel="Publier une photo ou une vidéo">
            <Ionicons name="add" size={24} color={C.bg} />
          </Pressable>
        )}
      </Row>
      <Segmented<Section>
        value={section}
        onChange={setSection}
        options={[
          { value: 'photos', label: 'Le fil' },
          { value: 'journal', label: 'Journal' },
          { value: 'fsf', label: 'Temps forts' },
        ]}
      />
      <DemoBanner />
      {/* Nouvelle convocation (Euro 2027…) : bandeau pendant 4 jours */}
      {!!callup.data && (
        <Pressable
          onPress={() => {
            tap();
            router.push(`/convocations/${callup.data!.tournament.id}`);
          }}
          style={styles.callup}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.callupTitle}>{callupHeadline(callup.data.callup, callup.data.tournament.name)}</Text>
            <Text style={styles.callupText}>
              {callup.data.callup.final
                ? 'Ils vont défendre l’honneur de la FIFAC. Découvre les élus 🔥'
                : 'Ton nom y est ? Vérifie maintenant 👀'}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={C.gold} />
        </Pressable>
      )}
      {section === 'fsf' && <NoScreenCapture />}
      {section === 'fsf' && (
        <T variant="small" style={{ color: C.muted, textAlign: 'center' }}>
          Les moments forts officiels de la FIFAC : matchs, lives, actions.
        </T>
      )}
      {error && <ErrorBox message={error} />}
      {section === 'photos' && (
        <>
          {feed.data?.map((p) => (
            <PhotoPost key={p.id} p={p} onLike={() => like(p)} onMenu={() => menu(p)} />
          ))}
          {feed.data && !feed.data.length && (
            <Empty icon="camera-outline" title="Pas encore de publication" text="Partage une photo ou une vidéo avec le +." />
          )}
        </>
      )}
      {section !== 'photos' && !list.length && (
        <Empty
          icon={section === 'fsf' ? 'videocam-outline' : 'newspaper-outline'}
          title={section === 'fsf' ? 'Pas encore de temps fort' : "Aucune une pour l'instant"}
        />
      )}
      {section === 'photos'
        ? null
        : section === 'journal'
          ? list.map((a, i) => <ArticleCard key={a.id} a={a} big={i === 0} counts={c(a.id)} />)
          : list.map((a) => <VideoPost key={a.id} a={a} admin={!!me.data?.isStaff} onDeleted={refresh} />)}
    </Screen>
  );
}

/** Un temps fort officiel : la phrase en grand, la vidéo à sa vraie taille, puis likes et commentaires sur place. */
function VideoPost({ a, admin, onDeleted }: { a: Article; admin: boolean; onDeleted: () => void }) {
  return (
    <Card style={{ gap: S.md }}>
      {admin && (
        // Président : retirer une vidéo (par exemple pour la republier)
        <Pressable
          hitSlop={10}
          style={styles.videoMenu}
          accessibilityLabel="Supprimer le temps fort"
          onPress={() =>
            confirm('Supprimer ce temps fort ?', 'Ses likes et commentaires partent avec.', async () => {
              await backend.remove('articles', a.id);
              onDeleted();
            })
          }>
          <Ionicons name="trash-outline" size={18} color={C.faint} />
        </Pressable>
      )}
      <Text style={styles.official}>OFFICIEL FIFAC</Text>
      <Text style={styles.phrase}>{a.title}</Text>
      {a.video_url ? (
        <VideoPlayer uri={a.video_url} ratio={a.video_ratio} poster={a.poster_url} />
      ) : a.link_url ? (
        <Button title="Voir le clip" icon="play-circle" onPress={() => WebBrowser.openBrowserAsync(a.link_url!)} />
      ) : null}
      {!!a.body && a.body !== a.title && <T style={{ color: C.muted }}>{a.body}</T>}
      <T variant="small" style={{ color: C.faint }}>
        {fmtDate(a.published_at)}
      </T>
      <ArticleSocialBlock articleId={a.id} collapsible />
    </Card>
  );
}

/** Vidéos protégées : tant que l'onglet est ouvert, une capture ou un enregistrement d'écran donne un écran noir. */
function NoScreenCapture() {
  usePreventScreenCapture('videos');
  return null;
}

const styles = StyleSheet.create({
  callup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: S.md,
    padding: S.lg,
    borderRadius: R.lg,
    borderWidth: 1,
    borderColor: C.gold,
    backgroundColor: C.goldCard,
  },
  callupTitle: { color: C.gold, fontSize: 16, fontWeight: '900', letterSpacing: 0.3 },
  callupText: { color: C.text, fontSize: 14 },
  videoMenu: { position: 'absolute', top: S.md, right: S.md, zIndex: 2 },
  official: {
    alignSelf: 'center',
    color: C.bg,
    backgroundColor: C.gold,
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.2,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: R.sm,
    overflow: 'hidden',
  },
  phrase: {
    color: C.text,
    fontFamily: Fonts.serif,
    fontSize: 22,
    lineHeight: 27,
    fontWeight: '700',
    textAlign: 'center',
    paddingHorizontal: S.lg,
  },
  add: { width: 38, height: 38, borderRadius: 19, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center' },
});
