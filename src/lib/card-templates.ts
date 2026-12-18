/**
 * Les 24 modèles de cartes dessinés par le président (fond), avec les emplacements mesurés
 * sur l'image d'origine : note, poste, bandeau du nom, stats, période.
 * Les intitulés des stats et les années ont été effacés des images : c'est l'appli qui les écrit.
 */
export type Range = [number, number];

export interface CardTemplate {
  src: number;
  size: [number, number];
  rate: Range; // zone de la note (haut, bas)
  pos: Range; // zone du poste
  rateX: number; // centre horizontal de la note et du poste
  band: Range; // bandeau du nom
  /** Stats dans des cases : colonnes (gauche, droite), lignes, et début des intitulés. */
  boxes?: { cols: [Range, Range]; rows: [Range, Range, Range]; labelX: [number, number] };
  /** Stats sans cases (« 92 PAC ») : lignes et centre de chaque colonne. */
  inline?: { rows: [number, number, number]; cx: [number, number] };
  headTop: number; // haut de la tête du joueur
  period?: number; // centre de la ligne de la période (mois), sous le titre
  light?: boolean; // fond clair : écritures foncées
  behind?: boolean; // la photo passe derrière le bandeau (bandeau plein)
}

export const TEMPLATES = {
  arbitre: {
    src: require('@/assets/cards/arbitre.webp'),
    size: [1082, 1454],
    rate: [263, 391],
    pos: [413, 470],
    rateX: 252,
    band: [802, 886],
    boxes: {
      cols: [
        [337, 466],
        [755, 886],
      ],
      rows: [
        [915, 957],
        [969, 1009],
        [1023, 1063],
      ],
      labelX: [200, 617],
    },
    headTop: 228,
  },
  'orga-fifac': {
    src: require('@/assets/cards/orga-fifac.webp'),
    size: [1082, 1454],
    rate: [263, 391],
    pos: [413, 471],
    rateX: 252,
    band: [802, 887],
    boxes: {
      cols: [
        [337, 466],
        [755, 886],
      ],
      rows: [
        [915, 956],
        [969, 1009],
        [1022, 1062],
      ],
      labelX: [200, 617],
    },
    headTop: 228,
  },
  president: {
    src: require('@/assets/cards/president.webp'),
    size: [1082, 1454],
    rate: [263, 391],
    pos: [413, 470],
    rateX: 252,
    band: [802, 886],
    boxes: {
      cols: [
        [337, 466],
        [755, 886],
      ],
      rows: [
        [915, 956],
        [969, 1009],
        [1022, 1062],
      ],
      labelX: [200, 617],
    },
    headTop: 228,
  },
  'end-of-an-era': {
    src: require('@/assets/cards/end-of-an-era.webp'),
    size: [1082, 1454],
    rate: [263, 390],
    pos: [414, 470],
    rateX: 252,
    band: [774, 875],
    boxes: {
      cols: [
        [337, 466],
        [755, 886],
      ],
      rows: [
        [906, 947],
        [961, 1001],
        [1016, 1057],
      ],
      labelX: [200, 617],
    },
    headTop: 228,
  },
  'ballon-d-or': {
    src: require('@/assets/cards/ballon-d-or.webp'),
    size: [1082, 1454],
    rate: [252, 400],
    pos: [421, 478],
    rateX: 252,
    band: [760, 866],
    boxes: {
      cols: [
        [348, 467],
        [761, 881],
      ],
      rows: [
        [888, 929],
        [944, 985],
        [1001, 1043],
      ],
      labelX: [200, 623],
    },
    headTop: 228,
    light: true,
  },
  'copa-karim': {
    src: require('@/assets/cards/copa-karim.webp'),
    size: [1082, 1454],
    rate: [247, 394],
    pos: [413, 473],
    rateX: 252,
    band: [758, 857],
    boxes: {
      cols: [
        [348, 467],
        [760, 880],
      ],
      rows: [
        [885, 926],
        [941, 983],
        [997, 1040],
      ],
      labelX: [200, 622],
    },
    headTop: 228,
  },
  'coupe-du-monde': {
    src: require('@/assets/cards/coupe-du-monde.webp'),
    size: [1082, 1454],
    rate: [248, 394],
    pos: [414, 473],
    rateX: 252,
    band: [757, 858],
    boxes: {
      cols: [
        [348, 467],
        [760, 880],
      ],
      rows: [
        [885, 926],
        [941, 984],
        [997, 1041],
      ],
      labelX: [200, 622],
    },
    headTop: 228,
  },
  euro: {
    src: require('@/assets/cards/euro.webp'),
    size: [1082, 1454],
    rate: [243, 393],
    pos: [413, 471],
    rateX: 252,
    band: [759, 856],
    boxes: {
      cols: [
        [348, 467],
        [760, 880],
      ],
      rows: [
        [884, 925],
        [940, 983],
        [998, 1040],
      ],
      labelX: [200, 622],
    },
    headTop: 228,
  },
  'ligue-des-champions': {
    src: require('@/assets/cards/ligue-des-champions.webp'),
    size: [1082, 1454],
    rate: [246, 393],
    pos: [415, 473],
    rateX: 252,
    band: [758, 857],
    boxes: {
      cols: [
        [347, 468],
        [760, 880],
      ],
      rows: [
        [884, 925],
        [940, 983],
        [997, 1040],
      ],
      labelX: [200, 622],
    },
    headTop: 228,
  },
  flashback: {
    src: require('@/assets/cards/flashback.webp'),
    size: [1082, 1454],
    rate: [248, 396],
    pos: [418, 474],
    rateX: 252,
    band: [753, 859],
    boxes: {
      cols: [
        [346, 468],
        [757, 883],
      ],
      rows: [
        [882, 924],
        [939, 980],
        [997, 1039],
      ],
      labelX: [200, 619],
    },
    headTop: 228,
  },
  goat: {
    src: require('@/assets/cards/goat.webp'),
    size: [1082, 1454],
    rate: [233, 374],
    pos: [396, 450],
    rateX: 252,
    band: [744, 851],
    boxes: {
      cols: [
        [341, 463],
        [761, 884],
      ],
      rows: [
        [875, 914],
        [931, 972],
        [989, 1032],
      ],
      labelX: [200, 623],
    },
    headTop: 228,
  },
  legende: {
    src: require('@/assets/cards/legende.webp'),
    size: [1082, 1454],
    rate: [235, 373],
    pos: [399, 456],
    rateX: 252,
    band: [744, 852],
    boxes: {
      cols: [
        [341, 463],
        [761, 884],
      ],
      rows: [
        [873, 915],
        [931, 971],
        [989, 1031],
      ],
      labelX: [200, 623],
    },
    headTop: 228,
  },
  'hall-of-fame': {
    src: require('@/assets/cards/hall-of-fame.webp'),
    size: [1082, 1454],
    rate: [262, 393],
    pos: [416, 474],
    rateX: 252,
    band: [748, 857],
    boxes: {
      cols: [
        [336, 466],
        [754, 886],
      ],
      rows: [
        [887, 929],
        [944, 987],
        [1003, 1046],
      ],
      labelX: [200, 616],
    },
    headTop: 228,
  },
  icone: {
    src: require('@/assets/cards/icone.webp'),
    size: [1082, 1454],
    rate: [258, 393],
    pos: [415, 467],
    rateX: 252,
    band: [740, 854],
    boxes: {
      cols: [
        [341, 468],
        [755, 883],
      ],
      rows: [
        [883, 924],
        [941, 985],
        [1002, 1047],
      ],
      labelX: [200, 617],
    },
    headTop: 228,
    light: true,
  },
  'main-d-or': {
    src: require('@/assets/cards/main-d-or.webp'),
    size: [1082, 1454],
    rate: [246, 394],
    pos: [418, 473],
    rateX: 252,
    band: [751, 856],
    boxes: {
      cols: [
        [349, 472],
        [757, 880],
      ],
      rows: [
        [884, 924],
        [941, 980],
        [997, 1037],
      ],
      labelX: [200, 619],
    },
    headTop: 228,
  },
  revelation: {
    src: require('@/assets/cards/revelation.webp'),
    size: [1082, 1454],
    rate: [248, 396],
    pos: [417, 473],
    rateX: 252,
    band: [753, 858],
    boxes: {
      cols: [
        [346, 467],
        [757, 882],
      ],
      rows: [
        [883, 924],
        [939, 980],
        [997, 1039],
      ],
      labelX: [200, 619],
    },
    headTop: 228,
  },
  selection: {
    src: require('@/assets/cards/selection.webp'),
    size: [1082, 1454],
    rate: [245, 392],
    pos: [413, 470],
    rateX: 252,
    band: [757, 858],
    boxes: {
      cols: [
        [346, 465],
        [759, 881],
      ],
      rows: [
        [883, 923],
        [939, 980],
        [996, 1039],
      ],
      labelX: [200, 621],
    },
    headTop: 228,
  },
  'soulier-d-or': {
    src: require('@/assets/cards/soulier-d-or.webp'),
    size: [1082, 1454],
    rate: [248, 397],
    pos: [418, 474],
    rateX: 252,
    band: [757, 865],
    boxes: {
      cols: [
        [347, 466],
        [761, 881],
      ],
      rows: [
        [883, 923],
        [941, 980],
        [997, 1038],
      ],
      labelX: [200, 623],
    },
    headTop: 228,
  },
  base: {
    src: require('@/assets/cards/base.webp'),
    size: [1086, 1448],
    rate: [240, 364],
    pos: [373, 440],
    rateX: 282,
    band: [720, 812],
    inline: { rows: [881, 952, 1023], cx: [294, 785] },
    headTop: 300,
    light: true,
    behind: true,
  },
  gotm: {
    src: require('@/assets/cards/gotm.webp'),
    size: [1079, 1457],
    rate: [217, 341],
    pos: [350, 403],
    rateX: 264,
    band: [716, 805],
    inline: { rows: [876, 948, 1022], cx: [300, 790] },
    headTop: 255,
    period: 1290,
  },
  potm: {
    src: require('@/assets/cards/potm.webp'),
    size: [1080, 1457],
    rate: [209, 333],
    pos: [342, 397],
    rateX: 274,
    band: [704, 791],
    inline: { rows: [861, 934, 1005], cx: [295, 795] },
    headTop: 255,
    period: 1268,
  },
  totw: {
    src: require('@/assets/cards/totw.webp'),
    size: [1079, 1457],
    rate: [207, 331],
    pos: [340, 392],
    rateX: 281,
    band: [717, 815],
    inline: { rows: [887, 959, 1031], cx: [300, 785] },
    headTop: 255,
  },
  motm: {
    src: require('@/assets/cards/motm.webp'),
    size: [1079, 1457],
    rate: [207, 331],
    pos: [340, 391],
    rateX: 281,
    band: [717, 815],
    inline: { rows: [885, 958, 1030], cx: [292, 778] },
    headTop: 255,
  },
  toty: {
    src: require('@/assets/cards/toty.webp'),
    size: [1079, 1457],
    rate: [197, 321],
    pos: [330, 381],
    rateX: 269,
    band: [703, 796],
    inline: { rows: [870, 940, 1010], cx: [282, 785] },
    headTop: 250,
  },
} satisfies Record<string, CardTemplate>;

export type TemplateId = keyof typeof TEMPLATES;
