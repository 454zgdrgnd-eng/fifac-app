import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { TemplateCard, type PhotoCrop } from '@/components/template-card';
import { CARD_KINDS, shortPosition, type CardKind, type CardTier } from '@/lib/cards';

/**
 * Ouverture de pack façon FUT.
 * Trois niveaux de mise en scène selon la valeur de la carte :
 *  - classique : tunnel court, note, retournement ;
 *  - rare : poste, type de carte, note, retournement, étincelles ;
 *  - légendaire : poste, type, note, silhouette dans la lumière, explosion, pluie d'or.
 */
export type PackTier = CardTier;

export type PackCard = {
  kind: CardKind;
  name: string;
  rating: number;
  position: string | null;
  stats: number[] | null;
  photo?: string | null;
  crop?: PhotoCrop | null;
  /** Mois écrit sur la carte (POTM, GOTM). */
  period?: string | null;
};

// Déroulé (ms après l'ouverture du pack)
export const TIMELINE: Record<
  PackTier,
  { poste?: number; type?: number; rating: number; count: number; silhouette?: number; reveal: number; end: number }
> = {
  classique: { rating: 900, count: 500, reveal: 1800, end: 3400 },
  rare: { poste: 1200, type: 2100, rating: 3000, count: 700, reveal: 4300, end: 6200 },
  legendaire: { poste: 1700, type: 2800, rating: 3900, count: 900, silhouette: 5400, reveal: 6900, end: 9600 },
};

const SOUNDS = {
  swipe: require('@/assets/sounds/swipe.m4a'),
  riser_s: require('@/assets/sounds/riser_s.m4a'),
  riser_m: require('@/assets/sounds/riser_m.m4a'),
  riser_l: require('@/assets/sounds/riser_l.m4a'),
  clue: require('@/assets/sounds/clue.m4a'),
  tick: require('@/assets/sounds/tick.m4a'),
  reveal_s: require('@/assets/sounds/reveal_s.m4a'),
  reveal_m: require('@/assets/sounds/reveal_m.m4a'),
  reveal_l: require('@/assets/sounds/reveal_l.m4a'),
};
type SoundName = keyof typeof SOUNDS;

const RISER: Record<PackTier, SoundName> = { classique: 'riser_s', rare: 'riser_m', legendaire: 'riser_l' };
const REVEAL: Record<PackTier, SoundName> = { classique: 'reveal_s', rare: 'reveal_m', legendaire: 'reveal_l' };

function useSounds() {
  const players = useRef<Partial<Record<SoundName, AudioPlayer>>>({});
  useEffect(() => {
    const map = players.current;
    return () => {
      Object.values(map).forEach((p) => p?.remove());
    };
  }, []);
  return (name: SoundName) => {
    mark(`son:${name}`);
    try {
      let p = players.current[name];
      if (!p) {
        p = createAudioPlayer(SOUNDS[name]);
        players.current[name] = p;
      }
      p.seekTo(0);
      p.play();
    } catch {
      // pas de son : on continue en silence
    }
  };
}

/** Repère de temps (sert au montage de la vidéo de démo). */
function mark(label: string) {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const w = window as unknown as { __marks?: { label: string; t: number }[] };
    (w.__marks ??= []).push({ label, t: performance.now() });
  }
}

function buzz(kind: 'light' | 'medium' | 'heavy' | 'success') {
  if (Platform.OS === 'web') return;
  if (kind === 'success') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  else
    void Haptics.impactAsync(
      kind === 'light'
        ? Haptics.ImpactFeedbackStyle.Light
        : kind === 'medium'
          ? Haptics.ImpactFeedbackStyle.Medium
          : Haptics.ImpactFeedbackStyle.Heavy,
    );
}

const LOGO = require('@/assets/images/logo.png');

type Stage = 'pack' | 'tunnel' | 'poste' | 'type' | 'rating' | 'silhouette' | 'card' | 'done';

type Props = {
  card: PackCard;
  onDone: () => void;
  autoOpenAfter?: number; // démo : ouvre le pack tout seul
  autoNextAfter?: number; // démo : passe à la suite tout seul
};

export function PackOpening({ card: c, onDone, autoOpenAfter, autoNextAfter }: Props) {
  const info = CARD_KINDS[c.kind];
  const card = { ...c, tier: info.tier, title: info.short, color: info.color };
  const { width: W, height: H } = useWindowDimensions();
  const play = useSounds();
  const tl = TIMELINE[card.tier];
  const legend = card.tier === 'legendaire';
  const rare = card.tier !== 'classique';
  const cardW = Math.min(W * 0.78, 340);

  const [stage, setStage] = useState<Stage>('pack');
  const [shown, setShown] = useState(0); // note affichée pendant le défilement
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const [a] = useState(() => ({
    packY: new Animated.Value(0),
    packFloat: new Animated.Value(0),
    flash: new Animated.Value(0),
    beams: new Animated.Value(0),
    beamSpin: new Animated.Value(0),
    clue: new Animated.Value(0),
    count: new Animated.Value(0),
    cardIn: new Animated.Value(0),
    flip: new Animated.Value(0),
    glow: new Animated.Value(0),
    shine: new Animated.Value(0),
    rain: new Animated.Value(0),
    end: new Animated.Value(0),
    shake: new Animated.Value(0),
  }));

  // Pack qui flotte en attendant
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(a.packFloat, { toValue: 1, duration: 1300, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(a.packFloat, { toValue: 0, duration: 1300, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    const spin = Animated.loop(Animated.timing(a.beamSpin, { toValue: 1, duration: 9000, easing: Easing.linear, useNativeDriver: true }));
    spin.start();
    return () => {
      loop.stop();
      spin.stop();
    };
  }, [a]);

  useEffect(() => {
    const list = timers.current;
    return () => list.forEach(clearTimeout);
  }, []);

  useEffect(() => {
    const id = a.count.addListener(({ value }) => setShown(Math.round(value)));
    return () => a.count.removeListener(id);
  }, [a]);

  const at = (ms: number, fn: () => void) => timers.current.push(setTimeout(fn, ms));

  const showClue = (s: Stage) => {
    setStage(s);
    a.clue.setValue(0);
    Animated.timing(a.clue, { toValue: 1, duration: 420, easing: Easing.out(Easing.back(2)), useNativeDriver: true }).start();
    play('clue');
    buzz(legend ? 'heavy' : 'medium');
  };

  const reveal = () => {
    mark('reveal');
    setStage('card');
    play(REVEAL[card.tier]);
    buzz('success');
    if (legend) setTimeout(() => buzz('heavy'), 120);
    a.flash.setValue(1);
    Animated.timing(a.flash, { toValue: 0, duration: legend ? 900 : 500, useNativeDriver: true }).start();
    Animated.parallel([
      Animated.spring(a.flip, { toValue: 1, friction: 7, tension: 45, useNativeDriver: true }),
      Animated.sequence([
        Animated.timing(a.cardIn, { toValue: 1.12, duration: 180, useNativeDriver: true }),
        Animated.spring(a.cardIn, { toValue: 1, friction: 5, useNativeDriver: true }),
      ]),
      Animated.timing(a.glow, { toValue: 1, duration: 600, useNativeDriver: true }),
      Animated.sequence([
        Animated.delay(450),
        Animated.timing(a.shine, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
      Animated.timing(a.rain, { toValue: 1, duration: 2600, easing: Easing.linear, useNativeDriver: true }),
    ]).start();
  };

  const open = () => {
    if (stage !== 'pack') return;
    mark(`open:${card.kind}`);
    play('swipe');
    buzz('medium');
    Animated.timing(a.packY, { toValue: 1, duration: 450, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start();
    Animated.sequence([
      Animated.delay(250),
      Animated.timing(a.flash, { toValue: 0.9, duration: 120, useNativeDriver: true }),
      Animated.timing(a.flash, { toValue: 0, duration: 400, useNativeDriver: true }),
    ]).start();
    at(470, () => {
      mark('tunnel');
      setStage('tunnel');
      play(RISER[card.tier]);
      Animated.timing(a.beams, { toValue: 1, duration: 700, useNativeDriver: true }).start();
      const T = (ms: number, fn: () => void) => at(ms, fn);
      if (tl.poste !== undefined) T(tl.poste, () => showClue('poste'));
      if (tl.type !== undefined) T(tl.type, () => showClue('type'));
      T(tl.rating, () => {
        showClue('rating');
        a.count.setValue(Math.max(40, card.rating - 30));
        Animated.timing(a.count, {
          toValue: card.rating,
          duration: tl.count,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: false,
        }).start(() => {
          play('clue');
          buzz('heavy');
        });
        const steps = 6;
        for (let i = 1; i <= steps; i++) at((tl.count * i) / (steps + 1), () => play('tick'));
      });
      if (tl.silhouette !== undefined)
        T(tl.silhouette, () => {
          setStage('silhouette');
          buzz('heavy');
          a.cardIn.setValue(0.6);
          Animated.loop(
            Animated.sequence([
              Animated.timing(a.shake, { toValue: 1, duration: 60, useNativeDriver: true }),
              Animated.timing(a.shake, { toValue: -1, duration: 120, useNativeDriver: true }),
              Animated.timing(a.shake, { toValue: 0, duration: 60, useNativeDriver: true }),
              Animated.delay(260),
            ]),
            { iterations: Math.floor((tl.reveal - tl.silhouette!) / 500) },
          ).start();
          Animated.timing(a.cardIn, {
            toValue: 0.92,
            duration: tl.reveal - tl.silhouette!,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }).start();
        });
      T(tl.reveal, reveal);
      T(tl.end, () => {
        setStage('done');
        Animated.timing(a.end, { toValue: 1, duration: 500, useNativeDriver: true }).start();
        if (autoNextAfter !== undefined) at(autoNextAfter, onDone);
      });
    });
  };

  useEffect(() => {
    if (autoOpenAfter === undefined) return;
    const id = setTimeout(open, autoOpenAfter);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpenAfter]);

  // Glisser le pack vers le haut (ou le toucher) pour l'ouvrir
  const [startY, setStartY] = useState<number | null>(null);

  // Toucher pour passer directement à la carte
  const skip = () => {
    if (stage === 'pack' || stage === 'card' || stage === 'done') return;
    timers.current.forEach(clearTimeout);
    timers.current = [];
    a.count.setValue(card.rating);
    reveal();
    at(1400, () => {
      setStage('done');
      Animated.timing(a.end, { toValue: 1, duration: 400, useNativeDriver: true }).start();
    });
  };

  const showCard = stage === 'silhouette' || stage === 'card' || stage === 'done';
  const beamCount = legend ? 11 : rare ? 8 : 5;

  return (
    <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: '#05060A' }]} onPress={skip}>
      {/* Fond : halo de la couleur de la carte */}
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: a.beams }]}>
        <LinearGradient colors={['#000000', `${card.color}33`, '#000000']} locations={[0, 0.55, 1]} style={StyleSheet.absoluteFill} />
      </Animated.View>

      {/* Faisceaux de lumière depuis le bas */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.beamsWrap,
          { width: W, height: H, opacity: a.beams, transform: [{ scale: stage === 'silhouette' || stage === 'card' ? 1.15 : 1 }] },
        ]}>
        {Array.from({ length: beamCount }, (_, i) => {
          const angle = -55 + (110 * i) / (beamCount - 1);
          const sway = a.beamSpin.interpolate({
            inputRange: [0, 0.5, 1],
            outputRange: [`${angle - 4}deg`, `${angle + 4}deg`, `${angle - 4}deg`],
          });
          return (
            <Animated.View
              key={i}
              style={[
                styles.beam,
                {
                  left: W / 2 - (legend ? 34 : 24),
                  height: H * 1.1,
                  width: legend ? 68 : 48,
                  transform: [{ rotate: sway }],
                  transformOrigin: 'bottom',
                },
              ]}>
              <LinearGradient
                colors={['transparent', `${card.color}AA`, `${card.color}00`]}
                locations={[0, 0.25, 1]}
                start={{ x: 0.5, y: 1 }}
                end={{ x: 0.5, y: 0 }}
                style={StyleSheet.absoluteFill}
              />
            </Animated.View>
          );
        })}
      </Animated.View>

      {/* Particules qui montent (rare et légendaire) */}
      {rare && stage !== 'pack' ? <Particles color={card.color} count={legend ? 34 : 18} W={W} H={H} /> : null}

      {/* Le pack */}
      {stage === 'pack' ? (
        <View
          style={styles.center}
          onStartShouldSetResponder={() => true}
          onResponderGrant={(e) => setStartY(e.nativeEvent.pageY)}
          onResponderRelease={(e) => {
            const dy = startY === null ? 0 : startY - e.nativeEvent.pageY;
            setStartY(null);
            if (dy > 60 || Math.abs(dy) < 8) open();
          }}>
          <Animated.View
            style={{
              transform: [
                { translateY: a.packFloat.interpolate({ inputRange: [0, 1], outputRange: [0, -10] }) },
                { translateY: a.packY.interpolate({ inputRange: [0, 1], outputRange: [0, -H] }) },
              ],
            }}>
            <View
              style={[
                styles.packGlow,
                { shadowColor: card.color, backgroundColor: `${card.color}22`, width: cardW * 0.9 + 40, height: cardW * 1.3 + 40 },
              ]}
            />
            <LinearGradient
              colors={['#1A1D26', '#0B0C10', '#1A1D26']}
              style={[styles.pack, { width: cardW * 0.9, height: cardW * 1.3, borderColor: card.color }]}>
              <View style={[styles.packStripe, { backgroundColor: card.color }]} />
              <Image source={LOGO} style={{ width: cardW * 0.55, height: cardW * 0.15 }} contentFit="contain" />
              <Text style={[styles.packLabel, { color: card.color }]}>PACK FIFAC</Text>
            </LinearGradient>
          </Animated.View>
          <Text style={styles.hint}>Glisse vers le haut pour ouvrir</Text>
        </View>
      ) : null}

      {/* Indices */}
      {stage === 'poste' || stage === 'type' || stage === 'rating' ? (
        <View style={styles.center} pointerEvents="none">
          <Animated.View
            style={{
              alignItems: 'center',
              opacity: a.clue,
              transform: [{ scale: a.clue.interpolate({ inputRange: [0, 1], outputRange: [1.8, 1] }) }],
            }}>
            <Text style={styles.clueLabel}>{stage === 'poste' ? 'POSTE' : stage === 'type' ? 'CARTE' : 'NOTE'}</Text>
            <Text
              style={[
                styles.clueBig,
                { textShadowColor: card.color, fontSize: stage === 'type' && card.title.length > 6 ? 46 : 96 },
                stage === 'type' ? { color: card.color } : null,
              ]}>
              {stage === 'poste' ? shortPosition(card.position, card.kind) : stage === 'type' ? card.title : shown}
            </Text>
          </Animated.View>
        </View>
      ) : null}

      {/* La carte */}
      {showCard ? (
        <View style={styles.center} pointerEvents="none">
          {/* halo derrière la carte */}
          <Animated.View
            style={[
              styles.cardGlow,
              {
                width: cardW * 1.5,
                height: cardW * 1.5,
                borderRadius: cardW,
                backgroundColor: card.color,
                opacity: a.glow.interpolate({ inputRange: [0, 1], outputRange: [legend ? 0.35 : 0, legend ? 0.55 : 0.35] }),
              },
            ]}
          />
          <Animated.View
            style={{
              transform: [{ scale: a.cardIn }, { translateX: a.shake.interpolate({ inputRange: [-1, 1], outputRange: [-5, 5] }) }],
            }}>
            {/* dos de la carte : il se retourne à la révélation */}
            <Animated.View
              style={[
                styles.face,
                {
                  transform: [
                    { perspective: 900 },
                    { rotateY: a.flip.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] }) },
                  ],
                },
              ]}>
              <LinearGradient
                colors={legend ? ['#3A2E10', '#0B0C10', '#3A2E10'] : ['#1A1D26', '#0B0C10']}
                style={[
                  styles.back,
                  {
                    width: cardW,
                    height: cardW * 1.34,
                    borderColor: card.color,
                    borderWidth: legend ? 5 : 3,
                    shadowColor: card.color,
                    shadowOpacity: legend ? 1 : 0.6,
                    shadowRadius: legend ? 40 : 18,
                    shadowOffset: { width: 0, height: 0 },
                  },
                ]}>
                <Image source={LOGO} style={{ width: cardW * 0.6, height: cardW * 0.16 }} contentFit="contain" />
                {legend ? <Text style={[styles.packLabel, { color: card.color, marginTop: 14 }]}>LÉGENDAIRE</Text> : null}
              </LinearGradient>
            </Animated.View>
            <Animated.View
              style={{
                backfaceVisibility: 'hidden',
                transform: [
                  { perspective: 900 },
                  { rotateY: a.flip.interpolate({ inputRange: [0, 1], outputRange: ['-180deg', '0deg'] }) },
                ],
              }}>
              <TemplateCard
                kind={card.kind}
                width={cardW}
                name={card.name}
                rating={card.rating}
                position={card.position}
                stats={card.stats}
                photo={card.photo}
                crop={card.crop}
                period={card.period}
              />
              {/* reflet qui traverse la carte */}
              <View style={[StyleSheet.absoluteFill, { overflow: 'hidden', borderRadius: 18 }]}>
                <Animated.View
                  style={{
                    position: 'absolute',
                    top: -cardW * 0.2,
                    width: cardW * 0.35,
                    height: cardW * 1.8,
                    transform: [
                      { translateX: a.shine.interpolate({ inputRange: [0, 1], outputRange: [-cardW * 0.6, cardW * 1.3] }) },
                      { rotate: '20deg' },
                    ],
                  }}>
                  <LinearGradient
                    colors={['transparent', 'rgba(255,255,255,0.55)', 'transparent']}
                    start={{ x: 0, y: 0.5 }}
                    end={{ x: 1, y: 0.5 }}
                    style={StyleSheet.absoluteFill}
                  />
                </Animated.View>
              </View>
            </Animated.View>
          </Animated.View>
        </View>
      ) : null}

      {/* Pluie d'or (légendaire) */}
      {legend && (stage === 'card' || stage === 'done') ? <GoldRain progress={a.rain} W={W} H={H} color={card.color} /> : null}

      {/* Flash blanc */}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: '#fff', opacity: a.flash }]} />

      {/* Fin */}
      {stage === 'done' ? (
        <Animated.View style={[styles.endBar, { opacity: a.end }]}>
          <Text style={styles.endText}>AJOUTÉE À TA COLLECTION</Text>
          <Pressable onPress={onDone} style={[styles.endBtn, { backgroundColor: card.color }]}>
            <Text style={styles.endBtnText}>Continuer</Text>
          </Pressable>
        </Animated.View>
      ) : null}
    </Pressable>
  );
}

/** Petites lumières qui montent dans le tunnel. */
function Particles({ color, count, W, H }: { color: string; count: number; W: number; H: number }) {
  const [items] = useState(() =>
    Array.from({ length: count }, (_, i) => ({
      v: new Animated.Value(0),
      x: ((i * 97) % 100) / 100,
      size: 2 + ((i * 7) % 5),
      dur: 1800 + ((i * 331) % 1800),
      delay: (i * 173) % 1600,
    })),
  );
  useEffect(() => {
    const loops = items.map((p) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(p.delay),
          Animated.timing(p.v, { toValue: 1, duration: p.dur, easing: Easing.linear, useNativeDriver: true }),
        ]),
      ),
    );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [items]);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {items.map((p, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute',
            left: p.x * W,
            top: H,
            width: p.size,
            height: p.size,
            borderRadius: p.size,
            backgroundColor: color,
            opacity: p.v.interpolate({ inputRange: [0, 0.2, 0.8, 1], outputRange: [0, 1, 0.8, 0] }),
            transform: [{ translateY: p.v.interpolate({ inputRange: [0, 1], outputRange: [0, -H * 0.9] }) }],
          }}
        />
      ))}
    </View>
  );
}

/** Confettis dorés qui tombent après une carte légendaire. */
function GoldRain({ progress, W, H, color }: { progress: Animated.Value; W: number; H: number; color: string }) {
  const [items] = useState(() =>
    Array.from({ length: 46 }, (_, i) => ({
      x: ((i * 61) % 100) / 100,
      start: ((i * 37) % 40) / 100,
      w: 4 + ((i * 5) % 6),
      h: 8 + ((i * 3) % 8),
      spin: (i % 2 ? 1 : -1) * (180 + ((i * 53) % 360)),
      drift: (((i * 29) % 60) - 30) * 1.5,
      tone: i % 3 === 0 ? '#FFF3C4' : i % 3 === 1 ? color : '#E0A93B',
    })),
  );
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {items.map((p, i) => {
        const local = progress.interpolate({ inputRange: [0, p.start, 1], outputRange: [0, 0, 1], extrapolate: 'clamp' });
        return (
          <Animated.View
            key={i}
            style={{
              position: 'absolute',
              left: p.x * W,
              top: -30,
              width: p.w,
              height: p.h,
              borderRadius: 1,
              backgroundColor: p.tone,
              opacity: local.interpolate({ inputRange: [0, 0.05, 0.85, 1], outputRange: [0, 1, 1, 0] }),
              transform: [
                { translateY: local.interpolate({ inputRange: [0, 1], outputRange: [0, H + 60] }) },
                { translateX: local.interpolate({ inputRange: [0, 1], outputRange: [0, p.drift] }) },
                { rotate: local.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${p.spin}deg`] }) },
              ],
            }}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  beamsWrap: { position: 'absolute', left: 0, top: 0 },
  beam: { position: 'absolute', bottom: 0 },
  pack: { borderRadius: 22, borderWidth: 2, alignItems: 'center', justifyContent: 'center', gap: 18, overflow: 'hidden' },
  packStripe: { position: 'absolute', top: '42%', left: -40, right: -40, height: 6, opacity: 0.8, transform: [{ rotate: '-12deg' }] },
  packGlow: {
    position: 'absolute',
    left: -20,
    top: -20,
    borderRadius: 30,
    shadowOpacity: 0.9,
    shadowRadius: 40,
    shadowOffset: { width: 0, height: 0 },
  },
  packLabel: { fontWeight: '900', letterSpacing: 4, fontSize: 13 },
  hint: { position: 'absolute', bottom: 90, color: 'rgba(255,255,255,0.6)', fontSize: 14, fontWeight: '600' },
  clueLabel: { color: 'rgba(255,255,255,0.65)', fontSize: 15, fontWeight: '800', letterSpacing: 6, marginBottom: 6 },
  clueBig: { color: '#fff', fontWeight: '900', letterSpacing: 2, textShadowRadius: 30, textShadowOffset: { width: 0, height: 0 } },
  face: { position: 'absolute', backfaceVisibility: 'hidden', zIndex: 2 },
  back: { borderRadius: 22, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  cardGlow: { position: 'absolute' },
  endBar: { position: 'absolute', bottom: 56, left: 0, right: 0, alignItems: 'center', gap: 14 },
  endText: { color: '#fff', fontWeight: '900', letterSpacing: 3, fontSize: 14 },
  endBtn: { paddingHorizontal: 34, paddingVertical: 13, borderRadius: 30 },
  endBtnText: { color: '#111', fontWeight: '900', fontSize: 16 },
});
