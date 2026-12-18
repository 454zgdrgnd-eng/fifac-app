import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { Animated, Easing, Image, Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { C, S } from '@/constants/theme';
import { autoRevealed, CARD_KINDS, cardRating, type EarnedCard } from '@/lib/cards';
import type { Career } from '@/lib/career';
import { tap } from '@/lib/haptics';

import { boostStats, FutCard } from './fut-card';

const KEY = 'fifac.seen_cards.v1';

/**
 * Ouverture de pack façon FIFA : quand le Président révèle une carte, le joueur la découvre à l'ouverture de son profil
 * (le pack doré, un flash, puis la carte qui se retourne). Une seule fois par carte.
 */
export function CardPack({ c }: { c: Career }) {
  const [queue, setQueue] = useState<EarnedCard[]>([]);
  const [opened, setOpened] = useState(false);
  const [anim] = useState(() => ({ pack: new Animated.Value(1), flash: new Animated.Value(0), card: new Animated.Value(0) }));

  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        const seen = new Set<string>(raw ? (JSON.parse(raw) as string[]) : []);
        const fresh = c.cards.filter((x) => x.revealKey && !seen.has(x.revealKey) && !autoRevealed(x));
        if (alive && fresh.length) setQueue(fresh.sort((a, b) => CARD_KINDS[b.kind].sort - CARD_KINDS[a.kind].sort));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [c.cards]);

  // Le pack respire en attendant qu'on l'ouvre
  useEffect(() => {
    if (!queue.length || opened) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(anim.pack, { toValue: 1.05, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(anim.pack, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [queue.length, opened, anim]);

  if (!queue.length) return null;
  const card = queue[0];

  const open = () => {
    tap();
    anim.card.setValue(0);
    Animated.sequence([
      Animated.timing(anim.pack, { toValue: 1.25, duration: 220, useNativeDriver: true }),
      Animated.timing(anim.flash, { toValue: 1, duration: 120, useNativeDriver: true }),
    ]).start(() => {
      setOpened(true);
      Animated.parallel([
        Animated.timing(anim.flash, { toValue: 0, duration: 500, useNativeDriver: true }),
        Animated.spring(anim.card, { toValue: 1, friction: 6, tension: 60, useNativeDriver: true }),
      ]).start();
    });
  };

  const next = async () => {
    const raw = await AsyncStorage.getItem(KEY).catch(() => null);
    const seen = new Set<string>(raw ? (JSON.parse(raw) as string[]) : []);
    seen.add(card.revealKey!);
    await AsyncStorage.setItem(KEY, JSON.stringify([...seen])).catch(() => {});
    anim.pack.setValue(1);
    setOpened(false);
    setQueue((q) => q.slice(1));
  };

  const r = cardRating(c.rating, card.kind);
  const rotate = anim.card.interpolate({ inputRange: [0, 1], outputRange: ['90deg', '0deg'] });
  const scale = anim.card.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] });

  return (
    <Modal transparent animationType="fade" visible onRequestClose={next}>
      <View style={styles.back}>
        <Text style={styles.kicker}>{opened ? CARD_KINDS[card.kind].name.toUpperCase() : 'NOUVELLE CARTE DÉBLOQUÉE'}</Text>
        {!opened ? (
          <Pressable onPress={open} accessibilityRole="button" accessibilityLabel="Ouvrir le pack">
            <Animated.View style={[styles.pack, { transform: [{ scale: anim.pack }] }]}>
              <Image source={require('@/assets/images/logo.png')} style={styles.logo} resizeMode="contain" />
              <Text style={styles.q}>?</Text>
              <Text style={styles.tapText}>Touche pour ouvrir</Text>
            </Animated.View>
          </Pressable>
        ) : (
          <Animated.View style={{ transform: [{ perspective: 800 }, { rotateY: rotate }, { scale }] }}>
            <FutCard
              name={c.cardName}
              rating={r}
              position={c.profile.position}
              photo={(card.photo && /\.png($|\?)/i.test(card.photo) ? card.photo : null) ?? c.photo}
              stats={boostStats(c.stats, c.rating, r)}
              special={{ kind: card.kind, period: card.period, custom: card.custom }}
            />
          </Animated.View>
        )}
        {opened && (
          <Pressable onPress={next} style={styles.btn} accessibilityRole="button">
            <Text style={styles.btnText}>{queue.length > 1 ? `Carte suivante (${queue.length - 1})` : 'Voir ma collection'}</Text>
          </Pressable>
        )}
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.flash, { opacity: anim.flash }]} />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  back: { flex: 1, backgroundColor: 'rgba(5,7,12,0.94)', alignItems: 'center', justifyContent: 'center', gap: S.xl, padding: S.xl },
  kicker: { color: C.gold, fontWeight: '900', letterSpacing: 2, fontSize: 14, textAlign: 'center' },
  pack: {
    width: 200,
    height: 280,
    borderRadius: 22,
    backgroundColor: '#B8862B',
    borderWidth: 3,
    borderColor: '#FFF0B5',
    alignItems: 'center',
    justifyContent: 'center',
    gap: S.md,
    shadowColor: '#F7D77A',
    shadowOpacity: 0.8,
    shadowRadius: 30,
    shadowOffset: { width: 0, height: 0 },
  },
  logo: { width: 140, height: 38, tintColor: '#2E2005' },
  q: { color: '#2E2005', fontSize: 72, fontWeight: '900' },
  tapText: { color: '#2E2005', fontWeight: '800', fontSize: 13 },
  btn: { backgroundColor: C.gold, borderRadius: 999, paddingHorizontal: S.xl, paddingVertical: S.md },
  btnText: { color: C.bg, fontWeight: '900', fontSize: 15 },
  flash: { backgroundColor: '#FFF6D8' },
});
