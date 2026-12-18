import { PAY_DEFAULTS } from '@/config';

import { backend } from './backend';

export interface PaySettings {
  holder: string;
  iban: string;
  wero_url: string;
  revolut_url: string;
}

/** Coordonnées de paiement (réglées par le Président), avec les valeurs par défaut. */
export async function getPaySettings(): Promise<PaySettings> {
  const row = await backend.get<Partial<PaySettings>>('pay_settings', '1').catch(() => null);
  const pick = (k: keyof PaySettings) => (row?.[k] && String(row[k]).trim()) || PAY_DEFAULTS[k];
  return { holder: pick('holder'), iban: pick('iban'), wero_url: pick('wero_url'), revolut_url: pick('revolut_url') };
}

export const savePaySettings = (s: PaySettings) =>
  backend.upsert('pay_settings', {
    id: '1',
    holder: s.holder.trim() || null,
    iban: cleanIban(s.iban) || null,
    wero_url: s.wero_url.trim() || null,
    revolut_url: s.revolut_url.trim() || null,
    updated_at: new Date().toISOString(),
  });

export const cleanIban = (v: string) => v.replace(/\s+/g, '').toUpperCase();

/** « FR76 2823 3000 … » */
export const formatIban = (v: string) =>
  cleanIban(v)
    .replace(/(.{4})/g, '$1 ')
    .trim();

/** Contrôle de l'IBAN (clé modulo 97). */
export function isValidIban(v: string) {
  const s = cleanIban(v);
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(s)) return false;
  const r = s.slice(4) + s.slice(0, 4);
  let mod = 0;
  for (const ch of r) {
    const n = parseInt(ch, 36);
    mod = Number(`${mod}${n}`) % 97;
  }
  return mod === 1;
}

/** Le joueur prévient le Président qu'il a payé (une notif, le Président vérifie et valide). */
export const claimPayment = (what: string, how: 'revolut' | 'wero' | 'virement', target?: { kind: 'five' | 'tournoi'; id: string }) =>
  backend.rpc('claim_payment', { what, how, kind: target?.kind ?? null, ref: target?.id ?? null });

export interface PaymentClaim {
  id: string;
  user_id: string;
  label: string;
  method: 'revolut' | 'wero' | 'virement';
  kind: 'five' | 'tournoi' | null;
  ref_id: string | null;
  status: 'validated' | 'refused' | null;
  created_at: string;
}
