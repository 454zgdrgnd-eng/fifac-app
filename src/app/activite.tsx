import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { Card, Empty, Loading, Row, Screen, T } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { getNotifications, lastSeen, markSeen, type Notif } from '@/lib/activite';

/** « Il y a 5 min », « Il y a 3 h », « Hier », « Lun. 28 déc. » */
function when(iso: string) {
  const min = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000);
  if (min < 1) return 'À l’instant';
  if (min < 60) return `Il y a ${min} min`;
  if (min < 24 * 60) return `Il y a ${Math.floor(min / 60)} h`;
  if (min < 48 * 60) return 'Hier';
  return new Date(iso).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
}

/**
 * Activité : toutes les notifications des 30 derniers jours, même effacées du téléphone.
 * Ce qui est arrivé depuis la dernière visite est surligné, puis compté comme vu.
 */
export default function Activite() {
  const { data, refreshing, refresh } = useLoad(async () => {
    const [list, seen] = await Promise.all([getNotifications(), lastSeen()]);
    return { list, seen };
  });
  // Une fois l'écran ouvert, tout est vu (la bulle de la cloche disparaît)
  const hasData = !!data;
  useEffect(() => {
    if (hasData) markSeen();
  }, [hasData]);

  if (!data) return <Loading />;
  const isNew = (n: Notif) => !data.seen || n.created_at > data.seen;

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <T variant="small" style={{ color: C.muted }}>
        Tout ce que l&apos;appli t&apos;a envoyé ces 30 derniers jours, même si tu l&apos;as effacé de ton téléphone.
      </T>
      {!data.list.length && <Empty icon="notifications-outline" title="Rien pour l’instant" text="Tes notifications s’afficheront ici." />}
      {data.list.map((n) => (
        <Card
          key={n.id}
          onPress={n.url ? () => router.push(n.url as never) : undefined}
          style={[isNew(n) && { borderColor: C.gold, backgroundColor: C.goldSoft }]}>
          <Row style={{ alignItems: 'flex-start', gap: S.md }}>
            <View style={[styles.dot, { backgroundColor: isNew(n) ? C.gold : 'transparent' }]} />
            <View style={{ flex: 1, gap: 2 }}>
              <T style={{ fontWeight: '800' }}>{n.title}</T>
              {!!n.body && <T style={{ color: C.muted }}>{n.body}</T>}
              <T variant="small" style={{ color: C.faint, marginTop: 2 }}>
                {when(n.created_at)}
                {n.user_id ? ' · pour toi' : ''}
              </T>
            </View>
            {!!n.url && <Ionicons name="chevron-forward" size={18} color={C.faint} />}
          </Row>
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  dot: { width: 8, height: 8, borderRadius: 4, marginTop: 7 },
});
