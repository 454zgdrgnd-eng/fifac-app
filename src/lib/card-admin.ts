import { backend } from './backend';
import type { CardKind, EarnedCard } from './cards';
import { pickPlayerCardData } from './player-photo';
import { revealCard } from './reveals';
import type { Position } from './types';

/**
 * Espace président : donner, révéler, modifier et retirer les cartes.
 * Deux sortes de cartes :
 *  - préparées toutes seules (TOTW, POTM, GOTM, Première sélection) : leur révélation vit dans card_reveals ;
 *  - données à la main (toutes les autres) : une ligne dans card_awards.
 */
const awardId = (c: EarnedCard) => (c.source === 'manual' ? c.uid.replace(/^aw-/, '') : null);

/** Une carte pour un joueur : sa clé (compte, ou « n:nom »), son nom, la note et les stats de cette version. */
export type GiveTarget = { key: string; name: string; rating: number; stats: number[] | null };

/** Le Président donne une carte à un ou plusieurs joueurs : elles arrivent dans « Cartes à révéler ». */
export async function giveCards(kind: CardKind, targets: GiveTarget[], period: string | null) {
  const now = new Date().toISOString();
  for (const t of targets)
    await backend.insert('card_awards', {
      kind,
      player_key: t.key,
      player_name: t.name,
      period: period?.trim() || null,
      rating: t.rating,
      stats: t.stats,
      status: 'pending',
      created_at: now,
    });
}

/** Révèle une carte : le joueur reçoit sa notif et l'ouvre en pack. */
export async function revealEarned(c: EarnedCard) {
  const id = awardId(c);
  if (id) await backend.update('card_awards', id, { status: 'revealed', revealed_at: new Date().toISOString() });
  else await revealCard(c.uid);
}

/** Note et stats de cette version (et la période, pour une carte donnée à la main). */
export async function saveEarnedValues(c: EarnedCard, rating: number | null, stats: number[] | null, period?: string | null) {
  const id = awardId(c);
  if (id) await backend.update('card_awards', id, { rating, stats, ...(period !== undefined ? { period: period?.trim() || null } : {}) });
  else await backend.upsert('card_reveals', { id: c.uid, rating, stats });
}

/** Photo propre à cette carte (détourée). */
export async function setEarnedPhoto(c: EarnedCard) {
  const url = await pickPlayerCardData('joueur');
  if (!url) return null;
  const id = awardId(c);
  if (id) await backend.update('card_awards', id, { photo_url: url });
  else await backend.upsert('card_reveals', { id: c.uid, photo_url: url });
  return url;
}

export async function clearEarnedPhoto(c: EarnedCard) {
  const id = awardId(c);
  if (id) await backend.update('card_awards', id, { photo_url: null });
  else await backend.upsert('card_reveals', { id: c.uid, photo_url: null });
}

/** Retire une carte : donnée à la main, elle est supprimée ; préparée toute seule, elle est ignorée pour toujours. */
export async function removeEarned(c: EarnedCard) {
  const id = awardId(c);
  if (id) await backend.remove('card_awards', id);
  else await backend.upsert('card_reveals', { id: c.uid, status: 'ignored' });
}

/** Clôt la saison : les cartes de la saison quittent les profils (elles restent dans la Collection). */
export const closeSeason = (label: string) => backend.rpc('close_card_season', { new_label: label });

/** Poste et recadrage de la photo, pour toutes les cartes du joueur. */
export const setCardPosition = (key: string, position: Position | null) => backend.upsert('player_cards', { id: key, position });
export const setCardCrop = (key: string, crop: { scale: number; dx: number; dy: number } | null) =>
  backend.upsert('player_cards', { id: key, crop });
