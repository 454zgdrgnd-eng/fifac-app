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
import type { AppSettings, Five, FivePayment, FiveRating, FiveSignup, Registration, WeeklyTeam } from '@/lib/types';
import { getCareersCached } from '@/lib/career';
import { TWITCH_URL } from '@/config';

export default function AdminHome() {
  const me = useLoad(getMe);
  if (me.loading && !me.data) return <Loading />;
  if (me.data?.isAdmin) return <Dashboard />;
  if (me.data?.isStaff) return <StaffDashboard />;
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

/** Admins 🪖 : le fil (modération, signalements), les Temps forts et les notes du five. Le reste est au Président. */
function StaffDashboard() {
  const d = useLoad(async () => {
    const [comments, photos, fives] = await Promise.all([
      getReports().catch(() => []),
      getPhotoReports().catch(() => []),
      backend.list<Five>('fives', { order: { column: 'date', ascending: false } }).catch(() => [] as Five[]),
    ]);
    const now = Date.now();
    return {
      reports: comments.length + photos.length,
      // Les fives déjà joués des 3 dernières semaines : à noter
      played: fives
        .filter((f) => f.kind !== 'entrainement' && new Date(f.date).getTime() <= now && new Date(f.date).getTime() > now - 21 * 86400_000)
        .slice(0, 4),
    };
  });
  const go = (path: Href) => () => router.push(path);
  return (
    <Screen refreshing={d.refreshing} onRefresh={d.refresh}>
      <View style={{ alignItems: 'center', gap: 4, paddingVertical: S.md }}>
        <T variant="h2">Espace admin 🪖</T>
        <T variant="small" style={{ color: C.muted, textAlign: 'center' }}>
          Tu aides le Président sur l&apos;Actu, les notes du five et les pronos.
        </T>
      </View>
      <ListGroup title="Actu">
        <ListRow
          icon="flag"
          iconBg="rgba(255,90,82,0.16)"
          iconColor={C.live}
          title="Signalements à traiter"
          value={d.data?.reports ? String(d.data.reports) : null}
          onPress={go('/admin/moderation')}
        />
        <ListRow icon="videocam" title="Publier un temps fort" onPress={go('/admin/video')} />
      </ListGroup>
      <ListGroup title="Noter les joueurs du five (sur 10)">
        {d.data?.played.length ? (
          d.data.played.map((f) => (
            <ListRow key={f.id} icon="star" title={`Five du ${dayMonth(f.date)}`} onPress={go(`/admin/notes/${f.id}`)} />
          ))
        ) : (
          <ListRow icon="star-outline" title="Aucun five joué ces 3 dernières semaines" />
        )}
      </ListGroup>
      <ListGroup title="Jeux">
        <ListRow icon="analytics" title="Pronos spéciaux FIFAC" value="créer, régler, supprimer" onPress={go('/admin/paris')} />
      </ListGroup>
      <T variant="small" style={{ color: C.faint, textAlign: 'center' }}>
        Pour supprimer un commentaire ou une publication du fil : appuie sur « ⋯ » à côté.
      </T>
    </Screen>
  );
}

function Dashboard() {
  // Ce qui attend le président : signalements, inscriptions pas payées, prochain five
  const todo = useLoad(async () => {
    const [comments, photos, regs, fives, tournaments, settings, profiles, errors, signups, payments, ratings, weekly, careers, claims] =
      await Promise.all([
        getReports().catch(() => []),
        getPhotoReports().catch(() => []),
        backend.list<Registration>('registrations').catch(() => [] as Registration[]),
        backend.list<Five>('fives').catch(() => [] as Five[]),
        getTournaments().catch(() => []),
        backend.get<AppSettings>('app_settings', '1').catch(() => null),
        backend.list<{ id: string }>('profiles', { columns: 'id' }).catch(() => []),
        backend.list<{ id: string }>('app_errors', { columns: 'id' }).catch(() => []),
        backend.list<FiveSignup>('five_signups').catch(() => [] as FiveSignup[]),
        backend.list<FivePayment>('five_payments').catch(() => [] as FivePayment[]),
        backend.list<FiveRating>('five_ratings', { columns: 'five_id' }).catch(() => [] as FiveRating[]),
        backend.list<WeeklyTeam>('weekly_teams').catch(() => [] as WeeklyTeam[]),
        getCareersCached().catch(() => []),
        backend.list<{ id: string; status: string | null }>('payment_claims').catch(() => []),
      ]);
    const liveLeagues = await backend
      .list<{ id: string; status: string }>('five_leagues', { eq: { status: 'direct' } })
      .catch(() => [] as { id: string; status: string }[]);
    const now = Date.now();
    // Fives joués ces 2 dernières semaines, avec des membres inscrits, pas encore notés
    const toRate = fives
      .filter((f) => {
        const t = new Date(f.date).getTime();
        return t < now && t > now - 14 * 86400_000 && f.kind !== 'entrainement'; // l'entraînement ne se note pas
      })
      .filter((f) => signups.some((x) => x.five_id === f.id && x.user_id) && !ratings.some((r) => r.five_id === f.id))
      .sort((x, y) => y.date.localeCompare(x.date));
    // FIFAC League lancée mais pas clôturée, 2 h après le début du five
    const toClose = fives.filter((f) => liveLeagues.some((l) => l.id === f.id) && new Date(f.date).getTime() < now - 2 * 3600_000);
    // Five noté mais pas encore d'équipe de la semaine publiée depuis
    const toTotw = fives
      .filter((f) => {
        const t = new Date(f.date).getTime();
        return t < now && t > now - 14 * 86400_000 && f.kind !== 'entrainement' && ratings.some((r) => r.five_id === f.id);
      })
      .filter((f) => !weekly.some((w) => new Date(w.date).getTime() >= new Date(f.date).getTime() - 86400_000))
      .sort((x, y) => y.date.localeCompare(x.date))
      .slice(0, 1);
    const pendingCards = careers.reduce((n, c) => n + c.pendingCards.length, 0);
    const nextFive = fives.filter((f) => new Date(f.date).getTime() > now).sort((x, y) => x.date.localeCompare(y.date))[0] ?? null;
    // Pas encore payé : compétitions et fives payants à venir, sans la liste d'attente
    const byDate = <X extends { created_at: string }>(a: X, b: X) => a.created_at.localeCompare(b.created_at);
    const unpaidByEvent = [
      ...tournaments
        .filter((t) => !!t.price && !t.archived_at && !t.test)
        .map((t) => ({
          key: `t:${t.id}`,
          label: t.name,
          n: regs
            .filter((r) => r.tournament_id === t.id)
            .sort(byDate)
            .slice(0, t.capacity ?? undefined)
            .filter((r) => !r.paid).length,
        })),
      ...fives
        .filter((f) => !!f.price && !f.archived_at)
        .map((f) => ({
          key: `f:${f.id}`,
          label: `Five du ${new Date(f.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}`,
          n: signups
            .filter((x) => x.five_id === f.id)
            .sort(byDate)
            .slice(0, f.capacity)
            .filter((x) => !payments.some((p) => p.id === x.id && p.paid)).length,
        })),
    ].filter((e) => e.n > 0);
    return {
      reports: comments.length + photos.length,
      unpaid: unpaidByEvent.reduce((a, e) => a + e.n, 0),
      unpaidByEvent,
      toRate,
      nextFive,
      upcoming: tournaments.filter((t) => t.status !== 'termine' && !t.test).length,
      code: settings?.invite_code ?? '',
      members: profiles.length,
      errors: errors.length,
      toTotw,
      toClose,
      pendingCards,
      claims: claims.filter((c) => !c.status).length,
    };
  });
  const d = todo.data;
  const go = (path: Href) => () => router.push(path);

  return (
    <Screen refreshing={todo.refreshing} onRefresh={todo.refresh}>
      <DemoBanner />

      {!!d &&
        (d.reports > 0 ||
          d.unpaid > 0 ||
          !d.nextFive ||
          d.toRate.length > 0 ||
          d.toTotw.length > 0 ||
          d.pendingCards > 0 ||
          d.claims > 0) && (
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
            {d.toClose.map((f) => (
              <ListRow
                key={`close-${f.id}`}
                icon="flag"
                iconBg={C.goldSoft}
                iconColor={C.gold}
                title={`Clôturer la FIFAC League · ${dayMonth(f.date)}`}
                value="FIFAC League"
                onPress={go(`/ligue/${f.id}`)}
              />
            ))}
            {d.toRate.map((f) => (
              <ListRow
                key={f.id}
                icon="star"
                iconBg={C.goldSoft}
                iconColor={C.gold}
                title={`Noter le five du ${dayMonth(f.date)}`}
                value="Notes sur 10"
                onPress={go(`/admin/notes/${f.id}`)}
              />
            ))}
            {d.toTotw.map((f) => (
              <ListRow
                key={`totw-${f.id}`}
                icon="people"
                iconBg={C.goldSoft}
                iconColor={C.gold}
                title="Valider l'équipe de la semaine"
                value={`Five du ${dayMonth(f.date)}`}
                onPress={go(`/admin/equipe-semaine?five=${f.id}`)}
              />
            ))}
            {d.pendingCards > 0 && (
              <ListRow
                icon="sparkles"
                iconBg={C.goldSoft}
                iconColor={C.gold}
                title="Cartes à révéler"
                value={String(d.pendingCards)}
                onPress={go('/admin/cartes-a-reveler')}
              />
            )}
            {d.claims > 0 && (
              <ListRow icon="cash" title="Paiements annoncés" value={String(d.claims)} onPress={go('/admin/inscriptions')} />
            )}
            {d.unpaidByEvent.map((e) => (
              <ListRow
                key={e.key}
                icon="card"
                title={e.label}
                subtitle="Pas encore payé"
                value={String(e.n)}
                onPress={go('/admin/inscriptions')}
              />
            ))}
            {!d.nextFive && <ListRow icon="football" title="Aucun five de prévu" value="Créer" onPress={go('/admin/fives')} />}
          </ListGroup>
        )}

      <ListGroup title="Événements">
        <ListRow icon="trophy" title="Tournois" value={d?.upcoming ? `${d.upcoming} à venir` : null} onPress={go('/admin/tournois')} />
        <ListRow icon="football" title="Fives" value={d?.nextFive ? shortDate(d.nextFive.date) : null} onPress={go('/admin/fives')} />
        <ListRow icon="create" title="Inscriptions et paiements" onPress={go('/admin/inscriptions')} />
        <ListRow icon="archive" title="Historique" value="fives et compétitions" onPress={go('/admin/historique')} />
        <ListRow icon="card" title="Moyens de paiement" value="Revolut, Wero, IBAN" onPress={go('/admin/paiement')} />
        <ListRow icon="people" title="Convocations" value="Euro 2027…" onPress={go('/admin/convocations')} />
        <ListRow icon="flag" title="Arbitres et écran géant" onPress={go('/admin/arbitres')} />
        <ListRow icon="flask" title="Tester le mode arbitre" value="Simulation" onPress={go('/admin/test-arbitre')} />
      </ListGroup>

      <ListGroup title="Récompenses et cartes">
        <ListRow icon="podium" title="Course aux trophées" value="toi seul" onPress={go('/admin/course-trophees')} />
        <ListRow
          icon="albums"
          title="Cartes FIFAC"
          value={d?.pendingCards ? `${d.pendingCards} à révéler` : 'donner, révéler, saison'}
          onPress={go('/admin/cartes-speciales')}
        />
        <ListRow icon="people" title="Équipe de la semaine et joueurs du mois" onPress={go('/admin/equipe-semaine')} />
        <ListRow icon="trophy" title="Récompenses de la saison" value="Ballon d'Or, TOTY…" onPress={go('/admin/saison')} />
      </ListGroup>

      <ListGroup title="Jeux">
        <ListRow icon="analytics" title="Pronos spéciaux FIFAC" onPress={go('/admin/paris')} />
      </ListGroup>

      <ListGroup title="Contenu">
        <ListRow icon="newspaper" title="Journal (unes en PDF)" onPress={go('/admin/journal')} />
        <ListRow
          icon="radio"
          iconBg="rgba(255,90,82,0.16)"
          iconColor={C.live}
          title="Annoncer le live"
          onPress={() =>
            confirm('Envoyer la notification ?', 'Tout le monde recevra : « 🔴 Foot Sans Filtre est en live ! »', async () => {
              try {
                await notifyAll('🔴 Foot Sans Filtre est en live !', 'Ramène-toi, ça commence sur Twitch 🎙️', TWITCH_URL);
                toast('Envoyé 📣');
              } catch (e) {
                toast('Erreur', String(e));
              }
            })
          }
        />
      </ListGroup>

      <ListGroup title="Communauté">
        <ListRow
          icon="people"
          title="Joueurs et membres"
          value={d?.members ? `${d.members} comptes` : 'carte, compte, droits'}
          onPress={go('/admin/cartes')}
        />
        <ListRow icon="pulse" title="Activité des membres" value="dernière visite, inactifs" onPress={go('/admin/membres')} />
        <ListRow icon="flag" title="Signalements" value={d?.reports ? String(d.reports) : null} onPress={go('/admin/moderation')} />
        <ListRow icon="pause-circle" title="Trêve" value={null} onPress={go('/admin/treve')} />
        <ListRow icon="key" title="Code d'invitation" value={d?.code || null} onPress={go('/admin/invitation')} />
        <ListRow icon="bug" title="Rapports d'erreurs" value={d?.errors ? String(d.errors) : null} onPress={go('/admin/erreurs')} />
      </ListGroup>
    </Screen>
  );
}

function shortDate(iso: string) {
  return new Date(iso).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
}

/** « 3 janvier » : la date du five, sans le jour (le jour coupait le texte). */
function dayMonth(iso: string) {
  return new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
}
