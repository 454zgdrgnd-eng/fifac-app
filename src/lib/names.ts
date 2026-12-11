/**
 * Noms des joueurs : un même joueur peut être écrit de plusieurs façons selon les feuilles
 * (« Momo Farhat » / « Mohamed Farhat »). On les regroupe sous une seule clé.
 */
const raw = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]/g, '');

/** Variante → nom de référence (clés normalisées). */
const ALIASES: Record<string, string> = {
  momofarhat: 'mohamedfarhat',
  rodamohsen: 'rodamehsen',
  sajed: 'sajedwehbi',
  momohmede: 'mohamedhamade',
  momohamede: 'mohamedhamade',
};

/** Nom affiché pour une clé de référence, quand la variante est moins complète. */
export const DISPLAY: Record<string, string> = {
  mohamedfarhat: 'Mohamed Farhat',
  rodamehsen: 'Roda Mehsen',
  sajedwehbi: 'Sajed Wehbi',
  mohamedhamade: 'Mohamed Hamade',
};

export const normName = (s: string) => {
  const k = raw(s);
  return ALIASES[k] ?? k;
};

export const displayName = (s: string) => DISPLAY[normName(s)] ?? s;
