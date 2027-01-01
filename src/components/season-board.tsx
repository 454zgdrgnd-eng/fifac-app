import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Face } from '@/components/face';
import { Button, Card, Row, SectionTitle, T, type IconName } from '@/components/ui';
import { C, R, S } from '@/constants/theme';
import type { SeasonData, SeasonPlayer } from '@/lib/season';
import { SEASON } from '@/config';
import { useLoad } from '@/hooks/use-load';
import { backend } from '@/lib/backend';
import type { FiveRating } from '@/lib/types';

/**
 * Stats de la saison, sans classement général : un tableau d'honneur par catégorie (chiffres que tout le monde comprend),
 * mes stats en premier, et un comparateur. Le Ballon d'Or reste décerné par le Président.
 */
export type Cat = {
  key: string;
  icon: IconName;
  title: string;
  unit: (n: number) => string;
  value: (p: SeasonPlayer) => number;
  /** Qui peut être classé dans cette catégorie (ex. les gardiens entre eux). */
  who?: (p: SeasonPlayer) => boolean;
  /** Petite règle sous le titre (ex. « 3 fives notés minimum »). */
  hint?: string;
  /** Classé du plus petit au plus grand (ex. buts encaissés par match). */
  lowerIsBetter?: boolean;
  /** Qui a assez joué pour être classé (par défaut : une valeur au-dessus de 0). */
  eligible?: (p: SeasonPlayer) => boolean;
};

const dec = (n: number) => n.toFixed(1).replace('.', ',');
/** Buts encaissés par son équipe, en moyenne par match. */
export const concededAvg = (p: SeasonPlayer) => (p.matches ? p.conceded / p.matches : 0);

const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;

/** Onglet FIFAC League : tout ce qui se joue aux fives. */
export const FIVE_CATEGORIES: Cat[] = [
  {
    key: 'note',
    icon: 'star',
    title: 'Meilleure note moyenne',
    hint: '3 fives notés minimum',
    unit: (n) => `${n.toFixed(1).replace('.', ',')}/10`,
    value: (p) => (p as SeasonPlayer & { avg?: number }).avg ?? 0,
  },
  { key: 'totw', icon: 'people', title: 'Équipe de la semaine', unit: (n) => plural(n, 'sélection', 'sélections'), value: (p) => p.weekly },
  { key: 'mois', icon: 'ribbon', title: 'Joueur du mois', unit: (n) => plural(n, 'fois', 'fois'), value: (p) => p.monthly },
];

/** Onglet Saison : les compétitions. */
export const CATEGORIES: Cat[] = [
  { key: 'titres', icon: 'trophy', title: 'Titres', unit: (n) => plural(n, 'titre', 'titres'), value: (p) => p.titles },
  { key: 'buts', icon: 'football', title: 'Meilleurs buteurs', unit: (n) => plural(n, 'but', 'buts'), value: (p) => p.goals },
  {
    key: 'gardiens',
    icon: 'hand-left',
    title: 'Meilleurs gardiens',
    hint: 'Moins de buts pris par match · 3 matchs minimum',
    unit: (n) => `${dec(n)} pris/match`,
    value: concededAvg,
    who: (p) => p.isKeeper,
    lowerIsBetter: true,
    eligible: (p) => p.matches >= 3,
  },
  { key: 'motm', icon: 'medal', title: 'Hommes du match', unit: (n) => plural(n, 'fois', 'fois'), value: (p) => p.motm },
];

/** Classement d'une catégorie : ex æquo au même rang (1, 2, 2, 4…). */
export function rankOf(cat: Cat, players: SeasonPlayer[]) {
  const list = players
    .filter((p) => (cat.who ? cat.who(p) : true) && (cat.eligible ? cat.eligible(p) : cat.value(p) > 0))
    .sort((a, b) => (cat.lowerIsBetter ? cat.value(a) - cat.value(b) : cat.value(b) - cat.value(a)) || a.name.localeCompare(b.name));
  // Ex æquo comparés au centième (les moyennes ne tombent jamais pile)
  const same = (a: SeasonPlayer, b: SeasonPlayer) => Math.round(cat.value(a) * 100) === Math.round(cat.value(b) * 100);
  let rank = 0;
  return list.map((p, i) => {
    if (i === 0 || !same(p, list[i - 1])) rank = i + 1;
    return { p, rank, v: cat.value(p) };
  });
}

const open = (p: SeasonPlayer) => router.push({ pathname: '/joueur/[id]', params: { id: p.profileId ?? p.key } });
const first = (n: string) => n.split(' ')[0];

export function SeasonBoard({
  data,
  meId,
  cats = CATEGORIES,
  mine = true,
  footer = true,
}: {
  data: SeasonData | { players: SeasonPlayer[] };
  meId: string | null;
  cats?: Cat[];
  /** Afficher « Mes stats » et le comparateur en haut. */
  mine?: boolean;
  footer?: boolean;
}) {
  const [full, setFull] = useState<string | null>(null);
  const players = data.players;
  const me = mine && meId ? players.find((p) => p.profileId === meId) : null;

  const cat = cats.find((c) => c.key === full);
  if (cat) return <FullList cat={cat} players={players} meId={meId} onBack={() => setFull(null)} />;

  return (
    <View style={{ gap: S.lg }}>
      {/* Mes stats : ce qu'on regarde en premier */}
      {me && <MyStats me={me} players={players} />}

      {mine && <Button title="Comparer deux joueurs" icon="git-compare" variant="ghost" onPress={() => router.push('/comparer')} />}

      <SectionTitle>Tableau d&apos;honneur</SectionTitle>
      {cats.map((c) => {
        const r = rankOf(c, players);
        if (!r.length) return null;
        return (
          <Card key={c.key} onPress={() => setFull(c.key)} link="Voir tout" style={{ gap: S.md }}>
            <Row style={{ gap: S.sm }}>
              <View style={styles.catIcon}>
                <Ionicons name={c.icon} size={16} color={C.gold} />
              </View>
              <View style={{ flex: 1 }}>
                <T style={{ fontWeight: '900' }}>{c.title}</T>
                {!!c.hint && (
                  <T variant="small" style={{ color: C.faint }}>
                    {c.hint}
                  </T>
                )}
              </View>
            </Row>
            <Podium rows={r.slice(0, 3)} unit={c.unit} />
          </Card>
        );
      })}

      {footer && (
        <View style={styles.note}>
          <Ionicons name="trophy" size={16} color={C.gold} />
          <T variant="small" style={{ color: C.muted, flex: 1 }}>
            Le Ballon d&apos;Or et les trophées de fin de saison sont décernés par le Président. Les stats l&apos;aident, elles ne décident
            pas.
          </T>
        </View>
      )}
    </View>
  );
}

/** Podium : 2e à gauche, 1er au centre (plus haut), 3e à droite. */
function Podium({ rows, unit }: { rows: { p: SeasonPlayer; rank: number; v: number }[]; unit: (n: number) => string }) {
  const order = [rows[1], rows[0], rows[2]];
  const heights = [54, 74, 40];
  // La médaille suit le rang, pas la place sur le podium : deux ex æquo à la 1re place ont tous les deux l'or
  const medal = (rank: number) => (rank === 1 ? '🥇' : rank === 2 ? '🥈' : '🥉');
  return (
    <Row style={{ alignItems: 'flex-end', gap: S.sm }}>
      {order.map((x, i) =>
        x ? (
          <Pressable key={x.p.key} onPress={() => open(x.p)} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
            <View style={[styles.podFace, i === 1 && { borderColor: C.gold }]}>
              <Face name={x.p.name} id={x.p.profileId ?? x.p.key} size={i === 1 ? 52 : 42} />
            </View>
            <Text style={styles.podName} numberOfLines={1}>
              {first(x.p.name)}
            </Text>
            <Text style={styles.podValue}>{unit(x.v)}</Text>
            <View style={[styles.step, { height: heights[i] }, i === 1 && { backgroundColor: C.goldSoft, borderColor: C.gold }]}>
              <Text style={styles.medal}>{medal(x.rank)}</Text>
            </View>
          </Pressable>
        ) : (
          <View key={`empty-${i}`} style={{ flex: 1 }} />
        ),
      )}
    </Row>
  );
}

function MyStats({ me, players }: { me: SeasonPlayer; players: SeasonPlayer[] }) {
  // Un gardien voit ses stats de gardien : clean sheets et buts encaissés par match
  const tiles: [string, string][] = me.isKeeper
    ? [
        ['Titres', String(me.titles)],
        ['Clean sheets', String(me.cleanSheets)],
        ['Buts pris/match', me.matches ? dec(concededAvg(me)) : '–'],
        ['H. du match', String(me.motm)],
      ]
    : [
        ['Titres', String(me.titles)],
        ['Buts', String(me.goals)],
        ['H. du match', String(me.motm)],
      ];
  // Mes meilleures places dans le tableau d'honneur
  const places = CATEGORIES.map((c) => ({ c, r: rankOf(c, players).find((x) => x.p.key === me.key) }))
    .filter((x) => x.r)
    .sort((a, b) => a.r!.rank - b.r!.rank)
    .slice(0, 3);
  return (
    <Card gold onPress={() => open(me)} link="Ma fiche" style={{ gap: S.md }}>
      <Row style={{ gap: S.md }}>
        <Face name={me.name} id={me.profileId ?? me.key} size={44} />
        <View style={{ flex: 1 }}>
          <T variant="label" style={{ color: C.gold }}>
            Mes stats
          </T>
          <T style={{ fontWeight: '900' }}>{me.name}</T>
        </View>
      </Row>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        {tiles.map(([l, v]) => (
          <View key={l} style={{ alignItems: 'center', flex: 1 }}>
            <Text style={styles.myValue}>{v}</Text>
            <Text style={styles.myLabel}>{l}</Text>
          </View>
        ))}
      </Row>
      {!!places.length && (
        <Row style={{ flexWrap: 'wrap', gap: 6 }}>
          {places.map(({ c, r }) => (
            <View key={c.key} style={styles.place}>
              <Text style={styles.placeText}>
                {r!.rank === 1 ? '🥇 ' : ''}
                {r!.rank}
                {r!.rank === 1 ? 'er' : 'e'} · {c.title.replace(/^(Meilleurs|Les plus) /, '')}
              </Text>
            </View>
          ))}
        </Row>
      )}
    </Card>
  );
}

function FullList({ cat, players, meId, onBack }: { cat: Cat; players: SeasonPlayer[]; meId: string | null; onBack: () => void }) {
  const rows = rankOf(cat, players);
  return (
    <View style={{ gap: S.md }}>
      <Pressable onPress={onBack} hitSlop={10} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <Ionicons name="chevron-back" size={18} color={C.gold} />
        <T style={{ color: C.gold, fontWeight: '800' }}>Tableau d&apos;honneur</T>
      </Pressable>
      <Row style={{ gap: S.sm }}>
        <View style={styles.catIcon}>
          <Ionicons name={cat.icon} size={16} color={C.gold} />
        </View>
        <T variant="h2">{cat.title}</T>
      </Row>
      <Card style={{ gap: 2 }}>
        {rows.map(({ p, rank, v }) => (
          <Pressable key={p.key} onPress={() => open(p)} style={[styles.row, p.profileId === meId && styles.meRow]}>
            <Text style={[styles.rank, rank <= 3 && { color: C.gold }]}>{rank}</Text>
            <Face name={p.name} id={p.profileId ?? p.key} size={30} />
            <T style={{ flex: 1, fontWeight: '700' }} numberOfLines={1}>
              {p.name}
            </T>
            <Text style={styles.rowValue}>{cat.unit(v)}</Text>
            <Ionicons name="chevron-forward" size={14} color={C.faint} />
          </Pressable>
        ))}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  catIcon: { width: 28, height: 28, borderRadius: 8, backgroundColor: C.goldSoft, alignItems: 'center', justifyContent: 'center' },
  podFace: { borderRadius: 40, borderWidth: 2, borderColor: C.border, padding: 2 },
  podName: { color: C.text, fontWeight: '800', fontSize: 13, maxWidth: '100%' },
  podValue: { color: C.gold, fontWeight: '900', fontSize: 12 },
  step: {
    alignSelf: 'stretch',
    borderTopLeftRadius: R.sm,
    borderTopRightRadius: R.sm,
    backgroundColor: C.cardAlt,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  medal: { fontSize: 20 },
  myValue: { color: C.text, fontSize: 24, fontWeight: '900' },
  myLabel: { color: C.muted, fontSize: 11, fontWeight: '700', textAlign: 'center' },
  place: { backgroundColor: C.goldSoft, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
  placeText: { color: C.gold, fontSize: 12, fontWeight: '800' },
  note: { flexDirection: 'row', gap: S.sm, alignItems: 'flex-start', padding: S.md, borderRadius: R.md, backgroundColor: C.card },
  row: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingVertical: 8 },
  meRow: { backgroundColor: C.goldSoft, borderRadius: R.sm, marginHorizontal: -8, paddingHorizontal: 8 },
  rank: { color: C.muted, width: 24, fontWeight: '900', textAlign: 'center' },
  rowValue: { color: C.gold, fontWeight: '900', fontSize: 14 },
});

/**
 * Onglet FIFAC League : le tableau d'honneur des fives (note moyenne, équipe de la semaine, joueur du mois).
 * La note moyenne ne compte que les fives de la saison, avec 3 fives notés minimum.
 */
export function FivesBoard({ data, meId }: { data: SeasonData; meId: string | null }) {
  const avg = useLoad(async () => {
    const [ratings, fives] = await Promise.all([
      backend.list<FiveRating>('five_ratings').catch(() => [] as FiveRating[]),
      backend.list<{ id: string; date: string }>('fives', { columns: 'id,date' }).catch(() => [] as { id: string; date: string }[]),
    ]);
    const inSeason = new Set(fives.filter((f) => f.date >= SEASON.start && f.date <= `${SEASON.end}T23:59`).map((f) => f.id));
    const by = new Map<string, number[]>();
    ratings.filter((r) => inSeason.has(r.five_id)).forEach((r) => by.set(r.user_id, [...(by.get(r.user_id) ?? []), r.rating]));
    return new Map([...by].filter(([, v]) => v.length >= 3).map(([id, v]) => [id, v.reduce((a, b) => a + b, 0) / v.length]));
  });
  const players = data.players.map((p) => ({ ...p, avg: (p.profileId && avg.data?.get(p.profileId)) || 0 }));
  return <SeasonBoard data={{ players }} meId={meId} cats={FIVE_CATEGORIES} mine={false} footer={false} />;
}
