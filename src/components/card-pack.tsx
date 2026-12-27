import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { Modal } from 'react-native';

import { autoRevealed, boostStats, CARD_KINDS, type EarnedCard } from '@/lib/cards';
import type { Career } from '@/lib/career';

import { PackOpening } from './pack-opening';

const KEY = 'fifac.seen_cards.v1';
const TIER_RANK = { classique: 0, rare: 1, legendaire: 2 } as const;

/**
 * Quand le Président révèle une carte, le joueur l'ouvre en pack à l'ouverture de son profil (une seule fois par carte).
 * Plusieurs cartes : de la plus courante à la plus prestigieuse, pour finir en beauté.
 */
export function CardPack({ c }: { c: Career }) {
  const [queue, setQueue] = useState<EarnedCard[]>([]);

  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        const seen = new Set<string>(raw ? (JSON.parse(raw) as string[]) : []);
        const fresh = c.allCards.filter((x) => !seen.has(x.uid) && !autoRevealed(x.kind, x.at));
        if (alive && fresh.length) setQueue(fresh.sort((a, b) => TIER_RANK[CARD_KINDS[a.kind].tier] - TIER_RANK[CARD_KINDS[b.kind].tier]));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [c.allCards]);

  if (!queue.length) return null;
  const card = queue[0];

  const next = async () => {
    const raw = await AsyncStorage.getItem(KEY).catch(() => null);
    let saved: string[] = [];
    try {
      saved = raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      // stockage illisible : on repart de zéro
    }
    const seen = new Set<string>(saved);
    seen.add(card.uid);
    await AsyncStorage.setItem(KEY, JSON.stringify([...seen])).catch(() => {});
    setQueue((q) => q.slice(1));
  };

  const rating = card.rating ?? c.rating;
  const own = card.photo && /\.png($|\?)/i.test(card.photo) ? card.photo : null;
  return (
    <Modal animationType="fade" visible onRequestClose={next} presentationStyle="overFullScreen" transparent>
      <PackOpening
        key={card.uid}
        card={{
          kind: card.kind,
          name: c.cardName,
          rating,
          position: c.position,
          stats: card.stats ?? boostStats(c.stats, c.rating, rating),
          photo: own ?? c.photo,
          crop: own ? null : c.crop,
          period: card.period,
        }}
        onDone={next}
      />
    </Modal>
  );
}
