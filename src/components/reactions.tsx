import { useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

import { C, R } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { bump } from '@/lib/haptics';
import { getReactions, REACTIONS, toggleReaction, type CommentType, type Reaction, type ReactionState } from '@/lib/reactions';
import { Row } from './ui';

/** Réactions de tous les commentaires affichés, chargées en une fois. */
export function useReactions(type: CommentType, commentIds: string[]) {
  const key = commentIds.join(',');
  const { data, reload } = useLoad(() => getReactions(type, key ? key.split(',') : []), [type, key]);
  // Réaction affichée tout de suite, avant la réponse du serveur
  const [pending, setPending] = useState<{ id: string; emoji: string; on: boolean } | null>(null);
  const toggle = async (commentId: string, emoji: Reaction) => {
    const mineId = data?.mine.get(commentId)?.get(emoji);
    bump();
    setPending({ id: commentId, emoji, on: !mineId });
    try {
      await toggleReaction(type, commentId, emoji, mineId);
    } catch {}
    await reload();
    setPending(null);
  };
  return { state: data ?? null, pending, toggle };
}

/** « ❤️ 2  😂 1 » sous un commentaire. Toucher = réagir ou retirer sa réaction. */
export function ReactionBar({
  commentId,
  r,
  disabled,
}: {
  commentId: string;
  r: { state: ReactionState | null; pending: { id: string; emoji: string; on: boolean } | null; toggle: (id: string, e: Reaction) => void };
  disabled?: boolean;
}) {
  return (
    <Row style={{ gap: 6, marginTop: 4 }}>
      {REACTIONS.map((e) => {
        const p = r.pending?.id === commentId && r.pending.emoji === e ? r.pending : null;
        const wasMine = !!r.state?.mine.get(commentId)?.get(e);
        const mine = p ? p.on : wasMine;
        const base = r.state?.counts.get(commentId)?.get(e) ?? 0;
        const n = p && wasMine !== p.on ? base + (p.on ? 1 : -1) : base;
        return (
          <Pressable
            key={e}
            disabled={disabled}
            onPress={() => r.toggle(commentId, e)}
            hitSlop={6}
            accessibilityLabel={`${mine ? 'Retirer' : 'Réagir'} ${e === '😂' ? 'mort de rire' : "j'aime"}${n ? `, ${n}` : ''}`}
            style={[styles.pill, mine && styles.mine, !n && !mine && { opacity: 0.45 }]}>
            <Text style={styles.emoji}>{e}</Text>
            {n > 0 && <Text style={[styles.count, mine && { color: C.gold }]}>{n}</Text>}
          </Pressable>
        );
      })}
    </Row>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: R.pill,
    borderWidth: 1,
    borderColor: C.border,
  },
  mine: { borderColor: C.gold, backgroundColor: C.goldSoft },
  emoji: { fontSize: 13 },
  count: { color: C.muted, fontSize: 12, fontWeight: '800' },
});
