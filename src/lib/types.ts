export type TournamentStatus = 'a_venir' | 'en_cours' | 'termine';
export type MatchStatus = 'a_venir' | 'en_direct' | 'termine';
export type Position = 'Gardien' | 'Défenseur' | 'Milieu' | 'Attaquant';
export type AwardCategory = 'soulier_or' | 'mvp_finale' | 'meilleur_gardien' | 'meilleur_defenseur' | 'meilleur_passeur' | 'meilleur_coach';
export type ArticleCategory = 'une' | 'communique' | 'satire' | 'fsf';

export interface Tournament {
  id: string;
  name: string;
  edition: string | null;
  date: string | null; // ISO
  location: string | null;
  referees: string | null;
  description: string | null;
  status: TournamentStatus;
  registrations_open: boolean;
  price?: string | null; // prix de l'inscription, ex. « 10 € »
  winner_team_id?: string | null; // vainqueur (si les matchs ne sont pas saisis)
  /** Compétition inventée pour tester (mode arbitre…) : jamais comptée dans les stats, classements et palmarès. */
  test?: boolean | null;
  /** Archivée par le président (tout est réglé) : sort des inscriptions, reste dans l'historique. */
  archived_at?: string | null;
  /** Sélection FIFAC (Euro 2027…) : compétition contre d'autres communautés, avec des convocations. */
  selection?: boolean | null;
  /** Poules tirées au sort par l'appli : la phase finale se crée toute seule. */
  drawn_at?: string | null;
  /** Format : poules (tirage, par défaut) ou journées (une poule, plusieurs journées, puis tableau final). */
  format?: 'poules' | 'journees' | null;
  /** Journées : tableau final lancé par le Président. */
  final_at?: string | null;
  /** Places max (vide = illimité). Au-delà, les inscrits passent en liste d'attente. */
  capacity?: number | null;
}

export interface Team {
  id: string;
  tournament_id: string;
  name: string;
  group_name: string | null;
  color: string | null;
}

export interface Player {
  id: string;
  team_id: string;
  profile_id?: string | null; // compte joueur lié
  name: string;
  number: number | null;
  position: Position | null;
}

export interface Match {
  id: string;
  tournament_id: string;
  home_team_id: string;
  away_team_id: string;
  stage: string; // "Poule A", "Demi-finale", "Finale"...
  kickoff: string | null; // ISO
  home_score: number;
  away_score: number;
  status: MatchStatus;
  motm_player_id: string | null; // homme du match officiel
  penalties?: string | null; // ex. « 3–1 aux tirs au but »
  /** Ordre du match (poules tirées au sort : pas d'horaire). */
  seq?: number | null;
  /** Phase finale automatique : nombre d'équipes du tour (8, 4, 2) et place dans le tableau. */
  ko_round?: number | null;
  slot?: number | null;
  /** Chrono de l'arbitre : durée du match, départ (en cours) et temps déjà joué (pauses). */
  duration_min?: number | null;
  clock_started_at?: string | null;
  clock_elapsed_ms?: number | null;
  /** Match en deux mi-temps (8v8) : 1 ou 2 ; vide = d'une traite. */
  half?: number | null;
  /** Buts contre son camp (ne comptent pas pour le buteur) : équipe qui en profite. */
  own_goals?: { player_id: string; team_id: string; minute: number | null }[] | null;
  /** Cartons : J jaune, R rouge. */
  cards?: { player_id: string; color: 'J' | 'R'; minute: number | null }[] | null;
}

export interface Goal {
  id: string;
  match_id: string;
  player_id: string;
  team_id: string;
  minute: number | null;
}

export interface Award {
  id: string;
  tournament_id: string;
  category: AwardCategory;
  player_id: string;
}

export interface Article {
  id: string;
  title: string;
  subtitle: string | null;
  body: string;
  category: ArticleCategory;
  published_at: string;
  video_url?: string | null; // vidéo envoyée (Foot Sans Filtre)
  video_ratio?: number | null; // largeur / hauteur de la vidéo (0,56 pour une vidéo verticale de téléphone)
  poster_url?: string | null; // image d'aperçu de la vidéo
  link_url?: string | null; // ou lien (clip Twitch, YouTube…)
  pages?: string[] | null; // pages de la une, en images (sinon intégrées à l'appli)
  pdf_url?: string | null; // la une en PDF (importée par le président)
}

export interface Registration {
  id: string;
  tournament_id: string;
  full_name: string;
  phone: string | null;
  position: Position | null;
  message: string | null;
  created_at: string;
  paid?: boolean; // coché par les admins
  /** Compte qui a fait l'inscription (une seule par compte et par tournoi). */
  user_id?: string | null;
  /** Ajoutée à la main par le président. */
  manual?: boolean | null;
}

export interface WeeklyPlayer {
  name: string;
  profile_id?: string | null;
  note?: string | null; // ex. « Doublé », « Arrêts décisifs »
  photo_url?: string | null; // photo ajoutée par l'admin (sinon : photo de profil)
  /** Carte spéciale « Équipe de la semaine » donnée par le président pour cette semaine. */
  totw?: { rating: number; color: string } | null;
}

/** Équipe de la semaine d'un five : 5 joueurs dans l'ordre des postes FIVE_SLOTS, + 1 remplaçant (facultatif). */
export interface WeeklyTeam {
  id: string;
  date: string; // ISO
  title: string | null; // ex. « Five du jeudi »
  location: string | null;
  players: WeeklyPlayer[];
  star_index: number | null; // homme du five
}

export const FIVE_SLOTS = [
  { short: 'GB', label: 'Gardien' },
  { short: 'DEF', label: 'Défenseur gauche' },
  { short: 'DEF', label: 'Défenseur droit' },
  { short: 'ATT', label: 'Attaquant gauche' },
  { short: 'ATT', label: 'Attaquant droit' },
  { short: 'REMP', label: 'Remplaçant' },
] as const;

/** Place du remplaçant dans l'équipe de la semaine. */
export const SUB_INDEX = 5;

/** Joueur du mois / gardien du mois (choisis par les organisateurs). */
export interface MonthlyAward {
  id: string;
  month: string; // AAAA-MM
  category: 'joueur' | 'gardien';
  name: string;
  profile_id: string | null;
  note: string | null;
  /** Sa phrase, affichée entre guillemets à l'accueil. */
  quote?: string | null;
  photo_url: string | null; // photo ajoutée par l'admin (sinon : photo de profil)
}

/** Vote d'un organisateur pour le MVP de la finale. */
export interface Vote {
  id: string;
  match_id: string;
  player_id: string;
  voter_id: string;
}

export const AWARD_LABELS: Record<AwardCategory, string> = {
  soulier_or: "Soulier d'or",
  mvp_finale: 'MVP de la finale',
  meilleur_gardien: 'Meilleur gardien',
  meilleur_defenseur: 'Meilleur défenseur',
  meilleur_passeur: 'Meilleur passeur',
  meilleur_coach: 'Meilleur coach',
};

export const CATEGORY_LABELS: Record<ArticleCategory, string> = {
  une: 'La Une',
  communique: 'Communiqué officiel',
  satire: 'Satire',
  fsf: 'Foot Sans Filtre',
};

export const POSITIONS: Position[] = ['Gardien', 'Défenseur', 'Milieu', 'Attaquant'];

/** Profil public d'un joueur (pseudo). */
export interface Profile {
  id: string; // = id du compte
  pseudo: string;
  position: Position | null;
  avatar_url?: string | null; // photo de profil
  birthday?: string | null; // « JJ-MM » (sans l'année)
  /** Nom du joueur dans l'historique (forme normalisée) : relie le compte à son palmarès d'avant l'appli. */
  player_key?: string | null;
  /** Date d'acceptation des règles de la communauté (obligatoire pour publier). */
  rules_accepted_at?: string | null;
}

/** Type de carte spéciale (Équipe de la semaine, Joueur du mois… ou créé par le président). */
export interface CardType {
  id: string;
  name: string;
  icon: string; // nom d'icône Ionicons
  color: string; // couleur de fond de la carte
  sort: number;
}

/** Carte spéciale donnée par le président à un joueur. */
export interface SpecialCard {
  id: string;
  type_id: string;
  player_key: string; // id du compte, ou « n:nom-normalisé »
  player_name: string; // nom affiché au moment où la carte est donnée
  period: string; // ex. « Semaine du 10 déc. », « Novembre 2026 », « CDM 6 »
  rating: number; // note choisie par le président
  photo_url?: string | null; // photo propre à cette carte (sinon : photo de la carte ordinaire)
  created_at: string;
}

/**
 * Carte ordinaire d'un joueur, réglée par le président seul : photo, note et stats (façon FUT).
 * id = id du compte, ou « n:nom-normalisé » pour un joueur sans compte.
 */
export interface PlayerCardData {
  id: string;
  url?: string | null;
  rating?: number | null; // note choisie (sinon : note calculée)
  name?: string | null; // prénom et nom affichés sur la carte (choisis par le président)
  stats?: number[] | null; // 6 stats : VIT TIR PAS DRI DÉF PHY (gardien : PLO MAI DÉG RÉF VIT PLA ; arbitre : DÉC AUT JAU ROU PHY ACH)
  position?: Position | null; // poste choisi par le président (sinon celui du profil)
  crop?: { scale: number; dx: number; dy: number } | null; // recadrage de la photo
}

/** Identité réelle : visible uniquement par le joueur lui-même et les admins. */
export interface Identity {
  id: string;
  first_name: string;
  last_name: string;
}

/** Palmarès d'avant l'appli, saisi par les admins. */
export interface Legacy {
  id: string; // = id du profil
  titles: number;
  awards: number;
}

export interface ArticleLike {
  id: string;
  article_id: string;
  user_id: string;
  created_at?: string;
}

export interface ArticleComment {
  id: string;
  article_id: string;
  user_id: string;
  body: string;
  created_at: string;
}

export interface CommentReport {
  id: string;
  comment_id: string;
  reporter_id: string;
  created_at: string;
}

export interface TournamentReferee {
  id: string;
  tournament_id: string;
  profile_id: string;
}

/** Arbitre d'un five officiel : il tient la soirée de FIFAC League de ce five. */
export interface FiveReferee {
  id: string;
  five_id: string;
  profile_id: string;
}

export interface AdminRow {
  id: string; // = id du compte
}

export interface Five {
  id: string;
  date: string;
  location: string | null;
  capacity: number;
  price: string | null; // ex. « 8 € »
  notes: string | null;
  status: 'ouvert' | 'ferme';
  /** Archivé par le président (tout est réglé) : sort des inscriptions, reste dans l'historique. */
  archived_at?: string | null;
  /** Officiel (noté, compte pour la saison) ou entraînement. */
  kind?: 'officiel' | 'entrainement' | null;
}

export interface FiveSignup {
  id: string;
  five_id: string;
  user_id: string | null;
  /** Inscrit ajouté à la main par le président (sans compte). */
  guest_name?: string | null;
  created_at: string;
}

export interface FivePayment {
  id: string; // = id de l'inscription
  paid: boolean;
}

/** Note /10 donnée par les organisateurs après un five. */
export interface FiveRating {
  id: string;
  five_id: string;
  user_id: string;
  rating: number;
}

/** Pronostic d'un joueur sur un match. */
export interface Prediction {
  id: string;
  match_id: string;
  user_id: string;
  home: number;
  away: number;
}

/** Pari créé par le président (Pronos FIFAC) : équipe de la semaine, joueur du mois, Ballon d'Or, vainqueur d'un tournoi… */
export type BetKind = 'players' | 'team' | 'choice';
export type BetCategory =
  // Fives
  | 'totw'
  // Saison
  | 'potm'
  | 'gotm'
  | 'ballon'
  | 'soulier'
  | 'yashin'
  // Compétition
  | 'winner'
  | 'finalists'
  | 'semis'
  | 'best_attack'
  | 'top_scorer'
  | 'first_goal'
  | 'mvp_final'
  | 'best_keeper'
  | 'best_defender'
  | 'first_yellow'
  | 'first_red'
  | 'any_red'
  | 'shootout'
  | 'total_goals'
  | 'selection'
  | 'award'
  | 'other';
export interface Bet {
  id: string;
  category: BetCategory;
  kind: BetKind;
  title: string;
  /** Nombre de choix à faire (5 pour l'équipe de la semaine, 1 pour le Ballon d'Or…). */
  pick_count: number;
  /** Points gagnés par bon choix (par défaut). */
  points: number;
  /** Points propres à certains joueurs / équipes / réponses, fixés par le président (comme une cote). */
  odds?: Record<string, number> | null;
  /** Choix possibles (équipes, réponses) ; null pour les joueurs (tous les joueurs FIFAC). */
  options: string[] | null;
  closes_at: string | null; // ISO : plus de paris après
  status: 'ouvert' | 'regle';
  answer: string[] | null; // bonne(s) réponse(s), fixée(s) par le président
  tournament_id: string | null;
  /** Five concerné (équipe de la semaine) : seuls ses inscrits sont proposés. */
  five_id?: string | null;
  created_at: string;
}
/** Le pari d'un membre : définitif une fois validé. */
export interface BetEntry {
  id: string;
  bet_id: string;
  user_id: string;
  picks: string[];
  /** Points de chaque choix au moment de valider (ils ne bougent plus ensuite). */
  pick_points?: number[] | null;
  created_at: string;
}

export type LeagueStatus = 'mercato' | 'en_cours' | 'termine';

export interface ManagerLeague {
  id: string;
  name: string;
  code: string; // code d'invitation
  created_by: string;
  status: LeagueStatus;
  budget: number;
  max_managers: number;
  started_at: string | null;
  /** Mercato ouvert par le créateur jusqu'à cette date (sinon : 7 jours après la phase aller). */
  transfer_until?: string | null;
}

export interface ManagerMember {
  id: string;
  league_id: string;
  user_id: string;
  team_name: string;
}

export interface ManagerBid {
  id: string;
  league_id: string;
  user_id: string;
  player_id: string; // profil du joueur
  amount: number;
}

export interface ManagerSquad {
  id: string;
  league_id: string;
  user_id: string;
  player_id: string;
  price: number;
  /** Version de la carte : 'base' (or) ou l'identifiant de la carte spéciale. */
  card_id?: string | null;
}

/** Mouvement de pièces (achat, vente) ; les gains des duels se calculent à partir des résultats. */
export interface ManagerTx {
  id: string;
  league_id: string;
  user_id: string;
  amount: number;
  reason: string;
  created_at: string;
}

/** Carte mise en vente au mercato, à prix fixe. */
export interface ManagerListing {
  id: string;
  league_id: string;
  squad_id: string;
  seller: string;
  price: number;
  created_at: string;
}

/** Offre secrète sur une carte aux enchères (nouvelle carte révélée, ou joueur libre au mercato). */
export interface ManagerCardBid {
  id: string;
  league_id: string;
  user_id: string;
  player_id: string;
  card_id: string;
  ends_at: string;
  amount: number;
  created_at: string;
}

/** Enchère terminée. */
export interface ManagerCardDrop {
  id?: string;
  league_id: string;
  player_id: string;
  card_id: string;
  ends_at: string;
  winner: string | null;
  amount: number | null;
  settled_at: string;
}

/** Compo d'un manager pour un five : [gardien, déf, déf, att, att]. */
export interface ManagerLineup {
  id: string;
  league_id: string;
  user_id: string;
  five_id: string;
  players: string[];
}

/** Récompense de fin de saison (Ballon d'Or, Soulier d'or de la saison…). */
/** Team of the Year : 6 joueurs choisis par le Président en fin de saison. */
export interface SeasonTeam {
  id: string;
  season: string; // « 2026-27 »
  players: WeeklyPlayer[];
  created_at: string;
}

export interface SeasonAward {
  id: string;
  season: string; // ex. « 2025 »
  title: string; // « Ballon d'Or », « Soulier d'or de la saison »…
  rank: number | null; // 1, 2, 3 pour le podium du Ballon d'Or
  player_name: string;
  profile_id?: string | null;
}

/** Stats individuelles saisies par tournoi (quand les buteurs match par match ne sont pas saisis). */
export interface PlayerStat {
  id: string;
  tournament_id: string;
  player_id: string;
  goals: number;
  defender_motm: number; // défenseur du match
  keeper_motm: number; // gardien du match
  keeper_clean_sheets: number; // clean sheets en tant que gardien
}

/** Désignations privées d'un match (jamais affichées) : défenseur et gardien du match. */
export interface MatchPrivate {
  id: string; // = id du match
  defender_id: string | null;
  keeper_id: string | null;
}

/** Fil photos */
/** Convocation d'une sélection (Euro 2027…) : n°1, n°2… jusqu'à la liste finale. */
export interface Callup {
  id: string;
  tournament_id: string;
  number: number;
  final: boolean;
  event_date: string | null; // rassemblement / match
  location: string | null;
  message: string | null;
  published_at: string;
  /** Adversaire du match (« Sélection de Lyon »). */
  opponent?: string | null;
  our_score?: number | null;
  their_score?: number | null;
  /** Résultat publié par le Président : la convocation n'est plus à la une. */
  result_at?: string | null;
  /** Buteurs du match (parmi les convoqués). */
  scorers?: CallupScorer[] | null;
  /** Homme du match. */
  motm_name?: string | null;
  motm_profile_id?: string | null;
  /** Match lancé par le Président : score en direct sur l'Accueil. */
  live_at?: string | null;
  /** Nos cartons pendant le match. */
  cards?: CallupCard[] | null;
}

export interface CallupCard {
  name: string;
  profile_id: string | null;
  color: 'jaune' | 'rouge';
}

export interface CallupScorer {
  name: string;
  profile_id: string | null;
  goals: number;
}

export interface CallupPlayer {
  id: string;
  callup_id: string;
  name: string; // prénom et nom
  profile_id: string | null; // compte lié (sinon joueur du palmarès)
  role: 'liste' | 'equipe_b' | 'reserviste'; // liste = équipe A (ou convoqués s'il n'y a qu'une équipe)
  position: number; // ordre d'affichage
  /** Réponse du joueur (définitive) : oui = ✅, non = ❌, vide = ⏳ pas encore répondu. */
  response?: 'oui' | 'non' | null;
  responded_at?: string | null;
}

/** Président de la FIFAC : son pseudo est en or partout dans l'appli. */
export interface President {
  id: string;
  profile_id: string | null;
}

/** Rapport d'erreur de l'appli (lu par le président pour corriger les bugs). */
export interface AppError {
  id: string;
  user_id: string | null;
  message: string;
  stack: string | null;
  screen: string | null;
  platform: string | null;
  app_version: string | null;
  fatal: boolean;
  created_at: string;
}

export interface Photo {
  id: string;
  user_id: string;
  image_url: string; // photo, ou vidéo si media_type = 'video'
  media_type?: 'image' | 'video' | null;
  video_ratio?: number | null; // largeur / hauteur de la vidéo
  poster_url?: string | null; // image d'aperçu de la vidéo
  caption: string | null;
  tournament_id: string | null;
  five_id: string | null;
  created_at: string;
}
export interface PhotoLike {
  id: string;
  photo_id: string;
  user_id: string;
  created_at?: string;
}
export interface PhotoComment {
  id: string;
  photo_id: string;
  user_id: string;
  body: string;
  created_at: string;
}
export interface PhotoReport {
  id: string;
  photo_id: string;
  reporter_id: string;
}

/** Accès membre (code d'invitation validé) */
export interface Member {
  id: string;
  joined_at: string;
}
export interface AppSettings {
  id: string;
  invite_code: string;
}
