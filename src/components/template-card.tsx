import { useFonts } from 'expo-font';
import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, Text, View, type TextStyle } from 'react-native';
import Svg, {
  ClipPath,
  Defs,
  FeColorMatrix,
  FeGaussianBlur,
  Filter,
  G,
  Image as SvgImage,
  LinearGradient,
  Mask,
  Rect,
  Stop,
} from 'react-native-svg';

import { TEMPLATES } from '@/lib/card-templates';
import { CARD_KINDS, defaultStats, shortPosition, statLabels, type CardKind } from '@/lib/cards';

/** Recadrage de la photo choisi par le Président : zoom et décalage (en part de la largeur de la carte). */
export interface PhotoCrop {
  scale: number;
  dx: number;
  dy: number;
}

type Props = {
  kind: CardKind;
  width: number;
  name: string;
  rating: number;
  position: string | null | undefined;
  stats: number[] | null;
  photo?: string | null;
  crop?: PhotoCrop | null;
  /** Mois écrit sur la carte (POTM, GOTM). */
  period?: string | null;
};

const PHOTO_CX = 645; // à droite de l'emblème
const PHOTO_MAX_W = 620;

/**
 * Carte dessinée par le président (image de fond), sur laquelle l'appli pose la note, le poste,
 * la photo détourée, le nom, les 6 stats (intitulés selon le poste) et le mois.
 * Toutes les mesures sont en pixels de l'image d'origine.
 */
export function TemplateCard({ kind, width, name, rating, position, stats: given, photo, crop, period }: Props) {
  const stats = given && given.length === 6 ? given : defaultStats(rating, position, kind);
  const [fontsLoaded] = useFonts({
    'Barlow-XB': require('@/assets/fonts/BarlowCondensed-ExtraBold.ttf'),
    'Barlow-SB': require('@/assets/fonts/BarlowCondensed-SemiBold.ttf'),
  });
  const [aspect, setAspect] = useState<number | null>(null);
  const info = CARD_KINDS[kind];
  const t = TEMPLATES[info.template];
  const [BASE_W, BASE_H] = t.size;
  const f = width / BASE_W;
  const uid = `tc-${kind}-${Math.round(width)}-${Math.round(rating)}`;
  const XB = fontsLoaded ? 'Barlow-XB' : undefined;
  const SB = fontsLoaded ? 'Barlow-SB' : undefined;
  const light = 'light' in t && t.light;
  const ink = light ? '#1B1408' : '#FFFFFF';
  const shadow: TextStyle | undefined = light
    ? undefined
    : { textShadowColor: 'rgba(0,0,0,0.55)', textShadowOffset: { width: 0, height: 2 * f }, textShadowRadius: 4 * f };

  // Photo : de la tête jusqu'au bandeau du nom, à droite de l'emblème.
  // Bandeau plein : la photo passe derrière. Sinon elle s'arrête juste au-dessus, avec un fondu.
  const behind = 'behind' in t && t.behind;
  const gap = behind ? -2 : 10;
  const fade = behind ? 0 : 50;
  let photoBox: { x: number; y: number; w: number; h: number } | null = null;
  if (photo && aspect) {
    let h = t.band[0] - gap - t.headTop;
    let w = h * aspect;
    let top = t.headTop;
    if (w > PHOTO_MAX_W) {
      w = PHOTO_MAX_W;
      h = w / aspect;
      top = t.band[0] - gap - h;
    }
    const s = crop?.scale ?? 1;
    const cx = PHOTO_CX + (crop?.dx ?? 0) * BASE_W;
    const cy = top + (crop?.dy ?? 0) * BASE_W;
    photoBox = { x: cx - (w * s) / 2, y: cy, w: w * s, h: h * s };
  }

  const box = (x0: number, x1: number, y0: number, y1: number) => ({
    position: 'absolute' as const,
    left: x0 * f,
    top: y0 * f,
    width: (x1 - x0) * f,
    height: (y1 - y0) * f,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  });
  const fitName = Math.min(80, 660 / Math.max(6, name.length * 0.52));
  const labels = statLabels(position, kind);
  const pos = shortPosition(position, kind);

  return (
    <View style={{ width, height: BASE_H * f }}>
      <Image source={t.src} style={StyleSheet.absoluteFill} contentFit="contain" />

      {photo ? (
        <>
          {/* sert seulement à connaître les proportions de la photo */}
          <Image
            source={{ uri: photo }}
            onLoad={(e) => setAspect(e.source.width / e.source.height)}
            style={{ position: 'absolute', width: 1, height: 1, opacity: 0 }}
          />
          {photoBox ? (
            <Svg style={StyleSheet.absoluteFill} viewBox={`0 0 ${BASE_W} ${BASE_H}`}>
              <Defs>
                <ClipPath id={`${uid}-clip`}>
                  <Rect x={0} y={0} width={BASE_W} height={t.band[0] - gap + 2} />
                </ClipPath>
                <Filter id={`${uid}-shadow`} x="-20%" y="-20%" width="140%" height="140%">
                  <FeColorMatrix type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0.45 0" />
                  <FeGaussianBlur stdDeviation={12} />
                </Filter>
                {/* fondu sur les côtés de la photo */}
                <LinearGradient id={`${uid}-fx`} x1="0" y1="0" x2="1" y2="0">
                  <Stop offset="0" stopColor="#fff" stopOpacity={0} />
                  <Stop offset="0.04" stopColor="#fff" stopOpacity={0.35} />
                  <Stop offset="0.1" stopColor="#fff" stopOpacity={1} />
                  <Stop offset="0.9" stopColor="#fff" stopOpacity={1} />
                  <Stop offset="0.96" stopColor="#fff" stopOpacity={0.35} />
                  <Stop offset="1" stopColor="#fff" stopOpacity={0} />
                </LinearGradient>
                {/* fondu en bas, au-dessus du bandeau */}
                <LinearGradient id={`${uid}-fy`} x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor="#fff" stopOpacity={1} />
                  <Stop
                    offset={String(Math.max(0, 1 - fade / Math.max(1, t.band[0] - gap - photoBox.y)))}
                    stopColor="#fff"
                    stopOpacity={1}
                  />
                  <Stop offset="1" stopColor="#fff" stopOpacity={fade ? 0 : 1} />
                </LinearGradient>
                <Mask id={`${uid}-my`}>
                  <Rect x={0} y={photoBox.y} width={BASE_W} height={Math.max(1, t.band[0] - gap - photoBox.y)} fill={`url(#${uid}-fy)`} />
                </Mask>
                <Mask id={`${uid}-mx`}>
                  <Rect x={photoBox.x} y={0} width={photoBox.w} height={BASE_H} fill={`url(#${uid}-fx)`} />
                </Mask>
              </Defs>
              <G clipPath={`url(#${uid}-clip)`} mask={`url(#${uid}-mx)`}>
                <G mask={`url(#${uid}-my)`}>
                  <SvgImage
                    href={{ uri: photo }}
                    x={photoBox.x + 6}
                    y={photoBox.y + 8}
                    width={photoBox.w}
                    height={photoBox.h}
                    preserveAspectRatio="none"
                    filter={`url(#${uid}-shadow)`}
                  />
                  <SvgImage
                    href={{ uri: photo }}
                    x={photoBox.x}
                    y={photoBox.y}
                    width={photoBox.w}
                    height={photoBox.h}
                    preserveAspectRatio="none"
                  />
                </G>
              </G>
            </Svg>
          ) : null}
        </>
      ) : null}

      {/* Note et poste */}
      <View style={box(t.rateX - 110, t.rateX + 110, t.rate[0], t.rate[1])}>
        <Text allowFontScaling={false} style={[{ color: ink, fontFamily: XB, fontSize: 112 * f, lineHeight: 124 * f }, shadow]}>
          {rating}
        </Text>
      </View>
      <View style={box(t.rateX - 90, t.rateX + 90, t.pos[0], t.pos[1])}>
        <Text allowFontScaling={false} style={[{ color: ink, fontFamily: XB, fontSize: 48 * f, lineHeight: 56 * f }, shadow]}>
          {pos}
        </Text>
      </View>

      {/* Nom */}
      <View style={box(BASE_W * 0.15, BASE_W * 0.85, t.band[0], t.band[1])}>
        <View style={{ transform: [{ skewX: '-10deg' }], paddingHorizontal: 12 * f }}>
          <Text
            allowFontScaling={false}
            numberOfLines={1}
            style={[{ color: ink, fontFamily: XB, fontSize: fitName * f, lineHeight: fitName * 1.15 * f, letterSpacing: 3 * f }, shadow]}>
            {name.toUpperCase()}
          </Text>
        </View>
      </View>

      {/* Stats dans des cases, intitulés écrits à gauche */}
      {stats && 'boxes' in t
        ? labels.map((lab, i) => {
            const B = t.boxes;
            const col = Math.floor(i / 3);
            const row = i % 3;
            const [x0, x1] = B.cols[col];
            const [y0, y1] = B.rows[row];
            return (
              <View key={lab}>
                <View
                  style={{ position: 'absolute', left: B.labelX[col] * f, top: y0 * f, height: (y1 - y0) * f, justifyContent: 'center' }}>
                  <View style={{ transform: [{ skewX: '-8deg' }] }}>
                    <Text allowFontScaling={false} style={[{ color: ink, fontFamily: XB, fontSize: 50 * f, lineHeight: 58 * f }, shadow]}>
                      {lab}
                    </Text>
                  </View>
                </View>
                <View style={box(x0, x1, y0, y1)}>
                  <Text allowFontScaling={false} style={[{ color: ink, fontFamily: XB, fontSize: 44 * f, lineHeight: 50 * f }, shadow]}>
                    {stats[i] ?? ''}
                  </Text>
                </View>
              </View>
            );
          })
        : null}

      {/* Stats sans cases : « 92 PAC » */}
      {stats && 'inline' in t
        ? labels.map((lab, i) => {
            const S = t.inline;
            const col = Math.floor(i / 3);
            const row = i % 3;
            const cx = S.cx[col];
            const cy = S.rows[row];
            const size = 62;
            return (
              <View key={lab} style={box(cx - 160, cx + 160, cy - size * 0.6, cy + size * 0.6)}>
                <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 16 * f, transform: [{ skewX: '-8deg' }] }}>
                  <Text
                    allowFontScaling={false}
                    style={[
                      {
                        color: ink,
                        fontFamily: XB,
                        fontSize: size * f,
                        lineHeight: size * 1.15 * f,
                        minWidth: size * 1.05 * f,
                        textAlign: 'right',
                      },
                      shadow,
                    ]}>
                    {stats[i] ?? ''}
                  </Text>
                  <Text
                    allowFontScaling={false}
                    style={[
                      { color: ink, fontFamily: SB, fontSize: size * 0.92 * f, lineHeight: size * 1.15 * f, minWidth: size * 1.7 * f },
                      shadow,
                    ]}>
                    {lab}
                  </Text>
                </View>
              </View>
            );
          })
        : null}

      {/* Mois (POTM, GOTM) */}
      {period && 'period' in t && t.period ? (
        <View style={box(BASE_W * 0.2, BASE_W * 0.8, t.period - 30, t.period + 30)}>
          <View style={{ transform: [{ skewX: '-10deg' }] }}>
            <Text
              allowFontScaling={false}
              style={[{ color: ink, fontFamily: SB, fontSize: 40 * f, lineHeight: 52 * f, letterSpacing: 2 * f }, shadow]}>
              {period.toUpperCase()}
            </Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}
