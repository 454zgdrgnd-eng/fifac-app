import Ionicons from '@expo/vector-icons/Ionicons';
import { router, type Href } from 'expo-router';
import { View } from 'react-native';

import { Button, DemoBanner, ListGroup, ListRow, Loading, Screen, T } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { confirm, toast } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { getMe, getTournaments } from '@/lib/api';
import { backend } from '@/lib/backend';
import { getPhotoReports } from '@/lib/photos';
import { notifyAll } from '@/lib/push';
import { getReports } from '@/lib/social';
import type { AppSettings, Five, Registration } from '@/lib/types';
import { TWITCH_URL } from '@/config';

export default function AdminHome() {
  const me = useLoad(getMe);
  if (me.loading && !me.data) return <Loading />;
  if (me.data?.isAdmin) return <Dashboard />;
  return (
    <Screen>
      <View style={{ alignItems: 'center', gap: S.sm, paddingVertical: S.xl }}>
        <Ionicons name="shield-checkmark" size={48} color={C.gold} />
        <T variant="h2">Accès réservé</T>
        <T style={{ color: C.muted, textAlign: 'center' }}>
          {me.data?.userId
            ? "Ton compte n'a pas les droits président. Demande à la FIFAC de te les donner."
            : "Connecte-toi d'abord avec ton compte dans l'onglet Profil."}
        </T>
      </View>
      {!me.data?.userId && <Button title="Aller au profil" onPress={() => router.replace('/profil')} />}
    </Screen>
  );
}

function Dashboard() {
  // Ce qui attend le président : signalements, inscriptions pas payées, prochain five
  const todo = useLoad(async () => {
    const [comments, photos, regs, fives, tournaments, settings, profiles, errors] = await Promise.all([
      getReports().catch(() => []),
      getPhotoReports().catch(() => []),
      backend.list<Registration>('registrations').catch(() => [] as Registration[]),
      backend.list<Five>('fives').catch(() => [] as Five[]),
      getTournaments().catch(() => []),
      backend.get<AppSettings>('app_settings', '1').catch(() => null),
      backend.list<{ id: string }>('profiles', { columns: 'id' }).catch(() => []),
      backend.list<{ id: string }>('app_errors', { columns: 'id' }).catch(() => []),
    ]);
    const now = Date.now();
    const nextFive = fives.filter((f) => new Date(f.date).getTime() > now).sort((x, y) => x.date.localeCompare(y.date))[0] ?? null;
    return {
      reports: comments.length + photos.length,
      unpaid: regs.filter((r) => !r.paid).length,
      nextFive,
      upcoming: tournaments.filter((t) => t.status !== 'termine' && !t.test).length,
      code: settings?.invite_code ?? '',
      members: profiles.length,
      errors: errors.length,
    };
  });
  const d = todo.data;
  const go = (path: Href) => () => router.push(path);

  return (
    <Screen refreshing={todo.refreshing} onRefresh={todo.refresh}>
      <DemoBanner />

      {!!d && (d.reports > 0 || d.unpaid > 0 || !d.nextFive) && (
        <ListGroup title="À faire">
          {d.reports > 0 && (
            <ListRow
              icon="flag"
              iconBg="rgba(255,90,82,0.16)"
              iconColor={C.live}
              title="Signalements à traiter"
              value={String(d.reports)}
              onPress={go('/admin/moderation')}
            />
          )}
          {d.unpaid > 0 && (
            <ListRow icon="card" title="Inscriptions pas encore payées" value={String(d.unpaid)} onPress={go('/admin/inscriptions')} />
          )}
          {!d.nextFive && <ListRow icon="football" title="Aucun five de prévu" value="Créer" onPress={go('/admin/fives')} />}
        </ListGroup>
      )}

      <ListGroup title="Événements">
        <ListRow icon="trophy" title="Tournois" value={d?.upcoming ? `${d.upcoming} à venir` : null} onPress={go('/admin/tournois')} />
        <ListRow icon="football" title="Fives" value={d?.nextFive ? shortDate(d.nextFive.date) : null} onPress={go('/admin/fives')} />
        <ListRow icon="create" title="Inscriptions et paiements" onPress={go('/admin/inscriptions')} />
        <ListRow icon="people" title="Convocations" value="Euro 2027…" onPress={go('/admin/convocations')} />
        <ListRow icon="flag" title="Arbitres et écran géant" onPress={go('/admin/arbitres')} />
        <ListRow icon="flask" title="Tester le mode arbitre" value="Simulation" onPress={go('/admin/test-arbitre')} />
      </ListGroup>

      <ListGroup title="Récompenses et cartes">
        <ListRow icon="people" title="Équipe de la semaine et joueurs du mois" onPress={go('/admin/equipe-semaine')} />
        <ListRow icon="sparkles" title="Donner des cartes spéciales" onPress={go('/admin/cartes-speciales')} />
      </ListGroup>

      <ListGroup title="Jeux">
        <ListRow icon="analytics" title="Paris des Pronos FIFAC" onPress={go('/admin/paris')} />
      </ListGroup>

      <ListGroup title="Contenu">
        <ListRow icon="newspaper" title="Journal (unes en PDF)" onPress={go('/admin/journal')} />
        <ListRow icon="videocam" title="Publier un temps fort" onPress={go('/admin/video')} />
        <ListRow
          icon="radio"
          iconBg="rgba(255,90,82,0.16)"
          iconColor={C.live}
          title="Annoncer le live"
          onPress={() =>
            confirm('Envoyer la notification ?', 'Tout le monde recevra : « 🔴 ON EST EN LIVE ! »', async () => {
              try {
                await notifyAll('🔴 ON EST EN LIVE !', 'La FIFAC débarque sur Twitch. Ramène-toi, ça commence 🎙️', TWITCH_URL);
                toast('Envoyé 📣');
              } catch (e) {
                toast('Erreur', String(e));
              }
            })
          }
        />
      </ListGroup>

      <ListGroup title="Communauté">
        <ListRow icon="people" title="Membres de l'appli" value={d?.members ? String(d.members) : null} onPress={go('/admin/membres')} />
        <ListRow icon="person" title="Joueurs" value="carte, compte, droits" onPress={go('/admin/cartes')} />
        <ListRow icon="flag" title="Signalements" value={d?.reports ? String(d.reports) : null} onPress={go('/admin/moderation')} />
        <ListRow icon="key" title="Code d'invitation" value={d?.code || null} onPress={go('/admin/invitation')} />
        <ListRow icon="bug" title="Rapports d'erreurs" value={d?.errors ? String(d.errors) : null} onPress={go('/admin/erreurs')} />
      </ListGroup>
    </Screen>
  );
}

function shortDate(iso: string) {
  return new Date(iso).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
}
