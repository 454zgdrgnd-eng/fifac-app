import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { Animated, Easing, Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, Image as SvgImage, LinearGradient as SvgGradient, Mask, Path, Rect, Stop } from 'react-native-svg';

import { C } from '@/constants/theme';
import { tap } from '@/lib/haptics';
import { CARD_KINDS, type CardKind } from '@/lib/cards';
import type { CardType, Position } from '@/lib/types';
import type { IconName } from './ui';

/** Taille des cartes du profil (proportions d'une carte de collection : 300 × 420). */
export const CARD_W = 260;
export const CARD_H = Math.round((CARD_W * 420) / 300);
export const cardHeight = (w: number) => Math.round((w * 420) / 300);

const POS_SHORT: Record<Position, string> = { Gardien: 'GK', Défenseur: 'CB', Milieu: 'CM', Attaquant: 'ST' };
export const STAT_LABELS = ['PAC', 'SHO', 'PAS', 'DRI', 'DEF', 'PHY'];
export const KEEPER_STAT_LABELS = ['DIV', 'HAN', 'KIC', 'REF', 'SPE', 'POS'];

/** Carte ordinaire : haut arrondi avec une petite arche au centre, bas en pointe (repère 300 × 420). */
const SHAPE_BASE =
  'M8,52 C8,36 18,30 36,28 C80,24 112,18 134,8 C143,4 157,4 166,8 C188,18 220,24 264,28 C282,30 292,36 292,52 L292,334 C292,350 284,358 268,365 L164,410 C155,414 145,414 136,410 L32,365 C16,358 8,350 8,334 Z';
/** Cartes spéciales : couronne en haut, épaules marquées, cadre épais. */
const SHAPE_SPECIAL =
  'M8,74 L30,66 C36,44 50,32 76,28 L116,24 L134,6 L150,20 L166,6 L184,24 L224,28 C250,32 264,44 270,66 L292,74 L292,330 C292,346 284,354 270,362 L162,412 C154,416 146,416 138,412 L30,362 C16,354 8,346 8,330 Z';

/** Réduit une silhouette (commandes absolues seulement) autour du centre de la carte, pour le cadre intérieur. */
function inset(d: string, s: number) {
  let i = 0;
  return d.replace(/-?\d+(\.\d+)?/g, (n) => {
    const v = parseFloat(n);
    const out = i % 2 === 0 ? 150 + (v - 150) * s : 210 + (v - 210) * s;
    i++;
    return out.toFixed(1);
  });
}

const CONDENSED = Platform.select({ ios: 'AvenirNextCondensed-Bold', default: undefined });
const CONDENSED_MED = Platform.select({ ios: 'AvenirNextCondensed-DemiBold', default: undefined });

type Look = {
  kind: 'base' | 'gold' | 'silver';
  bg: [string, string, string];
  frame: [string, string, string, string];
  rim: string; // liseré extérieur sombre
  streak: string;
  rating: string; // note et poste
  name: string;
  num: string; // chiffres des stats
  label: string; // libellés des stats
  line: string;
};

/** Niveau de la carte ordinaire selon la note, comme dans FUT : or, argent ou bronze. */
export function tierOf(rating: number): Look & { tier: string } {
  const base = (tier: string, bg: [string, string, string], ink: string, line: string): Look & { tier: string } => ({
    tier,
    kind: 'base',
    bg,
    frame: [lighten(bg[0], 0.4), darken(bg[2], 0.12), lighten(bg[1], 0.3), darken(bg[2], 0.38)],
    rim: darken(bg[2], 0.55),
    streak: '#FFFFFF',
    rating: ink,
    name: ink,
    num: ink,
    label: ink,
    line,
  });
  // Design A : toutes les cartes de base sont en or classique
  void rating;
  return base('Or', ['#FFEFB0', '#E8C25C', '#B5852A'], '#1E1505', 'rgba(30,21,5,0.35)');
}

const rgba = (hex: string, a: number) => {
  const [r, g, b] = rgb(hex);
  return `rgba(${r},${g},${b},${a})`;
};

/** Apparence d'une carte spéciale selon son type (voir CARD_KINDS). Carte exceptionnelle : la couleur de son type. */
function specialLook(kind: CardKind, custom?: CardType | null): Look {
  const base = CARD_KINDS[kind].look;
  const look = custom ? { style: luminance(custom.color) < 0.02 ? ('dark' as const) : ('color' as const), color: custom.color } : base;
  const color = look.color;
  const ink = 'ink' in look ? look.ink : undefined;
  const frame = 'frame' in look ? look.frame : undefined;
  if (look.style === 'dark') {
    const gold = ink ?? '#F2CF76';
    return {
      kind: 'gold',
      bg: [lighten(color, 0.14), color, darken(color, 0.65)],
      frame: frame ?? ['#FFF0B5', '#B8862B', '#F7D77A', '#7A5714'],
      rim: darken(color, 0.7),
      streak: gold,
      rating: gold,
      name: gold,
      num: gold,
      label: lighten(gold, 0.45),
      line: rgba(gold, 0.45),
    };
  }
  if (look.style === 'light') {
    const dark = ink ?? '#1E1505';
    const fr = frame ?? (['#FFFFFF', '#A9B4C2', '#F3F6FA', '#6E7A8C'] as [string, string, string, string]);
    return {
      kind: 'base',
      bg: [lighten(color, 0.6), color, darken(color, 0.28)],
      frame: fr,
      rim: darken(fr[3], 0.45),
      streak: '#FFFFFF',
      rating: dark,
      name: dark,
      num: dark,
      label: dark,
      line: rgba(dark, 0.32),
    };
  }
  return {
    kind: 'silver',
    bg: [lighten(color, 0.22), color, darken(color, 0.62)],
    frame: ['#FFFFFF', '#A9B4C2', '#F3F6FA', '#6E7A8C'],
    rim: darken(color, 0.7),
    streak: lighten(color, 0.65),
    rating: '#FFFFFF',
    name: darken(color, 0.55),
    num: '#FFFFFF',
    label: '#FFFFFF',
    line: 'rgba(255,255,255,0.45)',
  };
}

/** Stats d'une carte spéciale : celles de la carte ordinaire, montées d'autant que la note. */
export const boostStats = (stats: number[] | null, base: number, rating: number) =>
  stats ? stats.map((s) => Math.max(1, Math.min(99, s + (rating - base)))) : null;

/** Stats par défaut, tant que le président ne les a pas réglées : autour de la note, selon le poste. */
export function defaultStats(rating: number, position: Position | null): number[] {
  const off: Record<Position | 'x', number[]> = {
    Attaquant: [2, 3, -4, 1, -38, -3],
    Milieu: [-3, -4, 3, 2, -14, -4],
    Défenseur: [-8, -30, -10, -12, 3, 2],
    Gardien: [2, -1, -9, 3, -30, -2],
    x: [0, -2, -2, 0, -12, -2],
  };
  return off[position ?? 'x'].map((o) => Math.max(25, Math.min(99, rating + o)));
}

/** Carte joueur façon FUT : note, poste, logo FIFAC, photo, nom en bandeau, 6 stats et l'emblème en bas. */
export function FutCard({
  name,
  rating,
  position,
  photo,
  stats,
  special,
  hallOfFame,
  onPhoto,
  width = CARD_W,
}: {
  name: string;
  rating: number;
  position: Position | null;
  photo?: string | null;
  stats?: number[] | null;
  special?: { kind: CardKind; period: string; custom?: CardType | null };
  hallOfFame?: boolean;
  onPhoto?: () => void;
  width?: number;
}) {
  const look: Look = special ? specialLook(special.kind, special.custom) : tierOf(rating);
  const info = special ? CARD_KINDS[special.kind] : null;
  const labels = position === 'Gardien' ? KEEPER_STAT_LABELS : STAT_LABELS;
  const values = stats && stats.length === 6 ? stats : defaultStats(rating, position);
  const H = cardHeight(width);
  const k = width / 300; // échelle du repère 300 × 420
  const f = width / CARD_W; // échelle des textes
  const shape = special ? SHAPE_SPECIAL : SHAPE_BASE;
  const inner = inset(shape, special ? 0.93 : 0.965);
  const uid = `${name}-${rating}-${special?.period ?? 'base'}-${width}`.replace(/[^\w-]/g, '');
  const badge = info ? (special?.custom ? [special.custom.name.toUpperCase(), ''] : [info.badge, info.sub]) : null;
  const badgeIcon = (special?.custom?.icon ?? info?.icon ?? 'star') as IconName;
  // Petite carte (sur le terrain) : note, poste, photo et nom seulement
  const mini = width < 150;
  // Seules les photos détourées (PNG sans fond) vont sur une carte ; sinon, une silhouette
  const cutout = !!photo && /\.png($|\?)/i.test(photo);
  const shown = cutout ? photo : null;
  const leaves = [115, 140, 165, 190, 215, 65, 40, 15, -10, -35];

  return (
    <View style={{ width, height: H, alignSelf: 'center' }}>
      <Svg width={width} height={H} viewBox="0 0 300 420" style={StyleSheet.absoluteFill}>
        <Defs>
          <SvgGradient id={`bg-${uid}`} x1="0.1" y1="0" x2="0.9" y2="1">
            <Stop offset="0" stopColor={look.bg[0]} />
            <Stop offset="0.5" stopColor={look.bg[1]} />
            <Stop offset="1" stopColor={look.bg[2]} />
          </SvgGradient>
          <SvgGradient id={`frame-${uid}`} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={look.frame[0]} />
            <Stop offset="0.35" stopColor={look.frame[1]} />
            <Stop offset="0.6" stopColor={look.frame[2]} />
            <Stop offset="1" stopColor={look.frame[3]} />
          </SvgGradient>
          <SvgGradient id={`mv-${uid}`} x1="0" y1="24" x2="0" y2="262" gradientUnits="userSpaceOnUse">
            <Stop offset="0.86" stopColor="#FFFFFF" />
            <Stop offset="1" stopColor="#000000" />
          </SvgGradient>
          <Mask id={`maskv-${uid}`} maskUnits="userSpaceOnUse" x="0" y="0" width="300" height="420">
            <Rect x="0" y="0" width="300" height="420" fill={`url(#mv-${uid})`} />
          </Mask>
          <SvgGradient id={`band-${uid}`} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#C9D2DE" />
            <Stop offset="0.5" stopColor="#FFFFFF" />
            <Stop offset="1" stopColor="#B7C1CF" />
          </SvgGradient>
          <ClipPath id={`photo-${uid}`}>
            <Rect x="96" y="36" width="184" height="216" rx="12" />
          </ClipPath>
          <ClipPath id={`clip-${uid}`}>
            <Path d={inner} />
          </ClipPath>
        </Defs>

        {/* Cadre puis fond */}
        <Path d={shape} fill={`url(#frame-${uid})`} stroke={look.rim} strokeWidth={2.5} />
        <Path d={inner} fill={`url(#bg-${uid})`} />
        <Path d={inner} fill="none" stroke={look.rim} strokeOpacity={0.55} strokeWidth={2} />
        <Path
          d={inset(shape, special ? 0.905 : 0.945)}
          fill="none"
          stroke="#FFFFFF"
          strokeOpacity={look.kind === 'base' ? 0.45 : 0.18}
          strokeWidth={1}
        />

        {/* Éclats en diagonale */}
        <G clipPath={`url(#clip-${uid})`}>
          {look.kind === 'base' ? (
            <>
              <Path d="M150,0 L300,0 L300,70 L100,262 L20,262 Z" fill="#FFFFFF" opacity={0.16} />
              <Path d="M250,0 L300,0 L300,30 L130,262 L112,262 Z" fill="#FFFFFF" opacity={0.28} />
              <Path d="M0,320 L150,262 L175,262 L0,350 Z" fill="#FFFFFF" opacity={0.14} />
              <Path d="M300,330 L300,350 L200,420 L170,420 Z" fill="#7A5510" opacity={0.12} />
            </>
          ) : (
            <>
              <Path d="M300,40 L300,58 L60,300 L40,300 Z" fill={look.streak} opacity={0.35} />
              <Path d="M300,110 L300,122 L150,262 L138,262 Z" fill={look.streak} opacity={0.6} />
              <Path d="M260,20 L282,20 L120,200 L112,200 Z" fill={look.streak} opacity={0.22} />
              <Path d="M0,330 L90,262 L104,262 L0,350 Z" fill={look.streak} opacity={0.4} />
              <Path d="M300,300 L300,316 L220,420 L200,420 Z" fill={look.streak} opacity={0.3} />
            </>
          )}
        </G>

        {/* Joueur détouré posé sur la carte (fondu juste avant le bandeau du nom), sinon une silhouette */}
        <G clipPath={`url(#clip-${uid})`}>
          {shown ? (
            // Carte spéciale : le joueur un peu plus bas et à gauche, pour laisser le sigle (TOTW, Ballon d'Or…) dégagé
            <SvgImage
              href={{ uri: shown }}
              x={special ? 56 : 84}
              y={special ? 78 : 44}
              width={special ? 196 : 200}
              height={special ? 184 : 218}
              preserveAspectRatio="xMidYMax meet"
              mask={`url(#maskv-${uid})`}
            />
          ) : (
            <G opacity={look.kind === 'gold' ? 0.5 : 0.35}>
              <Circle cx={190} cy={124} r={38} fill={look.kind === 'silver' ? '#FFFFFF' : look.rating} />
              <Path
                d="M116,252 C116,196 148,172 190,172 C232,172 264,196 264,252 Z"
                fill={look.kind === 'silver' ? '#FFFFFF' : look.rating}
              />
            </G>
          )}
        </G>

        {info?.shine && <Shine uid={uid} />}

        {/* Bandeau du nom */}
        {look.kind === 'silver' ? (
          <Path d="M38,254 L280,254 L268,290 L26,290 Z" fill={`url(#band-${uid})`} />
        ) : (
          <G clipPath={`url(#clip-${uid})`}>
            <Path
              d="M0,254 L300,254 L300,290 L0,290 Z"
              fill={look.kind === 'gold' ? '#000000' : '#FFFFFF'}
              opacity={look.kind === 'gold' ? 0.4 : 0.22}
            />
            <Path d="M24,254 L276,254" stroke={look.line} strokeWidth={1.4} />
            <Path d="M24,290 L276,290" stroke={look.line} strokeWidth={1.4} />
          </G>
        )}
        {/* Séparation des deux colonnes de stats */}
        {!mini && <Path d="M150,300 L150,362" stroke={look.line} strokeWidth={1.4} />}

        {/* Emblème : ballon dans une couronne de laurier */}
        <G>
          {leaves.map((a) => (
            <Path key={a} d={leaf(a)} fill={look.num} />
          ))}
          <Circle cx={150} cy={388} r={7.5} fill={look.kind === 'base' ? look.num : '#FFFFFF'} />
          <Path d="M150,384 L153.8,386.8 L152.3,391.2 L147.7,391.2 L146.2,386.8 Z" fill={look.kind === 'base' ? look.bg[1] : '#111111'} />
        </G>

        {hallOfFame && <Path d={shape} fill="none" stroke="#FFF2C4" strokeWidth="5" />}
      </Svg>

      {/* Colonne de gauche : note, poste, logo FIFAC */}
      <View style={[styles.left, { top: (special ? 72 : 60) * k, left: (special ? 28 : 22) * k, width: 80 * k }]}>
        <Text
          allowFontScaling={false}
          style={[styles.rating, { color: look.rating, fontFamily: CONDENSED, fontSize: 44 * f, lineHeight: 52 * f }]}>
          {rating}
        </Text>
        <Text allowFontScaling={false} style={[styles.pos, { color: look.rating, fontFamily: CONDENSED_MED, fontSize: 18 * f }]}>
          {position ? POS_SHORT[position] : ''}
        </Text>
        <View style={[styles.miniRule, { backgroundColor: look.line, width: 34 * f, marginVertical: 6 * f }]} />
        <Image
          source={require('@/assets/images/logo.png')}
          style={{ width: 50 * f, height: (50 * f * 132) / 490, tintColor: look.kind === 'base' ? look.rating : undefined }}
          resizeMode="contain"
        />
      </View>

      {/* Sigle de la carte spéciale (TOTW, POTM…) */}
      {badge && (
        <View style={[styles.badge, { top: 60 * k, right: 24 * k, width: 76 * k }]}>
          <Ionicons name={badgeIcon} size={13 * f} color={look.rating} />
          <Text
            allowFontScaling={false}
            style={[
              styles.badgeCode,
              { color: look.rating, fontFamily: CONDENSED, fontSize: (badge[0].length > 6 ? 11 : 15) * f, textAlign: 'center' },
            ]}
            numberOfLines={badge[0].length > 6 ? 2 : 1}
            adjustsFontSizeToFit>
            {badge[0]}
          </Text>
          {!!badge[1] && width >= 200 && (
            <Text allowFontScaling={false} style={[styles.badgeSub, { color: look.rating, fontSize: 6 * f, lineHeight: 7 * f }]}>
              {badge[1]}
            </Text>
          )}
          {!!special?.period && width >= 200 && (
            <Text
              allowFontScaling={false}
              style={[styles.badgeSub, { color: look.rating, fontSize: 6 * f, opacity: 0.8, marginTop: 2 }]}
              numberOfLines={1}>
              {special.period.toUpperCase()}
            </Text>
          )}
        </View>
      )}

      {onPhoto && (
        <Pressable
          onPress={() => {
            tap();
            onPhoto();
          }}
          style={[styles.camera, { top: 216 * k, right: 26 * k }]}
          hitSlop={10}
          accessibilityLabel="Changer la photo de la carte">
          <Ionicons name="camera" size={15} color={C.bg} />
        </Pressable>
      )}

      {/* Nom en bandeau */}
      <View style={[styles.nameBox, { top: 254 * k, height: 36 * k, left: 30 * k, right: 30 * k }]}>
        <Text
          allowFontScaling={false}
          style={[styles.name, { color: look.name, fontFamily: CONDENSED, fontSize: 22 * f, fontStyle: special ? 'italic' : 'normal' }]}
          numberOfLines={1}
          adjustsFontSizeToFit>
          {name.toUpperCase()}
        </Text>
      </View>

      {/* Stats sur deux colonnes */}
      {!mini && (
        <View style={[styles.statsRow, { top: 295 * k, left: 34 * k, right: 34 * k }]}>
          {[0, 3].map((col) => (
            <View key={col} style={styles.statsCol}>
              {[col, col + 1, col + 2].map((i) => (
                <Text
                  allowFontScaling={false}
                  numberOfLines={1}
                  key={i}
                  style={[styles.stat, { color: look.label, fontFamily: CONDENSED_MED, fontSize: 13 * f, lineHeight: 18 * f }]}>
                  <Text
                    allowFontScaling={false}
                    style={[styles.statN, { color: look.num, fontFamily: CONDENSED, fontSize: 15 * f, lineHeight: 18 * f }]}>
                    {values[i]}
                  </Text>{' '}
                  {labels[i]}
                </Text>
              ))}
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const AnimatedRect = Animated.createAnimatedComponent(Rect);
const SPARKS = [
  [60, 120, 9],
  [250, 70, 7],
  [240, 230, 6],
  [70, 230, 5],
];

/** Reflet lumineux qui traverse la carte en boucle, et quelques étincelles (Ballon d'Or). */
function Shine({ uid }: { uid: string }) {
  const [x] = useState(() => new Animated.Value(-220));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(x, { toValue: 420, duration: 1800, easing: Easing.inOut(Easing.quad), useNativeDriver: false }),
        Animated.delay(1400),
        Animated.timing(x, { toValue: -220, duration: 0, useNativeDriver: false }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [x]);
  return (
    <G clipPath={`url(#clip-${uid})`}>
      <AnimatedRect x={x} y={-60} width={70} height={560} fill="#FFFFFF" opacity={0.32} transform="rotate(22 150 210)" />
      {SPARKS.map(([cx, cy, r]) => (
        <Path
          key={`${cx}-${cy}`}
          d={`M${cx},${cy - r} L${cx + r * 0.25},${cy - r * 0.25} L${cx + r},${cy} L${cx + r * 0.25},${cy + r * 0.25} L${cx},${cy + r} L${cx - r * 0.25},${cy + r * 0.25} L${cx - r},${cy} L${cx - r * 0.25},${cy - r * 0.25} Z`}
          fill="#FFFFFF"
          opacity={0.9}
        />
      ))}
    </G>
  );
}

/** Emplacement d'une carte spéciale pas encore gagnée : la même silhouette, en pointillés. */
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
    <View style={{ width, height: cardHeight(width), alignItems: 'center', justifyContent: 'center', gap: 10 * f }}>
      <Svg width={width} height={cardHeight(width)} viewBox="0 0 300 420" style={StyleSheet.absoluteFill}>
        <Path d={SHAPE_SPECIAL} fill={C.card} stroke={C.border} strokeWidth="3" strokeDasharray="10 8" />
      </Svg>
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

/** Une feuille de laurier autour de l'emblème (centre 150, 388), orientée le long du cercle. */
function leaf(deg: number) {
  const r = (deg * Math.PI) / 180;
  const [cx, cy] = [150 + 14 * Math.cos(r), 388 + 14 * Math.sin(r)];
  const [tx, ty] = [-Math.sin(r), Math.cos(r)]; // tangente
  const [nx, ny] = [Math.cos(r), Math.sin(r)]; // normale
  const p = (a: number, b: number) => `${(cx + tx * a + nx * b).toFixed(1)},${(cy + ty * a + ny * b).toFixed(1)}`;
  return `M${p(-5, 0)} Q${p(0, 2.6)} ${p(5, 0)} Q${p(0, -2.6)} ${p(-5, 0)} Z`;
}

function rgb(hex: string) {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function luminance(hex: string) {
  const [r, g, b] = rgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function mixHex(hex: string, target: number, amount: number) {
  const [r, g, b] = rgb(hex).map((c) => Math.round(c + (target - c) * amount));
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}
const lighten = (hex: string, a: number) => mixHex(hex, 255, a);
const darken = (hex: string, a: number) => mixHex(hex, 0, a);

const styles = StyleSheet.create({
  initials: { position: 'absolute', fontWeight: '900', opacity: 0.5 },
  left: { position: 'absolute', alignItems: 'center' },
  rating: { fontWeight: '900' },
  pos: { fontWeight: '800', marginTop: -2 },
  miniRule: { height: 1 },
  badge: { position: 'absolute', alignItems: 'center' },
  badgeCode: { fontWeight: '900', letterSpacing: 0.5 },
  badgeSub: { fontWeight: '800', textAlign: 'center', letterSpacing: 0.3 },
  camera: {
    position: 'absolute',
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#D6A65E',
    borderWidth: 2,
    borderColor: C.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nameBox: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  name: { fontWeight: '900', letterSpacing: 0.3 },
  statsRow: { position: 'absolute', flexDirection: 'row' },
  statsCol: { flex: 1, alignItems: 'center' },
  stat: { fontWeight: '700' },
  statN: { fontWeight: '900' },
  lockedTitle: { color: C.muted, fontSize: 16, fontWeight: '800', textAlign: 'center', paddingHorizontal: 30 },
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
});
