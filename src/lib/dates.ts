/** Dates tapées à la main dans l'espace président (format français, heure d'abord). */

/**
 * Lit une date tapée à la française : « 21:00 17/12/2026 » (heure d'abord), mais aussi « 21h 17/12/2026 »,
 * « 17/12/2026 21h30 », « 17/12/26 à 21:00 » ou « 17/12/2026 ». L'ancien format AAAA-MM-JJ HH:MM marche toujours.
 */
export function parseLocalDateTime(s: string): string | null {
  const t = s
    .trim()
    .toLowerCase()
    .replace(/\s+à\s+/g, ' ');
  let y: number,
    mo: number,
    d: number,
    h = 0,
    mi = 0;
  const iso = t.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ t](\d{1,2}):(\d{2}))?$/);
  if (iso) {
    [y, mo, d] = [+iso[1], +iso[2], +iso[3]];
    if (iso[4]) [h, mi] = [+iso[4], +iso[5]];
  } else {
    const date = t.match(/(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/);
    if (!date) return null;
    [d, mo, y] = [+date[1], +date[2], +date[3]];
    if (y < 100) y += 2000;
    const rest = t.replace(date[0], ' ');
    const time = rest.match(/(\d{1,2})\s*[:h]\s*(\d{2})?/);
    if (time) [h, mi] = [+time[1], time[2] ? +time[2] : 0];
  }
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || h > 23 || mi > 59) return null;
  const out = new Date(y, mo - 1, d, h, mi);
  return isNaN(out.getTime()) || out.getDate() !== d ? null : out.toISOString();
}

/** Aperçu lisible d'une date tapée (« mercredi 17 décembre 2026 à 21:00 »), ou un message si elle n'est pas comprise. */
export function previewDateTime(s: string): string {
  if (!s.trim()) return '';
  const iso = parseLocalDateTime(s);
  if (!iso) return 'Format : 21:00 17/12/2026';
  const d = new Date(iso);
  return `${d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} à ${d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`;
}

export function toLocalInput(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getHours())}:${p(d.getMinutes())} ${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`;
}
