import { usePreventScreenCapture } from 'expo-screen-capture';
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';

import * as WebBrowser from 'expo-web-browser';

import { ArticleSocialBlock } from '@/components/article-social';
import { PdfReader } from '@/components/pdf-reader';
import { UnePages } from '@/components/une-pages';
import { VideoPlayer } from '@/components/video-player';
import { Button, Empty, Loading, Screen, T } from '@/components/ui';
import { C, Fonts, S } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { fmtDate, getArticle } from '@/lib/api';
import { pagesOf } from '@/lib/journal-pages';
import { CATEGORY_LABELS } from '@/lib/types';

export default function ArticleScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: a, loading } = useLoad(() => getArticle(id), [id]);
  if (loading && !a) return <Loading />;
  if (!a) return <Empty title="Article introuvable" />;
  const pages = pagesOf(a);

  return (
    <Screen>
      {a.category === 'fsf' && (
        <>
          {/* Vidéo protégée : une capture ou un enregistrement d'écran donne un écran noir */}
          <NoScreenCapture />
          <Text style={styles.phrase}>{a.title}</Text>
        </>
      )}
      {!!a.video_url && <VideoPlayer uri={a.video_url} ratio={a.video_ratio} />}
      {!!a.link_url && !a.video_url && (
        <Button title="Voir le clip" icon="play-circle" onPress={() => WebBrowser.openBrowserAsync(a.link_url!)} />
      )}
      <View style={{ gap: S.md }}>
        <Text style={styles.kicker}>{CATEGORY_LABELS[a.category]}</Text>
        {a.category !== 'fsf' && <Text style={styles.title}>{a.title}</Text>}
        {a.subtitle && !pages.length && <Text style={styles.subtitle}>{a.subtitle}</Text>}
        <View style={styles.rule} />
        <T variant="small" style={{ color: C.muted }}>
          {a.category === 'fsf' ? 'Foot Sans Filtre' : 'La rédaction FIFAC'} · {fmtDate(a.published_at)}
        </T>
      </View>
      {a.pdf_url ? (
        <PdfReader uri={a.pdf_url} />
      ) : pages.length ? (
        <UnePages pages={pages} />
      ) : (
        a.body
          .split(/\n\s*\n/)
          .filter((p) => p.trim())
          .map((para, i) => (
            <T key={i} variant="serif">
              {para.trim()}
            </T>
          ))
      )}
      <ArticleSocialBlock articleId={a.id} />
    </Screen>
  );
}

/** Empêche captures et enregistrements d'écran tant que la page de la vidéo est ouverte. */
function NoScreenCapture() {
  usePreventScreenCapture('video');
  return null;
}

const styles = StyleSheet.create({
  phrase: { color: C.text, fontFamily: Fonts.serif, fontSize: 26, lineHeight: 32, fontWeight: '700' },
  kicker: { color: C.gold, fontSize: 12, fontWeight: '800', letterSpacing: 1.6, textTransform: 'uppercase' },
  title: { color: C.text, fontFamily: Fonts.serif, fontSize: 32, lineHeight: 38, fontWeight: '700' },
  subtitle: { color: C.muted, fontFamily: Fonts.serif, fontSize: 18, lineHeight: 25, fontStyle: 'italic' },
  rule: { height: 2, width: 48, backgroundColor: C.gold },
});
