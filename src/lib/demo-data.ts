/**
 * Données FICTIVES utilisées tant que Supabase n'est pas branché.
 * Les noms des joueurs sont inventés.
 */
import type {
  Article,
  Award,
  Goal,
  Match,
  Player,
  Position,
  Registration,
  Team,
  Tournament,
  WeeklyTeam,
} from './types';

export interface DemoDb {
  tournaments: Tournament[];
  teams: Team[];
  players: Player[];
  matches: Match[];
  goals: Goal[];
  awards: Award[];
  articles: Article[];
  registrations: Registration[];
  motm_votes: { id: string; match_id: string; player_id: string; device_id: string }[];
  weekly_teams: WeeklyTeam[];
}

const FIRST = [
  'Yassine', 'Karim', 'Mehdi', 'Sami', 'Hadi', 'Ali', 'Omar', 'Bilel', 'Nassim', 'Jad',
  'Rami', 'Hassan', 'Ilyes', 'Walid', 'Malik', 'Adam', 'Zakaria', 'Hamza', 'Ryad', 'Anis',
  'Tarek', 'Ziad', 'Fares', 'Imran', 'Youssef', 'Samir', 'Nabil', 'Amine', 'Kais', 'Moussa',
  'Lina', 'Issa', 'Rayane', 'Hicham', 'Sofiane', 'Mounir', 'Jamal', 'Khalil', 'Selim', 'Wassim',
  'Bassel', 'Farid',
];
const LAST = ['H.', 'B.', 'K.', 'M.', 'S.', 'D.', 'R.', 'A.', 'T.', 'Z.', 'F.', 'N.'];
const POS: Position[] = ['Gardien', 'Défenseur', 'Défenseur', 'Milieu', 'Milieu', 'Attaquant', 'Attaquant'];

export function createDemoDb(): DemoDb {
  const cdm: Tournament = {
    id: 't-cdm6',
    name: 'Coupe du Monde FIFAC',
    edition: '6e édition',
    date: '2026-12-05T21:00:00+01:00',
    location: 'Paris 18e',
    referees: 'Bilal Reda, Alexandre Wehbi',
    description: '6 équipes, sans coachs. Révélation des équipes en live sur Foot Sans Filtre.',
    status: 'termine',
    registrations_open: false,
  };
  const copa: Tournament = {
    id: 't-copa1',
    name: 'Copa Karim',
    edition: '1re édition',
    date: '2027-02-20T21:00:00+01:00',
    location: 'À confirmer',
    referees: null,
    description: 'Le tournoi du Ramadan qui rassemble tout le monde. Thème spécial Ramadan.',
    status: 'a_venir',
    registrations_open: true,
  };
  const euro: Tournament = {
    id: 't-euro27',
    name: 'Euro 2027 — Sélection',
    edition: 'Équipe de la communauté',
    date: null,
    location: null,
    referees: null,
    description: 'Repérages en cours pour former les équipes A et B qui représenteront la communauté.',
    status: 'a_venir',
    registrations_open: true,
  };

  const teamDefs: [string, string, string][] = [
    ['Liban', 'A', '#E5484D'],
    ['Brésil', 'A', '#F5D90A'],
    ['Maroc', 'A', '#30A46C'],
    ['France', 'B', '#3E63DD'],
    ['Argentine', 'B', '#70B8FF'],
    ['Algérie', 'B', '#F1F1F1'],
  ];
  const teams: Team[] = teamDefs.map(([name, g, color], i) => ({
    id: `team-${i}`,
    tournament_id: cdm.id,
    name,
    group_name: `Poule ${g}`,
    color,
  }));

  const players: Player[] = [];
  let k = 0;
  teams.forEach((t) => {
    POS.forEach((position, j) => {
      players.push({
        id: `p-${t.id}-${j}`,
        team_id: t.id,
        name: `${FIRST[k % FIRST.length]} ${LAST[(k * 7) % LAST.length]}`,
        number: j === 0 ? 1 : j + 1 + ((k * 3) % 5),
        position,
      });
      k++;
    });
  });

  const T = (name: string) => teams.find((t) => t.name === name)!.id;
  const md: [string, string, number, number, string, string][] = [
    ['Liban', 'Brésil', 3, 1, 'Poule A', '21:00'],
    ['France', 'Algérie', 2, 0, 'Poule B', '21:20'],
    ['Brésil', 'Maroc', 2, 2, 'Poule A', '21:40'],
    ['Algérie', 'Argentine', 1, 1, 'Poule B', '22:00'],
    ['Maroc', 'Liban', 1, 2, 'Poule A', '22:20'],
    ['Argentine', 'France', 3, 2, 'Poule B', '22:40'],
    ['Liban', 'France', 2, 0, 'Demi-finale', '23:00'],
    ['Argentine', 'Maroc', 2, 1, 'Demi-finale', '23:15'],
    ['Liban', 'Argentine', 3, 2, 'Finale', '23:35'],
  ];
  const matches: Match[] = md.map(([h, a, hs, as, stage, time], i) => ({
    id: `m-${i}`,
    tournament_id: cdm.id,
    home_team_id: T(h),
    away_team_id: T(a),
    stage,
    kickoff: `2026-12-05T${time}:00+01:00`,
    home_score: hs,
    away_score: as,
    status: 'termine',
    motm_vote_open: false,
    motm_player_id: null,
  }));

  // Buteurs (déterministes)
  let seed = 7;
  const rnd = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  const goals: Goal[] = [];
  let g = 0;
  const scorersOf = (teamId: string) => {
    const ps = players.filter((p) => p.team_id === teamId && p.position !== 'Gardien');
    // les attaquants marquent plus
    return [...ps, ...ps.filter((p) => p.position === 'Attaquant'), ...ps.filter((p) => p.position === 'Attaquant')];
  };
  matches.forEach((m) => {
    const minutes: { team: string; min: number }[] = [];
    for (let i = 0; i < m.home_score; i++) minutes.push({ team: m.home_team_id, min: 1 + Math.floor(rnd() * 19) });
    for (let i = 0; i < m.away_score; i++) minutes.push({ team: m.away_team_id, min: 1 + Math.floor(rnd() * 19) });
    minutes.sort((a, b) => a.min - b.min);
    minutes.forEach(({ team, min }) => {
      const pool = scorersOf(team);
      const p = pool[Math.floor(rnd() * pool.length)];
      goals.push({ id: `g-${g++}`, match_id: m.id, player_id: p.id, team_id: team, minute: min });
    });
  });

  // Homme du match officiel = meilleur buteur du match
  matches.forEach((m) => {
    const count = new Map<string, number>();
    goals.filter((x) => x.match_id === m.id).forEach((x) => count.set(x.player_id, (count.get(x.player_id) ?? 0) + 1));
    const best = [...count.entries()].sort((a, b) => b[1] - a[1])[0];
    m.motm_player_id = best ? best[0] : null;
  });

  const finale = matches[matches.length - 1];
  const lib = T('Liban');
  const pick = (teamId: string, pos: Position) => players.find((p) => p.team_id === teamId && p.position === pos)!.id;
  const awards: Award[] = [
    { id: 'a-1', tournament_id: cdm.id, category: 'mvp_finale', player_id: finale.motm_player_id ?? pick(lib, 'Attaquant') },
    { id: 'a-2', tournament_id: cdm.id, category: 'meilleur_gardien', player_id: pick(lib, 'Gardien') },
    { id: 'a-3', tournament_id: cdm.id, category: 'meilleur_defenseur', player_id: pick(T('Argentine'), 'Défenseur') },
  ];

  const motm_votes: DemoDb['motm_votes'] = [];
  const finalists = players.filter((p) => p.team_id === finale.home_team_id || p.team_id === finale.away_team_id);
  for (let i = 0; i < 37; i++) {
    const fav = finalists.find((f) => f.id === finale.motm_player_id);
    const p = fav && rnd() < 0.45 ? fav : finalists[Math.floor(rnd() * finalists.length)];
    motm_votes.push({ id: `v-${i}`, match_id: finale.id, player_id: p.id, device_id: `seed-${i}` });
  }

  const articles: Article[] = [
    {
      id: 'art-3',
      title: 'Le président reste !',
      subtitle: 'Coup de théâtre à la FIFAC : après avoir déclaré le poste vacant, le président rempile.',
      body:
        "On le disait sur le départ, le fauteuil était déclaré vacant, les candidats commençaient à se positionner… Raté. Le président de la FIFAC reste en poste et promet une année historique.\n\nAu programme : la première Copa Karim pendant le Ramadan, la sélection de la communauté pour l'Euro 2027, et le lancement de l'application officielle que vous tenez entre les mains.\n\n« Le projet ne fait que commencer », aurait-il glissé en quittant la salle.",
      category: 'une',
      published_at: '2026-12-11T15:00:00+01:00',
    },
    {
      id: 'art-2',
      title: 'Copa Karim : rendez-vous le 20 février',
      subtitle: 'Un nouveau tournoi annuel, pendant le Ramadan, pour rassembler tout le monde.',
      body:
        "La FIFAC annonce la création de la Copa Karim, un tournoi organisé chaque année pendant le Ramadan, avec un thème spécial.\n\nLa première édition aura lieu le samedi 20 février 2027. Les inscriptions sont ouvertes directement dans l'appli, onglet Plus → Inscriptions.",
      category: 'communique',
      published_at: '2026-12-07T18:00:00+01:00',
    },
    {
      id: 'art-1',
      title: 'Monétisation Twitch : une grande première',
      subtitle: 'La chaîne de la FIFAC débloque la monétisation.',
      body:
        "C'est officiel depuis le 6 décembre : la chaîne Twitch de la FIFAC est monétisée. Une première dans l'histoire de la fédération.\n\nMerci à tous ceux qui suivent les lives. Rendez-vous au prochain direct.",
      category: 'communique',
      published_at: '2026-12-06T20:00:00+01:00',
    },
  ];

  return {
    tournaments: [copa, euro, cdm],
    teams,
    players,
    matches,
    goals,
    awards,
    articles,
    registrations: [],
    motm_votes,
    weekly_teams: [
      {
        id: 'w-3',
        date: '2026-12-10T21:00:00+01:00',
        title: 'Five du jeudi',
        location: 'Five Paris 18',
        players: [
          { name: 'Hadi K.', note: '3 arrêts décisifs' },
          { name: 'Walid S.', note: 'Impassable' },
          { name: 'Jad M.', note: null },
          { name: 'Rayane B.', note: 'Triplé' },
          { name: 'Selim T.', note: '2 passes D' },
        ],
        star_index: 3,
      },
      {
        id: 'w-2',
        date: '2026-12-03T21:00:00+01:00',
        title: 'Five du jeudi',
        location: 'Five Paris 18',
        players: [
          { name: 'Ilyes D.', note: null },
          { name: 'Omar R.', note: 'Tacle de la soirée' },
          { name: 'Nabil A.', note: null },
          { name: 'Ziad F.', note: 'Doublé' },
          { name: 'Kais H.', note: 'Lucarne' },
        ],
        star_index: 4,
      },
      {
        id: 'w-1',
        date: '2026-11-26T21:00:00+01:00',
        title: 'Five du jeudi',
        location: 'Five Paris 18',
        players: [
          { name: 'Hadi K.', note: null },
          { name: 'Bassel Z.', note: null },
          { name: 'Hamza N.', note: 'Sauvetage sur la ligne' },
          { name: 'Rayane B.', note: 'Doublé' },
          { name: 'Fares M.', note: null },
        ],
        star_index: 2,
      },
    ],
  };
}
