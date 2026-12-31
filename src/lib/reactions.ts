/** Réactions ❤️ et 😂 sur les commentaires des photos et du Journal. */
import { backend } from './backend';

export const REACTIONS = ['❤️', '😂'] as const;
export type Reaction = (typeof REACTIONS)[number];
export type CommentType = 'photo' | 'article';

interface Row {
  id: string;
  photo_comment_id: string | null;
  article_comment_id: string | null;
  user_id: string;
  emoji: string;
}

const column = (t: CommentType) => (t === 'photo' ? 'photo_comment_id' : 'article_comment_id');

export interface ReactionState {
  /** commentaire -> émoji -> nombre */
  counts: Map<string, Map<string, number>>;
  /** commentaire -> émoji -> id de ma réaction */
  mine: Map<string, Map<string, string>>;
}

export async function getReactions(t: CommentType, commentIds: string[]): Promise<ReactionState> {
  const counts = new Map<string, Map<string, number>>();
  const mine = new Map<string, Map<string, string>>();
  if (!commentIds.length) return { counts, mine };
  const [rows, me] = await Promise.all([
    backend.list<Row>('comment_reactions', { in: { column: column(t), values: commentIds } }).catch(() => [] as Row[]),
    backend.userId().catch(() => null),
  ]);
  for (const r of rows) {
    const cid = (t === 'photo' ? r.photo_comment_id : r.article_comment_id) ?? '';
    const c = counts.get(cid) ?? new Map<string, number>();
    c.set(r.emoji, (c.get(r.emoji) ?? 0) + 1);
    counts.set(cid, c);
    if (r.user_id === me) {
      const m = mine.get(cid) ?? new Map<string, string>();
      m.set(r.emoji, r.id);
      mine.set(cid, m);
    }
  }
  return { counts, mine };
}

/** Ajoute ma réaction, ou la retire si je l'avais déjà mise. */
export async function toggleReaction(t: CommentType, commentId: string, emoji: Reaction, myReactionId?: string) {
  if (myReactionId) return backend.remove('comment_reactions', myReactionId);
  const me = await backend.userId();
  if (!me) return;
  await backend.insert('comment_reactions', { [column(t)]: commentId, user_id: me, emoji });
}
