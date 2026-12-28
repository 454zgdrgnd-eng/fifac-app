import { getCareersCached, officialName, type Career } from './career';
import { backend, FriendlyError } from './backend';
import type { Five, FivePayment, FiveRating, FiveSignup, Profile } from './types';
import { unarchiveNames } from './archive';

export interface SignupView extends FiveSignup {
  pseudo: string;
  paid: boolean;
}

export interface FiveBundle {
  five: Five;
  confirmed: SignupView[]; // dans les places
  waitlist: SignupView[]; // liste d'attente (par ordre d'inscription)
  mine: SignupView | null;
  myRank: number | null; // position dans la liste d'attente
  now: number; // heure du chargement (pour savoir si le five est passé)
}

export const getFives = () => backend.list<Five>('fives', { order: { column: 'date', ascending: false } });

/** Prochain five à venir (le plus proche). */
export async function getNextFive(): Promise<FiveBundle | null> {
  const fives = await backend.list<Five>('fives', { order: { column: 'date' } });
  const next = fives.find((f) => new Date(f.date).getTime() > Date.now() - 3 * 3600_000);
  return next ? getFive(next.id) : null;
}

export async function getFive(id: string): Promise<FiveBundle | null> {
  const five = await backend.get<Five>('fives', id);
  if (!five) return null;
  const [signups, profiles, payments, me] = await Promise.all([
    backend.list<FiveSignup>('five_signups', { eq: { five_id: id }, order: { column: 'created_at' } }),
    backend.list<Profile>('profiles'),
    backend.list<FivePayment>('five_payments').catch(() => [] as FivePayment[]), // visible seulement par les admins
    backend.userId(),
  ]);
  // Prénom et nom (comme sur sa carte) plutôt que le pseudo du compte
  const careers = await getCareersCached().catch(() => [] as Career[]);
  const views: SignupView[] = signups.map((s) => ({
    ...s,
    pseudo:
      (s.guest_name ? officialName(careers, s.guest_name) : null) ??
      careers.find((c) => c.profile.id === s.user_id)?.cardName ??
      profiles.find((p) => p.id === s.user_id)?.pseudo ??
      'Joueur',
    paid: payments.find((p) => p.id === s.id)?.paid ?? false,
  }));
  const confirmed = views.slice(0, five.capacity);
  const waitlist = views.slice(five.capacity);
  const mine = views.find((v) => v.user_id === me) ?? null;
  const w = mine ? waitlist.findIndex((v) => v.id === mine.id) : -1;
  return { five, confirmed, waitlist, mine, myRank: w >= 0 ? w + 1 : null, now: Date.now() };
}

export async function joinFive(fiveId: string) {
  const me = await backend.userId();
  if (!me) throw new FriendlyError('Connecte-toi pour réserver ta place.');
  const mine = await backend.list<FiveSignup>('five_signups', { eq: { five_id: fiveId, user_id: me } });
  if (mine.length) throw new FriendlyError('Tu es déjà inscrit à ce five.');
  await backend.insert('five_signups', { five_id: fiveId, user_id: me });
}

/** Président : ajouter quelqu'un à un five à la main (avec son compte s'il en a un, sinon juste son nom). */
export async function addManualFiveSignup(fiveId: string, name: string, profileId: string | null, paid: boolean) {
  if (name.trim().length < 2) throw new FriendlyError('Écris le prénom et le nom.');
  const all = await backend.list<FiveSignup>('five_signups', { eq: { five_id: fiveId } });
  if (profileId && all.some((s) => s.user_id === profileId)) throw new FriendlyError(`${name.trim()} est déjà inscrit à ce five.`);
  if (all.some((s) => s.guest_name && s.guest_name.trim().toLowerCase() === name.trim().toLowerCase()))
    throw new FriendlyError(`${name.trim()} est déjà inscrit à ce five.`);
  await backend.insert('five_signups', { five_id: fiveId, user_id: profileId, guest_name: profileId ? null : name.trim() });
  unarchiveNames([{ name, profile_id: profileId }]); // il rejoue : il sort des archives
  if (paid) {
    const added = (await backend.list<FiveSignup>('five_signups', { eq: { five_id: fiveId } })).at(-1);
    if (added) await backend.upsert('five_payments', { id: added.id, paid: true });
  }
}

export async function leaveFive(signupId: string) {
  await backend.remove('five_signups', signupId);
}

export async function setPaid(signupId: string, paid: boolean) {
  await backend.upsert('five_payments', { id: signupId, paid });
}

export function fmtFiveDate(iso: string) {
  const d = new Date(iso);
  return `${d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })} · ${d.toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
  })}`;
}

/* ---------- Notes des joueurs (par les organisateurs) ---------- */

export async function getRatings(fiveId: string) {
  return backend.list<FiveRating>('five_ratings', { eq: { five_id: fiveId } });
}

/** Enregistre les notes (une par joueur) d'un five. */
export async function saveRatings(fiveId: string, ratings: Record<string, number>) {
  const existing = await getRatings(fiveId);
  await Promise.all(
    Object.entries(ratings).map(([userId, rating]) => {
      const row = existing.find((r) => r.user_id === userId);
      return row
        ? backend.update('five_ratings', row.id, { rating })
        : backend.insert('five_ratings', { five_id: fiveId, user_id: userId, rating });
    }),
  );
}

/** Le five a-t-il commencé ? (pour noter les joueurs) */
export const fiveStarted = (iso: string) => new Date(iso).getTime() <= Date.now();
