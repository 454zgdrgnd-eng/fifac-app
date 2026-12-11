import Ionicons from '@expo/vector-icons/Ionicons';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { StyleSheet, Text, View } from 'react-native';

import { Card, DemoBanner, Logo, Row, Screen, T, type IconName } from '@/components/ui';
import { useLoad } from '@/hooks/use-load';
import { getMe } from '@/lib/api';
import { enablePush, pushStatus } from '@/lib/push';
import { toast } from '@/hooks/use-admin';
import { PRIVACY_URL, SLOGAN, TWITCH_URL } from '@/config';
import { C, S } from '@/constants/theme';

function Item({ icon, title, sub, onPress }: { icon: IconName; title: string; sub?: string; onPress: () => void }) {
  return (
    <Card onPress={onPress}>
      <Row>
        <Ionicons name={icon} size={22} color={C.gold} />
        <View style={{ flex: 1 }}>
          <T variant="h3">{title}</T>
          {sub && (
            <T variant="small" style={{ color: C.muted }}>
              {sub}
            </T>
          )}
        </View>
        <Ionicons name="chevron-forward" size={18} color={C.faint} />
      </Row>
    </Card>
  );
}

export default function Plus() {
  const me = useLoad(getMe);
  const push = useLoad(pushStatus);
  const activate = async () => {
    const r = await enablePush().catch(() => 'unavailable' as const);
    if (r === 'ok') toast('Notifications activées 🔔', 'Tu seras prévenu des matchs en direct, des fives et des lives.');
    else if (r === 'refused') toast('Notifications refusées', 'Tu peux les activer dans Réglages > Notifications > FIFAC.');
    else toast('Indisponible', 'Les notifications marchent sur iPhone et Android, pas dans le navigateur.');
    push.reload();
  };
  return (
    <Screen topInset>
      <T variant="h1">Plus</T>
      <DemoBanner />
      <Card gold onPress={() => router.push('/profil')} style={{ padding: S.lg }}>
        <Row>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{(me.data?.profile?.pseudo ?? '?').slice(0, 2).toUpperCase()}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <T variant="h3">{me.data?.profile?.pseudo ?? (me.data?.userId ? 'Crée ton profil' : 'Se connecter')}</T>
            <T variant="small" style={{ color: C.muted }}>
              {me.data?.profile ? 'Mon profil, mes stats, Hall of Fame' : 'Stats, Hall of Fame, jeux, commentaires'}
            </T>
          </View>
          <Ionicons name="chevron-forward" size={18} color={C.gold} />
        </Row>
      </Card>
      <Item
        icon={push.data === 'ok' ? 'notifications' : 'notifications-outline'}
        title="Notifications"
        sub={push.data === 'ok' ? 'Activées' : 'Matchs en direct, fives, lives…'}
        onPress={activate}
      />
      <Item icon="people-outline" title="Équipe de la semaine" sub="Le 5 type de chaque five" onPress={() => router.push('/equipe-semaine')} />
      <Item icon="podium-outline" title="Classements de la saison" sub="Ballon d'Or, Soulier d'or, Main d'or" onPress={() => router.push('/classements')} />
      <Item icon="star-outline" title="Hall of Fame" sub="Les légendes de la FIFAC" onPress={() => router.push('/hall-of-fame')} />
      <Item icon="create-outline" title="Inscriptions" sub="Copa Karim, sélection Euro 2027…" onPress={() => router.push('/inscription')} />
      {!!TWITCH_URL && (
        <Item icon="logo-twitch" title="Chaîne Twitch" sub="Les lives de la FIFAC" onPress={() => WebBrowser.openBrowserAsync(TWITCH_URL)} />
      )}
      {me.data?.isAdmin && (
        <Item icon="shield-checkmark-outline" title="Espace président" sub="Scores, unes, joueurs" onPress={() => router.push('/admin')} />
      )}
      {!!PRIVACY_URL && (
        <Item icon="document-text-outline" title="Confidentialité" onPress={() => WebBrowser.openBrowserAsync(PRIVACY_URL)} />
      )}
      <View style={{ alignItems: 'center', gap: S.sm, marginTop: S.xl }}>
        <Logo width={150} />
        <T variant="small" style={{ color: C.muted }}>
          {SLOGAN} · v{Constants.expoConfig?.version ?? '1.0.0'}
        </T>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  avatar: { width: 46, height: 46, borderRadius: 23, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: C.bg, fontWeight: '900', fontSize: 16 },
});
