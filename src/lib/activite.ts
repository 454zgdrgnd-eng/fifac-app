/**
 * Activité : les notifications envoyées (gardées 30 jours côté serveur) et ce qui s'est passé
 * depuis la dernière visite. La cloche 🔔 de l'accueil affiche ce qui n'a pas encore été vu.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

import { backend } from './backend';
import type { Article, Photo, PhotoComment } from './types';

export interface Notif {
  id: string;
  user_id: string | null;
  title: string;
  body: string;
  url: string | null;
  created_at: string;
}

const seenKey = (uid: string) => `fifac.activite.lu.${uid}`;
const visitKey = (uid: string) => `fifac.visite.${uid}`;

/** Ce qui est lu, sur ce téléphone : tout ce qui date d'avant `before`, plus les notifications ouvertes une par une. */
interface ReadState {
  before: string;
  ids: string[];
}

/** Les 100 dernières notifications reçues (pour tout le monde ou pour moi). */
export async function getNotifications(): Promise<Notif[]> {
  return backend.list<Notif>('notifications', { order: { column: 'created_at', ascending: false }, limit: 100 }).catch(() => []);
}

async function readState(): Promise<ReadState> {
  const uid = await backend.userId().catch(() => null);
  const raw = uid ? await AsyncStorage.getItem(seenKey(uid)).catch(() => null) : null;
  if (raw) {
    try {
      return JSON.parse(raw) as ReadState;
    } catch {}
  }
  // Première fois : seules les 3 dernières (ou celles des 3 derniers jours) comptent comme nouvelles
  return { before: new Date(Date.now() - 3 * 86_400_000).toISOString(), ids: [] };
}

async function saveRead(state: ReadState) {
  const uid = await backend.userId().catch(() => null);
  if (uid) await AsyncStorage.setItem(seenKey(uid), JSON.stringify({ ...state, ids: state.ids.slice(-200) })).catch(() => {});
}

/** Pas encore lue : plus récente que le dernier « Tout marquer comme lu », et pas encore ouverte. */
export const isUnread = (n: Notif, r: ReadState) => n.created_at > r.before && !r.ids.includes(n.id);

/** Les notifications et ce qui est déjà lu. */
export async function getActivity() {
  const [list, read] = await Promise.all([getNotifications(), readState()]);
  return { list, read };
}

/** Une notification ouverte : elle passe en lue (les autres restent en doré). */
export async function markRead(id: string) {
  const r = await readState();
  if (!r.ids.includes(id)) await saveRead({ ...r, ids: [...r.ids, id] });
}

/** « Tout marquer comme lu ». */
export async function markAllRead() {
  await saveRead({ before: new Date().toISOString(), ids: [] });
}

/** Nombre de notifications pas encore lues (la bulle rouge de la cloche). */
export async function unreadCount(): Promise<number> {
  const { list, read } = await getActivity();
  return list.filter((n) => isUnread(n, read)).length;
}

/* ---------- Pendant ton absence ---------- */

let previousVisit: Promise<string | null> | null = null;

/** Visite précédente : lue une fois par lancement de l'appli, puis remplacée par maintenant. */
export function getPreviousVisit(): Promise<string | null> {
  if (!previousVisit)
    previousVisit = (async () => {
      const uid = await backend.userId().catch(() => null);
      if (!uid) return null;
      const prev = await AsyncStorage.getItem(visitKey(uid)).catch(() => null);
      await AsyncStorage.setItem(visitKey(uid), new Date().toISOString()).catch(() => {});
      return prev;
    })();
  return previousVisit;
}

export interface Absence {
  since: string;
  photos: number;
  journal: Article | null;
  likes: number;
  comments: number;
}

/** Résumé de ce qui s'est passé depuis la dernière visite (seulement après plus de 20 heures d'absence). */
export async function getAbsence(): Promise<Absence | null> {
  const [since, uid] = await Promise.all([getPreviousVisit(), backend.userId().catch(() => null)]);
  if (!since || !uid || Date.now() - new Date(since).getTime() < 20 * 3600_000) return null;
  const [photos, articles] = await Promise.all([
    backend.list<Photo>('photos', { order: { column: 'created_at', ascending: false }, limit: 200 }).catch(() => [] as Photo[]),
    backend.list<Article>('articles', { order: { column: 'published_at', ascending: false }, limit: 20 }).catch(() => [] as Article[]),
  ]);
  const mine = photos.filter((p) => p.user_id === uid).map((p) => p.id);
  const [likes, comments] = mine.length
    ? await Promise.all([
        backend
          .list<{ photo_id: string; user_id: string; created_at: string }>('photo_likes', { in: { column: 'photo_id', values: mine } })
          .catch(() => []),
        backend.list<PhotoComment>('photo_comments', { in: { column: 'photo_id', values: mine } }).catch(() => [] as PhotoComment[]),
      ])
    : [[], []];
  const a: Absence = {
    since,
    photos: photos.filter((p) => p.created_at > since && p.user_id !== uid).length,
    journal: articles.find((x) => x.category === 'une' && x.published_at > since) ?? null,
    likes: likes.filter((l) => l.created_at > since && l.user_id !== uid).length,
    comments: comments.filter((c) => c.created_at > since && c.user_id !== uid).length,
  };
  return a.photos || a.journal || a.likes || a.comments ? a : null;
}

/** Notification touchée sur le téléphone : elle passe aussi en lue dans l'Activité. */
export async function markReadFromPush(title: string | null | undefined, url: unknown, at: number) {
  if (!title) return;
  const list = await getNotifications();
  const n = list.find(
    (x) =>
      x.title === title &&
      (x.url ?? null) === (typeof url === 'string' ? url : null) &&
      Math.abs(new Date(x.created_at).getTime() - at) < 15 * 60_000,
  );
  if (n) await markRead(n.id);
}
