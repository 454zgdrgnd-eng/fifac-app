/**
 * Données FICTIVES utilisées tant que Supabase n'est pas branché.
 * Les noms des joueurs sont inventés.
 */
import type {
  AppError,
  Callup,
  CallupPlayer,
  President,
  Bet,
  BetEntry,
  AdminRow,
  Article,
  ArticleComment,
  ArticleLike,
  Award,
  CommentReport,
  Five,
  FivePayment,
  FiveSignup,
  FiveRating,
  ManagerBid,
  ManagerLeague,
  ManagerLineup,
  ManagerMember,
  ManagerSquad,
  Prediction,
  AppSettings,
  MatchPrivate,
  Member,
  MonthlyAward,
  PlayerCardData,
  CardType,
  SpecialCard,
  Photo,
  PhotoComment,
  PhotoLike,
  PhotoReport,
  PlayerStat,
  SeasonAward,
  TournamentReferee,
  Vote,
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
  FiveReferee,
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
  motm_votes: Vote[];
  weekly_teams: WeeklyTeam[];
  profiles: Profile[];
  profile_identities: Identity[];
  profile_phones: { id: string; phone: string }[];
  profile_legacy: Legacy[];
  article_likes: ArticleLike[];
  article_comments: ArticleComment[];
  comment_reports: CommentReport[];
  tournament_referees: TournamentReferee[];
  five_referees: FiveReferee[];
  notification_prefs: { id: string; muted: string[] }[];
  admins: AdminRow[];
  fives: Five[];
  five_signups: FiveSignup[];
  member_activity: { id: string; last_seen_at: string }[];
  supporters: { id: string }[];
  notifications: { id: string; user_id: string | null; title: string; body: string; url: string | null; created_at: string }[];
  treve: { id: string; active: boolean; starts_on: string | null; ends_on: string | null; message: string | null; updated_at: string }[];
  comment_reactions: {
    id: string;
    photo_comment_id: string | null;
    article_comment_id: string | null;
    user_id: string;
    emoji: string;
    created_at: string;
  }[];
  five_payments: FivePayment[];
  five_ratings: FiveRating[];
  predictions: Prediction[];
  manager_leagues: ManagerLeague[];
  manager_members: ManagerMember[];
  manager_bids: ManagerBid[];
  manager_squads: ManagerSquad[];
  manager_lineups: ManagerLineup[];
  season_awards: SeasonAward[];
  player_stats: PlayerStat[];
  match_private: MatchPrivate[];
  photos: Photo[];
  photo_likes: PhotoLike[];
  photo_comments: PhotoComment[];
  photo_reports: PhotoReport[];
  members: Member[];
  app_settings: AppSettings[];
  monthly_awards: MonthlyAward[];
  player_cards: PlayerCardData[];
  card_types: CardType[];
  special_cards: SpecialCard[];
  bets: Bet[];
  bet_entries: BetEntry[];
  app_errors: AppError[];
  president: President[];
  callups: Callup[];
  callup_reasons: { id: string; reason: string }[];
  archived_players: { id: string; archived_at: string }[];
  pay_settings: Record<string, unknown>[];
  payment_claims: Record<string, unknown>[];
  season_teams: import('./types').SeasonTeam[];
  card_reveals: import('./cards').CardReveal[];
  card_awards: import('./cards').CardAward[];
  card_seasons: import('./cards').CardSeason[];
  manager_tx: import('./types').ManagerTx[];
  manager_listings: import('./types').ManagerListing[];
  manager_card_bids: import('./types').ManagerCardBid[];
  manager_card_drops: import('./types').ManagerCardDrop[];
  manager_journees: { id: string; league_id: string; five_id: string; recorded_at: string }[];
  data_versions: { id: string; v: number }[];
  five_leagues: import('./ligue').FiveLeague[];
  five_league_matches: import('./ligue').LeagueMatch[];
  five_league_goals: import('./ligue').LeagueGoal[];
  callup_players: CallupPlayer[];
}

/** Types de cartes spéciales de départ (le président peut en créer d'autres). */
export const DEFAULT_CARD_TYPES: CardType[] = [
  { id: 'semaine', name: 'Équipe de la semaine', icon: 'people', color: '#111111', sort: 1 },
  { id: 'joueur_mois', name: 'Joueur du mois', icon: 'star', color: '#0B3A9E', sort: 2 },
  { id: 'gardien_mois', name: 'Gardien du mois', icon: 'hand-left', color: '#4A1D8F', sort: 3 },
  { id: 'mvp_finale', name: 'MVP de la finale', icon: 'trophy', color: '#8A1C1C', sort: 4 },
];

const FIRST = [
  'Yassine',
  'Karim',
  'Mehdi',
  'Sami',
  'Hadi',
  'Ali',
  'Omar',
  'Bilel',
  'Nassim',
  'Jad',
  'Rami',
  'Hassan',
  'Ilyes',
  'Walid',
  'Malik',
  'Adam',
  'Zakaria',
  'Hamza',
  'Ryad',
  'Anis',
  'Tarek',
  'Ziad',
  'Fares',
  'Imran',
  'Youssef',
  'Samir',
  'Nabil',
  'Amine',
  'Kais',
  'Moussa',
  'Lina',
  'Issa',
  'Rayane',
  'Hicham',
  'Sofiane',
  'Mounir',
  'Jamal',
  'Khalil',
  'Selim',
  'Wassim',
  'Bassel',
  'Farid',
];
const LAST = ['H.', 'B.', 'K.', 'M.', 'S.', 'D.', 'R.', 'A.', 'T.', 'Z.', 'F.', 'N.'];
const POS: Position[] = ['Gardien', 'Défenseur', 'Défenseur', 'Milieu', 'Milieu', 'Attaquant', 'Attaquant'];

/** Fil photos de démo (illustrations, pas de vraies photos). */
const DEMO_PHOTOS: Photo[] = [
  {
    id: 'ph-1',
    user_id: 'prof-karim',
    image_url: 'demo:photo1',
    caption: 'Five de jeudi soir sous les projecteurs 🔥',
    tournament_id: null,
    five_id: 'f-b',
    created_at: '2026-12-10T22:40:00+01:00',
  },
  {
    id: 'ph-2',
    user_id: 'prof-yassine',
    image_url: 'demo:photo2',
    caption: 'Échauffement avant la demi-finale',
    tournament_id: 't-cdm6',
    five_id: null,
    created_at: '2026-12-06T15:10:00+01:00',
  },
  {
    id: 'ph-3',
    user_id: 'prof-moussa',
    image_url: 'demo:photo3',
    caption: 'Le terrain avant le coup d’envoi',
    tournament_id: null,
    five_id: 'f-a',
    created_at: '2026-12-03T21:05:00+01:00',
  },
];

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
    price: '10 €',
    capacity: 36,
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
    selection: true,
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
  const linkByName: Record<string, string> = {
    'Ali N.': 'prof-ali',
    'Karim A.': 'prof-karim',
    'Yassine H.': 'prof-yassine',
    'Moussa N.': 'prof-moussa',
  };
  players.forEach((p, i) => {
    if (linkByName[p.name]) {
      p.profile_id = linkByName[p.name];
      return;
    }
    const id = `prof-p${i}`;
    p.profile_id = id;
    profiles.push({ id, pseudo: p.name, position: p.position });
    profile_identities.push({ id, first_name: p.name.split(' ')[0], last_name: p.name.split(' ')[1] ?? '' });
  });

  const T = (name: string) => teams.find((t) => t.name === name)!.id;
  const copaTeams: Team[] = [
    ['Al-Quds', '#F76B15'],
    ['Cèdres', '#30A46C'],
    ['Atlas', '#E5484D'],
    ['Beyrouth FC', '#3E63DD'],
  ].map(([name, color], i) => ({ id: `ct-${i}`, tournament_id: 't-copa1', name, group_name: 'Poule A', color }));
  const copaMatches: Match[] = [
    ['ct-0', 'ct-1', '21:00'],
    ['ct-2', 'ct-3', '21:20'],
    ['ct-0', 'ct-2', '21:40'],
  ].map(([h, a, time], i) => ({
    id: `cm-${i}`,
    tournament_id: 't-copa1',
    home_team_id: h,
    away_team_id: a,
    stage: 'Poule A',
    kickoff: `2027-02-20T${time}:00+01:00`,
    home_score: 0,
    away_score: 0,
    status: 'a_venir',
    motm_player_id: null,
  }));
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

  // Votes des organisateurs pour le MVP de la finale (3 organisateurs sur 4 ont voté)
  const motm_votes: DemoDb['motm_votes'] = ['orga-farhat', 'orga-nadir', 'orga-ahmad'].map((v, i) => ({
    id: `v-${i}`,
    match_id: finale.id,
    player_id: i < 2 ? (finale.motm_player_id ?? pick(lib, 'Attaquant')) : pick(lib, 'Gardien'),
    voter_id: v,
  }));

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
      body: "On le disait sur le départ, le fauteuil était déclaré vacant, les candidats commençaient à se positionner… Raté. Le président de la FIFAC reste en poste et promet une année historique.\n\nAu programme : la première Copa Karim pendant le Ramadan, la sélection de la communauté pour l'Euro 2027, et le lancement de l'application officielle que vous tenez entre les mains.\n\n« Le projet ne fait que commencer », aurait-il glissé en quittant la salle.",
      category: 'une',
      published_at: '2026-12-11T15:00:00+01:00',
    },
    {
      id: 'art-2',
      title: 'Copa Karim : rendez-vous le 20 février',
      subtitle: 'Un nouveau tournoi annuel, pendant le Ramadan, pour rassembler tout le monde.',
      body: "La FIFAC annonce la création de la Copa Karim, un tournoi organisé chaque année pendant le Ramadan, avec un thème spécial.\n\nLa première édition aura lieu le samedi 20 février 2027. Les inscriptions sont ouvertes directement dans l'appli, onglet Plus → Inscriptions.",
      category: 'communique',
      published_at: '2026-12-07T18:00:00+01:00',
    },
    {
      id: 'art-1',
      title: 'Monétisation Twitch : une grande première',
      subtitle: 'La chaîne de la FIFAC débloque la monétisation.',
      body: "C'est officiel depuis le 6 décembre : la chaîne Twitch de la FIFAC est monétisée. Une première dans l'histoire de la fédération.\n\nMerci à tous ceux qui suivent les lives. Rendez-vous au prochain direct.",
      category: 'communique',
      published_at: '2026-12-06T20:00:00+01:00',
    },
  ];

  /* ---------- Fives passés + notes ---------- */
  const pool = profiles.filter((p) => p.position !== 'Gardien');
  const keepers = profiles.filter((p) => p.position === 'Gardien');
  const pastFives = [
    { id: 'f-a', date: '2026-12-03T21:00:00+01:00' },
    { id: 'f-b', date: '2026-12-10T21:00:00+01:00' },
  ];
  const five_ratings: FiveRating[] = [];
  const pastSignups: { id: string; five_id: string; user_id: string; created_at: string }[] = [];
  pastFives.forEach((f, fi) => {
    const present = [...keepers, ...pool.filter((_, i) => (i + fi) % 5 !== 0)];
    present.forEach((p, i) => {
      pastSignups.push({ id: `ps-${fi}-${i}`, five_id: f.id, user_id: p.id, created_at: f.date });
      five_ratings.push({ id: `fr-${fi}-${i}`, five_id: f.id, user_id: p.id, rating: Math.round((4 + rnd() * 5) * 2) / 2 });
    });
  });

  /* ---------- FIFAC Manager : une ligue en cours, une au mercato ---------- */
  const managers: [string, string][] = [
    ['prof-ali', 'AliGoal FC'],
    ['prof-karim', 'Real Benz'],
    ['prof-yassine', 'Le Mur United'],
    ['prof-moussa', 'Moussa Galacticos'],
    ['prof-hadi', 'Hadi Stop City'],
    ['prof-rayane', 'RayRay Academy'],
  ];
  const manager_leagues: ManagerLeague[] = [
    {
      id: 'lg-1',
      name: 'Ligue des Légendes',
      code: 'LEG7K2',
      created_by: 'prof-ali',
      status: 'en_cours',
      budget: 500,
      max_managers: 10,
      started_at: '2026-12-01T12:00:00+01:00',
    },
    {
      id: 'lg-2',
      name: 'Ligue du Quartier',
      code: 'QRT4P9',
      created_by: 'prof-karim',
      status: 'mercato',
      budget: 500,
      max_managers: 8,
      started_at: null,
    },
  ];
  const manager_members: ManagerMember[] = [
    ...managers.map(([u, team], i) => ({ id: `mm-${i}`, league_id: 'lg-1', user_id: u, team_name: team })),
    { id: 'mm-q0', league_id: 'lg-2', user_id: 'prof-karim', team_name: 'Karim XI' },
    { id: 'mm-q1', league_id: 'lg-2', user_id: 'prof-ali', team_name: 'Les Aigles' },
    { id: 'mm-q2', league_id: 'lg-2', user_id: 'prof-hadi', team_name: 'Hadi FC' },
  ];
  const manager_squads: ManagerSquad[] = [];
  const manager_lineups: ManagerLineup[] = [];
  const outfield = pool.slice();
  managers.forEach(([u], mi) => {
    const gk = keepers[mi % keepers.length];
    const field = outfield.filter((_, i) => i % managers.length === mi).slice(0, 6);
    [gk, ...field].forEach((p, j) =>
      manager_squads.push({
        id: `sq-${mi}-${j}`,
        league_id: 'lg-1',
        user_id: u,
        player_id: p.id,
        price: j === 0 ? 20 + mi * 3 : 15 + ((mi * 7 + j * 11) % 60),
      }),
    );
    pastFives.forEach((f) => {
      const rated = (id: string) => five_ratings.some((r) => r.five_id === f.id && r.user_id === id);
      const pick = [...field.filter((p) => rated(p.id)), ...field.filter((p) => !rated(p.id))].slice(0, 4);
      manager_lineups.push({
        id: `lu-${mi}-${f.id}`,
        league_id: 'lg-1',
        user_id: u,
        five_id: f.id,
        players: [gk.id, ...pick.map((p) => p.id)],
      });
    });
  });
  const manager_bids: ManagerBid[] = [
    { id: 'b-1', league_id: 'lg-2', user_id: 'prof-ali', player_id: pool[0].id, amount: 60 },
    { id: 'b-2', league_id: 'lg-2', user_id: 'prof-ali', player_id: keepers[1].id, amount: 35 },
  ];

  /* ---------- Pronostics sur la Coupe du Monde ---------- */
  const predictions: Prediction[] = [];
  managers.forEach(([u], mi) =>
    matches.forEach((m, j) => {
      const exact = (mi + j) % 4 === 0;
      predictions.push({
        id: `pr-${mi}-${j}`,
        match_id: m.id,
        user_id: u,
        home: exact ? m.home_score : (m.home_score + mi + j) % 4,
        away: exact ? m.away_score : (m.away_score + mi) % 3,
      });
    }),
  );

  // Cartes FIFAC de démo : quelques cartes données par le Président (révélées il y a peu : enchères en cours), et deux à révéler
  const ago = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();
  const award = (i: number, kind: string, who: Profile, rating: number, revealed: number | null, period: string | null = null) => ({
    id: `ca-${i}`,
    kind: kind as import('./cards').CardKind,
    player_key: who.id,
    player_name: who.pseudo,
    period,
    rating,
    stats: null,
    photo_url: null,
    status: (revealed == null ? 'pending' : 'revealed') as 'pending' | 'revealed',
    ended_at: null,
    created_at: ago((revealed ?? 1) + 1),
    revealed_at: revealed == null ? null : ago(revealed),
  });
  const card_awards = [
    award(1, 'ballon_or', pool[0], 91, 30),
    award(2, 'coupe_du_monde', pool[1], 86, 5),
    award(3, 'motm', pool[2], 84, 2),
    award(4, 'icone', pool[3], 89, 50),
    award(5, 'goat', pool[0], 93, 60),
    award(6, 'soulier_or', pool[4], 88, null),
    award(7, 'potm', pool[5], 85, null, 'Décembre 2026'),
  ];

  const out: DemoDb = {
    season_awards: [],
    player_stats: [],
    match_private: [],
    photos: DEMO_PHOTOS,
    photo_likes: [
      { id: 'pl-1', photo_id: 'ph-1', user_id: 'prof-ali' },
      { id: 'pl-2', photo_id: 'ph-1', user_id: 'prof-moussa' },
      { id: 'pl-3', photo_id: 'ph-1', user_id: 'prof-hadi' },
      { id: 'pl-4', photo_id: 'ph-2', user_id: 'prof-karim' },
    ],
    photo_comments: [
      { id: 'pc-1', photo_id: 'ph-1', user_id: 'prof-ali', body: 'Quel match 👏', created_at: '2026-12-10T22:55:00+01:00' },
      { id: 'pc-2', photo_id: 'ph-1', user_id: 'prof-hadi', body: 'Revanche la semaine pro', created_at: '2026-12-10T23:02:00+01:00' },
    ],
    photo_reports: [],
    members: profiles.map((p) => ({ id: p.id, joined_at: '2026-12-01T00:00:00Z' })),
    app_settings: [{ id: '1', invite_code: 'FIFAC2027' }],
    player_cards: [],
    card_types: DEFAULT_CARD_TYPES,
    special_cards: [],
    bets: [],
    bet_entries: [],
    app_errors: [],
    president: [],
    callups: [],
    callup_reasons: [],
    archived_players: [],
    pay_settings: [],
    payment_claims: [],
    season_teams: [],
    card_reveals: [],
    card_awards,
    card_seasons: [{ id: 1, label: '2026-2027', started_at: '2026-12-15T00:00:00Z', ended_at: null }],
    manager_tx: [],
    manager_listings: [],
    manager_card_bids: [],
    manager_card_drops: [],
    manager_journees: [],
    data_versions: [],
    five_leagues: [],
    five_league_matches: [],
    five_league_goals: [],
    callup_players: [],
    monthly_awards: [
      {
        id: 'mo-1',
        month: '2026-11',
        category: 'joueur',
        name: 'Rayane B.',
        profile_id: 'prof-rayane',
        note: '3 fois dans l’équipe de la semaine, 7 buts',
        quote: 'Le mois prochain, je fais encore mieux.',
        photo_url: null,
      },
      {
        id: 'mo-2',
        month: '2026-11',
        category: 'gardien',
        name: 'Hadi K.',
        profile_id: 'prof-hadi',
        note: '2 clean sheets',
        quote: 'Personne ne passe.',
        photo_url: null,
      },
    ],
    five_ratings,
    predictions,
    manager_leagues,
    manager_members,
    manager_bids,
    manager_squads,
    manager_lineups,
    tournaments: [copa, euro, cdm],
    teams: [...teams, ...copaTeams],
    players,
    matches: [...matches, ...copaMatches],
    goals,
    awards,
    articles,
    registrations: [
      {
        id: 'reg-1',
        tournament_id: 't-copa1',
        full_name: 'Karim Amrani',
        phone: '06 11 22 33 44',
        position: 'Attaquant',
        message: null,
        created_at: '2026-12-08T10:00:00+01:00',
        paid: true,
      },
      {
        id: 'reg-2',
        tournament_id: 't-copa1',
        full_name: 'Hadi Kassem',
        phone: '06 55 66 77 88',
        position: 'Gardien',
        message: 'Dispo toute la soirée',
        created_at: '2026-12-09T18:30:00+01:00',
        paid: false,
      },
    ],
    motm_votes,
    profiles,
    profile_identities,
    profile_phones: [],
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
      {
        id: 'c-2',
        article_id: 'art-3',
        user_id: 'prof-yassine',
        body: 'On savait qu’il allait rester 😂',
        created_at: '2026-12-11T15:20:00+01:00',
      },
      { id: 'c-4', article_id: 'fsf-2', user_id: 'prof-rayane', body: 'Le choix du 3e tour 😭😭', created_at: '2026-12-10T23:45:00+01:00' },
      {
        id: 'c-3',
        article_id: 'art-2',
        user_id: 'prof-hadi',
        body: 'Inscrit direct pour la Copa Karim !',
        created_at: '2026-12-07T19:02:00+01:00',
      },
    ],
    comment_reports: [],
    tournament_referees: [
      { id: 'r-1', tournament_id: 't-copa1', profile_id: 'prof-yassine' },
      { id: 'r-2', tournament_id: 't-cdm6', profile_id: 'prof-ali' },
    ],
    five_referees: [{ id: 'fr-1', five_id: 'f-3jan', profile_id: 'prof-ali' }],
    notification_prefs: [],
    admins: [{ id: 'prof-ali' }],
    fives: [
      ...pastFives.map((f) => ({ ...f, location: 'Five Paris 18', capacity: 40, price: '8 €', notes: null, status: 'ferme' as const })),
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
    member_activity: [],
    supporters: [],
    treve: [{ id: '1', active: false, starts_on: null, ends_on: null, message: null, updated_at: '2026-12-31T00:00:00Z' }],
    comment_reactions: [],
    notifications: [
      {
        id: 'n-1',
        user_id: null,
        title: '⚽ Five officiel dimanche',
        body: '18 joueurs, ça va être chaud 🔥',
        url: '/five/f-3jan',
        created_at: '2026-12-30T18:00:00+01:00',
      },
      {
        id: 'n-2',
        user_id: 'prof-ali',
        title: '❤️ Ta photo cartonne',
        body: '5 personnes ont aimé ta photo',
        url: '/photo/ph-1',
        created_at: '2026-12-30T12:30:00+01:00',
      },
      {
        id: 'n-3',
        user_id: null,
        title: '📰 Nouvelle une du Journal',
        body: 'Pas de Noël pour coach Imad',
        url: '/journal',
        created_at: '2026-12-28T09:00:00+01:00',
      },
      {
        id: 'n-4',
        user_id: null,
        title: '🔴 Foot Sans Filtre est en live !',
        body: 'Ramène-toi, ça commence sur Twitch 🎙️',
        url: null,
        created_at: '2026-12-27T21:00:00+01:00',
      },
    ],
    five_signups: [
      ...pastSignups,
      ...['prof-karim', 'prof-hadi', 'prof-rayane', 'prof-moussa', 'prof-yassine'].map((u, i) => ({
        id: `s-${i}`,
        five_id: 'f-1',
        user_id: u,
        created_at: `2026-12-11T1${i}:00:00+01:00`,
      })),
    ],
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
          { name: 'Ali N.', note: 'Entré, a marqué', profile_id: 'prof-ali' },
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
          { name: 'Hadi K.', note: null, profile_id: 'prof-hadi' },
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
  // « Cette semaine dans la FIFAC » : quelques moments forts récents (dates relatives à aujourd'hui)
  const day = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();
  out.photos.unshift({
    ...out.photos[0],
    id: 'ph-semaine',
    image_url: 'demo:photo4',
    caption: 'Victoire au buzzer 🔥',
    five_id: null,
    created_at: day(1),
  });
  out.profiles
    .slice(0, 12)
    .forEach((p, i) => out.photo_likes.push({ id: `lk-semaine-${i}`, photo_id: 'ph-semaine', user_id: p.id, created_at: day(0) }));
  const fiveW = { ...out.fives[0], id: 'f-semaine', date: day(3), status: 'ferme' as const, kind: 'officiel' as const };
  out.fives.push(fiveW);
  out.five_ratings.push({ ...out.five_ratings[0], id: 'r-semaine-1', five_id: fiveW.id, user_id: 'prof-hadi', rating: 9 });
  out.five_ratings.push({ ...out.five_ratings[0], id: 'r-semaine-2', five_id: fiveW.id, user_id: 'prof-ali', rating: 7 });
  out.profiles.push({ ...out.profiles[out.profiles.length - 1], id: 'prof-nouveau-1', pseudo: 'Sofiane', created_at: day(1) } as Profile);
  const yassine = out.profiles.find((p) => p.id === 'prof-yassine');
  if (yassine)
    yassine.birthday = `${String(new Date(Date.now() + 2 * 86_400_000).getDate()).padStart(2, '0')}-${String(new Date(Date.now() + 2 * 86_400_000).getMonth() + 1).padStart(2, '0')}`;
  out.articles.push({
    ...out.articles[0],
    id: 'art-semaine',
    category: 'communique',
    title: 'Copa Karim : le tirage des poules est tombé',
    published_at: day(30),
  } as Article);
  seedLigue(out, fiveW.id, day);
  return out;
}

/** Ligue FIFAC (démo) : une soirée terminée il y a 3 jours, et une soirée en direct ce soir. */
function seedLigue(out: DemoDb, pastFiveId: string, day: (n: number) => string) {
  const colors = [
    { name: 'Jaunes', color: '#F5C542' },
    { name: 'Bleus', color: '#3E8BFF' },
    { name: 'Rouges', color: '#E5484D' },
  ];
  const ident = (id: string) => out.profile_identities.find((x) => x.id === id);
  const label = (id: string) => {
    const i = ident(id);
    return i
      ? `${i.first_name} ${i.last_name ? i.last_name[0] + '.' : ''}`.trim()
      : (out.profiles.find((p) => p.id === id)?.pseudo ?? 'Joueur');
  };
  const field = out.profiles.filter((p) => p.position !== 'Gardien' && p.id !== 'prof-nouveau-1').map((p) => p.id);
  const gk = out.profiles.filter((p) => p.position === 'Gardien').map((p) => p.id);
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  const make = (fiveId: string, date: string, offset: number, live: boolean) => {
    const keepers = [gk[0], gk[1], live ? gk[2] : gk[2]].filter(Boolean).slice(0, 3);
    const players = field.slice(offset, offset + 18 - keepers.length);
    const all = [...keepers, ...players];
    all.forEach((u, i) => out.five_signups.push({ id: `ls-${fiveId}-${i}`, five_id: fiveId, user_id: u, created_at: date } as FiveSignup));
    const teams = colors.map((c, t) => ({
      ...c,
      players: [] as { s: string; u: string | null; n: string }[],
      keeper: t < 2 || !live ? (keepers[t] ? `ls-${fiveId}-${t}` : null) : null,
    }));
    all.forEach((u, i) =>
      teams[i < keepers.length ? i : (i - keepers.length) % 3].players.push({ s: `ls-${fiveId}-${i}`, u, n: label(u) }),
    );
    // Ce soir, les Rouges jouent sans gardien fixe
    if (live) teams[2].keeper = null;
    const order: [number, number][] = [
      [1, 2],
      [0, 2],
      [0, 1],
      [2, 1],
      [2, 0],
      [1, 0],
    ];
    const done = live ? 3 : 6;
    order.forEach(([h, a], n) => {
      const id = `${fiveId}:${n + 1}`;
      const status = n < done ? 'fini' : live && n === done ? 'en_cours' : 'a_venir';
      out.five_league_matches.push({
        id,
        five_id: fiveId,
        n: n + 1,
        slot: n,
        field: 1,
        home: h,
        away: a,
        status,
        started_at: status === 'a_venir' ? null : new Date(Date.now() - (live ? (done - n) * 13 + 4 : 3 * 1440) * 60_000).toISOString(),
        home_keeper: teams[h].keeper,
        away_keeper: teams[a].keeper,
      });
      if (status === 'a_venir') return;
      const goalsFor = (t: number) => (status === 'en_cours' ? (t === h ? 1 : 0) : Math.floor(rand() * 4));
      [h, a].forEach((t) => {
        const n2 = goalsFor(t);
        for (let g = 0; g < n2; g++) {
          const shooters = teams[t].players.filter((p) => p.s !== teams[t].keeper);
          const sc = shooters[Math.floor(rand() * Math.min(4, shooters.length))];
          out.five_league_goals.push({
            id: `lg-${id}-${t}-${g}`,
            five_id: fiveId,
            match_id: id,
            team: t,
            scorer: sc.s,
            user_id: sc.u,
            created_at: new Date(Date.now() - (6 - n) * 600_000 + g * 1000).toISOString(),
          });
        }
      });
    });
    out.five_leagues.push({
      id: fiveId,
      teams,
      fields: 1,
      minutes: 12,
      cycles: 2,
      status: live ? 'direct' : 'fini',
      started_at: date,
    });
  };

  make(pastFiveId, day(3), 0, false);
  const tonight = new Date(Date.now() - 50 * 60_000).toISOString();
  out.fives.push({
    id: 'f-ligue',
    date: tonight,
    location: 'Five Paris 18',
    capacity: 24,
    price: '8 €',
    notes: null,
    status: 'ferme',
    kind: 'officiel',
  });
  make('f-ligue', tonight, 3, true);
  // Le premier five officiel : 18 inscrits, équipes pas encore faites
  out.fives.push({
    id: 'f-3jan',
    date: '2027-01-03T20:00:00+01:00',
    location: 'Five Paris 18',
    capacity: 24,
    price: '8 €',
    notes: null,
    status: 'ouvert',
    kind: 'officiel',
  });
  [...gk.slice(0, 2), ...field.slice(6, 22)].forEach((u, i) =>
    out.five_signups.push({ id: `j3-${i}`, five_id: 'f-3jan', user_id: u, created_at: `2026-12-2${i % 9}T10:00:00+01:00` } as FiveSignup),
  );
}
