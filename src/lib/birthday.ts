/** Anniversaire : jour et mois seulement, enregistrés « JJ-MM » (jamais l'année ni l'âge). */

/** « 7/3 », « 07/03 », « 07-03 » ou « 07.03 » → « 07-03 » ; null si la date n'existe pas. */
export function cleanBirthday(v: string): string | null {
  const m = v.trim().match(/^(\d{1,2})\s*[/.\- ]\s*(\d{1,2})$/);
  if (!m) return null;
  const d = Number(m[1]);
  const mo = Number(m[2]);
  const max = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mo - 1];
  if (!max || d < 1 || d > max) return null;
  return `${String(d).padStart(2, '0')}-${String(mo).padStart(2, '0')}`;
}

/** « 07-03 » → « 07/03 » pour le champ. */
export const showBirthday = (b: string | null | undefined) => (b ? b.replace('-', '/') : '');

/** « 07-03 » → « 7 mars ». */
export const birthdayLabel = (b: string) =>
  new Date(2000, Number(b.slice(3, 5)) - 1, Number(b.slice(0, 2))).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });

/** Aujourd'hui au format « JJ-MM » (heure de Paris sur le téléphone). */
export function todayBirthday() {
  const d = new Date();
  return `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
