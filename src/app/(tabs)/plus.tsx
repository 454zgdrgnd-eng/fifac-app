import Constants from 'expo-constants';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Linking, View } from 'react-native';

import { Avatar } from '@/components/avatar';

import { DemoBanner, ListGroup, ListRow, Logo, Screen, T } from '@/components/ui';
import { useLoad } from '@/hooks/use-load';
import { getMe } from '@/lib/api';
import { enablePush, pushStatus } from '@/lib/push';
import { confirm, toast } from '@/hooks/use-admin';
import { backend } from '@/lib/backend';
import { sessionChanged } from '@/lib/session';
import { DONATION_URL, PRIVACY_URL, TWITCH_URL } from '@/config';
import { C, S } from '@/constants/theme';
import { useMemberRole } from '@/components/member-name';

export default function Plus() {
  const me = useLoad(getMe);
  const push = useLoad(pushStatus);
  const activate = async () => {
    const r = await enablePush().catch(() => 'unavailable' as const);
    if (r === 'ok') toast('Notifications activées 🔔', 'Tu seras prévenu des convocations, des fives, des résultats et des lives.');
    else if (r === 'refused') toast('Notifications refusées', 'Tu peux les activer dans Réglages > Notifications > FIFAC.');
    else toast('Indisponible', 'Les notifications marchent sur iPhone et Android, pas dans le navigateur.');
    push.reload();
  };
  const profile = me.data?.profile;
  // Prénom et nom en grand, le pseudo du compte à côté
  const id = me.data?.identity;
  // Président en or avec 👑, admins en argent avec 🪖 (comme partout dans l'appli)
  const role = useMemberRole(me.data?.userId);
  const realName = id ? `${id.first_name} ${id.last_name}`.trim() : '';
  return (
    <Screen topInset>
      <T variant="h1">Plus</T>
      <DemoBanner />
      <ListGroup>
        <ListRow
          title={`${realName || profile?.pseudo || (me.data?.userId ? 'Crée ton profil' : 'Se connecter')}${role === 'president' ? ' 👑' : role === 'admin' ? ' 🪖' : ''}`}
          value={realName && profile?.pseudo && profile.pseudo !== realName ? profile.pseudo : 'Mon profil'}
          color={role === 'president' ? C.gold : role === 'admin' ? C.silver : undefined}
          onPress={() => router.push('/profil')}
          left={<Avatar name={realName || profile?.pseudo || '?'} url={profile?.avatar_url} size={44} gold />}
        />
      </ListGroup>
      <ListGroup>
        <ListRow icon="albums" title="Collection FIFAC" value="toutes les cartes" onPress={() => router.push('/collection')} />
        <ListRow icon="star" title="Hall of Fame" onPress={() => router.push('/hall-of-fame')} />
        <ListRow icon="create" title="Inscriptions" onPress={() => router.push('/inscription')} />
      </ListGroup>
      <ListGroup>
        <ListRow
          icon={push.data === 'ok' ? 'notifications' : 'notifications-outline'}
          title="Notifications"
          value={push.data === 'ok' ? 'Réglages' : 'Activer'}
          onPress={() => (push.data === 'ok' || push.data === 'unavailable' ? router.push('/notifications') : activate())}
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
        {!!DONATION_URL && (
          <ListRow
            icon="heart"
            iconBg="rgba(255,90,120,0.16)"
            iconColor="#FF5A78"
            title="Soutenir la FIFAC"
            // Don fait en dehors de l'appli, dans Safari (règle de l'App Store pour les dons)
            onPress={() => Linking.openURL(DONATION_URL)}
          />
        )}
        <ListRow icon="shield-checkmark" title="Règles de la communauté" onPress={() => router.push('/regles')} />
        <ListRow
          icon="document-text"
          title="Confidentialité"
          onPress={() => (PRIVACY_URL ? WebBrowser.openBrowserAsync(PRIVACY_URL) : router.push('/confidentialite'))}
        />
      </ListGroup>
      {(me.data?.refTournaments.length || me.data?.refFives.length || me.data?.isStaff) && (
        <ListGroup>
          {(me.data?.refTournaments.length ?? 0) + (me.data?.refFives.length ?? 0) > 0 && (
            <ListRow
              icon="flag"
              iconBg={C.text}
              iconColor={C.bg}
              title="Espace arbitre"
              value={[
                me.data!.refFives.length ? `${me.data!.refFives.length} five${me.data!.refFives.length > 1 ? 's' : ''}` : '',
                me.data!.refTournaments.length
                  ? `${me.data!.refTournaments.length} compétition${me.data!.refTournaments.length > 1 ? 's' : ''}`
                  : '',
              ]
                .filter(Boolean)
                .join(' · ')}
              onPress={() => router.push('/arbitre')}
            />
          )}
          {me.data?.isStaff && (
            <ListRow
              icon="shield-checkmark"
              iconBg={me.data.isAdmin ? C.gold : C.silver}
              iconColor={C.bg}
              title={me.data.isAdmin ? 'Espace président' : 'Espace admin 🪖'}
              onPress={() => router.push('/admin')}
            />
          )}
        </ListGroup>
      )}
      {!!me.data?.userId && (
        <ListGroup>
          <ListRow
            icon="log-out-outline"
            iconColor={C.live}
            iconBg="rgba(229,72,77,0.14)"
            title="Se déconnecter"
            danger
            onPress={() =>
              confirm('Se déconnecter ?', 'Tu pourras te reconnecter à tout moment.', async () => {
                await backend.signOut();
                me.reload();
                sessionChanged();
              })
            }
          />
        </ListGroup>
      )}
      <View style={{ alignItems: 'center', gap: S.sm, marginTop: S.lg }}>
        <Logo width={110} />
        <T variant="small" style={{ color: C.faint }}>
          Association loi 1901 · v{Constants.expoConfig?.version ?? '1.0.0'}
        </T>
      </View>
    </Screen>
  );
}
