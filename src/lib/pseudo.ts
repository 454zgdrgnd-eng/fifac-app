import { backend, FriendlyError } from './backend';
import { containsBannedWord } from './social';
import type { Profile } from './types';

/** « Ali Goal », « aligoal » et « AliGoal » comptent comme le même pseudo. */
export const pseudoKey = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]/g, '');

/** Vérifie un pseudo avant de l'enregistrer : format, mots interdits, déjà pris. */
export async function checkPseudo(pseudo: string, myId: string) {
  const p = pseudo.trim();
  if (p.length < 2 || p.length > 20) throw new FriendlyError('Le pseudo doit faire entre 2 et 20 caractères.');
  if (!/^[\p{L}\p{N} ._-]+$/u.test(p))
    throw new FriendlyError('Le pseudo ne peut contenir que des lettres, des chiffres, des espaces, « . », « _ » et « - ».');
  if (pseudoKey(p).length < 2) throw new FriendlyError('Le pseudo doit contenir au moins 2 lettres ou chiffres.');
  if (containsBannedWord(p)) throw new FriendlyError('Ce pseudo contient un mot interdit.');
  const profiles = await backend.list<Profile>('profiles', { columns: 'id,pseudo' });
  if (profiles.some((x) => x.id !== myId && pseudoKey(x.pseudo) === pseudoKey(p))) {
    throw new FriendlyError('Ce pseudo est déjà pris, choisis-en un autre.');
  }
  return p;
}
