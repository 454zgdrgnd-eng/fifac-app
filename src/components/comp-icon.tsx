import Ionicons from '@expo/vector-icons/Ionicons';
import { View } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

import { C } from '@/constants/theme';

export type CompKind = 'cdm' | 'ldc' | 'euro' | 'copa' | 'huit' | 'autre';

/** Reconnaît la compétition à son nom : chaque compétition garde toujours la même icône. */
export function compKind(name: string): CompKind {
  if (/coupe du monde/i.test(name)) return 'cdm';
  if (/ligue des champions/i.test(name)) return 'ldc';
  if (/euro/i.test(name)) return 'euro';
  if (/copa karim|ramadan|al-?karim/i.test(name)) return 'copa';
  if (/\b8\s*(v|vs|contre)\s*8\b|8v8/i.test(name)) return 'huit';
  return 'autre';
}

/** Dessin seul (48×48), dans la couleur donnée. */
export function CompGlyph({ kind, size = 24, color = C.gold }: { kind: CompKind; size?: number; color?: string }) {
  if (kind === 'autre') return <Ionicons name="trophy" size={size * 0.8} color={color} />;
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      {kind === 'cdm' && (
        <G>
          <Circle cx={24} cy={13} r={8.5} fill="none" stroke={color} strokeWidth={2.6} />
          <Path
            d="M15.8 12.5h16.4M24 4.5c-3.2 3.2-3.2 13.8 0 17M24 4.5c3.2 3.2 3.2 13.8 0 17"
            fill="none"
            stroke={color}
            strokeWidth={1.8}
          />
          <Path d="M14 16c0 8 5 12 8 15M34 16c0 8-5 12-8 15" fill="none" stroke={color} strokeWidth={2.6} strokeLinecap="round" />
          <Path d="M20 31h8l1.5 6h-11z" fill={color} />
          <Rect x={15} y={38} width={18} height={5} rx={1.5} fill={color} />
        </G>
      )}
      {kind === 'ldc' && (
        <G>
          <Path d="M17 14h14v8c0 6-3 10-7 10s-7-4-7-10z" fill={color} />
          <Path
            d="M17 15.5C9 15.5 8.5 29 18 30M31 15.5c8 0 8.5 13.5-1 14.5"
            fill="none"
            stroke={color}
            strokeWidth={2.8}
            strokeLinecap="round"
          />
          <Rect x={22.2} y={32} width={3.6} height={4} fill={color} />
          <Path d="M18 36h12l1.8 6H16.2z" fill={color} />
          {[12, 24, 36].map((x, i) => (
            <Path key={x} d={`M${x} ${i === 1 ? 1.5 : 3.5}l1.2 2.5 2.7.4-2 1.9.5 2.7-2.4-1.3-2.4 1.3.5-2.7-2-1.9 2.7-.4z`} fill={color} />
          ))}
        </G>
      )}
      {kind === 'euro' && (
        <G>
          <Path d="M17 4h14l-2 16c-.6 4-2.5 6-5 6s-4.4-2-5-6z" fill={color} />
          <Path d="M17.5 8c-4 0-4.5 7 .8 8M30.5 8c4 0 4.5 7-.8 8" fill="none" stroke={color} strokeWidth={2} />
          <Rect x={22.3} y={26} width={3.4} height={9} fill={color} />
          <Path d="M18 35h12l1.5 7h-15z" fill={color} />
        </G>
      )}
      {kind === 'copa' && (
        <G>
          <Path d="M30 6a18 18 0 1 0 12 26A14.5 14.5 0 1 1 30 6z" fill={color} />
          <Path d="M35 13l1.6 3.4 3.7.5-2.7 2.6.7 3.7-3.3-1.8-3.3 1.8.7-3.7-2.7-2.6 3.7-.5z" fill={color} />
        </G>
      )}
      {kind === 'huit' && (
        <G>
          <Rect x={6} y={8} width={36} height={28} rx={3} fill="none" stroke={color} strokeWidth={2.6} />
          <Path d="M24 8v28" stroke={color} strokeWidth={1.6} />
          <Circle cx={24} cy={22} r={4.5} fill="none" stroke={color} strokeWidth={1.6} />
          <Path d="M11 15l4 4M15 15l-4 4M11 26l4 4M15 26l-4 4" stroke={color} strokeWidth={2.2} strokeLinecap="round" />
          <Circle cx={35} cy={17} r={2.6} fill="none" stroke={color} strokeWidth={2} />
          <Circle cx={35} cy={28} r={2.6} fill="none" stroke={color} strokeWidth={2} />
          <Path d="M17 41h14" stroke={color} strokeWidth={2.6} strokeLinecap="round" />
        </G>
      )}
    </Svg>
  );
}

/** Icône de compétition dans sa tuile arrondie (or plein pour la Coupe du Monde, or doux pour les autres). */
export function CompIcon({ name, size = 30 }: { name: string; size?: number }) {
  const kind = compKind(name);
  const strong = kind === 'cdm';
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.24,
        backgroundColor: strong ? C.gold : C.goldSoft,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <CompGlyph kind={kind} size={size * 0.72} color={strong ? C.bg : C.gold} />
    </View>
  );
}
