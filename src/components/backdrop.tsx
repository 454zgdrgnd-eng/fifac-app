import { usePathname } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';

/* Petites illustrations qui tombent derrière le contenu, avec des clins d'œil aux lives (le matelas « T MORT »…). */

type Art = 'matelas' | 'micro' | 'trophee' | 'ballon' | 'carton' | 'sifflet' | 'couronne' | 'manette' | 'journal' | 'policier';

/** Largeur / hauteur de chaque dessin (pour garder ses proportions). */
const RATIO: Record<Art, number> = {
  matelas: 120 / 70,
  micro: 60 / 120,
  trophee: 80 / 100,
  ballon: 1,
  carton: 60 / 84,
  sifflet: 110 / 70,
  couronne: 100 / 70,
  manette: 120 / 80,
  journal: 100 / 80,
  policier: 100 / 110,
};

function Drawing({ art, width }: { art: Art; width: number }) {
  const h = width / RATIO[art];
  switch (art) {
    case 'matelas':
      return (
        <Svg width={width} height={h} viewBox="0 0 120 70">
          <Rect x={4} y={8} width={112} height={54} rx={14} fill="#DCE7F5" stroke="#9FB4D3" strokeWidth={3} />
          <G fill="#B7C8E2">
            <Circle cx={24} cy={22} r={2.5} />
            <Circle cx={96} cy={22} r={2.5} />
            <Circle cx={24} cy={48} r={2.5} />
            <Circle cx={96} cy={48} r={2.5} />
          </G>
          <SvgText x={60} y={44} textAnchor="middle" fontWeight="900" fontSize={22} fill="#D62839" rotation={-6} origin="60,40">
            T MORT
          </SvgText>
        </Svg>
      );
    case 'micro':
      return (
        <Svg width={width} height={h} viewBox="0 0 60 120">
          <Rect x={22} y={52} width={16} height={58} rx={7} fill="#1E2433" />
          <Rect x={18} y={50} width={24} height={10} rx={4} fill="#C9D2DC" />
          <Circle cx={30} cy={30} r={22} fill="#D6A65E" />
          <G stroke="#8A6418" strokeWidth={2} opacity={0.55}>
            <Line x1={12} y1={22} x2={48} y2={22} />
            <Line x1={9} y1={30} x2={51} y2={30} />
            <Line x1={12} y1={38} x2={48} y2={38} />
            <Line x1={22} y1={10} x2={22} y2={50} />
            <Line x1={30} y1={8} x2={30} y2={52} />
            <Line x1={38} y1={10} x2={38} y2={50} />
          </G>
          <Circle cx={23} cy={22} r={5} fill="#fff" opacity={0.35} />
        </Svg>
      );
    case 'trophee':
      return (
        <Svg width={width} height={h} viewBox="0 0 80 100">
          <Path d="M20 8h40v22c0 14-9 24-20 24S20 44 20 30z" fill="#E7B95C" />
          <Path d="M20 14H8c0 14 6 20 15 22M60 14h12c0 14-6 20-15 22" fill="none" stroke="#C99632" strokeWidth={5} />
          <Rect x={35} y={54} width={10} height={16} fill="#C99632" />
          <Rect x={22} y={70} width={36} height={10} rx={3} fill="#8A5A1C" />
          <Rect x={18} y={80} width={44} height={12} rx={3} fill="#6B4416" />
          <Path d="M28 14v16c0 6 4 12 8 14" stroke="#fff" strokeWidth={4} fill="none" opacity={0.4} />
        </Svg>
      );
    case 'ballon':
      return (
        <Svg width={width} height={h} viewBox="0 0 100 100">
          <Circle cx={50} cy={50} r={46} fill="#F4EEDC" stroke="#121212" strokeWidth={3} />
          <Path d="M50 30l19 14-7 22H38l-7-22z" fill="#121212" />
          <G stroke="#121212" strokeWidth={3}>
            <Line x1={50} y1={30} x2={50} y2={6} />
            <Line x1={69} y1={44} x2={92} y2={36} />
            <Line x1={62} y1={66} x2={76} y2={86} />
            <Line x1={38} y1={66} x2={24} y2={86} />
            <Line x1={31} y1={44} x2={8} y2={36} />
          </G>
        </Svg>
      );
    case 'carton':
      return (
        <Svg width={width} height={h} viewBox="0 0 60 84">
          <Rect x={6} y={4} width={48} height={72} rx={6} fill="#E5484D" stroke="#9E1F28" strokeWidth={3} />
          <Rect x={12} y={10} width={10} height={40} rx={3} fill="#fff" opacity={0.25} />
        </Svg>
      );
    case 'sifflet':
      return (
        <Svg width={width} height={h} viewBox="0 0 110 70">
          <Circle cx={42} cy={40} r={24} fill="#C9D2DC" />
          <Rect x={40} y={16} width={62} height={20} rx={6} fill="#AEB8C6" />
          <Circle cx={42} cy={40} r={9} fill="#6E7A8C" />
          <Circle cx={34} cy={32} r={5} fill="#fff" opacity={0.6} />
          <Path d="M18 30 Q2 20 6 6" stroke="#6CB6FF" strokeWidth={4} fill="none" />
        </Svg>
      );
    case 'couronne':
      return (
        <Svg width={width} height={h} viewBox="0 0 100 70">
          <Path d="M8 60L14 14l22 22L50 6l14 30 22-22 6 46z" fill="#E7B95C" stroke="#A7741E" strokeWidth={3} strokeLinejoin="round" />
          <Circle cx={50} cy={44} r={7} fill="#6CB6FF" />
          <Circle cx={26} cy={48} r={5} fill="#E5484D" />
          <Circle cx={74} cy={48} r={5} fill="#E5484D" />
        </Svg>
      );
    case 'manette':
      return (
        <Svg width={width} height={h} viewBox="0 0 120 80">
          <Path d="M24 18h72c14 0 22 14 22 32 0 16-12 24-22 14l-12-12H38L26 64c-10 10-22 2-22-14 0-18 8-32 20-32z" fill="#2A3A5C" />
          <Rect x={26} y={34} width={22} height={7} rx={3} fill="#6CB6FF" />
          <Rect x={33.5} y={26.5} width={7} height={22} rx={3} fill="#6CB6FF" />
          <Circle cx={84} cy={32} r={5} fill="#D6A65E" />
          <Circle cx={94} cy={42} r={5} fill="#E5484D" />
        </Svg>
      );
    case 'journal':
      return (
        <Svg width={width} height={h} viewBox="0 0 100 80">
          <Rect x={6} y={6} width={88} height={68} rx={4} fill="#F1ECE1" />
          <Rect x={14} y={14} width={44} height={9} fill="#121212" />
          <Rect x={62} y={14} width={24} height={9} fill="#D62839" />
          <G fill="#9A958A">
            <Rect x={14} y={30} width={72} height={4} />
            <Rect x={14} y={40} width={72} height={4} />
            <Rect x={14} y={50} width={50} height={4} />
            <Rect x={14} y={60} width={62} height={4} />
          </G>
        </Svg>
      );
    case 'policier':
      return (
        <Svg width={width} height={h} viewBox="0 0 100 110">
          {/* visage */}
          <Circle cx={50} cy={66} r={30} fill="#E8B98F" />
          <Circle cx={39} cy={62} r={3.5} fill="#1E2433" />
          <Circle cx={61} cy={62} r={3.5} fill="#1E2433" />
          <Path d="M34 76 Q42 70 50 76 Q58 70 66 76 Q58 82 50 78 Q42 82 34 76z" fill="#3B2A20" />
          {/* casquette */}
          <Path d="M20 44 Q50 6 80 44z" fill="#1B2A4E" />
          <Rect x={16} y={40} width={68} height={10} rx={5} fill="#0F1A33" />
          <Rect x={20} y={47} width={60} height={4} fill="#D6A65E" />
          <Path d="M50 22l6 5-2 8h-8l-2-8z" fill="#E7B95C" />
        </Svg>
      );
  }
}

/** Les dessins de chaque partie de l'app. */
function setFor(path: string): Art[] {
  if (path.startsWith('/journal') || path.startsWith('/article') || path.startsWith('/photo'))
    return ['matelas', 'micro', 'carton', 'micro', 'policier'];
  if (/^\/(classements|hall-of-fame|joueurs-du-mois|equipe-semaine|joueur)/.test(path)) return ['trophee', 'couronne', 'ballon', 'trophee'];
  if (/^\/(tournois|tournoi|match|arbitre|five|inscription)/.test(path)) return ['ballon', 'sifflet', 'carton', 'policier', 'ballon'];
  if (path.startsWith('/jeux')) return ['manette', 'ballon', 'journal', 'matelas'];
  if (path.startsWith('/admin')) return ['sifflet', 'trophee', 'ballon'];
  return ['ballon', 'matelas', 'micro', 'trophee', 'sifflet', 'policier'];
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
  const n = 9;
  return Array.from({ length: n }, (_, i) => {
    const art = arts[i % arts.length];
    const near = i % 3 === 0; // un sur trois au premier plan : plus grand, plus visible
    const base = art === 'matelas' ? (near ? 110 : 70) : near ? 62 : 38;
    return {
      art,
      width: base,
      left: Math.random() * Math.max(10, screenW - base),
      opacity: near ? 0.45 : 0.24,
      duration: (near ? 14000 : 20000) + Math.random() * 8000,
      phase: i / n,
      sway: Math.random() * 50 - 25,
      spin: (Math.random() > 0.5 ? 1 : -1) * (60 + Math.random() * 120),
      tilt: Math.random() * 60 - 30,
    };
  });
}

function Falling({ item, height, still }: { item: Item; height: number; still: boolean }) {
  const [v] = useState(() => new Animated.Value(item.phase));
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
  const h = item.width / RATIO[item.art];
  const translateY = v.interpolate({ inputRange: [0, 1], outputRange: [-h - 40, height + 40] });
  const translateX = v.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, item.sway, 0] });
  const rotate = v.interpolate({ inputRange: [0, 1], outputRange: [`${item.tilt}deg`, `${item.tilt + item.spin}deg`] });
  return (
    <Animated.View
      style={{
        position: 'absolute',
        top: 0,
        left: item.left,
        opacity: item.opacity,
        transform: [{ translateY }, { translateX }, { rotate }],
      }}>
      <Drawing art={item.art} width={item.width} />
    </Animated.View>
  );
}

/** Fond animé de chaque écran : des dessins qui tombent doucement derrière le contenu. Immobile si l'iPhone réduit les animations. */
export function Backdrop() {
  const path = usePathname();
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
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {items.map((it, i) => (
        <Falling key={`${key}-${i}`} item={it} height={height} still={still} />
      ))}
    </View>
  );
}
