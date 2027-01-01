import Ionicons from '@expo/vector-icons/Ionicons';
import { router, type Href } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { BlockTitle, Button, DemoBanner, ListGroup, ListRow, Loading, Row, Screen, T } from '@/components/ui';
import { C, R, S } from '@/constants/theme';
import { confirm, toast } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { getMe, getTournaments } from '@/lib/api';
import { backend } from '@/lib/backend';
import { getPhotoReports } from '@/lib/photos';
import { notifyAll } from '@/lib/push';
import { getReports } from '@/lib/social';
import type { AppSettings, Five, FivePayment, FiveRating, FiveSignup, Registration, WeeklyTeam } from '@/lib/types';
import { getCareersCached } from '@/lib/career';
import { getArchived } from '@/lib/archive';
import { accountsToLink, getSkipped } from '@/lib/palmares-match';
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
    // Comptes pour lesquels l'appli a trouvé leur palmarès d'avant dans l'historique (reste juste à valider)
    const toLink = accountsToLink(careers, await getArchived().catch(() => new Set<string>()), await getSkipped()).filter(
      (x) => x.guess,
    ).length;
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
      toLink,
    };
  });
  const d = todo.data;
  const go = (path: Href) => () => router.push(path);

  return (
    <Screen refreshing={todo.refreshing} onRefresh={todo.refresh}>
      <DemoBanner />

      {/* Résumé en un coup d'œil */}
      <Row style={{ gap: S.sm }}>
        <Stat n={d ? d.toRate.length + d.toTotw.length + d.toClose.length + d.pendingCards + d.reports + d.claims : null} label="à faire" />
        <Stat n={d?.unpaid ?? null} label="pas payés" onPress={go('/admin/inscriptions')} />
        <Stat n={d?.members ?? null} label="comptes" onPress={go('/admin/cartes')} />
      </Row>

      {/* ───── À FAIRE : seulement ce qui attend une action ───── */}
      <BlockTitle icon="checkmark-done" title="À faire" sub={hasTodo(d) ? 'Ce qui attend ton action' : 'Rien en attente 👌'} />
      {!!d && hasTodo(d) && (
        <ListGroup>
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
              title="Clôturer la FIFAC League"
              subtitle={`Five du ${dayMonth(f.date)}`}
              onPress={go(`/ligue/${f.id}`)}
            />
          ))}
          {d.toRate.map((f) => (
            <ListRow
              key={f.id}
              icon="star"
              title="Noter le five"
              subtitle={`Five du ${dayMonth(f.date)} · notes sur 10`}
              onPress={go(`/admin/notes/${f.id}`)}
            />
          ))}
          {d.toTotw.map((f) => (
            <ListRow
              key={`totw-${f.id}`}
              icon="people"
              title="Valider l'équipe de la semaine"
              subtitle={`Five du ${dayMonth(f.date)}`}
              onPress={go(`/admin/equipe-semaine?five=${f.id}`)}
            />
          ))}
          {d.pendingCards > 0 && (
            <ListRow icon="sparkles" title="Cartes à révéler" value={String(d.pendingCards)} onPress={go('/admin/cartes-a-reveler')} />
          )}
          {d.claims > 0 && (
            <ListRow icon="cash" title="Paiements annoncés à vérifier" value={String(d.claims)} onPress={go('/admin/inscriptions')} />
          )}
          {d.unpaid > 0 && (
            <ListRow
              icon="card"
              title="Pas encore payé"
              subtitle={`${d.unpaidByEvent.length} événement${d.unpaidByEvent.length > 1 ? 's' : ''} · ${d.unpaidByEvent
                .slice(0, 2)
                .map((e) => e.label)
                .join(', ')}${d.unpaidByEvent.length > 2 ? '…' : ''}`}
              value={String(d.unpaid)}
              onPress={go('/admin/inscriptions')}
            />
          )}
          {d.toLink > 0 && (
            <ListRow
              icon="link"
              title="Comptes à relier"
              subtitle="Leur palmarès d'avant est retrouvé"
              value={String(d.toLink)}
              onPress={go('/admin/relier')}
            />
          )}
          {!d.nextFive && <ListRow icon="football" title="Aucun five de prévu" subtitle="En créer un" onPress={go('/admin/fives')} />}
        </ListGroup>
      )}

      {/* ───── FIVES ET COMPÉTITIONS ───── */}
      <BlockTitle icon="football" title="Fives et compétitions" sub="Organiser, inscrire, arbitrer" />
      <ListGroup>
        <ListRow icon="football" title="Fives" value={d?.nextFive ? shortDate(d.nextFive.date) : null} onPress={go('/admin/fives')} />
        <ListRow icon="trophy" title="Compétitions" value={d?.upcoming ? `${d.upcoming} à venir` : null} onPress={go('/admin/tournois')} />
        <ListRow icon="create" title="Inscriptions et paiements" onPress={go('/admin/inscriptions')} />
        <ListRow icon="megaphone" title="Convocations" subtitle="Sélection Euro 2027…" onPress={go('/admin/convocations')} />
        <ListRow
          icon="flag"
          title="Arbitres"
          subtitle="Qui tient les feuilles de match (fives et compétitions)"
          onPress={go('/admin/arbitres')}
        />
        <ListRow icon="archive" title="Historique" subtitle="Fives et compétitions passés" onPress={go('/admin/historique')} />
      </ListGroup>

      {/* ───── JOUEURS ET CARTES ───── */}
      <BlockTitle icon="people" title="Joueurs et cartes" sub="Fiches, palmarès, récompenses" />
      <ListGroup>
        <ListRow icon="people" title="Joueurs et membres" value={d?.members ? String(d.members) : null} onPress={go('/admin/cartes')} />
        <ListRow icon="link" title="Comptes à relier" value={d?.toLink ? String(d.toLink) : null} onPress={go('/admin/relier')} />
        <ListRow icon="pulse" title="Activité des membres" subtitle="Dernière visite, inactifs" onPress={go('/admin/membres')} />
        <ListRow
          icon="albums"
          title="Cartes FIFAC"
          value={d?.pendingCards ? `${d.pendingCards} à révéler` : null}
          subtitle="Donner, révéler, saison"
          onPress={go('/admin/cartes-speciales')}
        />
        <ListRow icon="star" title="Équipe de la semaine" subtitle="Et joueurs du mois" onPress={go('/admin/equipe-semaine')} />
        <ListRow icon="trophy" title="Récompenses de la saison" subtitle="Ballon d'Or, TOTY…" onPress={go('/admin/saison')} />
        <ListRow icon="podium" title="Course aux trophées" subtitle="Visible par toi seul" onPress={go('/admin/course-trophees')} />
      </ListGroup>

      {/* ───── ACTU ET JEUX ───── */}
      <BlockTitle icon="newspaper" title="Actu et jeux" sub="Journal, live, pronos" />
      <ListGroup>
        <ListRow icon="megaphone" title="Écrire une notification" subtitle="Envoyée à tous les membres" onPress={go('/admin/notifier')} />
        <ListRow icon="newspaper" title="Journal" subtitle="Publier une une en PDF" onPress={go('/admin/journal')} />
        <ListRow
          icon="radio"
          iconBg="rgba(255,90,82,0.16)"
          iconColor={C.live}
          title="Annoncer le live"
          subtitle="Notification à tout le monde"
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
        <ListRow icon="analytics" title="Pronos spéciaux" onPress={go('/admin/paris')} />
        <ListRow icon="flag" title="Signalements" value={d?.reports ? String(d.reports) : null} onPress={go('/admin/moderation')} />
      </ListGroup>

      {/* ───── RÉGLAGES ───── */}
      <BlockTitle icon="settings" title="Réglages" sub="Paiement, accès, trêve" />
      <ListGroup>
        <ListRow icon="card" title="Moyens de paiement" subtitle="Revolut, Wero, IBAN" onPress={go('/admin/paiement')} />
        <ListRow icon="key" title="Code d'invitation" value={d?.code || null} onPress={go('/admin/invitation')} />
        <ListRow icon="pause-circle" title="Trêve" onPress={go('/admin/treve')} />
        <ListRow icon="bug" title="Rapports d'erreurs" value={d?.errors ? String(d.errors) : null} onPress={go('/admin/erreurs')} />
      </ListGroup>
    </Screen>
  );
}

type Todo = {
  reports: number;
  unpaid: number;
  nextFive: unknown;
  toRate: unknown[];
  toTotw: unknown[];
  toClose: unknown[];
  pendingCards: number;
  claims: number;
  toLink: number;
};
function hasTodo(d: Todo | null | undefined) {
  return (
    !!d &&
    (d.reports > 0 ||
      d.unpaid > 0 ||
      !d.nextFive ||
      d.toRate.length + d.toTotw.length + d.toClose.length > 0 ||
      d.pendingCards > 0 ||
      d.claims > 0 ||
      d.toLink > 0)
  );
}

/** Petite case chiffrée en haut de l'Espace président. */
function Stat({ n, label, onPress }: { n: number | null; label: string; onPress?: () => void }) {
  return (
    <Pressable
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [
        {
          flex: 1,
          backgroundColor: C.card,
          borderRadius: R.md,
          borderWidth: 1,
          borderColor: C.border,
          paddingVertical: S.md,
          alignItems: 'center',
        },
        pressed && { opacity: 0.7 },
      ]}>
      <Text style={{ color: C.text, fontSize: 24, fontWeight: '900' }}>{n ?? '–'}</Text>
      <Text style={{ color: C.muted, fontSize: 12, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );
}

function shortDate(iso: string) {
  return new Date(iso).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
}

/** « 3 janvier » : la date du five, sans le jour (le jour coupait le texte). */
function dayMonth(iso: string) {
  return new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
}
