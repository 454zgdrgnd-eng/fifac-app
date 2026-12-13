import * as ImagePicker from 'expo-image-picker';

import { backend, FriendlyError } from './backend';
import type { MonthlyAward, Profile, WeeklyTeam } from './types';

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

/** Photos de profil des comptes, par id. */
export async function avatarMap() {
  const profiles = await backend.list<Profile>('profiles', { columns: 'id,avatar_url' }).catch(() => [] as Profile[]);
  return new Map(profiles.filter((p) => p.avatar_url).map((p) => [p.id, p.avatar_url!]));
}

/** Ajoute la photo de profil aux joueurs qui n'ont pas de photo ajoutée par l'admin. */
export function withAvatars(teams: WeeklyTeam[], avatars: Map<string, string>): WeeklyTeam[] {
  return teams.map((w) => ({
    ...w,
    players: w.players.map((p) => ({ ...p, photo_url: p.photo_url ?? (p.profile_id ? avatars.get(p.profile_id) ?? null : null) })),
  }));
}

/** Joueurs et gardiens du mois, du plus récent au plus ancien, avec leur photo. */
export async function getMonthlyAwards(): Promise<MonthlyAward[]> {
  const [rows, avatars] = await Promise.all([
    backend.list<MonthlyAward>('monthly_awards', { order: { column: 'month', ascending: false } }),
    avatarMap(),
  ]);
  return rows.map((m) => ({ ...m, photo_url: m.photo_url ?? (m.profile_id ? avatars.get(m.profile_id) ?? null : null) }));
}

export const monthLabel = (month: string) => {
  const [y, m] = month.split('-').map(Number);
  const s = new Date(y, m - 1, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  return s.charAt(0).toUpperCase() + s.slice(1);
};
