import type { ImageSourcePropType } from 'react-native';

/** Pages des unes du Journal FIFAC (images intégrées à l'appli), par article. */
export const JOURNAL_PAGES: Record<string, ImageSourcePropType[]> = {
  'une-8v8': [
    require('@/assets/journal/une-8v8-1.jpg'),
    require('@/assets/journal/une-8v8-2.jpg'),
    require('@/assets/journal/une-8v8-3.jpg'),
    require('@/assets/journal/une-8v8-4.jpg'),
  ],
  'une-merci': [
    require('@/assets/journal/une-merci-1.jpg'),
    require('@/assets/journal/une-merci-2.jpg'),
    require('@/assets/journal/une-merci-3.jpg'),
  ],
  'une-bilan': [
    require('@/assets/journal/une-bilan-1.jpg'),
    require('@/assets/journal/une-bilan-2.jpg'),
    require('@/assets/journal/une-bilan-3.jpg'),
    require('@/assets/journal/une-bilan-4.jpg'),
  ],
  'une-reverence': [require('@/assets/journal/une-reverence-1.jpg'), require('@/assets/journal/une-reverence-2.jpg')],
  'une-jourj': [require('@/assets/journal/une-jourj-1.jpg'), require('@/assets/journal/une-jourj-2.jpg')],
  'une-otage': [require('@/assets/journal/une-otage-1.jpg')],
  'une-equipes': [require('@/assets/journal/une-equipes-1.jpg'), require('@/assets/journal/une-equipes-2.jpg')],
  'une-defenseurs': [
    require('@/assets/journal/une-defenseurs-1.jpg'),
    require('@/assets/journal/une-defenseurs-2.jpg'),
    require('@/assets/journal/une-defenseurs-3.jpg'),
    require('@/assets/journal/une-defenseurs-4.jpg'),
    require('@/assets/journal/une-defenseurs-5.jpg'),
    require('@/assets/journal/une-defenseurs-6.jpg'),
    require('@/assets/journal/une-defenseurs-7.jpg'),
  ],
  'une-cdm': [
    require('@/assets/journal/une-cdm-1.jpg'),
    require('@/assets/journal/une-cdm-2.jpg'),
    require('@/assets/journal/une-cdm-3.jpg'),
    require('@/assets/journal/une-cdm-4.jpg'),
    require('@/assets/journal/une-cdm-5.jpg'),
  ],
  'une-arbitre': [require('@/assets/journal/une-arbitre-1.jpg'), require('@/assets/journal/une-arbitre-2.jpg')],
  'une-euro': [require('@/assets/journal/une-euro-1.jpg'), require('@/assets/journal/une-euro-2.jpg')],
  'une-halaoui': [require('@/assets/journal/une-halaoui-1.jpg')],
  'une-transfert': [require('@/assets/journal/une-transfert-1.jpg')],
};

/** Mêmes unes, retrouvées par leur titre (articles de la base Supabase). */
const BY_TITLE: Record<string, string> = {
  'Le calme avant la tempête': 'une-8v8',
  'Merci à vous tous': 'une-merci',
  'La DDT championne du monde': 'une-bilan',
  'Le président tire sa révérence': 'une-reverence',
  'Jour J': 'une-jourj',
  'Pris en otage, le président cède': 'une-otage',
  'Les 6 équipes sont connues': 'une-equipes',
  'Ils ne passeront pas': 'une-defenseurs',
  'Six équipes, une seule coupe': 'une-cdm',
  'C’est lui la loi': 'une-arbitre',
  'Objectif Euro 2027': 'une-euro',
  'Halaoui raccroche les gants': 'une-halaoui',
  'Neffati chez Rami, Halaoui chez Imad': 'une-transfert',
};

/** Pages d'un article : images intégrées, sinon adresses envoyées (Supabase). */
export const pagesOf = (a: { id: string; title?: string; pages?: string[] | null }): ImageSourcePropType[] =>
  JOURNAL_PAGES[a.id] ?? JOURNAL_PAGES[BY_TITLE[a.title ?? ''] ?? ''] ?? (a.pages ?? []).map((uri) => ({ uri }));
