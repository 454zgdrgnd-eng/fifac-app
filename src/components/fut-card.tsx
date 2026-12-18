import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { C } from '@/constants/theme';
import type { Career } from '@/lib/career';
import { boostStats, type CardKind, type EarnedCard } from '@/lib/cards';
import { TemplateCard } from './template-card';
import type { IconName } from './ui';

/** Largeur d'une carte dans le profil. Les modèles du Président font 1082 × 1454. */
export const CARD_W = 260;
export const cardHeight = (w: number) => Math.round((w * 1454) / 1082);
export const CARD_H = cardHeight(CARD_W);

/** Photo détourée seulement (PNG) : une photo d'un autre format ne va pas sur une carte. */
const cutout = (url?: string | null) => (url && /\.png($|\?)/i.test(url) ? url : null);

/**
 * Carte d'un joueur : sa carte de base (or, Président, Orga, Arbitre) ou une de ses cartes spéciales,
 * avec la note et les stats de cette version (sinon celles de la carte or, montées de l'écart de note).
 */
export function CareerCard({
  c,
  card,
  kind,
  width = CARD_W,
  photo,
  onPhoto,
}: {
  c: Career;
  card?: EarnedCard | null;
  /** Type forcé (sans carte gagnée) : aperçu. */
  kind?: CardKind;
  width?: number;
  photo?: string | null;
  onPhoto?: () => void;
}) {
  const k = card?.kind ?? kind ?? c.baseKind;
  const rating = card?.rating ?? c.rating;
  const stats = card?.stats ?? (card ? boostStats(c.stats, c.rating, rating) : c.stats);
  const own = cutout(card?.photo);
  const pic = own ?? photo ?? c.photo;
  return (
    <View>
      <TemplateCard
        kind={k}
        width={width}
        name={c.cardName}
        rating={rating}
        position={c.position}
        stats={stats}
        photo={pic}
        crop={own ? null : c.crop}
        period={card?.period}
      />
      {onPhoto && (
        <Pressable
          onPress={onPhoto}
          hitSlop={10}
          style={[styles.camera, { bottom: width * 0.3 }]}
          accessibilityLabel="Changer la photo de la carte">
          <Ionicons name="camera" size={16} color={C.bg} />
        </Pressable>
      )}
    </View>
  );
}

/** Emplacement d'une carte pas encore gagnée (pointillés). */
export function LockedCard({
  title,
  icon,
  width = CARD_W,
  label = 'À débloquer',
}: {
  title: string;
  icon: IconName;
  width?: number;
  label?: string;
}) {
  const f = width / CARD_W;
  return (
    <View style={[styles.locked, { width, height: cardHeight(width), borderRadius: 22 * f, gap: 10 * f }]}>
      <Ionicons name={icon} size={36 * f} color={C.faint} />
      <Text allowFontScaling={false} style={[styles.lockedTitle, { fontSize: Math.max(12, 17 * f), paddingHorizontal: 24 * f }]}>
        {title}
      </Text>
      <View style={styles.lockedPill}>
        <Ionicons name="lock-closed" size={11} color={C.faint} />
        <Text allowFontScaling={false} style={styles.lockedText}>
          {label}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  camera: {
    position: 'absolute',
    right: 14,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: C.gold,
    borderWidth: 2,
    borderColor: C.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  locked: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.card,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: C.border,
  },
  lockedTitle: { color: C.muted, fontWeight: '900', textAlign: 'center' },
  lockedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: C.border,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  lockedText: { color: C.faint, fontSize: 11, fontWeight: '800' },
});
