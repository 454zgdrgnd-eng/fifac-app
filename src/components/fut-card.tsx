import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { tap } from '@/lib/haptics';
import type { CardType, Position } from '@/lib/types';
import { initialsOf } from './avatar';
import type { IconName } from './ui';

export const CARD_W = 200;
export const CARD_H = 290;

const POS_SHORT: Record<Position, string> = { Gardien: 'GB', Défenseur: 'DC', Milieu: 'MC', Attaquant: 'BU' };
export const STAT_LABELS = ['VIT', 'TIR', 'PAS', 'DRI', 'DÉF', 'PHY'];
export const KEEPER_STAT_LABELS = ['PLO', 'JMA', 'DÉG', 'RÉF', 'VIT', 'PLA'];

/** Niveau de la carte ordinaire selon la note, comme dans FUT : or, argent ou bronze. */
export function tierOf(rating: number) {
  if (rating >= 75) return { name: 'Or', colors: ['#F6E3A1', '#D9AE4F', '#A87B26'] as const, ink: '#2A1C08', line: 'rgba(42,28,8,0.35)' };
  if (rating >= 65)
    return { name: 'Argent', colors: ['#F1F3F5', '#C3C9D0', '#8B949E'] as const, ink: '#1E242B', line: 'rgba(30,36,43,0.3)' };
  return { name: 'Bronze', colors: ['#EBC2A0', '#C08457', '#87522F'] as const, ink: '#2B160A', line: 'rgba(43,22,10,0.3)' };
}

/** Stats d'une carte spéciale : celles de la carte ordinaire, montées d'autant que la note. */
export const boostStats = (stats: number[] | null, base: number, rating: number) =>
  stats ? stats.map((s) => Math.max(1, Math.min(99, s + (rating - base)))) : null;

/** Carte joueur façon FUT : note, poste, photo, nom et 6 stats. Ordinaire (or/argent/bronze) ou spéciale. */
export function FutCard({
  name,
  rating,
  position,
  photo,
  stats,
  special,
  hallOfFame,
  onPhoto,
}: {
  name: string;
  rating: number;
  position: Position | null;
  photo?: string | null;
  stats?: number[] | null;
  special?: { type: CardType | null; period: string };
  hallOfFame?: boolean;
  onPhoto?: () => void;
}) {
  const tier = tierOf(rating);
  const color = special?.type?.color ?? '#5B2C83';
  const colors = special ? ([lighten(color), color, '#0B0A09'] as const) : tier.colors;
  const ink = special ? '#F6E3A1' : tier.ink;
  const line = special ? 'rgba(246,227,161,0.35)' : tier.line;
  const labels = position === 'Gardien' ? KEEPER_STAT_LABELS : STAT_LABELS;
  return (
    <View style={[styles.card, special && { borderColor: '#E5C66B' }, hallOfFame && !special && { borderColor: '#FFF2C4' }]}>
      <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      {/* Photo du joueur, fondue dans la carte */}
      <View style={styles.photoBox}>
        {photo ? (
          <>
            <Image source={{ uri: photo }} style={StyleSheet.absoluteFill} resizeMode="cover" />
            <LinearGradient colors={['transparent', colors[1]]} style={styles.fade} />
          </>
        ) : (
          <Text style={[styles.initials, { color: ink }]}>{initialsOf(name)}</Text>
        )}
      </View>
      <View style={styles.top}>
        <Text style={[styles.rating, { color: ink }]}>{rating}</Text>
        <Text style={[styles.pos, { color: ink }]}>{position ? POS_SHORT[position] : '—'}</Text>
        {special?.type && <Ionicons name={special.type.icon as IconName} size={16} color={ink} style={{ marginTop: 6 }} />}
        {hallOfFame && <Ionicons name="star" size={14} color={ink} style={{ marginTop: 6 }} />}
      </View>
      {special && (
        <View style={styles.ribbon}>
          <Text style={styles.ribbonText} numberOfLines={1}>
            {(special.type?.name ?? 'Carte spéciale').toUpperCase()}
          </Text>
        </View>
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
          <Ionicons name="camera" size={15} color="#0E0D0C" />
        </Pressable>
      )}
      <View style={styles.bottom}>
        <Text style={[styles.name, { color: ink }]} numberOfLines={1} adjustsFontSizeToFit>
          {name.toUpperCase()}
        </Text>
        <View style={[styles.rule, { backgroundColor: line }]} />
        {stats && stats.length === 6 ? (
          <View style={styles.stats}>
            {[0, 1, 2].map((row) => (
              <View key={row} style={styles.statRow}>
                {[row, row + 3].map((i) => (
                  <Text key={i} style={[styles.stat, { color: ink }]}>
                    <Text style={styles.statN}>{stats[i]}</Text> {labels[i]}
                  </Text>
                ))}
              </View>
            ))}
          </View>
        ) : (
          <Text style={[styles.period, { color: ink }]} numberOfLines={1}>
            {special ? special.period : `FIFAC · ${tier.name}`}
          </Text>
        )}
        {special && stats && stats.length === 6 && (
          <Text style={[styles.period, { color: ink, marginTop: 2 }]} numberOfLines={1}>
            {special.period}
          </Text>
        )}
      </View>
    </View>
  );
}

/** Version plus claire d'une couleur (haut du dégradé des cartes spéciales). */
function lighten(hex: string) {
  const n = parseInt(hex.replace('#', ''), 16);
  const mix = (c: number) => Math.round(c + (255 - c) * 0.35);
  const r = mix((n >> 16) & 255);
  const g = mix((n >> 8) & 255);
  const b = mix(n & 255);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

const styles = StyleSheet.create({
  card: {
    width: CARD_W,
    height: CARD_H,
    borderRadius: 20,
    borderTopLeftRadius: 34,
    borderTopRightRadius: 34,
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.55)',
    overflow: 'hidden',
    alignSelf: 'center',
  },
  photoBox: {
    position: 'absolute',
    top: 18,
    right: 12,
    width: 132,
    height: 150,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
  },
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 50 },
  initials: { fontSize: 56, fontWeight: '900', opacity: 0.85 },
  top: { position: 'absolute', top: 26, left: 18, alignItems: 'center' },
  rating: { fontSize: 40, fontWeight: '900', lineHeight: 42 },
  pos: { fontSize: 14, fontWeight: '900', letterSpacing: 0.5 },
  ribbon: { position: 'absolute', top: 6, alignSelf: 'center', left: 34, right: 34, alignItems: 'center' },
  ribbonText: { color: '#F6E3A1', fontSize: 8.5, fontWeight: '900', letterSpacing: 1 },
  camera: {
    position: 'absolute',
    right: 12,
    top: 140,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#D6A65E',
    borderWidth: 2,
    borderColor: '#0E0D0C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottom: { position: 'absolute', left: 14, right: 14, bottom: 14, alignItems: 'center' },
  name: { fontSize: 17, fontWeight: '900', letterSpacing: 0.5 },
  rule: { height: 1, alignSelf: 'stretch', marginVertical: 5 },
  stats: { alignSelf: 'stretch', gap: 1 },
  statRow: { flexDirection: 'row', justifyContent: 'space-around' },
  stat: { fontSize: 12, fontWeight: '600', width: 70 },
  statN: { fontWeight: '900', fontSize: 13 },
  period: { fontSize: 11, fontWeight: '800', letterSpacing: 0.5, opacity: 0.85 },
});
