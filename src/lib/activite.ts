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

const seenKey = (uid: string) => `fifac.activite.vu.${uid}`;
const visitKey = (uid: string) => `fifac.visite.${uid}`;

/** Les 100 dernières notifications reçues (pour tout le monde ou pour moi). */
export async function getNotifications(): Promise<Notif[]> {
  return backend.list<Notif>('notifications', { order: { column: 'created_at', ascending: false }, limit: 100 }).catch(() => []);
}

/** Dernière fois que j'ai ouvert l'écran Activité (sur ce téléphone). */
export async function lastSeen(): Promise<string | null> {
  const uid = await backend.userId().catch(() => null);
  return uid ? AsyncStorage.getItem(seenKey(uid)).catch(() => null) : null;
}

export async function markSeen() {
  const uid = await backend.userId().catch(() => null);
  if (uid) await AsyncStorage.setItem(seenKey(uid), new Date().toISOString()).catch(() => {});
}

/** Nombre de notifications pas encore vues (la bulle rouge de la cloche). */
export async function unreadCount(): Promise<number> {
  const [list, seen] = await Promise.all([getNotifications(), lastSeen()]);
  // Première fois : on ne noie pas le membre sous 30 jours d'historique
  if (!seen) return Math.min(list.length, 3);
  return list.filter((n) => n.created_at > seen).length;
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
