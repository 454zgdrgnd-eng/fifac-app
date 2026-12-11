import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ArticleCard } from '@/components/cards';
import { Card, Chips, DemoBanner, Empty, ErrorBox, Loading, Row, Screen, T } from '@/components/ui';
import { C, Fonts, R, S } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { fmtDate, getArticles } from '@/lib/api';
import { getCounts } from '@/lib/social';
import type { Article } from '@/lib/types';

type Section = 'journal' | 'fsf';

export default function Journal() {
  const { data, error, loading, refreshing, refresh } = useLoad(() => getArticles());
  const counts = useLoad(getCounts);
  const [section, setSection] = useState<Section>('journal');
  if (loading && !data) return <Loading />;

  const list = (data ?? []).filter((a) => (section === 'fsf' ? a.category === 'fsf' : a.category !== 'fsf'));
  const c = (id: string) => counts.data?.get(id) ?? { likes: 0, comments: 0 };

  return (
    <Screen topInset refreshing={refreshing} onRefresh={refresh}>
      <View style={styles.masthead}>
        <Text style={styles.title}>{section === 'fsf' ? 'Foot Sans Filtre' : 'Le Journal FIFAC'}</Text>
        <Text style={styles.sub}>{section === 'fsf' ? 'Les meilleurs moments des lives' : 'Communiqués · Unes · Satire'}</Text>
      </View>
      <Chips<Section>
        value={section}
        onChange={setSection}
        options={[
          { value: 'journal', label: 'Le Journal' },
          { value: 'fsf', label: '🎥 Foot Sans Filtre' },
        ]}
      />
      <DemoBanner />
      {error && <ErrorBox message={error} />}
      {!list.length && (
        <Empty
          icon={section === 'fsf' ? 'videocam-outline' : 'newspaper-outline'}
          title={section === 'fsf' ? 'Pas encore de vidéo' : "Aucune une pour l'instant"}
        />
      )}
      {section === 'journal'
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
