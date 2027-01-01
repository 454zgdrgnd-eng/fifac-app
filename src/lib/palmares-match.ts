import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Career } from '@/lib/career';

/** Comptes que le Président a marqués « nouveau joueur, pas d'ancien palmarès » (gardé sur ce téléphone). */
const SKIP_KEY = 'fifac.relier.nouveaux';

export async function getSkipped(): Promise<string[]> {
  try {
    const v = await AsyncStorage.getItem(SKIP_KEY);
    return v ? (JSON.parse(v) as string[]) : [];
  } catch {
    return [];
  }
}

export async function setSkipped(ids: string[]) {
  await AsyncStorage.setItem(SKIP_KEY, JSON.stringify(ids)).catch(() => {});
}

/** « Rayan Zaïter » → ['rayan', 'zaiter'] : mots sans accents ni majuscules (les initiales « Z. » ne comptent pas). */
const words = (s: string | null | undefined) =>
  (s ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((w) => w.length > 1);

const close = (x: string, y: string) => x === y || (x.length >= 4 && y.length >= 4 && (x.startsWith(y) || y.startsWith(x)));

/**
 * Le joueur de l'historique qui ressemble le plus à ce compte, seulement si c'est vraiment proche :
 * prénom ET nom qui correspondent (« Rayan Zaiter » / « Rayan Zaïter », « Moha Haidar » / « Mohamed Haidar »).
 * Un prénom seul ne suffit jamais (« Bassel S. » n'est pas forcément « Bassel Z. »).
 */
export function guessHistory(c: Career, history: Career[]): Career | null {
  const names = [words(c.realName), words(c.cardName)].filter((w) => w.length >= 2);
  let best: { h: Career; score: number } | null = null;
  for (const h of history) {
    if (!h.matches && !h.titles.length && !h.awards.length) continue; // rien à récupérer
    const hw = words(h.cardName);
    if (hw.length < 2) continue;
    for (const w of names) {
      const first = close(w[0], hw[0]);
      const last = close(w[w.length - 1], hw[hw.length - 1]);
      if (!first || !last) continue;
      const score = (w[0] === hw[0] ? 2 : 1) + (w[w.length - 1] === hw[hw.length - 1] ? 2 : 1);
      if (!best || score > best.score || (score === best.score && h.matches > best.h.matches)) best = { h, score };
    }
  }
  return best?.h ?? null;
}

/** Comptes de joueurs pas encore reliés, avec la proposition de l'appli (null = aucun nom proche). */
export function accountsToLink(careers: Career[], archived: Set<string>, skipped: string[]) {
  const history = careers.filter((x) => x.profile.id.startsWith('n:'));
  return careers
    .filter((c) => c.hasAccount && !c.profile.player_key && !c.supporter && !c.referee && !archived.has(c.profile.id))
    .filter((c) => !skipped.includes(c.profile.id))
    .map((c) => ({ c, guess: guessHistory(c, history) }))
    .sort((a, b) => Number(!!b.guess) - Number(!!a.guess) || a.c.cardName.localeCompare(b.c.cardName));
}
