import { backend } from './backend';
import { findCareer, getCareersCached, type Career } from './career';
import type { Profile } from './types';

/** Une personne qu'on peut identifier avec @ : les membres de l'appli (prénom et nom, et pseudo). */
export interface Mentionable {
  id: string; // id du compte
  name: string; // prénom et nom (comme sur sa carte), sinon pseudo
  pseudo: string;
}

async function load(): Promise<Mentionable[]> {
  const [profiles, careers] = await Promise.all([backend.list<Profile>('profiles'), getCareersCached().catch(() => [] as Career[])]);
  return profiles
    .map((p) => ({ id: p.id, pseudo: p.pseudo, name: findCareer(careers, { name: p.pseudo, profile_id: p.id })?.cardName ?? p.pseudo }))
    .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
}

let cache: { at: number; p: Promise<Mentionable[]> } | null = null;
export function getMentionables() {
  if (!cache || Date.now() - cache.at > 30_000) cache = { at: Date.now(), p: load() };
  return cache.p;
}

const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Personnes proposées pour « @ra » : prénom, nom ou pseudo qui commence par ces lettres. */
export function suggest(all: Mentionable[], q: string, max = 6) {
  const f = fold(q);
  if (!f) return all.slice(0, max);
  return all.filter((m) => [m.name, ...m.name.split(/\s+/), m.pseudo].some((w) => fold(w).startsWith(f))).slice(0, max);
}

/** Le mot « @… » en train d'être tapé (à la fin du texte), ou null. */
export function activeMention(text: string): string | null {
  const m = /(^|\s)@([\p{L}\p{N}_.'-]*)$/u.exec(text);
  return m ? m[2] : null;
}

/** Remplace le « @… » en cours par « @Prénom Nom ». */
export function insertMention(text: string, m: Mentionable) {
  return text.replace(/@([\p{L}\p{N}_.'-]*)$/u, `@${m.name} `);
}

/** Découpe un commentaire en morceaux : texte normal, ou personne identifiée. */
export function splitMentions(body: string, all: Mentionable[]): (string | Mentionable)[] {
  if (!body.includes('@') || !all.length) return [body];
  // Noms les plus longs d'abord (« @Rayan Wehbi » avant « @Rayan »)
  const keys = all
    .flatMap((m) => [
      { k: m.name, m },
      { k: m.pseudo, m },
    ])
    .filter((x) => x.k)
    .sort((a, b) => b.k.length - a.k.length);
  const out: (string | Mentionable)[] = [];
  let buf = '';
  let i = 0;
  while (i < body.length) {
    if (body[i] === '@') {
      const rest = fold(body.slice(i + 1));
      const hit = keys.find((x) => rest.startsWith(fold(x.k)));
      if (hit) {
        if (buf) out.push(buf);
        buf = '';
        out.push(hit.m);
        i += 1 + hit.k.length;
        continue;
      }
    }
    buf += body[i];
    i++;
  }
  if (buf) out.push(buf);
  return out;
}
