import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';

import { ArticleSocialBlock } from '@/components/article-social';
import { Empty, Loading, Screen, T } from '@/components/ui';
import { C, Fonts, S } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { fmtDate, getArticle } from '@/lib/api';
import { CATEGORY_LABELS } from '@/lib/types';

export default function ArticleScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: a, loading } = useLoad(() => getArticle(id), [id]);
  if (loading && !a) return <Loading />;
  if (!a) return <Empty title="Article introuvable" />;

  return (
    <Screen>
      <View style={{ gap: S.md }}>
        <Text style={styles.kicker}>{CATEGORY_LABELS[a.category]}</Text>
        <Text style={styles.title}>{a.title}</Text>
        {a.subtitle && <Text style={styles.subtitle}>{a.subtitle}</Text>}
        <View style={styles.rule} />
        <T variant="small" style={{ color: C.muted }}>
          La rédaction FIFAC · {fmtDate(a.published_at)}
        </T>
      </View>
      {a.body.split(/\n\s*\n/).map((para, i) => (
        <T key={i} variant="serif">
          {para.trim()}
        </T>
      ))}
      <ArticleSocialBlock articleId={a.id} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  kicker: { color: C.gold, fontSize: 12, fontWeight: '800', letterSpacing: 1.6, textTransform: 'uppercase' },
  title: { color: C.text, fontFamily: Fonts.serif, fontSize: 32, lineHeight: 38, fontWeight: '700' },
  subtitle: { color: C.muted, fontFamily: Fonts.serif, fontSize: 18, lineHeight: 25, fontStyle: 'italic' },
  rule: { height: 2, width: 48, backgroundColor: C.gold },
});
