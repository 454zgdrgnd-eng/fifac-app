import Ionicons from '@expo/vector-icons/Ionicons';
import { Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { ClipPath, Defs, Image as SvgImage, LinearGradient as SvgGradient, Path, Stop } from 'react-native-svg';

import { tap } from '@/lib/haptics';
import type { CardType, Position } from '@/lib/types';
import { initialsOf } from './avatar';
import type { IconName } from './ui';

/** Taille des cartes (proportions d'une carte de collection : 300 × 420). */
export const CARD_W = 220;
export const CARD_H = Math.round((CARD_W * 420) / 300);

const POS_SHORT: Record<Position, string> = { Gardien: 'GB', Défenseur: 'DC', Milieu: 'MC', Attaquant: 'BU' };
export const STAT_LABELS = ['VIT', 'TIR', 'PAS', 'DRI', 'DÉF', 'PHY'];
export const KEEPER_STAT_LABELS = ['PLO', 'JMA', 'DÉG', 'RÉF', 'VIT', 'PLA'];

/** Silhouette de la carte : coins du haut creusés, côtés droits, bas en pointe arrondie (repère 300 × 420). */
const SHAPE =
  'M0,62 C26,62 46,46 49,18 C110,2 190,2 251,18 C254,46 274,62 300,62 L300,336 C300,354 290,362 271,370 L166,412 C155,417 145,417 134,412 L29,370 C10,362 0,354 0,336 Z';
const INNER =
  'M9,69 C33,68 52,53 57,27 C112,13 188,13 243,27 C248,53 267,68 291,69 L291,332 C291,347 283,353 266,360 L162,401 C154,405 146,405 138,401 L34,360 C17,353 9,347 9,332 Z';

const CONDENSED = Platform.select({ ios: 'AvenirNextCondensed-Bold', default: undefined });
const CONDENSED_MED = Platform.select({ ios: 'AvenirNextCondensed-DemiBold', default: undefined });

type Look = { stops: [string, string, string]; ink: string; line: string; shine: number };

/** Niveau de la carte ordinaire selon la note, comme dans FUT : or, argent ou bronze. */
export function tierOf(rating: number): Look & { name: string } {
  if (rating >= 75)
    return { name: 'Or', stops: ['#F7E7A6', '#E2BE5E', '#C49A3A'], ink: '#3B2A0B', line: 'rgba(59,42,11,0.35)', shine: 0.35 };
  if (rating >= 65)
    return { name: 'Argent', stops: ['#F4F6F8', '#CDD3D9', '#A3ACB5'], ink: '#24292F', line: 'rgba(36,41,47,0.3)', shine: 0.4 };
  return { name: 'Bronze', stops: ['#F0CDAE', '#CF9468', '#A96A42'], ink: '#3A1E0C', line: 'rgba(58,30,12,0.3)', shine: 0.3 };
}

/** Cartes spéciales : fond sombre aux couleurs du type, écritures dorées (comme les cartes de la semaine ou du mois). */
function specialLook(color: string): Look {
  return { stops: [lighten(color, 0.25), color, darken(color, 0.55)], ink: '#F3D98B', line: 'rgba(243,217,139,0.35)', shine: 0.18 };
}

/** Stats d'une carte spéciale : celles de la carte ordinaire, montées d'autant que la note. */
export const boostStats = (stats: number[] | null, base: number, rating: number) =>
  stats ? stats.map((s) => Math.max(1, Math.min(99, s + (rating - base)))) : null;

/** Carte joueur façon FUT : note, poste, photo détourée dans la carte, nom et 6 stats. */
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
  const look: Look = special ? specialLook(special.type?.color ?? '#111111') : tierOf(rating);
  const labels = position === 'Gardien' ? KEEPER_STAT_LABELS : STAT_LABELS;
  const k = CARD_W / 300; // échelle du repère 300 × 420
  const uid = `${name}-${rating}-${special?.period ?? 'base'}`.replace(/[^\w-]/g, '');
  return (
    <View style={{ width: CARD_W, height: CARD_H, alignSelf: 'center' }}>
      <Svg width={CARD_W} height={CARD_H} viewBox="0 0 300 420" style={StyleSheet.absoluteFill}>
        <Defs>
          <SvgGradient id={`bg-${uid}`} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={look.stops[0]} />
            <Stop offset="0.5" stopColor={look.stops[1]} />
            <Stop offset="1" stopColor={look.stops[2]} />
          </SvgGradient>
          <SvgGradient id={`fade-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0.55" stopColor={look.stops[1]} stopOpacity="0" />
            <Stop offset="1" stopColor={look.stops[1]} stopOpacity="1" />
          </SvgGradient>
          <SvgGradient id={`side-${uid}`} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor={look.stops[0]} stopOpacity="1" />
            <Stop offset="0.3" stopColor={look.stops[0]} stopOpacity="0" />
          </SvgGradient>
          <ClipPath id={`clip-${uid}`}>
            <Path d={INNER} />
          </ClipPath>
        </Defs>
        <Path d={SHAPE} fill={`url(#bg-${uid})`} />
        {/* Reflets */}
        <Path d="M150,30 L300,30 L300,120 L90,250 Z" fill="#FFFFFF" opacity={look.shine * 0.35} clipPath={`url(#clip-${uid})`} />
        <Path
          d="M230,60 C200,140 150,200 70,250"
          stroke="#FFFFFF"
          strokeWidth="5"
          opacity={look.shine}
          fill="none"
          clipPath={`url(#clip-${uid})`}
        />
        {/* Photo du joueur, fondue dans le bas */}
        {!!photo && (
          <>
            <SvgImage
              href={{ uri: photo }}
              x="96"
              y="22"
              width="196"
              height="226"
              preserveAspectRatio="xMidYMid slice"
              clipPath={`url(#clip-${uid})`}
            />
            <Path d="M96,22 L292,22 L292,248 L96,248 Z" fill={`url(#fade-${uid})`} clipPath={`url(#clip-${uid})`} />
            <Path d="M96,22 L292,22 L292,248 L96,248 Z" fill={`url(#side-${uid})`} clipPath={`url(#clip-${uid})`} />
          </>
        )}
        <Path d={INNER} fill="none" stroke={look.ink} strokeOpacity={0.25} strokeWidth="1.5" />
        {hallOfFame && <Path d={SHAPE} fill="none" stroke="#FFF2C4" strokeWidth="5" />}
      </Svg>

      {!photo && <Text style={[styles.initials, { color: look.ink, fontFamily: CONDENSED }]}>{initialsOf(name)}</Text>}

      {/* Colonne de gauche : note, poste, emblèmes */}
      <View style={[styles.left, { top: 58 * k, left: 30 * k }]}>
        <Text style={[styles.rating, { color: look.ink, fontFamily: CONDENSED }]}>{rating}</Text>
        <Text style={[styles.pos, { color: look.ink, fontFamily: CONDENSED_MED }]}>{position ? POS_SHORT[position] : '—'}</Text>
        <View style={[styles.miniRule, { backgroundColor: look.line }]} />
        <Image source={require('@/assets/images/splash-icon.png')} style={styles.badge} />
        <View style={[styles.miniRule, { backgroundColor: look.line }]} />
        {special?.type ? (
          <Ionicons name={special.type.icon as IconName} size={20} color={look.ink} />
        ) : hallOfFame ? (
          <Ionicons name="star" size={18} color={look.ink} />
        ) : null}
      </View>

      {special && (
        <Text style={[styles.typeName, { color: look.ink, top: 20 * k }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
          {(special.type?.name ?? 'Carte spéciale').toUpperCase()}
        </Text>
      )}

      {onPhoto && (
        <Pressable
          onPress={() => {
            tap();
            onPhoto();
          }}
          style={[styles.camera, { top: 214 * k, right: 22 * k }]}
          hitSlop={10}
          accessibilityLabel="Changer la photo de la carte">
          <Ionicons name="camera" size={15} color="#0E0D0C" />
        </Pressable>
      )}

      {/* Nom, trait, stats */}
      <View style={[styles.bottom, { top: 252 * k, left: 36 * k, right: 36 * k }]}>
        <Text style={[styles.name, { color: look.ink, fontFamily: CONDENSED }]} numberOfLines={1} adjustsFontSizeToFit>
          {name.toUpperCase()}
        </Text>
        <View style={[styles.rule, { backgroundColor: look.line }]} />
        {stats && stats.length === 6 ? (
          <View style={styles.statsRow}>
            {[0, 3].map((col) => (
              <View key={col} style={[styles.statsCol, col === 3 && { borderLeftWidth: 1, borderLeftColor: look.line }]}>
                {[col, col + 1, col + 2].map((i) => (
                  <Text key={i} style={[styles.stat, { color: look.ink, fontFamily: CONDENSED_MED }]}>
                    <Text style={[styles.statN, { fontFamily: CONDENSED }]}>{stats[i]}</Text> {labels[i]}
                  </Text>
                ))}
              </View>
            ))}
          </View>
        ) : (
          <Text style={[styles.sub, { color: look.ink, fontFamily: CONDENSED_MED }]} numberOfLines={1}>
            {special ? special.period : 'FIFAC'}
          </Text>
        )}
        {special && stats && stats.length === 6 && (
          <Text style={[styles.period, { color: look.ink }]} numberOfLines={1}>
            {special.period}
          </Text>
        )}
      </View>
    </View>
  );
}

/** Emplacement d'une carte spéciale pas encore gagnée : la même silhouette, en pointillés. */
export function LockedCard({ title, icon }: { title: string; icon: IconName }) {
  return (
    <View style={{ width: CARD_W, height: CARD_H, alignItems: 'center', justifyContent: 'center', gap: 10 }}>
      <Svg width={CARD_W} height={CARD_H} viewBox="0 0 300 420" style={StyleSheet.absoluteFill}>
        <Path d={SHAPE} fill="#171512" stroke="#3A342C" strokeWidth="3" strokeDasharray="10 8" />
      </Svg>
      <Ionicons name={icon} size={34} color="#6B645A" />
      <Text style={styles.lockedTitle}>{title}</Text>
      <View style={styles.lockedPill}>
        <Ionicons name="lock-closed" size={11} color="#6B645A" />
        <Text style={styles.lockedText}>À débloquer</Text>
      </View>
    </View>
  );
}

function mixHex(hex: string, target: number, amount: number) {
  const n = parseInt(hex.replace('#', ''), 16);
  const mix = (c: number) => Math.round(c + (target - c) * amount);
  const r = mix((n >> 16) & 255);
  const g = mix((n >> 8) & 255);
  const b = mix(n & 255);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}
const lighten = (hex: string, a: number) => mixHex(hex, 255, a);
const darken = (hex: string, a: number) => mixHex(hex, 0, a);

const styles = StyleSheet.create({
  initials: { position: 'absolute', top: '17%', right: '12%', fontSize: 64, fontWeight: '900', opacity: 0.55 },
  left: { position: 'absolute', alignItems: 'center', width: 52 },
  rating: { fontSize: 44, fontWeight: '900', lineHeight: 46 },
  pos: { fontSize: 17, fontWeight: '800', marginTop: -2 },
  miniRule: { width: 30, height: 1, marginVertical: 6 },
  badge: { width: 26, height: 26 },
  typeName: { position: 'absolute', left: 46, right: 46, textAlign: 'center', fontSize: 8, fontWeight: '900', letterSpacing: 0.4 },
  camera: {
    position: 'absolute',
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#D6A65E',
    borderWidth: 2,
    borderColor: '#0E0D0C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottom: { position: 'absolute', alignItems: 'center' },
  name: { fontSize: 22, fontWeight: '900', letterSpacing: 0.3 },
  rule: { height: 1, alignSelf: 'stretch', marginTop: 2, marginBottom: 4 },
  statsRow: { flexDirection: 'row', alignSelf: 'stretch' },
  statsCol: { flex: 1, alignItems: 'center', gap: 0 },
  stat: { fontSize: 15, fontWeight: '700' },
  statN: { fontSize: 17, fontWeight: '900' },
  sub: { fontSize: 13, fontWeight: '800', letterSpacing: 1, opacity: 0.85, marginTop: 6 },
  period: { fontSize: 9, fontWeight: '800', letterSpacing: 0.5, opacity: 0.8, marginTop: 2 },
  lockedTitle: { color: '#9A9286', fontSize: 16, fontWeight: '800', textAlign: 'center', paddingHorizontal: 30 },
  lockedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderColor: '#3A342C',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  lockedText: { color: '#6B645A', fontSize: 11, fontWeight: '700' },
});
