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
import { getLeague, getMyLeagues } from '@/lib/manager';
import { monthLabel } from '@/lib/player-photo';
import type {
  Article,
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
import { Card, Row, T } from './ui';

const WEEK = 7 * 86_400_000;

/* ---------- Ton prochain rendez-vous : une seule carte, centrée sur toi ---------- */

/** Trêve : ni five ni compétition dans les 14 prochains jours. */
const TREVE_DAYS = 14;
export function isTreve(five: FiveBundle | null, comp: Tournament | null | undefined) {
  const soon = (iso: string | null | undefined) => !!iso && new Date(iso).getTime() - Date.now() < TREVE_DAYS * 86_400_000;
  return !soon(five?.five.date) && !soon(comp?.date);
}

export function NextEvent({
  five,
  comp,
  busy = false,
}: {
  five: FiveBundle | null;
  comp: Tournament | null | undefined;
  /** Soirée FIFAC League ou match en direct : jamais de bandeau Trêve */
  busy?: boolean;
}) {
  const fiveAt = five ? new Date(five.five.date).getTime() : Infinity;
  const compAt = comp?.date ? new Date(comp.date).getTime() : Infinity;
  if (!busy && isTreve(five, comp)) return <Treve five={five} comp={comp} />;
  if (!five && !comp) return null;
  if (five && fiveAt <= compAt) return <NextFive b={five} />;
  return comp ? <NextComp t={comp} /> : null;
}

/** Bandeau « Trêve FIFAC » : rien de prévu pour l'instant, avec le prochain rendez-vous s'il est connu. */
function Treve({ five, comp }: { five: FiveBundle | null; comp: Tournament | null | undefined }) {
  const fiveAt = five ? new Date(five.five.date).getTime() : Infinity;
  const compAt = comp?.date ? new Date(comp.date).getTime() : Infinity;
  const next =
    fiveAt <= compAt && five
      ? { label: five.five.kind === 'entrainement' ? 'Five' : 'Five officiel', date: five.five.date, go: `/five/${five.five.id}` }
      : comp?.date
        ? { label: comp.name, date: comp.date, go: `/tournoi/${comp.id}` }
        : null;
  const d = next ? daysUntil(next.date) : null;
  return (
    <Card onPress={next ? () => router.push(next.go as never) : undefined} style={{ gap: S.sm, borderColor: C.border }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Text style={styles.kicker}>⏸️ TRÊVE FIFAC</Text>
        {d !== null && d >= 0 && <Text style={styles.countdown}>J-{d}</Text>}
      </Row>
      <T variant="h2">C&apos;est la trêve 🏖️</T>
      <T style={{ color: C.muted }}>Pas de five ni de compétition pour l&apos;instant. Repose tes jambes, ça repart bientôt.</T>
      {next ? (
        <T variant="small" style={{ color: C.gold, fontWeight: '800' }}>
          Prochain rendez-vous : {next.label} ·{' '}
          {new Date(next.date).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })} ›
        </T>
      ) : (
        <T variant="small" style={{ color: C.faint }}>
          Le prochain rendez-vous sera annoncé ici.
        </T>
      )}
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
    <Card gold={official} onPress={() => router.push(`/five/${f.id}`)} style={{ gap: S.md }}>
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
    <Card gold onPress={() => router.push(`/tournoi/${t.id}`)} style={{ gap: S.md }}>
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
    </Pressable>
  );
}

/* ---------- Cette semaine dans la FIFAC : les moments forts des 7 derniers jours ---------- */

type Item = { key: string; emoji: string; text: string; sub?: string; thumb?: string | null; go: () => void };

async function getWeek(): Promise<Item[]> {
  const since = new Date(Date.now() - WEEK).toISOString();
  const [photos, likes, profiles, fives, ratings, matches, goals, players, articles, tournaments, leagues] = await Promise.all([
    backend.list<Photo>('photos', { order: { column: 'created_at', ascending: false }, limit: 60 }).catch(() => [] as Photo[]),
    backend.list<PhotoLike>('photo_likes', { columns: 'photo_id,user_id' }).catch(() => [] as PhotoLike[]),
    backend.list<Profile>('profiles').catch(() => [] as Profile[]),
    backend.list<Five>('fives', { order: { column: 'date', ascending: false }, limit: 20 }).catch(() => [] as Five[]),
    backend.list<FiveRating>('five_ratings').catch(() => [] as FiveRating[]),
    backend.list<Match>('matches').catch(() => [] as Match[]),
    backend.list<Goal>('goals').catch(() => [] as Goal[]),
    backend.list<Player>('players', { columns: 'id,name,profile_id' }).catch(() => [] as Player[]),
    backend.list<Article>('articles', { order: { column: 'published_at', ascending: false }, limit: 5 }).catch(() => [] as Article[]),
    backend.list<Tournament>('tournaments').catch(() => [] as Tournament[]),
    getMyLeagues().catch(() => null),
  ]);

  const nameOf = (id: string | null | undefined) => profiles.find((p) => p.id === id)?.pseudo ?? 'Un joueur';
  const items: Item[] = [];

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
    const day = new Date(rated.date).toLocaleDateString('fr-FR', { weekday: 'long' });
    items.push({
      key: 'best',
      emoji: '⭐',
      text: `${nameOf(best.user_id)}, ${String(best.rating).replace('.', ',')}/10`,
      sub: `Meilleure note du five de ${day}`,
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

  // 👋 Les nouveaux membres : une ligne par personne (on ouvre son profil). Le compte de vérification d'Apple n'apparaît pas.
  const openProfile = (id: string) => () => router.push({ pathname: '/joueur/[id]', params: { id } });
  const fresh = profiles.filter(
    (p) => ((p as Profile & { created_at?: string }).created_at ?? '') >= since && !/review/i.test(p.pseudo ?? ''),
  );
  fresh.slice(0, 3).forEach((p, i) =>
    items.push({
      key: `new-${p.id}`,
      emoji: '👋',
      text: `Bienvenue à ${p.pseudo}`,
      sub:
        i === 2 && fresh.length > 3
          ? `Et ${fresh.length - 3} autre${fresh.length > 4 ? 's' : ''} nouveaux cette semaine`
          : 'Nouveau dans la FIFAC',
      go: openProfile(p.id),
    }),
  );

  // 🎂 Les anniversaires des 7 prochains jours : une ligne par personne
  const soon = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(Date.now() + i * 86_400_000);
    return `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });
  profiles
    .filter((p) => p.birthday && soon.includes(p.birthday) && !/review/i.test(p.pseudo ?? ''))
    .slice(0, 3)
    .forEach((p) =>
      items.push({
        key: `bday-${p.id}`,
        emoji: '🎂',
        text: p.pseudo,
        sub: soon[0] === p.birthday ? "Anniversaire aujourd'hui 🎉" : `Anniversaire le ${birthdayLabel(p.birthday!)}`,
        go: openProfile(p.id),
      }),
    );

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

  // 📰 Un nouvel article (autre que la une)
  const art = articles.find((a, i) => i > 0 && a.published_at >= since); // la première est déjà « À la une »
  if (art)
    items.push({ key: 'art', emoji: '📰', text: art.title, sub: 'Nouveau dans le Journal', go: () => router.push(`/article/${art.id}`) });

  // 🎮 Le leader de ma ligue FIFAC Manager
  const league = leagues?.leagues.find((l) => l.status === 'en_cours');
  if (league) {
    const b = await getLeague(league.id).catch(() => null);
    const lead = b?.standings[0];
    if (lead && lead.played > 0)
      items.push({
        key: 'mgr',
        emoji: '🎮',
        text: `${lead.member.team_name} mène ${league.name}`,
        sub: `${lead.points} pts · FIFAC Manager`,
        go: () => router.push(`/jeux/manager/${league.id}`),
      });
  }
  return items;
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
            <Text style={styles.itemText} numberOfLines={1}>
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
  countdown: { color: C.gold, fontSize: 22, fontWeight: '900' },
  bar: { height: 6, borderRadius: 3, backgroundColor: C.border, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: C.gold, borderRadius: 3 },
  status: { flexDirection: 'row', alignItems: 'center', gap: S.sm },
  cta: { backgroundColor: C.gold, borderRadius: R.pill, paddingVertical: 12, alignItems: 'center' },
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
