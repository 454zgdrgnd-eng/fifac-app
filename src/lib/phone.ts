import { Linking } from 'react-native';

import { PAYMENT_URL } from '@/config';
import { FriendlyError, backend } from './backend';

/**
 * Téléphone des membres : obligatoire, visible seulement par le membre lui-même et le Président.
 * Sert aux relances WhatsApp (paiements) depuis l'espace Président.
 */

export interface PhoneRow {
  id: string; // le compte
  phone: string;
}

/** Garde les chiffres (et un « + » au début), avec des espaces lisibles pour les numéros français. */
export function cleanPhone(input: string) {
  const t = input.trim();
  const digits = t.replace(/\D/g, '');
  const plus = t.startsWith('+');
  if (!plus && /^0\d{9}$/.test(digits)) return digits.replace(/(\d{2})(?=\d)/g, '$1 ').trim();
  return (plus ? '+' : '') + digits;
}

/** Un vrai numéro : entre 9 et 15 chiffres. */
export const isValidPhone = (input: string) => {
  const n = input.replace(/\D/g, '').length;
  return n >= 9 && n <= 15;
};

export async function savePhone(userId: string, phone: string) {
  if (!isValidPhone(phone)) throw new FriendlyError('Numéro de téléphone invalide.');
  await backend.upsert('profile_phones', { id: userId, phone: cleanPhone(phone), updated_at: new Date().toISOString() });
}

/** Tous les numéros (le Président seulement ; vide pour les autres). */
export const getPhones = () => backend.list<PhoneRow>('profile_phones').catch(() => [] as PhoneRow[]);

/** Numéro au format WhatsApp (international, sans « + ») : 06 12… → 336 12… */
export function waNumber(phone: string) {
  let d = phone.replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  else if (/^0\d{9}$/.test(d)) d = `33${d.slice(1)}`;
  return d;
}

/** « la Copa Karim », « l'Euro 2027 », « le five ». */
export function withArticle(name: string) {
  if (/^five\b/i.test(name)) return `le ${name}`;
  return /^[aeiouyéèh]/i.test(name) ? `l'${name}` : `la ${name}`;
}

/** Message de relance : « Salam Ahmad 👋 C'est la FIFAC. Ta place pour la Copa Karim du 20/02 n'est pas encore réglée (20 €)… » */
export function relanceMessage(fullName: string, event: string, date: string | null, price: string) {
  const first = fullName.trim().split(/\s+/)[0] || '';
  const day = date ? ` du ${new Date(date).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })}` : '';
  return (
    `Salam ${first} 👋 C'est la FIFAC. Ta place pour ${withArticle(event)}${day} n'est pas encore réglée (${price}). ` +
    `Règle-la ici pour la garder : ${PAYMENT_URL} 🔥`
  );
}

/** Ouvre WhatsApp sur la conversation, avec le message déjà écrit (il reste à appuyer sur Envoyer). */
export async function openWhatsApp(phone: string, message: string) {
  const url = `https://wa.me/${waNumber(phone)}${message ? `?text=${encodeURIComponent(message)}` : ''}`;
  await Linking.openURL(url);
}
