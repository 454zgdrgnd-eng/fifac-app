/**
 * Coupe du Monde FIFAC, 6e édition (5 décembre 2026) : données réelles reprises de
 * la feuille de match « CDM 6 Live » (arbitres) et de la feuille « Classement FIFAC ».
 *
 * Défenseur du match, gardien du match et clean sheets des gardiens sont PRIVÉS :
 * ils comptent dans les classements mais ne sont jamais affichés dans l'appli.
 */
import type { Award, Goal, Match, Player, PlayerStat, Team } from './types';

const T = 't-cdm6';

export const CDM6_TEAMS: { id: string; name: string; color: string; group: 'A' | 'B' }[] = [
  { id: 'e1', name: 'Les Gladiateurs', color: '#D0202E', group: 'B' },
  { id: 'e2', name: 'FIFAC Corrompue FC', color: '#2447A8', group: 'B' },
  { id: 'e3', name: 'La Garde Présidentielle FC', color: '#7A2232', group: 'A' },
  { id: 'e4', name: 'Triple H', color: '#1F7A44', group: 'A' },
  { id: 'e5', name: 'La DDT', color: '#C9A24B', group: 'B' },
  { id: 'e6', name: 'Sans Pitié FC', color: '#E9E6DF', group: 'A' },
];

/** [id, nom, équipe, gardien ?] */
const ROSTER: [string, string, string, boolean?][] = [
  ['j01', 'Ahmad Sbeity', 'e5'],
  ['j02', 'Ali Fahda', 'e3'],
  ['j03', 'Ali Lajoie', 'e6'],
  ['j04', 'Ali Mohamadou', 'e1'],
  ['j05', 'Ali Sbeity', 'e5'],
  ['j06', 'Ali Zaiter', 'e5'],
  ['j07', 'Amer Zbib', 'e3'],
  ['j08', 'Atef', 'e2'],
  ['j09', 'Brayan Mortada', 'e1', true],
  ['j10', 'Daniel Bou Hamdan', 'e2', true],
  ['j11', 'Dany Assaf', 'e4'],
  ['j12', 'Hady Charif', 'e4'],
  ['j13', 'Hady Darwish', 'e4'],
  ['j14', 'Hady Halaoui', 'e4', true],
  ['j15', 'Hady Jaber', 'e1'],
  ['j16', 'Haidar Charif', 'e2'],
  ['j17', 'Hassan Hobollah', 'e1'],
  ['j18', 'Hossein Koaik', 'e2'],
  ['j19', 'Imad Koaik', 'e2'],
  ['j20', 'Jad Fahda', 'e2'],
  ['j21', 'Jawad Kataya', 'e3'],
  ['j22', 'Mehdi Neffati', 'e6'],
  ['j23', 'Mohamad Ali Zreik', 'e6'],
  ['j24', 'Mohamed Baiz', 'e1'],
  ['j25', 'Mohamed Farhat', 'e6'],
  ['j26', 'Mohamed Hamade', 'e4'],
  ['j27', 'Nadir Lajoie', 'e5'],
  ['j29', 'Rami Chiri', 'e6'],
  ['j30', 'Rami Hamdan', 'e3'],
  ['j31', 'Rayan Wehbi', 'e3', true],
  ['j32', 'Rayan Zaiter', 'e5'],
  ['j33', 'Rida Nassar', 'e3'],
  ['j34', 'Roda Mehsen', 'e4'],
  ['j35', 'Yacine Fer', 'e1'],
  ['j36', 'Zein Monheim', 'e5', true],
  ['j37', 'Sajed Wehbi', 'e6'],
];

interface RawMatch {
  id: string;
  stage: string;
  start: number; // horodatage du coup d'envoi (ms)
  home: string;
  away: string;
  goals: [string, string, number][]; // [équipe, joueur, minute]
  motm: string;
  def: string; // privé
  gk: string; // privé
  tab?: Record<string, number>;
}

const RAW: RawMatch[] = [
  {
    id: 'p1',
    stage: 'Poule A',
    start: 1796503120836,
    home: 'e3',
    away: 'e4',
    goals: [
      ['e3', 'j02', 1],
      ['e3', 'j02', 1],
      ['e3', 'j33', 1],
    ],
    motm: 'j02',
    def: 'j33',
    gk: 'j31',
  },
  { id: 'p2', stage: 'Poule B', start: 1796502200238, home: 'e1', away: 'e2', goals: [], motm: 'j09', def: 'j19', gk: 'j09' },
  {
    id: 'p3',
    stage: 'Poule A',
    start: 1796503214515,
    home: 'e6',
    away: 'e3',
    goals: [
      ['e3', 'j02', 5],
      ['e6', 'j25', 6],
    ],
    motm: 'j25',
    def: 'j21',
    gk: 'j31',
  },
  {
    id: 'p4',
    stage: 'Poule B',
    start: 1796503206097,
    home: 'e5',
    away: 'e1',
    goals: [
      ['e1', 'j15', 2],
      ['e5', 'j01', 5],
      ['e1', 'j35', 7],
    ],
    motm: 'j35',
    def: 'j15',
    gk: 'j09',
  },
  {
    id: 'p5',
    stage: 'Poule A',
    start: 1796503882924,
    home: 'e4',
    away: 'e6',
    goals: [
      ['e4', 'j13', 1],
      ['e4', 'j11', 2],
      ['e6', 'j25', 3],
      ['e4', 'j34', 6],
    ],
    motm: 'j34',
    def: 'j34',
    gk: 'j14',
  },
  {
    id: 'p6',
    stage: 'Poule B',
    start: 1796503902293,
    home: 'e2',
    away: 'e5',
    goals: [
      ['e5', 'j01', 2],
      ['e5', 'j36', 4],
      ['e2', 'j18', 5],
    ],
    motm: 'j36',
    def: 'j19',
    gk: 'j27',
  },
  { id: 'p7', stage: 'Poule A', start: 1796504617235, home: 'e4', away: 'e3', goals: [], motm: 'j14', def: 'j21', gk: 'j14' },
  {
    id: 'p8',
    stage: 'Poule B',
    start: 1796504667770,
    home: 'e2',
    away: 'e1',
    goals: [['e2', 'j08', 9]],
    motm: 'j35',
    def: 'j19',
    gk: 'j09',
  },
  {
    id: 'p9',
    stage: 'Poule A',
    start: 1796505395689,
    home: 'e3',
    away: 'e6',
    goals: [
      ['e3', 'j02', 2],
      ['e3', 'j02', 7],
      ['e3', 'j33', 9],
    ],
    motm: 'j02',
    def: 'j21',
    gk: 'j31',
  },
  {
    id: 'p10',
    stage: 'Poule B',
    start: 1796505303557,
    home: 'e1',
    away: 'e5',
    goals: [
      ['e5', 'j01', 4],
      ['e5', 'j32', 8],
    ],
    motm: 'j01',
    def: 'j36',
    gk: 'j09',
  },
  {
    id: 'p11',
    stage: 'Poule A',
    start: 1796506134926,
    home: 'e6',
    away: 'e4',
    goals: [
      ['e6', 'j23', 2],
      ['e4', 'j11', 5],
      ['e6', 'j03', 8],
    ],
    motm: 'j03',
    def: 'j25',
    gk: 'j14',
  },
  {
    id: 'p12',
    stage: 'Poule B',
    start: 1796505964732,
    home: 'e5',
    away: 'e2',
    goals: [
      ['e2', 'j19', 3],
      ['e2', 'j08', 6],
      ['e2', 'j16', 6],
    ],
    motm: 'j16',
    def: 'j19',
    gk: 'j10',
  },
  {
    id: 'b1',
    stage: 'Barrage 1',
    start: 1796507055894,
    home: 'e4',
    away: 'e1',
    goals: [
      ['e4', 'j34', 1],
      ['e4', 'j11', 5],
      ['e1', 'j35', 6],
      ['e4', 'j11', 7],
      ['e4', 'j11', 7],
    ],
    motm: 'j11',
    def: 'j34',
    gk: 'j14',
  },
  {
    id: 'b2',
    stage: 'Barrage 2',
    start: 1796507084231,
    home: 'e5',
    away: 'e6',
    goals: [
      ['e5', 'j01', 1],
      ['e5', 'j01', 3],
      ['e5', 'j32', 6],
      ['e6', 'j25', 7],
    ],
    motm: 'j03',
    def: 'j32',
    gk: 'j36',
  },
  {
    id: 'd1',
    stage: 'Demi-finale 1',
    start: 1796507936454,
    home: 'e3',
    away: 'e5',
    goals: [['e5', 'j27', 8]],
    motm: 'j01',
    def: 'j21',
    gk: 'j31',
  },
  {
    id: 'd2',
    stage: 'Demi-finale 2',
    start: 1796507935344,
    home: 'e2',
    away: 'e4',
    goals: [
      ['e4', 'j13', 5],
      ['e2', 'j20', 7],
      ['e2', 'j08', 8],
      ['e4', 'j34', 9],
      ['e2', 'j16', 12],
    ],
    motm: 'j14',
    def: 'j20',
    gk: 'j14',
  },
  {
    id: 'f',
    stage: 'Finale',
    start: 1796509208591,
    home: 'e5',
    away: 'e2',
    goals: [
      ['e5', 'j32', 3],
      ['e2', 'j08', 9],
      ['e5', 'j01', 11],
      ['e2', 'j18', 14],
    ],
    motm: 'j36',
    def: 'j20',
    gk: 'j36',
    tab: { e5: 3, e2: 1 },
  },
];

/** Clean sheets des gardiens (feuille « Classement FIFAC »). Privé. */
const KEEPER_CLEAN_SHEETS: Record<string, number> = { j36: 2, j14: 1, j10: 1, j31: 3, j09: 1 };

const pid = (j: string) => `cdm6-${j}`;
const tid = (e: string) => `cdm6-${e}`;

export function buildCdm6() {
  const teams: Team[] = CDM6_TEAMS.map((t) => ({
    id: tid(t.id),
    tournament_id: T,
    name: t.name,
    group_name: `Poule ${t.group}`,
    color: t.color,
  }));
  const players: Player[] = ROSTER.map(([j, name, e, gk]) => ({
    id: pid(j),
    team_id: tid(e),
    name,
    number: null,
    position: gk ? 'Gardien' : null,
  }));
  const matches: Match[] = [];
  const goals: Goal[] = [];
  RAW.forEach((m) => {
    const hs = m.goals.filter((g) => g[0] === m.home).length;
    const as = m.goals.filter((g) => g[0] === m.away).length;
    matches.push({
      id: `cdm6-${m.id}`,
      tournament_id: T,
      home_team_id: tid(m.home),
      away_team_id: tid(m.away),
      stage: m.stage,
      kickoff: new Date(m.start).toISOString(),
      home_score: hs,
      away_score: as,
      status: 'termine',
      motm_player_id: pid(m.motm),
      penalties: m.tab ? `${m.tab[m.home]}–${m.tab[m.away]} aux tirs au but` : null,
    });
    m.goals.forEach(([e, j, minute], i) =>
      goals.push({ id: `cdm6-${m.id}-g${i}`, match_id: `cdm6-${m.id}`, player_id: pid(j), team_id: tid(e), minute }),
    );
  });

  // Stats privées par joueur (tournoi entier)
  const stats = new Map<string, PlayerStat>();
  const stat = (j: string) => {
    let s = stats.get(j);
    if (!s) {
      s = { id: `cdm6-st-${j}`, tournament_id: T, player_id: pid(j), goals: 0, defender_motm: 0, keeper_motm: 0, keeper_clean_sheets: 0 };
      stats.set(j, s);
    }
    return s;
  };
  RAW.forEach((m) => {
    stat(m.def).defender_motm++;
    stat(m.gk).keeper_motm++;
  });
  Object.entries(KEEPER_CLEAN_SHEETS).forEach(([j, n]) => (stat(j).keeper_clean_sheets = n));
  goals.forEach((g) => stat(g.player_id.replace('cdm6-', '')).goals++);

  const awards: Award[] = [
    { id: 'cdm6-a0', tournament_id: T, category: 'soulier_or', player_id: pid('j01') },
    { id: 'cdm6-a1', tournament_id: T, category: 'meilleur_defenseur', player_id: pid('j21') },
    { id: 'cdm6-a2', tournament_id: T, category: 'meilleur_gardien', player_id: pid('j14') },
    { id: 'cdm6-a3', tournament_id: T, category: 'mvp_finale', player_id: pid('j36') },
  ];

  return { teams, players, matches, goals, awards, player_stats: [...stats.values()], winnerTeamId: tid('e5') };
}
