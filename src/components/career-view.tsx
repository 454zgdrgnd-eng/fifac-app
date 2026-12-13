import Ionicons from '@expo/vector-icons/Ionicons';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useState, type ReactNode } from 'react';

import { HALL_OF_FAME } from '@/config';
import { C, R, S } from '@/constants/theme';
import type { Career } from '@/lib/career';
import { tap } from '@/lib/haptics';
import { Card, MAX_WIDTH, Row, T } from './ui';

export const plural = (n: number, w: string) => `${n} ${w}${n > 1 ? 's' : ''}`;

const POS_SHORT: Record<string, string> = { Gardien: 'GB', Défenseur: 'DEF', Milieu: 'MIL', Attaquant: 'ATT' };

/** Carte joueur + progression Hall of Fame + palmarès (sans buts ni matchs : l'historique n'est pas complet). */
export function CareerView({ c, own, photo, onPhoto }: { c: Career; own?: boolean; photo?: string | null; onPhoto?: () => void }) {
  return (
    <>
      <CardDeck>
        <PlayerCard c={c} photo={photo ?? c.photo} onPhoto={onPhoto} />
      </CardDeck>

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

/**
 * Cartes spéciales qu'un joueur pourra gagner, rangées derrière sa carte ordinaire.
 * Pour l'instant aucune n'est attribuée : on les voit, vides, « à débloquer ».
 */
export const SPECIAL_CARDS = [
  { key: 'semaine', label: 'Équipe de la semaine', icon: 'people' },
  { key: 'joueur_mois', label: 'Joueur du mois', icon: 'star' },
  { key: 'gardien_mois', label: 'Gardien du mois', icon: 'hand-left' },
  { key: 'mvp_finale', label: 'MVP de la finale', icon: 'trophy' },
] as const;

const CARD_W = 200;
const GAP = 16;

/** La carte ordinaire devant, les cartes spéciales derrière : on fait glisser pour les voir. */
function CardDeck({ children }: { children: ReactNode }) {
  const { width } = useWindowDimensions();
  const inner = Math.min(width, MAX_WIDTH);
  const side = Math.max(S.lg, (inner - CARD_W) / 2);
  const [index, setIndex] = useState(0);
  const total = SPECIAL_CARDS.length + 1;
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / (CARD_W + GAP));
    if (i !== index) setIndex(Math.max(0, Math.min(total - 1, i)));
  };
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
        <View style={{ width: CARD_W }}>{children}</View>
        {SPECIAL_CARDS.map((s) => (
          <View key={s.key} style={styles.locked}>
            <Ionicons name={s.icon} size={34} color={C.faint} />
            <Text style={styles.lockedTitle}>{s.label}</Text>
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
    </View>
  );
}

function PlayerCard({ c, photo, onPhoto }: { c: Career; photo?: string | null; onPhoto?: () => void }) {
  const inducted = c.hof.inducted;
  return (
    <View style={[styles.card, inducted && { borderColor: C.goldLight }]}>
      {!!photo && (
        <>
          <Image source={{ uri: photo }} style={styles.photo} resizeMode="cover" />
          <View style={styles.shade} />
        </>
      )}
      {onPhoto && (
        <Pressable
          onPress={() => {
            tap();
            onPhoto();
          }}
          style={styles.camera}
          hitSlop={10}
          accessibilityLabel="Changer la photo de la carte">
          <Ionicons name="camera" size={16} color={C.bg} />
        </Pressable>
      )}
      <View style={styles.cardTop}>
        <View>
          <Text style={styles.rating}>{c.rating}</Text>
          <Text style={styles.pos}>{c.profile.position ? POS_SHORT[c.profile.position] : '—'}</Text>
        </View>
        {inducted && (
          <View style={styles.hofBadge}>
            <Ionicons name="star" size={12} color={C.bg} />
            <Text style={styles.hofBadgeText}>HALL OF FAME</Text>
          </View>
        )}
      </View>
      {photo ? (
        <View />
      ) : (
        <Text style={styles.initials}>
          {(c.profile.pseudo.replace(/[^\p{L}\p{N}]/gu, '') || c.profile.pseudo).slice(0, 2).toUpperCase()}
        </Text>
      )}
      <View style={styles.nameBar}>
        <Text numberOfLines={1} style={styles.pseudo}>
          {c.profile.pseudo}
        </Text>
      </View>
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
    height: 260,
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
