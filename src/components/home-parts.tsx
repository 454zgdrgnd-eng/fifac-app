import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { C, R, S } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { daysUntil, fmtDate } from '@/lib/api';
import { backend } from '@/lib/backend';
import { findCareer, getCareersCached } from '@/lib/career';
import { CARD_KINDS } from '@/lib/cards';
import type { FiveBundle } from '@/lib/fives';
import type { Article, FiveRating, MonthlyAward, Photo, Tournament, WeeklyTeam } from '@/lib/types';

import { RegistrationBadge } from './registration-badge';
import { Card, Row, T, type IconName } from './ui';

const WEEK = 7 * 86_400_000;
const recent = (iso?: string | null) => !!iso && Date.now() - new Date(iso).getTime() < WEEK;

/* ---------- Ton prochain rendez-vous : une seule carte, centrée sur toi ---------- */

export function NextEvent({ five, comp }: { five: FiveBundle | null; comp: Tournament | null | undefined }) {
  const fiveAt = five ? new Date(five.five.date).getTime() : Infinity;
  const compAt = comp?.date ? new Date(comp.date).getTime() : Infinity;
  if (!five && !comp) return null;
  if (five && fiveAt <= compAt) return <NextFive b={five} />;
  return comp ? <NextComp t={comp} /> : null;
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
          <Text style={[styles.badge, official ? styles.badgeGold : styles.badgeGrey]}>{official ? 'OFFICIEL' : 'ENTRAÎNEMENT'}</Text>
        </Row>
        {d !== null && d > 0 && <Text style={styles.countdown}>J-{d}</Text>}
        {d === 0 && <Text style={styles.countdown}>Ce soir</Text>}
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
            {place ? `Tu es inscrit · place ${place}/${f.capacity}` : `Liste d'attente · n°${b.myRank ?? '?'}`}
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
        {d !== null && d > 0 && <Text style={styles.countdown}>J-{d}</Text>}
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

/* ---------- Cette semaine dans la FIFAC : un petit fil, les nouveautés des 7 derniers jours ---------- */

type Item = { key: string; icon: IconName; color: string; text: string; at: string; go: () => void };

async function getWeek(): Promise<Item[]> {
  const since = new Date(Date.now() - WEEK).toISOString();
  const [weekly, monthly, photos, articles, tournaments, careers] = await Promise.all([
    backend.list<WeeklyTeam>('weekly_teams', { order: { column: 'date', ascending: false }, limit: 1 }).catch(() => []),
    backend.list<MonthlyAward & { created_at?: string }>('monthly_awards').catch(() => []),
    backend
      .list<Photo>('photos', { order: { column: 'created_at', ascending: false }, limit: 60 })
      .then((l) => l.filter((p) => p.created_at >= since))
      .catch(() => [] as Photo[]),
    backend.list<Article>('articles', { order: { column: 'published_at', ascending: false }, limit: 5 }).catch(() => [] as Article[]),
    backend.list<Tournament>('tournaments').catch(() => [] as Tournament[]),
    getCareersCached().catch(() => []),
  ]);
  const items: Item[] = [];
  const w = weekly[0];
  if (w && recent(w.date))
    items.push({
      key: 'totw',
      icon: 'people',
      color: C.gold,
      text: "L'équipe de la semaine est sortie",
      at: w.date,
      go: () => router.push('/equipe-semaine'),
    });
  monthly
    .filter((m) => recent(m.created_at))
    .slice(0, 2)
    .forEach((m) =>
      items.push({
        key: `m-${m.id}`,
        icon: 'star',
        color: C.gold,
        text: `${m.name} est ${m.category === 'gardien' ? 'gardien' : 'joueur'} du mois`,
        at: m.created_at!,
        go: () => router.push('/joueurs-du-mois'),
      }),
    );
  careers
    .flatMap((c) => c.allCards.filter((x) => recent(x.revealedAt)).map((x) => ({ c, x })))
    .sort((a, b) => (a.x.revealedAt! < b.x.revealedAt! ? 1 : -1))
    .slice(0, 3)
    .forEach(({ c, x }) =>
      items.push({
        key: `c-${x.uid}`,
        icon: 'albums',
        color: CARD_KINDS[x.kind].color,
        text: `${c.cardName} a débloqué une carte ${CARD_KINDS[x.kind].name}`,
        at: x.revealedAt!,
        go: () => router.push('/collection'),
      }),
    );
  if (photos.length)
    items.push({
      key: 'photos',
      icon: 'images',
      color: C.text,
      text: `${photos.length} nouvelle${photos.length > 1 ? 's' : ''} photo${photos.length > 1 ? 's' : ''}`,
      at: photos.map((p) => p.created_at).sort().pop()!,
      go: () => router.push('/journal'),
    });
  articles
    .slice(1)
    .filter((a) => recent(a.published_at))
    .slice(0, 2)
    .forEach((a) =>
      items.push({
        key: `a-${a.id}`,
        icon: 'newspaper',
        color: C.text,
        text: a.title,
        at: a.published_at,
        go: () => router.push(`/article/${a.id}`),
      }),
    );
  tournaments
    .filter((t) => t.status === 'termine' && recent(t.date) && !t.test)
    .forEach((t) =>
      items.push({
        key: `t-${t.id}`,
        icon: 'trophy',
        color: C.gold,
        text: `Résultats : ${[t.name, t.edition].filter(Boolean).join(' · ')}`,
        at: t.date!,
        go: () => router.push(`/tournoi/${t.id}`),
      }),
    );
  return items.sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, 6);
}

const ago = (iso: string) => {
  const h = Math.floor((Date.now() - new Date(iso).getTime()) / 3_600_000);
  return h < 1 ? "à l'instant" : h < 24 ? `il y a ${h} h` : `il y a ${Math.floor(h / 24)} j`;
};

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
          <View style={[styles.dot, { backgroundColor: `${x.color}22` }]}>
            <Ionicons name={x.icon} size={16} color={x.color} />
          </View>
          <Text style={styles.itemText} numberOfLines={2}>
            {x.text}
          </Text>
          <Text style={styles.itemAgo}>{ago(x.at)}</Text>
        </Pressable>
      ))}
    </Card>
  );
}

/* ---------- Ma saison : ses chiffres en un coup d'œil ---------- */

export function MySeasonMini({ userId }: { userId: string }) {
  const { data } = useLoad(async () => {
    const [ratings, careers] = await Promise.all([
      backend.list<FiveRating>('five_ratings', { eq: { user_id: userId } }).catch(() => [] as FiveRating[]),
      getCareersCached().catch(() => []),
    ]);
    const c = findCareer(careers, { profile_id: userId, name: '' });
    return {
      fives: ratings.length,
      avg: ratings.length ? ratings.reduce((a, r) => a + r.rating, 0) / ratings.length : null,
      cards: c?.cards.length ?? 0,
      rating: c?.rating ?? null,
    };
  }, [userId]);
  if (!data) return null;
  const tiles: [string, string][] = [
    ['Fives joués', String(data.fives)],
    ['Moyenne', data.avg !== null ? data.avg.toFixed(1).replace('.', ',') : '–'],
    ['Cartes', String(data.cards)],
    ['Note carte', data.rating ? String(data.rating) : '–'],
  ];
  return (
    <Card onPress={() => router.push('/profil')} style={{ gap: S.md }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <T variant="label">Ma saison</T>
        <Ionicons name="chevron-forward" size={16} color={C.muted} />
      </Row>
      <Row style={{ justifyContent: 'space-between' }}>
        {tiles.map(([l, v]) => (
          <View key={l} style={{ alignItems: 'center', flex: 1 }}>
            <Text style={styles.tileN}>{v}</Text>
            <Text style={styles.tileL}>{l}</Text>
          </View>
        ))}
      </Row>
    </Card>
  );
}

const styles = StyleSheet.create({
  kicker: { color: C.muted, fontSize: 11, fontWeight: '900', letterSpacing: 1.2 },
  badge: { fontSize: 10, fontWeight: '900', letterSpacing: 1, paddingHorizontal: 7, paddingVertical: 2, borderRadius: R.pill, overflow: 'hidden' },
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
  dot: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  itemText: { flex: 1, color: C.text, fontSize: 14, fontWeight: '600' },
  itemAgo: { color: C.faint, fontSize: 11 },
  tileN: { color: C.gold, fontSize: 22, fontWeight: '900' },
  tileL: { color: C.muted, fontSize: 11, marginTop: 2 },
});
