import { useIsFocused, usePathname } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  Line,
  LinearGradient,
  Path,
  Polygon,
  RadialGradient,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';

/*
 * Fond animé : des dessins qui tombent derrière le contenu, choisis selon la page
 * (médailles et trophées aux classements, cartons et sifflet aux matchs, micro et matelas « T MORT » à l'actu…).
 * Chaque dessin a sa façon de tomber : le ballon tourne, les cartons virevoltent, les trophées descendent droit.
 */

type Art =
  | 'trophee'
  | 'medaille'
  | 'etoile'
  | 'couronne'
  | 'ballon'
  | 'jaune'
  | 'rouge'
  | 'sifflet'
  | 'chrono'
  | 'micro'
  | 'matelas'
  | 'journal'
  | 'camera'
  | 'manette'
  | 'jeton'
  | 'ticket'
  | 'gant'
  | 'policier';

type Motion = 'spin' | 'flutter' | 'drift' | 'twinkle';

const ART: Record<Art, { ratio: number; size: number; motion: Motion }> = {
  trophee: { ratio: 80 / 100, size: 1, motion: 'drift' },
  medaille: { ratio: 70 / 110, size: 0.95, motion: 'flutter' },
  etoile: { ratio: 1, size: 0.6, motion: 'twinkle' },
  couronne: { ratio: 100 / 72, size: 1, motion: 'drift' },
  ballon: { ratio: 1, size: 0.85, motion: 'spin' },
  jaune: { ratio: 60 / 84, size: 0.75, motion: 'flutter' },
  rouge: { ratio: 60 / 84, size: 0.75, motion: 'flutter' },
  sifflet: { ratio: 110 / 70, size: 1.05, motion: 'drift' },
  chrono: { ratio: 80 / 96, size: 0.9, motion: 'drift' },
  micro: { ratio: 60 / 120, size: 0.9, motion: 'drift' },
  matelas: { ratio: 120 / 70, size: 1.6, motion: 'flutter' },
  journal: { ratio: 100 / 80, size: 1.15, motion: 'flutter' },
  camera: { ratio: 100 / 76, size: 1, motion: 'drift' },
  manette: { ratio: 120 / 80, size: 1.1, motion: 'drift' },
  jeton: { ratio: 1, size: 0.7, motion: 'spin' },
  ticket: { ratio: 110 / 60, size: 1.05, motion: 'flutter' },
  gant: { ratio: 80 / 100, size: 0.9, motion: 'drift' },
  policier: { ratio: 100 / 110, size: 1.05, motion: 'drift' },
};

/** Les dessins de chaque partie de l'appli. */
function setFor(path: string): Art[] {
  if (/^\/(classements|hall-of-fame|joueurs-du-mois|equipe-semaine|joueur)/.test(path))
    return ['medaille', 'trophee', 'etoile', 'jaune', 'couronne', 'rouge', 'medaille', 'etoile'];
  if (/^\/(arbitre|ecran)/.test(path) || /^\/admin\/match/.test(path)) return ['sifflet', 'jaune', 'chrono', 'rouge', 'sifflet', 'ballon'];
  if (/^\/(tournois|tournoi|match|inscription|five)/.test(path))
    return ['ballon', 'sifflet', 'jaune', 'trophee', 'rouge', 'gant', 'ballon'];
  if (/^\/(journal|article|photo)/.test(path)) return ['micro', 'matelas', 'journal', 'camera', 'policier', 'micro'];
  if (/^\/jeux\/(pronos|pari)/.test(path) || path.startsWith('/admin/paris'))
    return ['jeton', 'ticket', 'etoile', 'ballon', 'jeton', 'ticket'];
  if (path.startsWith('/jeux')) return ['manette', 'jeton', 'ballon', 'etoile', 'manette'];
  if (path.startsWith('/admin')) return ['couronne', 'sifflet', 'trophee', 'etoile'];
  if (/^\/(plus|profil)/.test(path)) return ['couronne', 'etoile', 'ballon', 'medaille'];
  // Accueil : un peu de tout
  return ['ballon', 'trophee', 'etoile', 'matelas', 'jaune', 'micro', 'medaille'];
}

function Drawing({ art, width }: { art: Art; width: number }) {
  const h = width / ART[art].ratio;
  switch (art) {
    case 'trophee':
      return (
        <Svg width={width} height={h} viewBox="0 0 80 100">
          <Defs>
            <LinearGradient id="tg" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor="#9C6F1E" />
              <Stop offset="0.35" stopColor="#F6D77E" />
              <Stop offset="0.6" stopColor="#E0AE47" />
              <Stop offset="1" stopColor="#8A5E14" />
            </LinearGradient>
          </Defs>
          <Path d="M18 10 Q4 10 6 24 Q8 38 24 40" stroke="url(#tg)" strokeWidth={6} fill="none" strokeLinecap="round" />
          <Path d="M62 10 Q76 10 74 24 Q72 38 56 40" stroke="url(#tg)" strokeWidth={6} fill="none" strokeLinecap="round" />
          <Path d="M16 6 H64 V30 Q64 54 40 58 Q16 54 16 30 Z" fill="url(#tg)" />
          <Rect x={35} y={57} width={10} height={14} fill="url(#tg)" />
          <Path d="M24 72 H56 L60 84 H20 Z" fill="url(#tg)" />
          <Rect x={16} y={84} width={48} height={12} rx={2} fill="#3B2A10" />
          <Rect x={26} y={87} width={28} height={5} rx={1} fill="#D8B25A" opacity={0.8} />
          <Path d="M24 12 Q26 34 36 44" stroke="#FFF6D8" strokeWidth={3} fill="none" opacity={0.7} strokeLinecap="round" />
        </Svg>
      );
    case 'medaille':
      return (
        <Svg width={width} height={h} viewBox="0 0 70 110">
          <Defs>
            <RadialGradient id="mg" cx="0.38" cy="0.35" r="0.7">
              <Stop offset="0" stopColor="#FFF0B8" />
              <Stop offset="0.45" stopColor="#E9B949" />
              <Stop offset="1" stopColor="#94671A" />
            </RadialGradient>
          </Defs>
          <Path d="M14 0 H32 L42 44 H26 Z" fill="#1F4E9C" />
          <Path d="M56 0 H38 L28 44 H44 Z" fill="#C8213A" />
          <Path d="M22 0 H26 L36 44 H32 Z" fill="#FFFFFF" opacity={0.6} />
          <Circle cx={35} cy={72} r={30} fill="#8A5E14" />
          <Circle cx={35} cy={72} r={27} fill="url(#mg)" />
          <Circle cx={35} cy={72} r={20} fill="none" stroke="#9C6F1E" strokeWidth={1.5} opacity={0.7} />
          <Polygon points="35,58 39,68 50,68 41,75 44,86 35,79 26,86 29,75 20,68 31,68" fill="#B6862A" />
        </Svg>
      );
    case 'etoile':
      return (
        <Svg width={width} height={h} viewBox="0 0 100 100">
          <Defs>
            <RadialGradient id="sg" cx="0.5" cy="0.45" r="0.6">
              <Stop offset="0" stopColor="#FFF7D6" />
              <Stop offset="0.6" stopColor="#F2C64F" />
              <Stop offset="1" stopColor="#C38A1C" />
            </RadialGradient>
          </Defs>
          <Polygon
            points="50,4 62,36 96,38 69,59 79,94 50,74 21,94 31,59 4,38 38,36"
            fill="url(#sg)"
            stroke="#A8761A"
            strokeWidth={2}
            strokeLinejoin="round"
          />
        </Svg>
      );
    case 'couronne':
      return (
        <Svg width={width} height={h} viewBox="0 0 100 72">
          <Defs>
            <LinearGradient id="cg" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#FFE08A" />
              <Stop offset="1" stopColor="#B07E1E" />
            </LinearGradient>
          </Defs>
          <Path
            d="M6 58 L10 16 L30 38 L50 6 L70 38 L90 16 L94 58 Z"
            fill="url(#cg)"
            stroke="#8A5E14"
            strokeWidth={2}
            strokeLinejoin="round"
          />
          <Rect x={6} y={56} width={88} height={12} rx={3} fill="#C9962E" />
          <Circle cx={10} cy={14} r={5} fill="#F6D77E" />
          <Circle cx={50} cy={5} r={5} fill="#F6D77E" />
          <Circle cx={90} cy={14} r={5} fill="#F6D77E" />
          <Circle cx={30} cy={62} r={3.5} fill="#C8213A" />
          <Circle cx={50} cy={62} r={3.5} fill="#1F4E9C" />
          <Circle cx={70} cy={62} r={3.5} fill="#C8213A" />
        </Svg>
      );
    case 'ballon':
      return (
        <Svg width={width} height={h} viewBox="0 0 100 100">
          <Defs>
            <RadialGradient id="bg" cx="0.36" cy="0.32" r="0.75">
              <Stop offset="0" stopColor="#FFFFFF" />
              <Stop offset="0.7" stopColor="#E9ECF1" />
              <Stop offset="1" stopColor="#AEB6C2" />
            </RadialGradient>
          </Defs>
          <Circle cx={50} cy={50} r={46} fill="url(#bg)" stroke="#2A2F38" strokeWidth={2} />
          <Polygon points="50,33 66,45 60,64 40,64 34,45" fill="#1D2129" />
          <Path d="M50 33 L50 8 M66 45 L88 37 M60 64 L74 84 M40 64 L26 84 M34 45 L12 37" stroke="#2A2F38" strokeWidth={2.5} />
          <Path
            d="M38 6 L50 8 L62 6 M88 37 L94 50 M86 26 L88 37 M74 84 L62 94 M86 74 L74 84 M26 84 L38 94 M14 74 L26 84 M12 37 L6 50 M14 26 L12 37"
            stroke="#2A2F38"
            strokeWidth={2}
          />
          <Path d="M92 50 L96 54 L90 62 Z M8 50 L4 54 L10 62 Z" fill="#1D2129" />
          <Path d="M44 94 L56 94 L50 99 Z" fill="#1D2129" />
          <Ellipse cx={36} cy={28} rx={10} ry={6} fill="#FFFFFF" opacity={0.6} />
        </Svg>
      );
    case 'jaune':
    case 'rouge': {
      const [a, b, c] = art === 'jaune' ? ['#FFE45C', '#F2C230', '#C99A12'] : ['#FF5B66', '#D62839', '#9A1422'];
      return (
        <Svg width={width} height={h} viewBox="0 0 60 84">
          <Defs>
            <LinearGradient id={`k${art}`} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={a} />
              <Stop offset="0.55" stopColor={b} />
              <Stop offset="1" stopColor={c} />
            </LinearGradient>
          </Defs>
          <Rect x={4} y={4} width={52} height={76} rx={6} fill={`url(#k${art})`} stroke={c} strokeWidth={1.5} />
          <Path d="M10 8 L34 8 L10 40 Z" fill="#FFFFFF" opacity={0.3} />
        </Svg>
      );
    }
    case 'sifflet':
      return (
        <Svg width={width} height={h} viewBox="0 0 110 70">
          <Defs>
            <LinearGradient id="wg" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#F5F7FA" />
              <Stop offset="0.5" stopColor="#B8C0CC" />
              <Stop offset="1" stopColor="#6E7785" />
            </LinearGradient>
          </Defs>
          <Path d="M8 12 Q20 2 32 16" stroke="#D62839" strokeWidth={3} fill="none" />
          <Circle cx={10} cy={14} r={6} fill="none" stroke="#9AA3AF" strokeWidth={3} />
          <Circle cx={46} cy={42} r={24} fill="url(#wg)" stroke="#5B6472" strokeWidth={2} />
          <Path d="M54 22 H104 V40 H64 Z" fill="url(#wg)" stroke="#5B6472" strokeWidth={2} strokeLinejoin="round" />
          <Rect x={70} y={22} width={10} height={6} fill="#1D2129" />
          <Circle cx={46} cy={42} r={8} fill="#1D2129" opacity={0.75} />
          <Path d="M30 30 Q36 22 46 20" stroke="#FFFFFF" strokeWidth={3} fill="none" opacity={0.7} strokeLinecap="round" />
        </Svg>
      );
    case 'chrono':
      return (
        <Svg width={width} height={h} viewBox="0 0 80 96">
          <Rect x={32} y={2} width={16} height={10} rx={3} fill="#5B6472" />
          <Rect x={60} y={14} width={10} height={8} rx={2} fill="#5B6472" transform="rotate(40 65 18)" />
          <Circle cx={40} cy={56} r={36} fill="#E9ECF1" stroke="#5B6472" strokeWidth={5} />
          <Circle cx={40} cy={56} r={28} fill="#FFFFFF" />
          <Path d="M40 56 L40 34 A22 22 0 0 1 61 52 Z" fill="#D62839" opacity={0.85} />
          <Line x1={40} y1={56} x2={40} y2={30} stroke="#1D2129" strokeWidth={3} strokeLinecap="round" />
          <Circle cx={40} cy={56} r={4} fill="#1D2129" />
        </Svg>
      );
    case 'micro':
      return (
        <Svg width={width} height={h} viewBox="0 0 60 120">
          <Defs>
            <RadialGradient id="mic" cx="0.35" cy="0.3" r="0.8">
              <Stop offset="0" stopColor="#F6E0A8" />
              <Stop offset="0.6" stopColor="#D6A65E" />
              <Stop offset="1" stopColor="#8A6418" />
            </RadialGradient>
          </Defs>
          <Rect x={22} y={52} width={16} height={60} rx={7} fill="#1E2433" />
          <Rect x={24} y={70} width={12} height={4} fill="#D62839" />
          <Rect x={18} y={48} width={24} height={10} rx={4} fill="#C9D2DC" />
          <Circle cx={30} cy={28} r={22} fill="url(#mic)" />
          <G stroke="#7A5512" strokeWidth={1.6} opacity={0.5}>
            <Line x1={12} y1={20} x2={48} y2={20} />
            <Line x1={9} y1={28} x2={51} y2={28} />
            <Line x1={12} y1={36} x2={48} y2={36} />
            <Line x1={22} y1={8} x2={22} y2={48} />
            <Line x1={30} y1={6} x2={30} y2={50} />
            <Line x1={38} y1={8} x2={38} y2={48} />
          </G>
        </Svg>
      );
    case 'matelas':
      return (
        <Svg width={width} height={h} viewBox="0 0 120 70">
          <Defs>
            <LinearGradient id="mat" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#F2F6FC" />
              <Stop offset="1" stopColor="#BFD0E8" />
            </LinearGradient>
          </Defs>
          <Rect x={4} y={10} width={112} height={52} rx={16} fill="url(#mat)" stroke="#8FA6C8" strokeWidth={3} />
          <Path d="M14 18 H106" stroke="#FFFFFF" strokeWidth={3} opacity={0.8} strokeLinecap="round" />
          <G fill="#9FB4D3">
            <Circle cx={22} cy={24} r={2.5} />
            <Circle cx={98} cy={24} r={2.5} />
            <Circle cx={22} cy={50} r={2.5} />
            <Circle cx={98} cy={50} r={2.5} />
          </G>
          <SvgText x={60} y={46} textAnchor="middle" fontWeight="900" fontSize={22} fill="#D62839" rotation={-6} origin="60,40">
            T MORT
          </SvgText>
        </Svg>
      );
    case 'journal':
      return (
        <Svg width={width} height={h} viewBox="0 0 100 80">
          <Rect x={6} y={6} width={88} height={68} rx={3} fill="#F3EFE6" stroke="#B9B1A0" strokeWidth={2} />
          <Rect x={14} y={12} width={50} height={9} fill="#111112" />
          <Rect x={68} y={12} width={18} height={9} fill="#D62839" />
          <Rect x={14} y={26} width={36} height={26} fill="#C9C1AE" />
          <G fill="#8C8577">
            <Rect x={56} y={27} width={30} height={3} />
            <Rect x={56} y={34} width={30} height={3} />
            <Rect x={56} y={41} width={24} height={3} />
            <Rect x={14} y={58} width={72} height={3} />
            <Rect x={14} y={65} width={60} height={3} />
          </G>
        </Svg>
      );
    case 'camera':
      return (
        <Svg width={width} height={h} viewBox="0 0 100 76">
          <Rect x={30} y={4} width={34} height={14} rx={4} fill="#2A2F38" />
          <Rect x={4} y={14} width={92} height={58} rx={10} fill="#3A404C" />
          <Rect x={4} y={14} width={92} height={14} rx={6} fill="#4A5160" />
          <Circle cx={50} cy={44} r={22} fill="#1D2129" stroke="#9AA3AF" strokeWidth={4} />
          <Circle cx={50} cy={44} r={12} fill="#2E5AA8" />
          <Circle cx={45} cy={39} r={4} fill="#FFFFFF" opacity={0.7} />
          <Circle cx={82} cy={24} r={4} fill="#D62839" />
        </Svg>
      );
    case 'manette':
      return (
        <Svg width={width} height={h} viewBox="0 0 120 80">
          <Path
            d="M28 14 H92 Q116 14 116 46 Q116 74 98 74 Q88 74 80 58 H40 Q32 74 22 74 Q4 74 4 46 Q4 14 28 14 Z"
            fill="#2B3140"
            stroke="#151922"
            strokeWidth={2}
          />
          <Rect x={22} y={36} width={22} height={7} rx={2} fill="#C9D2DC" />
          <Rect x={29.5} y={28.5} width={7} height={22} rx={2} fill="#C9D2DC" />
          <Circle cx={86} cy={30} r={5} fill="#F2C230" />
          <Circle cx={96} cy={40} r={5} fill="#D62839" />
          <Circle cx={76} cy={40} r={5} fill="#2E86AB" />
          <Circle cx={86} cy={50} r={5} fill="#3FB37F" />
        </Svg>
      );
    case 'jeton':
      return (
        <Svg width={width} height={h} viewBox="0 0 100 100">
          <Circle cx={50} cy={50} r={46} fill="#D62839" stroke="#8E1421" strokeWidth={3} />
          <G fill="#FFFFFF">
            <Rect x={44} y={4} width={12} height={14} rx={2} />
            <Rect x={44} y={82} width={12} height={14} rx={2} />
            <Rect x={4} y={44} width={14} height={12} rx={2} />
            <Rect x={82} y={44} width={14} height={12} rx={2} />
          </G>
          <Circle cx={50} cy={50} r={28} fill="#F3EFE6" stroke="#8E1421" strokeWidth={2} />
          <SvgText x={50} y={59} textAnchor="middle" fontWeight="900" fontSize={26} fill="#D62839">
            €
          </SvgText>
        </Svg>
      );
    case 'ticket':
      return (
        <Svg width={width} height={h} viewBox="0 0 110 60">
          <Path d="M6 6 H104 V22 A8 8 0 0 0 104 38 V54 H6 V38 A8 8 0 0 0 6 22 Z" fill="#F6D77E" stroke="#B07E1E" strokeWidth={2} />
          <Line x1={78} y1={10} x2={78} y2={50} stroke="#B07E1E" strokeWidth={2} strokeDasharray="4 4" />
          <SvgText x={42} y={36} textAnchor="middle" fontWeight="900" fontSize={15} fill="#5C3D08">
            PRONO
          </SvgText>
          <SvgText x={92} y={37} textAnchor="middle" fontWeight="900" fontSize={14} fill="#D62839">
            ★
          </SvgText>
        </Svg>
      );
    case 'gant':
      return (
        <Svg width={width} height={h} viewBox="0 0 80 100">
          <Path
            d="M18 52 V22 Q18 16 24 16 Q30 16 30 22 V44 V14 Q30 8 36 8 Q42 8 42 14 V44 V12 Q42 6 48 6 Q54 6 54 12 V46 V20 Q54 14 60 14 Q66 14 66 20 V60 Q66 80 46 84 H34 Q14 80 10 62 L6 50 Q4 42 12 42 Q16 42 18 52 Z"
            fill="#2E86AB"
            stroke="#1B5A75"
            strokeWidth={2}
            strokeLinejoin="round"
          />
          <Rect x={22} y={82} width={36} height={14} rx={3} fill="#F2C230" stroke="#B48A0E" strokeWidth={2} />
          <Path d="M30 56 H58" stroke="#FFFFFF" strokeWidth={3} opacity={0.5} strokeLinecap="round" />
        </Svg>
      );
    case 'policier':
      return (
        <Svg width={width} height={h} viewBox="0 0 100 110">
          <Path d="M14 40 Q14 8 50 8 Q86 8 86 40 Z" fill="#1E2A4A" />
          <Rect x={10} y={38} width={80} height={10} rx={3} fill="#111827" />
          <Path d="M42 18 L50 12 L58 18 L56 30 L50 34 L44 30 Z" fill="#D6A65E" />
          <Circle cx={50} cy={70} r={26} fill="#E8B996" />
          <Rect x={36} y={62} width={11} height={4} rx={2} fill="#2B1B12" />
          <Rect x={53} y={62} width={11} height={4} rx={2} fill="#2B1B12" />
          <Path d="M40 82 Q50 88 60 82" stroke="#8A4B2C" strokeWidth={3} fill="none" strokeLinecap="round" />
          <Path d="M38 76 Q50 72 62 76" stroke="#3B2416" strokeWidth={4} fill="none" strokeLinecap="round" />
        </Svg>
      );
  }
}

type Item = {
  art: Art;
  width: number;
  left: number;
  opacity: number;
  duration: number;
  phase: number;
  sway: number;
  spin: number;
  tilt: number;
};

function makeItems(arts: Art[], screenW: number): Item[] {
  const n = 10;
  return Array.from({ length: n }, (_, i) => {
    const art = arts[i % arts.length];
    const near = i % 3 === 0; // un sur trois au premier plan : plus grand, plus visible
    const { size, motion } = ART[art];
    const width = (near ? 62 : 40) * size;
    // Placés en colonnes pour ne pas se chevaucher, avec un peu de hasard
    const col = (i * 7) % n;
    return {
      art,
      width,
      left: Math.min(screenW - width, Math.max(0, (col / n) * screenW + (Math.random() * 20 - 10))),
      opacity: near ? 0.1 : 0.06, // très discret : un décor, jamais confondu avec un bouton
      duration: (near ? 13000 : 19000) + Math.random() * 7000 + (motion === 'drift' ? 4000 : 0),
      phase: (i * 0.37) % 1,
      sway: motion === 'flutter' ? Math.random() * 60 + 30 : motion === 'drift' ? Math.random() * 16 - 8 : Math.random() * 30 - 15,
      spin: motion === 'spin' ? (Math.random() > 0.5 ? 1 : -1) * (300 + Math.random() * 200) : 0,
      tilt: Math.random() * 30 - 15,
    };
  });
}

function Falling({ item, height, still }: { item: Item; height: number; still: boolean }) {
  const [v] = useState(() => new Animated.Value(item.phase));
  const motion = ART[item.art].motion;
  useEffect(() => {
    if (still) return;
    let stop = false;
    const native = Platform.OS !== 'web';
    const loop = (from: number) => {
      v.setValue(from);
      Animated.timing(v, { toValue: 1, duration: item.duration * (1 - from), easing: Easing.linear, useNativeDriver: native }).start(
        ({ finished }) => {
          if (finished && !stop) loop(0);
        },
      );
    };
    loop(item.phase);
    return () => {
      stop = true;
      v.stopAnimation();
    };
  }, [v, item, still]);
  const h = item.width / ART[item.art].ratio;
  const translateY = v.interpolate({ inputRange: [0, 1], outputRange: [-h - 40, height + 40] });
  // Cartons, médailles, tickets : ils se balancent comme une feuille qui tombe
  const swing = motion === 'flutter';
  const translateX = v.interpolate({
    inputRange: [0, 0.25, 0.5, 0.75, 1],
    outputRange: swing ? [0, item.sway, 0, -item.sway, 0] : [0, item.sway / 2, item.sway, item.sway / 2, 0],
  });
  const rotate = v.interpolate({
    inputRange: [0, 0.25, 0.5, 0.75, 1],
    outputRange:
      motion === 'spin'
        ? [
            `${item.tilt}deg`,
            `${item.tilt + item.spin / 4}deg`,
            `${item.tilt + item.spin / 2}deg`,
            `${item.tilt + (item.spin * 3) / 4}deg`,
            `${item.tilt + item.spin}deg`,
          ]
        : swing
          ? [`${item.tilt}deg`, `${item.tilt + 35}deg`, `${item.tilt}deg`, `${item.tilt - 35}deg`, `${item.tilt}deg`]
          : [`${item.tilt}deg`, `${item.tilt + 4}deg`, `${item.tilt}deg`, `${item.tilt - 4}deg`, `${item.tilt}deg`],
  });
  // Étoiles : elles scintillent en tombant
  const scale =
    motion === 'twinkle' ? v.interpolate({ inputRange: [0, 0.2, 0.4, 0.6, 0.8, 1], outputRange: [0.8, 1.15, 0.8, 1.15, 0.8, 1.15] }) : 1;
  return (
    <Animated.View
      style={{
        position: 'absolute',
        top: 0,
        left: item.left,
        opacity: item.opacity,
        transform: [{ translateY }, { translateX }, { rotate }, { scale }],
      }}>
      <Drawing art={item.art} width={item.width} />
    </Animated.View>
  );
}

/** Fond animé de chaque écran : des dessins qui tombent doucement derrière le contenu. Immobile si l'iPhone réduit les animations. */
export function Backdrop() {
  const path = usePathname();
  // Seul l'écran affiché anime son fond (les onglets cachés restent immobiles)
  const focused = useIsFocused();
  const { width, height } = useWindowDimensions();
  const [still, setStill] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then(setStill)
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setStill);
    return () => sub.remove();
  }, []);
  const arts = setFor(path);
  const key = arts.join(',');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const items = useMemo(() => makeItems(arts, width), [key, width]);
  if (!focused) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {items.map((it, i) => (
        <Falling key={`${key}-${i}`} item={it} height={height} still={still} />
      ))}
    </View>
  );
}
