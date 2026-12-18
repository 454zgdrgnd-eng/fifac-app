import { backend } from './backend';
import { pickPlayerCardData } from './player-photo';

/** Le Président révèle une carte : elle apparaît dans le profil du joueur, qui reçoit une notif. */
export const revealCard = (revealKey: string) =>
  backend.upsert('card_reveals', { id: revealKey, status: 'revealed', revealed_at: new Date().toISOString() });

/** Le Président ne donne pas cette carte (elle ne sera jamais montrée). */
export const ignoreCard = (revealKey: string) => backend.upsert('card_reveals', { id: revealKey, status: 'ignored' });

/** Photo propre à une carte (détourée), à la place de la photo de la carte de base. */
export async function setRevealPhoto(revealKey: string) {
  const url = await pickPlayerCardData('joueur');
  if (!url) return null;
  await backend.upsert('card_reveals', { id: revealKey, photo_url: url });
  return url;
}

/** Retire la photo propre à une carte : elle reprend celle de la carte de base. */
export const clearRevealPhoto = (revealKey: string) => backend.upsert('card_reveals', { id: revealKey, photo_url: null });
