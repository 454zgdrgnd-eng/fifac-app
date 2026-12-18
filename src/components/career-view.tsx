import Ionicons from '@expo/vector-icons/Ionicons';
import { ScrollView, StyleSheet, useWindowDimensions, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { useState } from 'react';

import { HALL_OF_FAME } from '@/config';
import { C, R, S } from '@/constants/theme';
import { CARD_KINDS, cardRating } from '@/lib/cards';
import { CardPack } from './card-pack';
import type { Career } from '@/lib/career';
import { boostStats, CARD_W, FutCard, LockedCard } from './fut-card';
import { Card, MAX_WIDTH, Row, Segmented, T, type IconName } from './ui';

export const plural = (n: number, w: string) => `${n} ${w}${n > 1 ? 's' : ''}`;

/** Carte joueur + progression Hall of Fame + palmarès (sans buts ni matchs : l'historique n'est pas complet). */
export function CareerView({ c, own, photo, onPhoto }: { c: Career; own?: boolean; photo?: string | null; onPhoto?: () => void }) {
  return (
    <>
      {own && <CardPack c={c} />}
      <CardDeck c={c} photo={photo ?? c.photo} onPhoto={onPhoto} />

      <HallOfFameProgress c={c} own={own} />

      <Palmares c={c} />
    </>
  );
}

type PalmaresItem = { label: string; icon: IconName; past: boolean };

/** Palmarès en deux onglets : les trophées collectifs et les trophées individuels (le plus récent d'abord). */
function Palmares({ c }: { c: Career }) {
  const [tab, setTab] = useState<'equipe' | 'perso'>('equipe');
  const past = (n: number, w: string) => ({ label: plural(n, w) + ' avant l’appli', past: true });
  const team: PalmaresItem[] = [
    ...c.titles
      .filter((x) => !x.past)
      .map((x) => ({ label: x.label, icon: 'trophy' as const, past: false }))
      .reverse(),
    ...(c.titles.some((x) => x.past) ? [{ ...past(c.titles.filter((x) => x.past).length, 'titre'), icon: 'trophy' as const }] : []),
  ];
  const solo: PalmaresItem[] = [
    ...c.awards
      .filter((x) => !x.past)
      .map((x) => ({ label: x.label, icon: 'medal' as const, past: false }))
      .reverse(),
    ...c.podiums.map((label) => ({ label, icon: 'podium' as const, past: false })),
    ...c.monthly.map((label) => ({ label, icon: 'ribbon' as const, past: false })),
    ...(c.awards.some((x) => x.past) ? [{ ...past(c.awards.filter((x) => x.past).length, 'récompense'), icon: 'medal' as const }] : []),
  ];
  if (!team.length && !solo.length) return null;
  const list = tab === 'equipe' ? team : solo;
  return (
    <Card style={{ gap: S.sm }}>
      <T variant="label">Palmarès</T>
      <Segmented<'equipe' | 'perso'>
        value={tab}
        onChange={setTab}
        options={[
          { value: 'equipe', label: `Trophées (${team.length})` },
          { value: 'perso', label: `Individuels (${solo.length})` },
        ]}
      />
      {list.length ? (
        list.map((x, i) => (
          <Row key={i}>
            <Ionicons name={x.icon} size={16} color={x.past ? C.faint : C.gold} />
            <T style={[{ flex: 1 }, x.past && { color: C.muted }]}>{x.label}</T>
          </Row>
        ))
      ) : (
        <T variant="small" style={{ color: C.muted }}>
          {tab === 'equipe' ? 'Pas encore de trophée.' : 'Pas encore de trophée individuel.'}
        </T>
      )}
    </Card>
  );
}

const GAP = 16;

/**
 * La collection du joueur, façon FUT : la carte ordinaire devant, puis ses cartes spéciales, de la plus prestigieuse
 * à la plus courante (la plus récente d'abord dans chaque type). Les types pas encore gagnés restent secrets :
 * une seule carte mystère tant qu'il n'en a aucune.
 */
function CardDeck({ c, photo, onPhoto }: { c: Career; photo?: string | null; onPhoto?: () => void }) {
  const { width } = useWindowDimensions();
  const inner = Math.min(width, MAX_WIDTH);
  const side = Math.max(S.lg, (inner - CARD_W) / 2);
  const [index, setIndex] = useState(0);
  const cards = [...c.cards].sort((x, y) => CARD_KINDS[x.kind].sort - CARD_KINDS[y.kind].sort || y.at.localeCompare(x.at));
  const total = 1 + Math.max(1, cards.length);
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / (CARD_W + GAP));
    if (i !== index) setIndex(Math.max(0, Math.min(total - 1, i)));
  };
  const pos = c.profile.position;
  const counts = new Map<string, number>();
  cards.forEach((x) => counts.set(x.kind, (counts.get(x.kind) ?? 0) + 1));
  return (
    <View style={{ gap: S.sm }}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={CARD_W + GAP}
        decelerationRate="fast"
        onScroll={onScroll}
        scrollEventThrottle={32}
        style={{ marginHorizontal: -S.lg, flexGrow: 0 }}
        contentContainerStyle={{ paddingHorizontal: side, gap: GAP }}>
        <FutCard
          name={c.cardName}
          rating={c.rating}
          position={pos}
          photo={photo}
          stats={c.stats}
          hallOfFame={c.hof.inducted}
          onPhoto={onPhoto}
        />
        {cards.length ? (
          cards.map((x) => {
            const r = cardRating(c.rating, x.kind);
            return (
              <FutCard
                key={x.id}
                name={c.cardName}
                rating={r}
                position={pos}
                photo={(x.photo && /\.png($|\?)/i.test(x.photo) ? x.photo : null) ?? photo}
                stats={boostStats(c.stats, c.rating, r)}
                special={{ kind: x.kind, period: x.period, custom: x.custom }}
              />
            );
          })
        ) : (
          <LockedCard title="D’autres cartes se cachent… 👀" icon="help" label="Secret" />
        )}
      </ScrollView>
      <View style={styles.dots}>
        {Array.from({ length: total }).map((_, i) => (
          <View key={i} style={[styles.dot, i === index && styles.dotOn]} />
        ))}
      </View>
      {cards.length > 0 && (
        <T variant="small" style={{ color: C.muted, textAlign: 'center' }}>
          {[...counts.entries()].map(([k, n]) => `${CARD_KINDS[k as keyof typeof CARD_KINDS].badge}${n > 1 ? ` ×${n}` : ''}`).join(' · ')}
        </T>
      )}
    </View>
  );
}

export function HallOfFameProgress({ c, compact, own }: { c: Career; compact?: boolean; own?: boolean }) {
  const rows = [
    { label: 'Compétitions remportées', word: 'titre', n: c.titles.length, max: HALL_OF_FAME.titles },
    { label: 'Récompenses individuelles', word: 'récompense', n: c.awards.length, max: HALL_OF_FAME.awards },
    { label: 'Équipe de la semaine', word: 'sélection', n: c.weekly, max: HALL_OF_FAME.weekly },
  ];
  const missing = rows.filter((r) => r.n < r.max).map((r) => plural(r.max - r.n, r.word));
  return (
    <Card gold={c.hof.inducted} style={{ gap: S.md }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <T variant="label" style={{ color: C.gold }}>
          Hall of Fame
        </T>
        <T variant="small" style={{ color: C.muted }}>
          {c.hof.met}/3 critères
        </T>
      </Row>
      {rows.map((r) => (
        <View key={r.label} style={{ gap: 6 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T variant="small">{r.label}</T>
            <T variant="small" style={{ color: r.n >= r.max ? C.gold : C.muted, fontWeight: '700' }}>
              {Math.min(r.n, r.max)}/{r.max}
            </T>
          </Row>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${Math.min(1, r.n / r.max) * 100}%` }]} />
          </View>
        </View>
      ))}
      {!compact && (
        <T variant="small" style={{ color: c.hof.inducted ? C.gold : C.muted }}>
          {c.hof.inducted ? 'Légende de la FIFAC. Bienvenue au Hall of Fame.' : `Il ${own ? 'te' : 'lui'} manque : ${missing.join(', ')}.`}
        </T>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    alignSelf: 'center',
    width: 200,
    height: 260,
    borderRadius: 22,
    borderWidth: 3,
    borderColor: C.gold,
    backgroundColor: C.wine,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.border },
  dotOn: { backgroundColor: C.gold, width: 16 },
  photo: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 40 },
  shade: { position: 'absolute', left: 0, right: 0, top: 0, height: 90, backgroundColor: 'rgba(0,0,0,0.35)' },
  camera: {
    position: 'absolute',
    right: 10,
    bottom: 50,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: C.gold,
    borderWidth: 2,
    borderColor: C.bg,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  cardTop: { alignSelf: 'stretch', flexDirection: 'row', justifyContent: 'space-between', padding: S.md },
  rating: { color: C.gold, fontSize: 40, fontWeight: '900', lineHeight: 42 },
  pos: { color: C.text, fontSize: 14, fontWeight: '800', letterSpacing: 1 },
  hofBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: C.gold,
    borderRadius: R.pill,
    paddingHorizontal: 7,
    height: 22,
  },
  hofBadgeText: { color: C.bg, fontSize: 9, fontWeight: '900' },
  initials: { color: C.text, fontSize: 64, fontWeight: '900', letterSpacing: -2, marginTop: -S.lg },
  nameBar: { alignSelf: 'stretch', backgroundColor: C.gold, paddingVertical: 10, paddingHorizontal: S.sm },
  pseudo: { color: C.bg, fontSize: 18, fontWeight: '900', textAlign: 'center' },
  track: { height: 8, borderRadius: 4, backgroundColor: C.cardAlt, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: C.gold, borderRadius: 4 },
});
