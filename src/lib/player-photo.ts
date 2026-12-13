import * as ImagePicker from 'expo-image-picker';

import { backend, FriendlyError } from './backend';
import { normName } from './names';
import type { MonthlyAward, PlayerPhoto, Profile, WeeklyTeam } from './types';

/** Choisit une photo dans la galerie (carrée) et l'envoie. Renvoie son adresse, ou null si annulé. */
export async function pickPlayerPhoto(kind: 'avatar' | 'joueur'): Promise<string | null> {
  const me = await backend.userId();
  if (!me) throw new FriendlyError('Connecte-toi pour ajouter une photo.');
  const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8, allowsEditing: true, aspect: [1, 1] });
  if (r.canceled || !r.assets[0]) return null;
  const a = r.assets[0];
  if (a.fileSize && a.fileSize > 10 * 1024 * 1024) throw new FriendlyError('Photo trop lourde (10 Mo maximum).');
  const mime = a.mimeType ?? 'image/jpeg';
  const ext = mime.includes('png') ? 'png' : 'jpg';
  return backend.upload('photos', `${me}/${kind}-${Date.now()}.${ext}`, a.uri, mime);
}

/** Photos des cartes joueurs, posées par le président seul : par id de compte ou par nom (« n:nom-normalisé »). */
export async function cardPhotoMap() {
  const [profiles, cards] = await Promise.all([
    backend.list<Profile>('profiles').catch(() => [] as Profile[]),
    backend.list<PlayerPhoto>('player_photos').catch(() => [] as PlayerPhoto[]),
  ]);
  const map = new Map<string, string>();
  cards.forEach((c) => c.url && map.set(c.id, c.url));
  // Un compte relié à son nom de l'historique retrouve la photo posée sous ce nom, et inversement
  profiles.forEach((p) => {
    if (!p.player_key) return;
    const byName = map.get(`n:${p.player_key}`);
    const byId = map.get(p.id);
    if (byId) map.set(`n:${p.player_key}`, byId);
    else if (byName) map.set(p.id, byName);
  });
  return map;
}

/**
 * Photos pour l'équipe de la semaine et les joueurs du mois : la photo de carte (président),
 * sinon la photo de profil du joueur.
 */
export async function avatarMap() {
  const [profiles, cards] = await Promise.all([backend.list<Profile>('profiles').catch(() => [] as Profile[]), cardPhotoMap()]);
  const map = new Map<string, string>();
  profiles.forEach((p) => {
    if (!p.avatar_url) return;
    map.set(p.id, p.avatar_url);
    if (p.player_key) map.set(`n:${p.player_key}`, p.avatar_url);
  });
  cards.forEach((url, key) => map.set(key, url));
  return map;
}

/** Photo d'un joueur : son compte d'abord, sinon son nom. */
export const photoFor = (avatars: Map<string, string>, name: string, profileId?: string | null) =>
  (profileId ? avatars.get(profileId) : undefined) ?? avatars.get(`n:${normName(name)}`) ?? null;

/** Ajoute la photo de carte aux joueurs qui n'ont pas de photo propre à cette sélection. */
export function withAvatars(teams: WeeklyTeam[], avatars: Map<string, string>): WeeklyTeam[] {
  return teams.map((w) => ({
    ...w,
    players: w.players.map((p) => ({ ...p, photo_url: p.photo_url ?? photoFor(avatars, p.name, p.profile_id) })),
  }));
}

/** Change la photo de la carte d'un joueur (président seulement). Renvoie l'adresse, ou null si annulé. */
export async function setCardPhoto(key: string): Promise<string | null> {
  const url = await pickPlayerPhoto('joueur');
  if (!url) return null;
  await backend.upsert('player_photos', { id: key, url });
  return url;
}

/** Retire la photo de la carte d'un joueur (président seulement). */
export const removeCardPhoto = (key: string) => backend.remove('player_photos', key);

/** Joueurs et gardiens du mois, du plus récent au plus ancien, avec leur photo. */
export async function getMonthlyAwards(): Promise<MonthlyAward[]> {
  const [rows, avatars] = await Promise.all([
    backend.list<MonthlyAward>('monthly_awards', { order: { column: 'month', ascending: false } }),
    avatarMap(),
  ]);
  return rows.map((m) => ({ ...m, photo_url: m.photo_url ?? photoFor(avatars, m.name, m.profile_id) }));
}

export const monthLabel = (month: string) => {
  const [y, m] = month.split('-').map(Number);
  const s = new Date(y, m - 1, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  return s.charAt(0).toUpperCase() + s.slice(1);
};
