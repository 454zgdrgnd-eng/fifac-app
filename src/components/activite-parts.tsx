import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { C, S } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { getAbsence, unreadCount } from '@/lib/activite';
import { Card, Row, T } from './ui';

/** Cloche 🔔 avec la bulle rouge des notifications pas encore vues. */
export function Bell() {
  const { data, reload } = useLoad(unreadCount, [], 60_000);
  // En revenant de l'écran Activité, la bulle se met à jour
  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );
  const n = data ?? 0;
  return (
    <Pressable
      onPress={() => router.push('/activite')}
      hitSlop={10}
      accessibilityLabel={n ? `Activité, ${n} nouveauté${n > 1 ? 's' : ''}` : 'Activité'}
      style={styles.bell}>
      <Ionicons name={n ? 'notifications' : 'notifications-outline'} size={24} color={C.text} />
      {n > 0 && (
        <View style={styles.badge}>
          <Text style={styles.badgeTxt}>{n > 9 ? '9+' : n}</Text>
        </View>
      )}
    </Pressable>
  );
}

/** « Depuis ta dernière visite » : après plus de 20 h sans ouvrir l'appli. */
export function AbsenceCard() {
  const { data } = useLoad(getAbsence);
  const [closed, setClosed] = useState(false);
  if (!data || closed) return null;
  const parts: { label: string; go: () => void }[] = [];
  if (data.journal)
    parts.push({
      label: '📰 Une nouvelle une du Journal',
      go: () => router.push({ pathname: '/article/[id]', params: { id: data.journal!.id } }),
    });
  if (data.photos)
    parts.push({
      label: `📸 ${data.photos} nouvelle${data.photos > 1 ? 's' : ''} photo${data.photos > 1 ? 's' : ''}`,
      go: () => router.push('/(tabs)/journal'),
    });
  if (data.likes)
    parts.push({ label: `❤️ ${data.likes} like${data.likes > 1 ? 's' : ''} sur tes photos`, go: () => router.push('/activite') });
  if (data.comments)
    parts.push({
      label: `💬 ${data.comments} commentaire${data.comments > 1 ? 's' : ''} sur tes photos`,
      go: () => router.push('/activite'),
    });
  return (
    <Card style={{ borderColor: C.gold, gap: S.sm }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <T variant="label" style={{ color: C.gold }}>
          Depuis ta dernière visite
        </T>
        <Pressable onPress={() => setClosed(true)} hitSlop={10} accessibilityLabel="Fermer">
          <Ionicons name="close" size={18} color={C.muted} />
        </Pressable>
      </Row>
      {parts.map((p) => (
        <Pressable key={p.label} onPress={p.go} hitSlop={4}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T style={{ fontWeight: '700' }}>{p.label}</T>
            <Ionicons name="chevron-forward" size={16} color={C.faint} />
          </Row>
        </Pressable>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  bell: { padding: 6 },
  badge: {
    position: 'absolute',
    top: 0,
    right: 0,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    backgroundColor: C.live,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: C.bg,
  },
  badgeTxt: { color: '#fff', fontSize: 10, fontWeight: '900' },
});
