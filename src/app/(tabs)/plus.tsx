import Ionicons from '@expo/vector-icons/Ionicons';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { View } from 'react-native';

import { Card, DemoBanner, Logo, Row, Screen, T, type IconName } from '@/components/ui';
import { useLoad } from '@/hooks/use-load';
import { getMe } from '@/lib/api';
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
  return (
    <Screen topInset>
      <T variant="h1">Plus</T>
      <DemoBanner />
      <Item icon="people-outline" title="Équipe de la semaine" sub="Le 5 type de chaque five" onPress={() => router.push('/equipe-semaine')} />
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
