import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Face } from '@/components/face';
import { Card, Empty, Loading, Screen } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { getArticleLikers } from '@/lib/social';

/** Les personnes qui ont aimé un article du Journal, la plus récente d'abord. */
export default function ArticleLikes() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data } = useLoad(() => getArticleLikers(id), [id]);
  if (!data) return <Loading />;
  return (
    <Screen>
      {!data.length ? (
        <Empty icon="heart-outline" title="Pas encore de j'aime" />
      ) : (
        <Card style={{ gap: 2, paddingVertical: S.sm }}>
          {data.map((u) => (
            <Pressable key={u.id} style={styles.row} onPress={() => router.push({ pathname: '/joueur/[id]', params: { id: u.id } })}>
              <Face name={u.name} id={u.id} size={44} />
              <View style={{ flex: 1 }}>
                <Text style={styles.name} numberOfLines={1}>
                  {u.name}
                </Text>
                {u.name !== u.pseudo && (
                  <Text style={styles.nick} numberOfLines={1}>
                    {u.pseudo}
                  </Text>
                )}
              </View>
            </Pressable>
          ))}
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingVertical: 8 },
  name: { color: C.text, fontSize: 15, fontWeight: '700' },
  nick: { color: C.muted, fontSize: 13 },
});
