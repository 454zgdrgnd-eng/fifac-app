/** Trêve FIFAC : décidée par le Président (dates + message facultatif). */
import { backend } from './backend';

export interface Treve {
  id: string;
  active: boolean;
  starts_on: string | null; // AAAA-MM-JJ
  ends_on: string | null; // dernier jour de trêve (reprise le lendemain)
  message: string | null;
}

/** Aujourd'hui à Paris, au format AAAA-MM-JJ. */
export const todayParis = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Paris' });

export async function getTreve(): Promise<Treve | null> {
  return backend.get<Treve>('treve', '1').catch(() => null);
}

/** La trêve en cours aujourd'hui (sinon null). */
export async function getCurrentTreve(): Promise<Treve | null> {
  const t = await getTreve();
  if (!t?.active || !t.starts_on || !t.ends_on) return null;
  const today = todayParis();
  return today >= t.starts_on && today <= t.ends_on ? t : null;
}

/** Jours avant la reprise (le lendemain du dernier jour de trêve). */
export function daysToReprise(t: Treve): number {
  const reprise = new Date(`${t.ends_on}T00:00:00Z`).getTime() + 86_400_000;
  const today = new Date(`${todayParis()}T00:00:00Z`).getTime();
  return Math.max(0, Math.round((reprise - today) / 86_400_000));
}

/** « lundi 26 janvier » */
export function repriseLabel(t: Treve): string {
  const d = new Date(`${t.ends_on}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
}

/** « 05/01/2027 » -> « 2027-01-05 » (null si la date n'est pas valable) */
export function parseFrDate(s: string): string | null {
  const m = s.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return null;
  const iso = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  const d = new Date(`${iso}T12:00:00Z`);
  return isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== iso ? null : iso;
}

/** « 2027-01-05 » -> « 05/01/2027 » */
export const toFrDate = (iso: string | null) => (iso ? iso.split('-').reverse().join('/') : '');
