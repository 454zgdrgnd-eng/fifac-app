import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Linking, Platform, StyleSheet, Switch, View } from 'react-native';

import { Button, Card, Loading, Row, Screen, SectionTitle, T, type IconName } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { toast } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { backend } from '@/lib/backend';
import { enablePush, pushStatus } from '@/lib/push';

/** Les types de notifications qu'on peut couper (les messages du Président arrivent toujours). */
const CATS: { key: string; icon: IconName; title: string; sub: string }[] = [
  { key: 'fives', icon: 'football', title: 'Fives', sub: 'Nouveau five, places libres, rappels, FIFAC League' },
  { key: 'competitions', icon: 'trophy', title: 'Compétitions', sub: 'Inscriptions, convocations, matchs en direct, résultats' },
  { key: 'jeux', icon: 'game-controller', title: 'Jeux et pronos', sub: 'Nouveaux pronos, rappels avant la fermeture, points gagnés' },
  { key: 'journal', icon: 'newspaper', title: 'Journal et temps forts', sub: 'Nouvelle une, nouvelle vidéo' },
  { key: 'social', icon: 'heart', title: 'Réactions', sub: "J'aime et commentaires sur tes photos" },
  { key: 'recompenses', icon: 'ribbon', title: 'Cartes et récompenses', sub: 'Équipe de la semaine, joueur du mois, nouvelles cartes' },
];

type Prefs = { id: string; muted: string[] };

export default function NotificationsScreen() {
  const status = useLoad(pushStatus);
  const prefs = useLoad(async () => {
    const me = await backend.userId();
    if (!me) return null;
    const row = await backend.get<Prefs>('notification_prefs', me).catch(() => null);
    return { me, muted: row?.muted ?? [] };
  });
  const [muted, setMuted] = useState<string[] | null>(null);
  if (!prefs.data || !status.data) return <Loading />;
  const current = muted ?? prefs.data.muted;
  const on = status.data === 'ok';

  const toggle = async (key: string, value: boolean) => {
    const next = value ? current.filter((k) => k !== key) : [...current, key];
    setMuted(next);
    try {
      await backend.upsert('notification_prefs', { id: prefs.data!.me, muted: next, updated_at: new Date().toISOString() });
    } catch (e) {
      setMuted(current);
      toast('Oups', e instanceof Error ? e.message : String(e));
    }
  };

  const activate = async () => {
    const r = await enablePush().catch(() => 'unavailable' as const);
    if (r === 'ok') toast('Notifications activées 🔔');
    else if (r === 'refused')
      // L'iPhone ne redemande pas : il faut passer par les réglages du téléphone
      Linking.openSettings().catch(() => toast('Notifications', 'Active-les dans Réglages › Notifications › FIFAC.'));
    else toast('Indisponible', 'Les notifications marchent sur iPhone et Android, pas dans le navigateur.');
    status.reload();
  };

  return (
    <Screen>
      {/* Le téléphone autorise-t-il les notifications ? */}
      <Card gold={!on} style={{ gap: S.sm }}>
        <Row style={{ gap: S.sm }}>
          <Ionicons name={on ? 'notifications' : 'notifications-off'} size={22} color={on ? C.green : C.gold} />
          <T style={{ fontWeight: '900', flex: 1 }}>{on ? 'Notifications activées' : 'Notifications désactivées'}</T>
        </Row>
        <T variant="small" style={{ color: C.muted }}>
          {on
            ? 'Ce téléphone reçoit les notifications de la FIFAC. Choisis ci-dessous ce que tu veux recevoir.'
            : Platform.OS === 'web'
              ? 'Les notifications marchent sur iPhone et Android.'
              : 'Tu risques de rater les fives, les pronos et les convocations.'}
        </T>
        {!on && Platform.OS !== 'web' && <Button title="Activer les notifications" icon="notifications" onPress={activate} />}
      </Card>

      <SectionTitle>Ce que je reçois</SectionTitle>
      <Card style={{ gap: 0, paddingVertical: S.xs }}>
        {CATS.map((c, i) => (
          <View key={c.key} style={[styles.row, i > 0 && styles.sep]}>
            <View style={styles.icon}>
              <Ionicons name={c.icon} size={16} color={C.gold} />
            </View>
            <View style={{ flex: 1 }}>
              <T style={{ fontWeight: '800' }}>{c.title}</T>
              <T variant="small" style={{ color: C.muted }}>
                {c.sub}
              </T>
            </View>
            <Switch
              value={!current.includes(c.key)}
              onValueChange={(v) => toggle(c.key, v)}
              trackColor={{ true: C.gold, false: C.border }}
              thumbColor="#fff"
              accessibilityLabel={c.title}
            />
          </View>
        ))}
      </Card>
      <Row style={{ gap: 6 }}>
        <Ionicons name="megaphone" size={14} color={C.faint} />
        <T variant="small" style={{ color: C.faint, flex: 1 }}>
          Les messages du Président arrivent toujours.
        </T>
      </Row>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingVertical: 12 },
  sep: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.border },
  icon: { width: 30, height: 30, borderRadius: 8, backgroundColor: C.goldSoft, alignItems: 'center', justifyContent: 'center' },
});
