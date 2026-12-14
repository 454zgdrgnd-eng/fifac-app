import Constants from 'expo-constants';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { View } from 'react-native';

import { Avatar } from '@/components/avatar';

import { DemoBanner, ListGroup, ListRow, Logo, Screen, T } from '@/components/ui';
import { useLoad } from '@/hooks/use-load';
import { getMe } from '@/lib/api';
import { enablePush, pushStatus } from '@/lib/push';
import { toast } from '@/hooks/use-admin';
import { PRIVACY_URL, TWITCH_URL } from '@/config';
import { C, S } from '@/constants/theme';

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
  const profile = me.data?.profile;
  return (
    <Screen topInset>
      <T variant="h1">Plus</T>
      <DemoBanner />
      <ListGroup>
        <ListRow
          title={profile?.pseudo ?? (me.data?.userId ? 'Crée ton profil' : 'Se connecter')}
          value="Mon profil"
          onPress={() => router.push('/profil')}
          left={<Avatar name={profile?.pseudo ?? '?'} url={profile?.avatar_url} size={44} gold />}
        />
      </ListGroup>
      <ListGroup>
        <ListRow icon="people" title="Équipe de la semaine" onPress={() => router.push('/equipe-semaine')} />
        <ListRow icon="star" title="Joueurs du mois" onPress={() => router.push('/joueurs-du-mois')} />
        <ListRow icon="podium" title="Classements" onPress={() => router.push('/classements')} />
        <ListRow icon="star" title="Hall of Fame" onPress={() => router.push('/hall-of-fame')} />
        <ListRow icon="create" title="Inscriptions" onPress={() => router.push('/inscription')} />
      </ListGroup>
      <ListGroup>
        <ListRow
          icon={push.data === 'ok' ? 'notifications' : 'notifications-outline'}
          title="Notifications"
          value={push.data === 'ok' ? 'Activées' : 'Activer'}
          onPress={activate}
        />
        {!!TWITCH_URL && (
          <ListRow
            icon="logo-twitch"
            iconBg="rgba(145,70,255,0.18)"
            iconColor="#A970FF"
            title="Twitch"
            onPress={() => WebBrowser.openBrowserAsync(TWITCH_URL)}
          />
        )}
        {!!PRIVACY_URL && <ListRow icon="document-text" title="Confidentialité" onPress={() => WebBrowser.openBrowserAsync(PRIVACY_URL)} />}
      </ListGroup>
      {(me.data?.refTournaments.length || me.data?.isAdmin) && (
        <ListGroup>
          {(me.data?.refTournaments.length ?? 0) > 0 && (
            <ListRow
              icon="flag"
              iconBg={C.text}
              iconColor={C.bg}
              title="Espace arbitre"
              value={`${me.data!.refTournaments.length} compétition${me.data!.refTournaments.length > 1 ? 's' : ''}`}
              onPress={() => router.push('/arbitre')}
            />
          )}
          {me.data?.isAdmin && (
            <ListRow
              icon="shield-checkmark"
              iconBg={C.gold}
              iconColor={C.bg}
              title="Espace président"
              onPress={() => router.push('/admin')}
            />
          )}
        </ListGroup>
      )}
      <View style={{ alignItems: 'center', gap: S.sm, marginTop: S.lg }}>
        <Logo width={110} />
        <T variant="small" style={{ color: C.faint }}>
          v{Constants.expoConfig?.version ?? '1.0.0'}
        </T>
      </View>
    </Screen>
  );
}
