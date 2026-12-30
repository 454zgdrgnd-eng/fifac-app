import AsyncStorage from '@react-native-async-storage/async-storage';

import { BANNED_WORDS } from '@/config';
import { backend, FriendlyError } from './backend';
import type { ArticleComment, ArticleLike, CommentReport, Profile } from './types';

export interface CommentView extends ArticleComment {
  pseudo: string;
}

export interface ArticleSocial {
  likes: number;
  likedByMe: boolean;
  comments: CommentView[];
  /** Commentaires de membres que l'utilisateur a masqués (comptés dans le total mais pas affichés). */
  hiddenComments: number;
}

/** Liste propre à chaque compte : changer de compte sur le même téléphone ne garde pas les masquages de l'autre. */
const hiddenKey = async () => `fifac.hidden_users.${(await backend.userId().catch(() => null)) ?? 'invite'}`;

/** Joueurs masqués par l'utilisateur (sur ce téléphone, pour ce compte). */
export async function hiddenUsers(): Promise<string[]> {
  try {
    return JSON.parse((await AsyncStorage.getItem(await hiddenKey())) ?? '[]');
  } catch {
    return [];
  }
}

export async function hideUser(userId: string) {
  const list = await hiddenUsers();
  if (!list.includes(userId)) await AsyncStorage.setItem(await hiddenKey(), JSON.stringify([...list, userId]));
}

export async function unhideAll() {
  await AsyncStorage.removeItem(await hiddenKey());
}

export async function getArticleSocial(articleId: string): Promise<ArticleSocial> {
  const [likes, comments, profiles, me, hidden] = await Promise.all([
    backend.list<ArticleLike>('article_likes', { eq: { article_id: articleId } }),
    backend.list<ArticleComment>('article_comments', { eq: { article_id: articleId }, order: { column: 'created_at' } }),
    backend.list<Profile>('profiles'),
    backend.userId(),
    hiddenUsers(),
  ]);
  return {
    likes: likes.length,
    likedByMe: !!me && likes.some((l) => l.user_id === me),
    hiddenComments: comments.filter((c) => hidden.includes(c.user_id)).length,
    comments: comments
      .filter((c) => !hidden.includes(c.user_id))
      .map((c) => ({ ...c, pseudo: profiles.find((p) => p.id === c.user_id)?.pseudo ?? 'Joueur' })),
  };
}

/** Qui a aimé un article du Journal, le plus récent d'abord. */
export async function getArticleLikers(articleId: string) {
  const [likes, profiles, hidden] = await Promise.all([
    backend.list<ArticleLike>('article_likes', { eq: { article_id: articleId } }),
    backend.list<Profile>('profiles'),
    hiddenUsers(),
  ]);
  // Import à la demande : career dépend déjà (indirectement) de ce fichier
  const { findCareer, getCareersCached } = await import('./career');
  const careers = await getCareersCached().catch(() => []);
  const nameOf = (pseudo: string, userId: string) => findCareer(careers, { name: pseudo, profile_id: userId })?.cardName ?? pseudo;
  return likes
    .filter((l) => !hidden.includes(l.user_id))
    .sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? ''))
    .map((l) => {
      const pseudo = profiles.find((x) => x.id === l.user_id)?.pseudo ?? 'Joueur';
      return { id: l.user_id, pseudo, name: nameOf(pseudo, l.user_id) };
    });
}

/** Compteurs pour la liste du Journal. */
export async function getCounts(): Promise<Map<string, { likes: number; comments: number }>> {
  const [likes, comments] = await Promise.all([
    backend.list<ArticleLike>('article_likes', { columns: 'article_id' }),
    backend.list<ArticleComment>('article_comments', { columns: 'article_id' }),
  ]);
  const m = new Map<string, { likes: number; comments: number }>();
  const get = (id: string) => m.get(id) ?? (m.set(id, { likes: 0, comments: 0 }), m.get(id)!);
  likes.forEach((l) => get(l.article_id).likes++);
  comments.forEach((c) => get(c.article_id).comments++);
  return m;
}

export async function toggleLike(articleId: string) {
  const me = await backend.userId();
  if (!me) throw new FriendlyError('Connecte-toi pour liker.');
  const mine = await backend.list<ArticleLike>('article_likes', { eq: { article_id: articleId, user_id: me } });
  if (mine.length) await backend.remove('article_likes', mine[0].id);
  else await backend.insert('article_likes', { article_id: articleId, user_id: me });
}

export function containsBannedWord(text: string) {
  const words = text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .split(/[^a-z0-9]+/);
  const banned = BANNED_WORDS.map((w) => w.normalize('NFD').replace(/[̀-ͯ]/g, ''));
  return words.some((w) => banned.includes(w));
}

export async function addComment(articleId: string, body: string) {
  const me = await backend.userId();
  if (!me) throw new FriendlyError('Connecte-toi pour commenter.');
  const text = body.trim();
  if (!text) return;
  if (text.length > 500) throw new FriendlyError('500 caractères maximum.');
  if (containsBannedWord(text)) throw new FriendlyError('Ton commentaire contient un mot interdit.');
  await backend.insert('article_comments', { article_id: articleId, user_id: me, body: text });
}

export async function reportComment(commentId: string) {
  const me = await backend.userId();
  if (!me) throw new FriendlyError('Connecte-toi pour signaler.');
  await backend.insert('comment_reports', { comment_id: commentId, reporter_id: me });
}

/* ---------- Modération (admins) ---------- */

export interface ReportView {
  comment: CommentView;
  reports: number;
}

export async function getReports(): Promise<ReportView[]> {
  const [reports, comments, profiles] = await Promise.all([
    backend.list<CommentReport>('comment_reports'),
    backend.list<ArticleComment>('article_comments'),
    backend.list<Profile>('profiles'),
  ]);
  const byComment = new Map<string, number>();
  reports.forEach((r) => byComment.set(r.comment_id, (byComment.get(r.comment_id) ?? 0) + 1));
  return [...byComment.entries()]
    .map(([id, n]) => {
      const c = comments.find((x) => x.id === id);
      return c ? { comment: { ...c, pseudo: profiles.find((p) => p.id === c.user_id)?.pseudo ?? 'Joueur' }, reports: n } : null;
    })
    .filter((x): x is ReportView => !!x)
    .sort((a, b) => b.reports - a.reports);
}

export async function dismissReports(commentId: string) {
  const reports = await backend.list<CommentReport>('comment_reports', { eq: { comment_id: commentId } });
  await Promise.all(reports.map((r) => backend.remove('comment_reports', r.id)));
}
