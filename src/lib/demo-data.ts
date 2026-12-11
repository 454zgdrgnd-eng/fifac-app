/**
 * Données FICTIVES utilisées tant que Supabase n'est pas branché.
 * Les noms des joueurs sont inventés.
 */
import type {
  AdminRow,
  Article,
  ArticleComment,
  ArticleLike,
  Award,
  CommentReport,
  Five,
  FivePayment,
  FiveSignup,
  TournamentReferee,
  Goal,
  Identity,
  Legacy,
  Match,
  Player,
  Position,
  Profile,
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
  profiles: Profile[];
  profile_identities: Identity[];
  profile_legacy: Legacy[];
  article_likes: ArticleLike[];
  article_comments: ArticleComment[];
  comment_reports: CommentReport[];
  tournament_referees: TournamentReferee[];
  admins: AdminRow[];
  fives: Five[];
  five_signups: FiveSignup[];
  five_payments: FivePayment[];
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

  // Comptes joueurs fictifs liés à certains joueurs
  const demoProfiles: [string, string, Position, string, string][] = [
    // id, pseudo, poste, prénom, nom
    ['prof-ali', 'AliGoal', 'Attaquant', 'Ali', 'Nassar'],
    ['prof-karim', 'K.Benz', 'Attaquant', 'Karim', 'Amrani'],
    ['prof-yassine', 'Le Mur', 'Gardien', 'Yassine', 'Haddad'],
    ['prof-moussa', 'Moussa10', 'Défenseur', 'Moussa', 'Nour'],
    ['prof-hadi', 'HadiStop', 'Gardien', 'Hadi', 'Kassem'],
    ['prof-rayane', 'RayRay', 'Attaquant', 'Rayane', 'Bazzi'],
  ];
  const profiles: Profile[] = demoProfiles.map(([id, pseudo, position]) => ({ id, pseudo, position }));
  const profile_identities: Identity[] = demoProfiles.map(([id, , , first_name, last_name]) => ({ id, first_name, last_name }));
  const linkByName: Record<string, string> = { 'Ali N.': 'prof-ali', 'Karim A.': 'prof-karim', 'Yassine H.': 'prof-yassine', 'Moussa N.': 'prof-moussa' };
  players.forEach((p) => {
    if (linkByName[p.name]) p.profile_id = linkByName[p.name];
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
      id: 'fsf-2',
      title: 'Le draft le plus chaud de la saison 🔥',
      subtitle: null,
      body: 'Les meilleurs moments du dernier live : le draft 8v8 qui a fait débat jusqu’à minuit.',
      category: 'fsf',
      published_at: '2026-12-10T23:30:00+01:00',
      link_url: 'https://www.twitch.tv/lafifac',
    },
    {
      id: 'fsf-1',
      title: 'Révélation des équipes de la Coupe du Monde',
      subtitle: null,
      body: 'Le moment où les 6 équipes ont été révélées en direct.',
      category: 'fsf',
      published_at: '2026-12-04T22:00:00+01:00',
      link_url: 'https://www.twitch.tv/lafifac',
    },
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
    profiles,
    profile_identities,
    article_likes: ['prof-karim', 'prof-yassine', 'prof-moussa', 'prof-hadi', 'prof-rayane']
      .map((u, i) => ({ id: `l-${i}`, article_id: 'art-3', user_id: u }))
      .concat([
        { id: 'l-9', article_id: 'art-2', user_id: 'prof-karim' },
        { id: 'l-10', article_id: 'fsf-2', user_id: 'prof-hadi' },
        { id: 'l-11', article_id: 'fsf-2', user_id: 'prof-rayane' },
        { id: 'l-12', article_id: 'fsf-2', user_id: 'prof-moussa' },
      ]),
    article_comments: [
      { id: 'c-1', article_id: 'art-3', user_id: 'prof-karim', body: 'Le boss ne lâche rien 🔥', created_at: '2026-12-11T15:12:00+01:00' },
      { id: 'c-2', article_id: 'art-3', user_id: 'prof-yassine', body: 'On savait qu’il allait rester 😂', created_at: '2026-12-11T15:20:00+01:00' },
      { id: 'c-4', article_id: 'fsf-2', user_id: 'prof-rayane', body: 'Le choix du 3e tour 😭😭', created_at: '2026-12-10T23:45:00+01:00' },
      { id: 'c-3', article_id: 'art-2', user_id: 'prof-hadi', body: 'Inscrit direct pour la Copa Karim !', created_at: '2026-12-07T19:02:00+01:00' },
    ],
    comment_reports: [],
    tournament_referees: [
      { id: 'r-1', tournament_id: 't-copa1', profile_id: 'prof-yassine' },
      { id: 'r-2', tournament_id: 't-cdm6', profile_id: 'prof-ali' },
    ],
    admins: [{ id: 'prof-ali' }],
    fives: [
      {
        id: 'f-1',
        date: '2026-12-17T21:00:00+01:00',
        location: 'Five Paris 18',
        capacity: 12,
        price: '8 €',
        notes: 'Chasubles fournies. Arrivez 10 min avant.',
        status: 'ouvert',
      },
    ],
    five_signups: ['prof-karim', 'prof-hadi', 'prof-rayane', 'prof-moussa', 'prof-yassine'].map((u, i) => ({
      id: `s-${i}`,
      five_id: 'f-1',
      user_id: u,
      created_at: `2026-12-11T1${i}:00:00+01:00`,
    })),
    five_payments: [
      { id: 's-0', paid: true },
      { id: 's-1', paid: true },
      { id: 's-3', paid: true },
    ],
    profile_legacy: [
      { id: 'prof-ali', titles: 3, awards: 3 },
      { id: 'prof-karim', titles: 2, awards: 1 },
      { id: 'prof-yassine', titles: 1, awards: 2 },
    ],
    weekly_teams: [
      {
        id: 'w-3',
        date: '2026-12-10T21:00:00+01:00',
        title: 'Five du jeudi',
        location: 'Five Paris 18',
        players: [
          { name: 'Hadi K.', note: '3 arrêts décisifs', profile_id: 'prof-hadi' },
          { name: 'Walid S.', note: 'Impassable' },
          { name: 'Jad M.', note: null },
          { name: 'Rayane B.', note: 'Triplé', profile_id: 'prof-rayane' },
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
          { name: 'Ali N.', note: 'Doublé', profile_id: 'prof-ali' },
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
          { name: 'Hadi K.', note: null, profile_id: 'prof-hadi' },
          { name: 'Bassel Z.', note: null },
          { name: 'Hamza N.', note: 'Sauvetage sur la ligne' },
          { name: 'Ali N.', note: 'Doublé', profile_id: 'prof-ali' },
          { name: 'Rayane B.', note: null, profile_id: 'prof-rayane' },
        ],
        star_index: 2,
      },
    ],
  };
}
