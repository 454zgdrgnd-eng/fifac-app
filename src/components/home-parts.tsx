import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { C, Fonts, R, S } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { daysUntil, fmtDate, getChampions } from '@/lib/api';
import { backend } from '@/lib/backend';
import { birthdayLabel } from '@/lib/birthday';
import { getCareersCached } from '@/lib/career';
import type { FiveBundle } from '@/lib/fives';
import { getLeague, type FiveLeague } from '@/lib/ligue';
import { CARD_KINDS, type CardKind } from '@/lib/cards';
import { monthLabel } from '@/lib/player-photo';
import { daysToReprise, repriseLabel, type Treve } from '@/lib/treve';
import type {
  Bet,
  Five,
  FiveRating,
  Goal,
  Match,
  MonthlyAward,
  Photo,
  PhotoLike,
  Player,
  Profile,
  Tournament,
  WeeklyTeam,
} from '@/lib/types';

import { CompIcon } from './comp-icon';
import { Face } from './face';
import { FiveKindBadge } from './five-badge';
import { PersonCard } from './person-card';
import { DEMO_IMAGES } from './photo-ui';
import { RegistrationBadge } from './registration-badge';
import { Card, CardLink, Row, T } from './ui';

const WEEK = 7 * 86_400_000;

/* ---------- Ton prochain rendez-vous : une seule carte, centrée sur toi ---------- */

/** Mes prochains rendez-vous : le prochain five ET la prochaine compétition, le plus proche en premier. */
export function NextEvents({ five, comp }: { five: FiveBundle | null; comp: Tournament | null | undefined }) {
  const fiveAt = five ? new Date(five.five.date).getTime() : Infinity;
  const compAt = comp?.date ? new Date(comp.date).getTime() : Infinity;
  // Seulement le rendez-vous le plus proche (five ou compétition) ; le reste est dans « Programme › »
  if (five && fiveAt <= compAt) return <NextFive b={five} />;
  return comp ? <NextComp t={comp} /> : null;
}

/** Bandeau « Trêve FIFAC », décidée par le Président : compte à rebours jusqu'à la reprise. */
export function TreveBanner({ t }: { t: Treve }) {
  const d = daysToReprise(t);
  return (
    <Card style={{ gap: S.sm, borderColor: C.gold }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Text style={styles.kicker}>⏸️ TRÊVE FIFAC</Text>
        <Text style={styles.countdown}>J-{d}</Text>
      </Row>
      <T variant="h2">C&apos;est la trêve 🏖️</T>
      <T style={{ color: C.muted }}>
        {t.message?.trim() || 'Pas de five ni de compétition pour l’instant. Repose tes jambes, ça repart bientôt.'}
      </T>
      <T variant="small" style={{ color: C.gold, fontWeight: '800' }}>
        Reprise le {repriseLabel(t)}
      </T>
    </Card>
  );
}

function NextFive({ b }: { b: FiveBundle }) {
  const f = b.five;
  const official = f.kind !== 'entrainement';
  const d = daysUntil(f.date);
  const full = b.confirmed.length;
  const when = new Date(f.date);
  const day = when.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  const hour = when.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }).replace(':', 'h');
  const place = b.mine ? b.confirmed.findIndex((s) => s.id === b.mine?.id) + 1 : 0;
  return (
    <Card gold={official} onPress={() => router.push(`/five/${f.id}`)} link={b.mine ? 'Voir le five' : undefined} style={{ gap: S.md }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Row style={{ gap: 6 }}>
          <Text style={styles.kicker}>PROCHAIN FIVE</Text>
          <FiveKindBadge kind={f.kind} />
        </Row>
        {d !== null && d >= 0 && <Text style={styles.countdown}>{d === 0 ? 'Jour J' : `J-${d}`}</Text>}
      </Row>
      <View style={{ gap: 2 }}>
        <T variant="h2" style={{ textTransform: 'capitalize' }}>
          {day} · {hour}
        </T>
        {!!f.location && (
          <T variant="small" style={{ color: C.muted }} numberOfLines={1}>
            📍 {f.location}
          </T>
        )}
      </View>
      <View style={{ gap: 6 }}>
        <View style={styles.bar}>
          <View style={[styles.fill, { width: `${Math.min(100, (full / f.capacity) * 100)}%` }]} />
        </View>
        <T variant="small" style={{ color: C.muted }}>
          {full}/{f.capacity} inscrits{b.waitlist.length ? ` · ${b.waitlist.length} en attente` : ''}
        </T>
      </View>
      {b.mine ? (
        <View style={styles.status}>
          <Ionicons name={place ? 'checkmark-circle' : 'time'} size={20} color={place ? C.green : C.gold} />
          <T style={{ fontWeight: '800', flex: 1 }}>
            {place ? 'Tu es inscrit' : `Liste d'attente · ${b.myRank === 1 ? '1er' : `${b.myRank ?? '?'}e`}`}
          </T>
        </View>
      ) : (
        <View style={styles.cta}>
          <Text style={styles.ctaText}>Je m&apos;inscris</Text>
        </View>
      )}
    </Card>
  );
}

function NextComp({ t }: { t: Tournament }) {
  const d = daysUntil(t.date);
  return (
    <Card gold onPress={() => router.push(`/tournoi/${t.id}`)} link="Voir la compétition" style={{ gap: S.md }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Text style={styles.kicker}>PROCHAINE COMPÉTITION</Text>
        {d !== null && d >= 0 && <Text style={styles.countdown}>{d === 0 ? 'Jour J' : `J-${d}`}</Text>}
      </Row>
      <View style={{ gap: 2 }}>
        <T variant="h2" numberOfLines={2}>
          {[t.name, t.edition].filter(Boolean).join(' · ')}
        </T>
        <T variant="small" style={{ color: C.muted }}>
          {fmtDate(t.date)}
        </T>
      </View>
      <RegistrationBadge t={t} />
    </Card>
  );
}

/* ---------- Équipe de la semaine en mini-terrain ---------- */

export function TotwMini({ team }: { team: WeeklyTeam }) {
  const players = team.players.slice(0, 5);
  const sub = team.players[5]?.name && team.players[5].name !== '—' ? team.players[5] : null;
  // Gardien en bas, défenseurs au milieu, attaquants en haut (comme sur un vrai terrain)
  const rows = [[3, 4], [1, 2], [0]];
  const day = new Date(team.date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  return (
    <Pressable onPress={() => router.push('/equipe-semaine')} style={styles.pitch}>
      <View style={styles.pitchLines}>
        <View style={styles.pitchHalf} />
        <View style={styles.pitchCircle} />
        <View style={styles.pitchBox} />
      </View>
      <Text style={styles.pitchTitle}>{team.title || `Five du ${day}`}</Text>
      {/* Le remplaçant, sur le banc à droite du terrain */}
      {sub && (
        <View style={styles.bench}>
          <Text style={styles.benchLabel}>REMP.</Text>
          <View style={styles.pitchRing}>
            <Face name={sub.name} id={sub.profile_id} size={38} />
          </View>
          <Text style={styles.pitchName} numberOfLines={1}>
            {sub.name.split(' ')[0]}
          </Text>
          {!!sub.note && (
            <Text style={[styles.pitchNote, { textAlign: 'center', paddingHorizontal: 4 }]} numberOfLines={2}>
              {sub.note}
            </Text>
          )}
        </View>
      )}
      {rows.map((r, i) => (
        <View key={i} style={[styles.pitchRow, sub && { paddingRight: 70 }]}>
          {r.map((idx) => {
            const p = players[idx];
            if (!p?.name || p.name === '—') return <View key={idx} style={styles.pitchPlayer} />;
            const star = team.star_index === idx;
            return (
              <View key={idx} style={styles.pitchPlayer}>
                {star && <Text style={styles.crown}>👑</Text>}
                <View style={[styles.pitchRing, star && { borderColor: C.gold }]}>
                  <Face name={p.name} id={p.profile_id} size={46} />
                </View>
                <Text style={styles.pitchName} numberOfLines={1}>
                  {p.name.split(' ')[0]}
                </Text>
                {!!p.note && (
                  <Text style={styles.pitchNote} numberOfLines={1}>
                    {p.note}
                  </Text>
                )}
              </View>
            );
          })}
        </View>
      ))}
      <View style={{ paddingHorizontal: S.md, paddingBottom: S.sm }}>
        <CardLink label="Voir l'équipe" />
      </View>
    </Pressable>
  );
}

/* ---------- Joueurs du mois : leurs vraies cartes POTM et GOTM ---------- */

export function MonthlyDuo({ awards }: { awards: MonthlyAward[] }) {
  const { data: careers } = useLoad(getCareersCached);
  const { width } = useWindowDimensions();
  const last = awards[0]?.month;
  const duo = (['joueur', 'gardien'] as const)
    .map((cat) => awards.find((a) => a.month === last && a.category === cat))
    .filter((a): a is MonthlyAward => !!a);
  if (!duo.length || !careers) return null;
  const w = Math.min(170, (Math.min(width, 640) - 2 * S.lg - S.md) / 2);
  const label = monthLabel(last);
  return (
    <Row style={{ gap: S.md, justifyContent: 'center', alignItems: 'flex-start' }}>
      {duo.map((a) => (
        <Pressable key={a.id} onPress={() => router.push('/joueurs-du-mois')} style={{ width: w, gap: 6, alignItems: 'center' }}>
          <PersonCard
            careers={careers}
            name={a.name}
            profileId={a.profile_id}
            photo={a.photo_url}
            kind={a.category === 'gardien' ? 'gotm' : 'potm'}
            period={label}
            width={w}
          />
          {!!a.quote && (
            <Text style={styles.quote} numberOfLines={3}>
              « {a.quote} »
            </Text>
          )}
        </Pressable>
      ))}
    </Row>
  );
}

/* ---------- Les tenants du titre : le dernier champion de chaque compétition ---------- */

export function TitleHolders() {
  // Seulement le dernier champion (la dernière compétition terminée) ; les autres sont dans « Histoire de la FIFAC »
  const { data } = useLoad(() => getChampions(3));
  const c = data?.[0];
  if (!c) return null;
  return (
    <Pressable onPress={() => router.push(`/tournoi/${c.tournament.id}`)} style={styles.holder}>
      <LinearGradient colors={['#4A3412', '#1C150A', '#0E0B06']} style={StyleSheet.absoluteFill} />
      <Text style={styles.holderStars}>★ ★ ★</Text>
      <CompIcon name={c.tournament.name} size={64} />
      <Text style={styles.holderComp} numberOfLines={1}>
        {c.tournament.name.replace(/ FIFAC$/, '').toUpperCase()}
      </Text>
      <Text style={styles.holderKicker}>CHAMPION EN TITRE</Text>
      <Text style={styles.holderTeam} numberOfLines={2} adjustsFontSizeToFit>
        {c.team}
      </Text>
      <Text style={styles.holderEd} numberOfLines={1}>
        {[c.tournament.edition, c.tournament.date ? new Date(c.tournament.date).getFullYear() : null].filter(Boolean).join(' · ')}
      </Text>
      <View style={{ alignSelf: 'stretch', marginTop: S.sm }}>
        <CardLink label="Voir la compétition" />
      </View>
    </Pressable>
  );
}

/* ---------- Cette semaine dans la FIFAC : les moments forts des 7 derniers jours ---------- */

type Item = { key: string; emoji: string; text: string; sub?: string; thumb?: string | null; go: () => void };

/** Pas plus de lignes que ça : on garde les plus importantes (ordre ci-dessous). */
const WEEK_MAX = 6;

async function getWeek(): Promise<Item[]> {
  const since = new Date(Date.now() - WEEK).toISOString();
  const [photos, likes, profiles, fives, ratings, matches, goals, players, tournaments, soirees, myId, bets, broadcasts, cards, signups] =
    await Promise.all([
      backend.list<Photo>('photos', { order: { column: 'created_at', ascending: false }, limit: 60 }).catch(() => [] as Photo[]),
      backend.list<PhotoLike>('photo_likes', { columns: 'photo_id,user_id' }).catch(() => [] as PhotoLike[]),
      backend.list<Profile>('profiles').catch(() => [] as Profile[]),
      backend.list<Five>('fives', { order: { column: 'date', ascending: false }, limit: 20 }).catch(() => [] as Five[]),
      backend.list<FiveRating>('five_ratings').catch(() => [] as FiveRating[]),
      backend.list<Match>('matches').catch(() => [] as Match[]),
      backend.list<Goal>('goals').catch(() => [] as Goal[]),
      backend.list<Player>('players', { columns: 'id,name,profile_id' }).catch(() => [] as Player[]),
      backend.list<Tournament>('tournaments').catch(() => [] as Tournament[]),
      backend.list<FiveLeague>('five_leagues').catch(() => [] as FiveLeague[]),
      backend.userId().catch(() => null),
      backend.list<Bet>('bets', { eq: { status: 'ouvert' } }).catch(() => [] as Bet[]),
      backend
        .list<{ id: string; title: string; body: string; url: string | null; created_at: string; user_id: string | null }>(
          'notifications',
          {
            order: { column: 'created_at', ascending: false },
            limit: 30,
          },
        )
        .then((r) => r.filter((n) => !n.user_id))
        .catch(() => []),
      backend
        .list<{ id: string; kind: CardKind; player_key: string; player_name: string; revealed_at: string | null }>('card_awards', {
          eq: { status: 'revealed' },
        })
        .catch(() => []),
      backend.list<{ five_id: string }>('five_signups', { columns: 'five_id' }).catch(() => [] as { five_id: string }[]),
    ]);

  const nameOf = (id: string | null | undefined) => profiles.find((p) => p.id === id)?.pseudo ?? 'Un joueur';
  const dayOf = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { weekday: 'long' });
  const openProfile = (id: string) => () => router.push({ pathname: '/joueur/[id]', params: { id } });
  // Rangé par importance : on coupe à WEEK_MAX
  const items: Item[] = [];
  const upcoming = fives
    .filter((f) => new Date(f.date).getTime() > Date.now() - 3 * 3600_000 && !f.archived_at)
    .sort((a, b) => a.date.localeCompare(b.date));

  // ⚽ Les équipes du prochain five officiel sont faites (et la mienne, si j'y suis)
  const soon5 = upcoming
    .filter((f) => f.kind !== 'entrainement')
    .find((f) => soirees.some((l) => l.id === f.id && l.status !== 'fini' && l.teams.some((t) => t.players.length)));
  if (soon5) {
    const teams = soirees.find((l) => l.id === soon5.id)!.teams;
    const mine = myId ? teams.find((t) => t.players.some((p) => p.u === myId)) : undefined;
    items.push({
      key: `teams-${soon5.id}`,
      emoji: '⚽',
      text: `Les équipes de ${dayOf(soon5.date)} sont faites`,
      sub: mine ? `Tu joues chez les ${mine.name}` : `${teams.length} équipes · découvre-les`,
      go: () => router.push({ pathname: '/ligue/[id]', params: { id: soon5.id } }),
    });
  }

  // 🏆 Le vainqueur de la dernière soirée FIFAC League (avec son meilleur buteur)
  const lastNight = fives.find((f) => f.date >= since && soirees.some((l) => l.id === f.id && l.status === 'fini'));
  if (lastNight) {
    const night = await getLeague(lastNight.id).catch(() => null);
    const win = night?.standings[0];
    const team = win ? night?.league?.teams[win.team] : undefined;
    if (team) {
      const top = night?.scorers[0];
      items.push({
        key: `night-${lastNight.id}`,
        emoji: '🏆',
        text: `Les ${team.name} gagnent la soirée de ${dayOf(lastNight.date)}`,
        sub: top ? `FIFAC League · ${top.name} meilleur buteur (${top.goals})` : `FIFAC League · ${win!.pts} pts`,
        go: () => router.push({ pathname: '/ligue/[id]', params: { id: lastNight.id } }),
      });
    }
  }

  // 🎯 Un nouveau prono ouvert (le plus récent, pas encore fermé)
  const prono = bets
    .filter((x) => x.created_at >= since && (!x.closes_at || new Date(x.closes_at).getTime() > Date.now()))
    .sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
  if (prono)
    items.push({
      key: `bet-${prono.id}`,
      emoji: '🎯',
      text: `Prono : ${prono.title}`,
      sub: prono.closes_at ? `Ferme ${fmtDate(prono.closes_at, true)}` : 'Nouveau prono ouvert',
      go: () => router.push({ pathname: '/jeux/pari/[id]', params: { id: prono.id } }),
    });

  // ⏳ Plus que quelques places pour le prochain five
  const next = upcoming.find((f) => f.status === 'ouvert');
  if (next) {
    const left = next.capacity - signups.filter((x) => x.five_id === next.id).length;
    if (left > 0 && left <= 3)
      items.push({
        key: `places-${next.id}`,
        emoji: '⏳',
        text: `Plus que ${left} place${left > 1 ? 's' : ''} pour le five de ${dayOf(next.date)}`,
        sub: 'Inscris-toi avant que ce soit complet',
        go: () => router.push(`/five/${next.id}`),
      });
  }

  // 📣 Le dernier message du Président à tous
  const msg = broadcasts.find((n) => n.created_at >= since);
  if (msg)
    items.push({
      key: `msg-${msg.id}`,
      emoji: '📣',
      text: msg.title,
      sub: msg.body || 'Message du Président',
      go: () => (msg.url && /^\/[a-z0-9/_-]*$/.test(msg.url) ? router.push(msg.url as never) : router.push('/activite')),
    });

  // 🏆 Résultats d'une compétition terminée
  tournaments
    .filter((t) => t.status === 'termine' && !t.test && !!t.date && t.date >= since)
    .forEach((t) =>
      items.push({
        key: `t-${t.id}`,
        emoji: '🏆',
        text: [t.name, t.edition].filter(Boolean).join(' · '),
        sub: 'Les résultats sont tombés',
        go: () => router.push(`/tournoi/${t.id}`),
      }),
    );

  // 🔥 La photo la plus aimée de la semaine
  const week = photos.filter((p) => p.created_at >= since);
  const top = week.map((p) => ({ p, n: likes.filter((l) => l.photo_id === p.id).length })).sort((a, b) => b.n - a.n)[0];
  if (top && top.n > 0)
    items.push({
      key: 'photo',
      emoji: '🔥',
      text: 'La photo de la semaine',
      sub: `${top.n} j'aime · par ${nameOf(top.p.user_id)}`,
      thumb: top.p.media_type === 'video' ? top.p.poster_url : top.p.image_url,
      go: () => router.push({ pathname: '/photo/[id]', params: { id: top.p.id } }),
    });

  // ⭐ Le meilleur du dernier five officiel noté
  const rated = fives.find((f) => f.kind !== 'entrainement' && ratings.some((r) => r.five_id === f.id) && f.date >= since);
  if (rated) {
    const best = ratings.filter((r) => r.five_id === rated.id).sort((a, b) => b.rating - a.rating)[0];
    items.push({
      key: 'best',
      emoji: '⭐',
      text: `${nameOf(best.user_id)}, ${String(best.rating).replace('.', ',')}/10`,
      sub: `Meilleure note du five de ${dayOf(rated.date)}`,
      go: () => router.push(`/five/${rated.id}`),
    });
  }

  // ⚽ Le buteur de la semaine en compétition
  const weekMatches = new Set(matches.filter((m) => m.kickoff && m.kickoff >= since).map((m) => m.id));
  const count = new Map<string, number>();
  goals.filter((g) => weekMatches.has(g.match_id)).forEach((g) => count.set(g.player_id, (count.get(g.player_id) ?? 0) + 1));
  const [scorer, n] = [...count.entries()].sort((a, b) => b[1] - a[1])[0] ?? [];
  if (scorer && n) {
    const p = players.find((x) => x.id === scorer);
    items.push({
      key: 'goal',
      emoji: '⚽',
      text: `${p?.name ?? 'Un joueur'} : ${n} but${n > 1 ? 's' : ''}`,
      sub: 'Buteur de la semaine',
      go: () => router.push('/classements'),
    });
  }

  // 🃏 La dernière carte donnée (révélée cette semaine)
  const card = cards
    .filter((c) => (c.revealed_at ?? '') >= since)
    .sort((a, b) => (b.revealed_at ?? '').localeCompare(a.revealed_at ?? ''))[0];
  if (card)
    items.push({
      key: `card-${card.id}`,
      emoji: '🃏',
      text: `Carte ${CARD_KINDS[card.kind]?.short ?? ''} pour ${card.player_name.split(' ')[0]}`,
      sub: 'Va la voir dans sa fiche',
      go: openProfile(card.player_key),
    });

  // 👋 Les nouveaux membres (le compte de vérification d'Apple n'apparaît pas)
  const fresh = profiles.filter(
    (p) => ((p as Profile & { created_at?: string }).created_at ?? '') >= since && !/review/i.test(p.pseudo ?? ''),
  );
  if (fresh.length)
    items.push({
      key: 'new',
      emoji: '👋',
      text:
        fresh.length === 1
          ? `Bienvenue à ${fresh[0].pseudo}`
          : `Bienvenue à ${fresh[0].pseudo} et ${fresh.length - 1} autre${fresh.length > 2 ? 's' : ''}`,
      sub: 'Nouveau dans la FIFAC',
      go: openProfile(fresh[0].id),
    });

  // 🎂 Les anniversaires des 7 prochains jours
  const soon = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(Date.now() + i * 86_400_000);
    return `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });
  profiles
    .filter((p) => p.birthday && soon.includes(p.birthday) && !/review/i.test(p.pseudo ?? ''))
    .slice(0, 2)
    .forEach((p) =>
      items.push({
        key: `bday-${p.id}`,
        emoji: '🎂',
        text: p.pseudo,
        sub: soon[0] === p.birthday ? "Anniversaire aujourd'hui 🎉" : `Anniversaire le ${birthdayLabel(p.birthday!)}`,
        go: openProfile(p.id),
      }),
    );

  return items.slice(0, WEEK_MAX);
}

export function WeekFeed() {
  const { data } = useLoad(getWeek);
  if (!data) return null;
  return (
    <Card style={{ gap: 2, paddingVertical: S.sm }}>
      {!data.length && (
        <T variant="small" style={{ color: C.muted, paddingVertical: S.sm }}>
          Calme plat cette semaine 😴
        </T>
      )}
      {data.map((x, i) => (
        <Pressable key={x.key} onPress={x.go} style={[styles.item, i > 0 && styles.itemLine]}>
          {x.thumb ? (
            <Image source={DEMO_IMAGES[x.thumb] ?? { uri: x.thumb }} style={styles.thumb} contentFit="cover" />
          ) : (
            <Text style={styles.emoji}>{x.emoji}</Text>
          )}
          <View style={{ flex: 1 }}>
            <Text style={styles.itemText} numberOfLines={2}>
              {x.thumb ? `${x.emoji} ${x.text}` : x.text}
            </Text>
            {!!x.sub && (
              <Text style={styles.itemSub} numberOfLines={1}>
                {x.sub}
              </Text>
            )}
          </View>
          <Ionicons name="chevron-forward" size={16} color={C.faint} />
        </Pressable>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  kicker: { color: C.muted, fontSize: 11, fontWeight: '900', letterSpacing: 1.2 },
  badge: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: R.pill,
    overflow: 'hidden',
  },
  badgeGold: { color: C.bg, backgroundColor: C.gold },
  badgeGrey: { color: C.text, backgroundColor: C.border },
  countdown: { color: C.gold, fontSize: 20, fontWeight: '900' },
  bar: { height: 6, borderRadius: 3, backgroundColor: C.border, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: C.gold, borderRadius: 3 },
  status: { flexDirection: 'row', alignItems: 'center', gap: S.sm },
  cta: { backgroundColor: C.gold, borderRadius: R.md, height: 50, justifyContent: 'center', alignItems: 'center' },
  ctaText: { color: C.bg, fontWeight: '900', fontSize: 16 },
  item: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingVertical: 10 },
  itemLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.border },
  emoji: { width: 40, fontSize: 24, textAlign: 'center' },
  thumb: { width: 40, height: 40, borderRadius: 8, backgroundColor: C.border },
  itemText: { color: C.text, fontSize: 15, fontWeight: '700' },
  itemSub: { color: C.muted, fontSize: 12, marginTop: 1 },
  pitch: { borderRadius: 18, overflow: 'hidden', backgroundColor: '#1E5A32', paddingVertical: S.md, gap: S.sm },
  pitchLines: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center' },
  pitchHalf: { position: 'absolute', top: '45%', left: 0, right: 0, height: 1.5, backgroundColor: 'rgba(255,255,255,0.18)' },
  pitchCircle: {
    position: 'absolute',
    top: '45%',
    marginTop: -36,
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  pitchBox: {
    position: 'absolute',
    bottom: 0,
    width: '46%',
    height: 56,
    borderWidth: 1.5,
    borderBottomWidth: 0,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  pitchTitle: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1,
    textAlign: 'center',
    textTransform: 'uppercase',
  },
  pitchRow: { flexDirection: 'row', justifyContent: 'space-evenly' },
  bench: {
    position: 'absolute',
    right: 0,
    top: '34%',
    width: 74,
    alignItems: 'center',
    gap: 2,
    paddingVertical: 8,
    backgroundColor: 'rgba(0,0,0,0.28)',
    borderTopLeftRadius: 14,
    borderBottomLeftRadius: 14,
  },
  benchLabel: { color: 'rgba(255,255,255,0.7)', fontSize: 9, fontWeight: '900', letterSpacing: 1, marginBottom: 2 },
  pitchPlayer: { width: 96, alignItems: 'center', gap: 2 },
  pitchRing: { borderWidth: 2, borderColor: 'rgba(255,255,255,0.7)', borderRadius: 99, padding: 2 },
  crown: { position: 'absolute', top: -14, zIndex: 2, fontSize: 18 },
  pitchName: { color: '#fff', fontSize: 13, fontWeight: '900' },
  pitchNote: { color: 'rgba(255,255,255,0.75)', fontSize: 11, fontWeight: '600' },
  quote: { color: C.muted, fontSize: 12, fontStyle: 'italic', textAlign: 'center' },
  holder: {
    borderRadius: 20,
    overflow: 'hidden',
    paddingVertical: S.xl,
    paddingHorizontal: S.lg,
    gap: 6,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#E7B95F',
  },
  holderStars: { color: '#E7B95F', fontSize: 13, letterSpacing: 6, marginBottom: 4 },
  holderComp: { color: '#E7B95F', fontSize: 13, fontWeight: '900', letterSpacing: 2, marginTop: 8 },
  holderKicker: { color: '#C9B48A', fontSize: 11, fontWeight: '800', letterSpacing: 3 },
  holderTeam: { color: '#FFF4DC', fontFamily: Fonts.serif, fontSize: 32, fontWeight: '700', textAlign: 'center' },
  holderEd: { color: '#C9B48A', fontSize: 13, fontWeight: '600' },
});
