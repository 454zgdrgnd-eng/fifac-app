import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Card, Empty, Loading, Row, Screen, T } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { getActivity, isUnread, markAllRead, markRead, type Notif } from '@/lib/activite';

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
 * Les non lues sont en doré ; une notification passe en lue quand on l'ouvre (ou avec « Tout marquer comme lu »).
 */
export default function Activite() {
  const { data, refreshing, refresh, reload } = useLoad(getActivity);
  if (!data) return <Loading />;
  const unread = data.list.filter((n) => isUnread(n, data.read)).length;

  const open = async (n: Notif) => {
    await markRead(n.id); // seule celle-ci passe en lue
    reload();
    if (n.url) router.push(n.url as never);
  };

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start', gap: S.md }}>
        <T variant="small" style={{ color: C.muted, flex: 1 }}>
          Tout ce que l&apos;appli t&apos;a envoyé ces 30 derniers jours, même si tu l&apos;as effacé de ton téléphone.
        </T>
        {unread > 0 && (
          <Pressable
            hitSlop={8}
            onPress={async () => {
              await markAllRead();
              reload();
            }}>
            <T variant="small" style={{ color: C.gold, fontWeight: '800' }}>
              Tout marquer comme lu
            </T>
          </Pressable>
        )}
      </Row>
      {!data.list.length && <Empty icon="notifications-outline" title="Rien pour l’instant" text="Tes notifications s’afficheront ici." />}
      {data.list.map((n) => {
        const fresh = isUnread(n, data.read);
        return (
          <Card key={n.id} onPress={() => open(n)} style={[fresh && { borderColor: C.gold, backgroundColor: C.goldSoft }]}>
            <Row style={{ alignItems: 'flex-start', gap: S.md }}>
              <View style={[styles.dot, { backgroundColor: fresh ? C.gold : 'transparent' }]} />
              <View style={{ flex: 1, gap: 2 }}>
                <T style={{ fontWeight: fresh ? '800' : '600' }}>{n.title}</T>
                {!!n.body && <T style={{ color: C.muted }}>{n.body}</T>}
                <T variant="small" style={{ color: C.faint, marginTop: 2 }}>
                  {when(n.created_at)}
                  {n.user_id ? ' · pour toi' : ''}
                </T>
              </View>
              {!!n.url && <Ionicons name="chevron-forward" size={18} color={C.faint} />}
            </Row>
          </Card>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  dot: { width: 8, height: 8, borderRadius: 4, marginTop: 7 },
});
