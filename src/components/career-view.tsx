import Ionicons from '@expo/vector-icons/Ionicons';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { useState } from 'react';

import { HALL_OF_FAME } from '@/config';
import { C, R, S } from '@/constants/theme';
import type { Career } from '@/lib/career';
import { boostStats, CARD_H, CARD_W, FutCard } from './fut-card';
import { Card, MAX_WIDTH, Row, T, type IconName } from './ui';

export const plural = (n: number, w: string) => `${n} ${w}${n > 1 ? 's' : ''}`;

/** Carte joueur + progression Hall of Fame + palmarès (sans buts ni matchs : l'historique n'est pas complet). */
export function CareerView({ c, own, photo, onPhoto }: { c: Career; own?: boolean; photo?: string | null; onPhoto?: () => void }) {
  return (
    <>
      <CardDeck c={c} photo={photo ?? c.photo} onPhoto={onPhoto} />

      <HallOfFameProgress c={c} own={own} />

      {(c.titles.length > 0 || c.awards.length > 0 || c.podiums.length > 0 || c.monthly.length > 0) && (
        <Card style={{ gap: S.sm }}>
          <T variant="label">Palmarès</T>
          {[
            ...c.titles.filter((x) => !x.past).map((x) => ({ label: x.label, icon: 'trophy' as const, past: false })),
            ...c.awards.filter((x) => !x.past).map((x) => ({ label: x.label, icon: 'medal' as const, past: false })),
            ...c.podiums.map((label) => ({ label, icon: 'podium' as const, past: false })),
            ...c.monthly.map((label) => ({ label, icon: 'ribbon' as const, past: false })),
            ...(c.titles.some((x) => x.past)
              ? [{ label: plural(c.titles.filter((x) => x.past).length, 'titre') + ' avant l’appli', icon: 'trophy' as const, past: true }]
              : []),
            ...(c.awards.some((x) => x.past)
              ? [
                  {
                    label: plural(c.awards.filter((x) => x.past).length, 'récompense') + ' avant l’appli',
                    icon: 'medal' as const,
                    past: true,
                  },
                ]
              : []),
          ].map((x, i) => (
            <Row key={i}>
              <Ionicons name={x.icon} size={16} color={x.past ? C.faint : C.gold} />
              <T style={[{ flex: 1 }, x.past && { color: C.muted }]}>{x.label}</T>
            </Row>
          ))}
        </Card>
      )}
    </>
  );
}

const GAP = 16;

/**
 * La collection du joueur, façon FUT : la carte ordinaire devant, puis ses cartes spéciales
 * (données par le président), puis celles qu'il n'a pas encore, à débloquer.
 */
function CardDeck({ c, photo, onPhoto }: { c: Career; photo?: string | null; onPhoto?: () => void }) {
  const { width } = useWindowDimensions();
  const inner = Math.min(width, MAX_WIDTH);
  const side = Math.max(S.lg, (inner - CARD_W) / 2);
  const [index, setIndex] = useState(0);
  const owned = new Set(c.specials.map((s) => s.type_id));
  const locked = c.cardTypes.filter((t) => !owned.has(t.id));
  const total = 1 + c.specials.length + locked.length;
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / (CARD_W + GAP));
    if (i !== index) setIndex(Math.max(0, Math.min(total - 1, i)));
  };
  const pos = c.profile.position;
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
          name={c.profile.pseudo}
          rating={c.rating}
          position={pos}
          photo={photo}
          stats={c.stats}
          hallOfFame={c.hof.inducted}
          onPhoto={onPhoto}
        />
        {c.specials.map((s) => (
          <FutCard
            key={s.id}
            name={c.profile.pseudo}
            rating={s.rating}
            position={pos}
            photo={s.photo_url ?? photo}
            stats={boostStats(c.stats, c.rating, s.rating)}
            special={{ type: s.type, period: s.period }}
          />
        ))}
        {locked.map((t) => (
          <View key={t.id} style={styles.locked}>
            <Ionicons name={t.icon as IconName} size={34} color={C.faint} />
            <Text style={styles.lockedTitle}>{t.name}</Text>
            <View style={styles.lockedPill}>
              <Ionicons name="lock-closed" size={11} color={C.faint} />
              <Text style={styles.lockedText}>À débloquer</Text>
            </View>
          </View>
        ))}
      </ScrollView>
      <View style={styles.dots}>
        {Array.from({ length: total }).map((_, i) => (
          <View key={i} style={[styles.dot, i === index && styles.dotOn]} />
        ))}
      </View>
      {c.specials.length > 0 && (
        <T variant="small" style={{ color: C.muted, textAlign: 'center' }}>
          {c.specials.length + 1} cartes dans sa collection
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
  locked: {
    width: CARD_W,
    height: CARD_H,
    borderRadius: 22,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: C.border,
    backgroundColor: C.card,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    padding: S.md,
  },
  lockedTitle: { color: C.muted, fontSize: 16, fontWeight: '800', textAlign: 'center' },
  lockedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  lockedText: { color: C.faint, fontSize: 11, fontWeight: '700' },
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
