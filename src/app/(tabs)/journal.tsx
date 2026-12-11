import { StyleSheet, Text, View } from 'react-native';

import { ArticleCard } from '@/components/cards';
import { DemoBanner, Empty, ErrorBox, Loading, Screen } from '@/components/ui';
import { C, Fonts } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { getArticles } from '@/lib/api';
import { getCounts } from '@/lib/social';

export default function Journal() {
  const { data, error, loading, refreshing, refresh } = useLoad(() => getArticles());
  const counts = useLoad(getCounts);
  if (loading && !data) return <Loading />;

  return (
    <Screen topInset refreshing={refreshing} onRefresh={refresh}>
      <View style={styles.masthead}>
        <Text style={styles.title}>Le Journal FIFAC</Text>
        <Text style={styles.sub}>Communiqués · Unes · Satire</Text>
      </View>
      <DemoBanner />
      {error && <ErrorBox message={error} />}
      {!data?.length && <Empty icon="newspaper-outline" title="Aucune une pour l'instant" />}
      {data?.map((a, i) => (
        <ArticleCard key={a.id} a={a} big={i === 0} counts={counts.data?.get(a.id) ?? { likes: 0, comments: 0 }} />
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  masthead: { alignItems: 'center', borderTopWidth: 3, borderBottomWidth: 1, borderColor: C.gold, paddingVertical: 12, gap: 4 },
  title: { color: C.text, fontFamily: Fonts.serif, fontSize: 30, fontWeight: '700' },
  sub: { color: C.gold, fontSize: 11, letterSpacing: 2, textTransform: 'uppercase', fontWeight: '700' },
});
