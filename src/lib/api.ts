import { DEMO_MODE } from '@/config';

import { backend, FriendlyError } from './backend';
import { normName } from './names';
import { getNameResolver, withNames, type NameResolver } from './official-names';
import { avatarMap, getMonthlyAwards, withAvatars, withTotw } from './player-photo';
import type {
  Article,
  Award,
  Goal,
  Identity,
  Match,
  MonthlyAward,
  Player,
  Profile,
  Registration,
  SeasonAward,
  Team,
  Tournament,
  TournamentReferee,
  Vote,
  WeeklyTeam,
  FiveReferee,
} from './types';
import { unarchiveNames } from './archive';

/* ---------- Lecture ---------- */

export const getTournaments = () => backend.list<Tournament>('tournaments', { order: { column: 'date', ascending: false } });

export const getTournament = (id: string) => backend.get<Tournament>('tournaments', id);

export interface TournamentBundle {
  tournament: Tournament;
  teams: Team[];
  players: Player[];
  matches: Match[];
  goals: Goal[];
  awards: Award[];
}

/** Ordre des matchs : l'heure s'il y en a une, sinon l'ordre du programme (poules tirées au sort). */
export const byMatchOrder = (x: Match, y: Match) =>
  (x.kickoff ?? '9999').localeCompare(y.kickoff ?? '9999') || (x.seq ?? 0) - (y.seq ?? 0);

export async function getTournamentBundle(id: string): Promise<TournamentBundle | null> {
  const tournament = await getTournament(id);
  if (!tournament) return null;
  const [teams, matches, awards] = await Promise.all([
    backend.list<Team>('teams', { eq: { tournament_id: id }, order: { column: 'name' } }),
    backend.list<Match>('matches', { eq: { tournament_id: id }, order: { column: 'kickoff' } }),
    backend.list<Award>('awards', { eq: { tournament_id: id } }),
  ]);
  const teamIds = teams.map((t) => t.id);
  const matchIds = matches.map((m) => m.id);
  const [rawPlayers, goals, names] = await Promise.all([
    teamIds.length ? backend.list<Player>('players', { in: { column: 'team_id', values: teamIds } }) : [],
    matchIds.length ? backend.list<Goal>('goals', { in: { column: 'match_id', values: matchIds } }) : [],
    getNameResolver(),
  ]);
  return { tournament, teams, players: withNames(rawPlayers, names), matches: [...matches].sort(byMatchOrder), goals, awards };
}

export interface MatchBundle {
  match: Match;
  tournament: Tournament | null;
  home: Team | null;
  away: Team | null;
  players: Player[];
  goals: Goal[];
  votes: Vote[];
}

export async function getMatchBundle(id: string): Promise<MatchBundle | null> {
  const match = await backend.get<Match>('matches', id);
  if (!match) return null;
  const [tournament, home, away, rawPlayers, goals, votes, names] = await Promise.all([
    getTournament(match.tournament_id),
    backend.get<Team>('teams', match.home_team_id),
    backend.get<Team>('teams', match.away_team_id),
    backend.list<Player>('players', { in: { column: 'team_id', values: [match.home_team_id, match.away_team_id] } }),
    backend.list<Goal>('goals', { eq: { match_id: id }, order: { column: 'minute' } }),
    backend.list<Vote>('motm_votes', { eq: { match_id: id } }).catch(() => [] as Vote[]), // visibles par les organisateurs seulement
    getNameResolver(),
  ]);
  return { match, tournament, home, away, players: withNames(rawPlayers, names), goals, votes };
}

export const getArticles = (limit?: number) =>
  backend.list<Article>('articles', { order: { column: 'published_at', ascending: false }, limit });

export const getArticle = (id: string) => backend.get<Article>('articles', id);

/** Équipes de la semaine avec le nom officiel (nom de la carte) de chaque joueur. */
const weeklyNames = (teams: WeeklyTeam[], names: NameResolver) =>
  teams.map((w) => ({ ...w, players: w.players.map((p) => ({ ...p, name: names(p.profile_id, p.name) })) }));

export const getWeeklyTeams = async (): Promise<WeeklyTeam[]> => {
  const [teams, avatars, names] = await Promise.all([
    backend.list<WeeklyTeam>('weekly_teams', { order: { column: 'date', ascending: false } }),
    avatarMap(),
    getNameResolver(),
  ]);
  return weeklyNames(await withTotw(withAvatars(teams, avatars)), names);
};

export interface HomeData {
  weekly: WeeklyTeam | null;
  monthly: MonthlyAward[]; // joueur + gardien du dernier mois
  monthlyAll: MonthlyAward[]; // tous les mois, du plus récent au plus ancien
  tournaments: Tournament[];
  live: Match[];
  recent: Match[];
  teams: Team[];
  article: Article | null;
}

export async function getHome(): Promise<HomeData> {
  const [tournaments, live, recent, articles, weeklyRaw, monthlyAll, avatars] = await Promise.all([
    getTournaments(),
    backend.list<Match>('matches', { eq: { status: 'en_direct' } }),
    backend.list<Match>('matches', { eq: { status: 'termine' }, order: { column: 'kickoff', ascending: false }, limit: 3 }),
    getArticles(12),
    backend.list<WeeklyTeam>('weekly_teams', { order: { column: 'date', ascending: false }, limit: 1 }),
    getMonthlyAwards().catch(() => [] as MonthlyAward[]),
    avatarMap(),
  ]);
  const names = await getNameResolver();
  const teamIds = [...new Set([...live, ...recent].flatMap((m) => [m.home_team_id, m.away_team_id]))];
  const teams = teamIds.length ? await backend.list<Team>('teams', { in: { column: 'id', values: teamIds } }) : [];
  const weekly = weeklyNames(await withTotw(withAvatars(weeklyRaw, avatars)), names);
  const lastMonth = monthlyAll[0]?.month;
  const monthly = monthlyAll.filter((m) => m.month === lastMonth);
  return {
    weekly: weekly[0] ?? null,
    monthly,
    monthlyAll,
    tournaments,
    live,
    recent,
    teams,
    article: articles.find((a) => a.category !== 'fsf') ?? null,
  };
}

/* ---------- Compte connecté ---------- */

export interface Me {
  userId: string | null;
  profile: Profile | null;
  identity: Identity | null;
  /** Le Président : tous les droits. */
  isAdmin: boolean;
  /** Admin 🪖 ou Président : fil, Temps forts, notes du five. */
  isStaff: boolean;
  /** Son téléphone (privé : lui et le Président). */
  phone: string | null;
  /** Code d'invitation validé (ou admin) : accès à toute l'appli. */
  isMember: boolean;
  /** Compétitions où ce compte est arbitre. */
  refTournaments: string[];
  /** Fives officiels (à venir ou d'hier) dont je suis l'arbitre : je tiens leur FIFAC League. */
  refFives: string[];
}

/**
 * Relie un compte à son nom dans l'historique (tournois, récompenses, équipes de la semaine),
 * si son prénom + nom correspond à un joueur connu et que personne d'autre ne l'a déjà.
 * Renvoie la clé trouvée, ou null.
 */
export async function linkHistory(userId: string, first: string, last: string): Promise<string | null> {
  const key = normName(`${first} ${last}`);
  if (key.length < 4) return null;
  const [players, seasonAwards, weekly, monthly, profiles] = await Promise.all([
    backend.list<Player>('players'),
    backend.list<SeasonAward>('season_awards').catch(() => [] as SeasonAward[]),
    backend.list<WeeklyTeam>('weekly_teams'),
    backend.list<MonthlyAward>('monthly_awards').catch(() => [] as MonthlyAward[]),
    backend.list<Profile>('profiles'),
  ]);
  const names = [
    ...players.map((p) => p.name),
    ...seasonAwards.map((s) => s.player_name),
    ...weekly.flatMap((w) => w.players.map((p) => p.name)),
    ...monthly.map((m) => m.name),
  ];
  let found: string | null = names.some((n) => n && normName(n) === key) ? key : null;
  if (!found) {
    // Nom corrigé par le Président sur la carte d'un joueur de l'historique (ex. faute de frappe à l'époque) :
    // on retrouve le joueur par le nom de sa carte
    const cards = await backend
      .list<{ id: string; name: string | null }>('player_cards', { columns: 'id,name' })
      .catch(() => [] as { id: string; name: string | null }[]);
    const card = cards.find((c) => c.id.startsWith('n:') && !!c.name && normName(c.name) === key);
    if (card) found = card.id.slice(2);
  }
  if (!found) return null;
  if (profiles.some((p) => p.id !== userId && p.player_key === found)) return null;
  await backend.update('profiles', userId, { player_key: found });
  return found;
}

let linkTried = false;

async function liveTournamentIds(ids: string[]) {
  const ts = await backend.list<Tournament>('tournaments').catch(() => [] as Tournament[]);
  return ids.filter((id) => ts.some((t) => t.id === id));
}

/** Fives qui existent encore et pas plus vieux que 2 jours (l'accès arbitre s'éteint tout seul). */
async function liveFiveIds(ids: string[]) {
  const fs = await backend.list<{ id: string; date: string }>('fives').catch(() => [] as { id: string; date: string }[]);
  const since = Date.now() - 2 * 86400_000;
  return ids.filter((id) => fs.some((f) => f.id === id && new Date(f.date).getTime() > since));
}

export async function getMe(): Promise<Me> {
  const userId = await backend.userId();
  if (!userId)
    return {
      userId: null,
      profile: null,
      identity: null,
      isAdmin: false,
      isStaff: false,
      phone: null,
      isMember: false,
      refTournaments: [],
      refFives: [],
    };
  const [profile, identity, isAdmin, isStaff, phone, refs, fiveRefs, member] = await Promise.all([
    backend.get<Profile>('profiles', userId),
    backend.get<Identity>('profile_identities', userId),
    backend.isAdmin(),
    backend.isStaff(),
    backend.get<{ id: string; phone: string }>('profile_phones', userId).catch(() => null),
    backend.list<TournamentReferee>('tournament_referees', { eq: { profile_id: userId } }),
    backend.list<FiveReferee>('five_referees', { eq: { profile_id: userId } }).catch(() => [] as FiveReferee[]),
    // Erreur de réseau ou de session : on ne conclut pas « pas membre » (l'appli réessaiera)
    backend.get<{ id: string }>('members', userId).catch((e) => {
      throw e instanceof Error ? e : new Error(String(e));
    }),
  ]);
  // Comptes créés avant la liaison automatique : on la tente une fois
  if (profile && identity && !profile.player_key && !linkTried) {
    linkTried = true;
    const key = await linkHistory(userId, identity.first_name, identity.last_name).catch(() => null);
    if (key) profile.player_key = key;
  }
  return {
    userId,
    profile,
    identity,
    isStaff: isStaff || isAdmin,
    phone: phone?.phone ?? null,
    isAdmin, // En démo tout compte est admin : on demande quand même le code aux nouveaux comptes, pour tester
    isMember: !!member || ((isAdmin || isStaff) && !DEMO_MODE),
    // Seulement les compétitions qui existent encore (une compétition supprimée ne compte plus)
    refTournaments: refs.length ? await liveTournamentIds(refs.map((r) => r.tournament_id)) : [],
    refFives: fiveRefs.length ? await liveFiveIds(fiveRefs.map((r) => r.five_id)) : [],
  };
}

/* ---------- Vote des organisateurs (MVP de la finale) ---------- */

export async function castOrganizerVote(matchId: string, playerId: string) {
  const me = await backend.userId();
  if (!me) return;
  const mine = await backend.list<Vote>('motm_votes', { eq: { match_id: matchId, voter_id: me } });
  if (mine.length) await backend.update('motm_votes', mine[0].id, { player_id: playerId });
  else await backend.insert('motm_votes', { match_id: matchId, player_id: playerId, voter_id: me });
}

/* ---------- Inscriptions ---------- */

/** Mon prénom et nom (identité du compte), pour retrouver mes inscriptions faites avant l'appli ou par le président. */
async function myFullName(me: string) {
  const id = await backend.get<Identity>('profile_identities', me).catch(() => null);
  return id ? normName(`${id.first_name} ${id.last_name}`) : null;
}

/** Inscription à un tournoi : une seule par compte (et pas deux fois le même nom). */
export async function submitRegistration(r: Omit<Registration, 'id' | 'created_at' | 'user_id' | 'manual'>) {
  const me = await backend.userId();
  if (!me) throw new FriendlyError('Connecte-toi pour t’inscrire.');
  if ((await getMyRegistrations()).some((x) => x.tournament_id === r.tournament_id))
    throw new FriendlyError('Tu es déjà inscrit à ce tournoi : une seule inscription par compte.');
  const all = await backend
    .list<Registration>('registrations', { eq: { tournament_id: r.tournament_id } })
    .catch(() => [] as Registration[]);
  if (all.some((x) => normName(x.full_name) === normName(r.full_name)))
    throw new FriendlyError(`${r.full_name.trim()} est déjà inscrit à ce tournoi.`);
  await backend.insert('registrations', { ...r, user_id: me });
}

/** Mes inscriptions aux tournois (avec le paiement, validé par la FIFAC) : faites avec mon compte, ou à mon nom. */
export async function getMyRegistrations(): Promise<Registration[]> {
  const me = await backend.userId();
  if (!me) return [];
  const [mine, all, name] = await Promise.all([
    backend.list<Registration>('registrations', { eq: { user_id: me } }).catch(() => [] as Registration[]),
    backend.list<Registration>('registrations').catch(() => [] as Registration[]),
    myFullName(me),
  ]);
  const byName = name ? all.filter((r) => !r.user_id && normName(r.full_name) === name) : [];
  return [...mine, ...byName.filter((r) => !mine.some((m) => m.tournament_id === r.tournament_id))];
}

/**
 * Président : inscription ajoutée à la main (quelqu'un sans compte, ou inscrit par téléphone).
 * Si le joueur a un compte, l'inscription lui est reliée (il la voit dans l'appli) et son numéro est repris tout seul.
 */
export async function addManualRegistration(
  tournamentId: string,
  fullName: string,
  phone: string,
  paid: boolean,
  profileId?: string | null,
) {
  if (fullName.trim().length < 2) throw new FriendlyError('Écris le prénom et le nom.');
  const account = profileId && !profileId.startsWith('n:') ? profileId : null;
  const all = await backend.list<Registration>('registrations', { eq: { tournament_id: tournamentId } });
  if (all.some((r) => r.full_name.trim().toLowerCase() === fullName.trim().toLowerCase() || (account && r.user_id === account)))
    throw new FriendlyError(`${fullName.trim()} est déjà inscrit.`);
  let tel = phone.trim();
  if (!tel && account) {
    const phones = await backend.list<{ id: string; phone: string }>('profile_phones', { eq: { id: account } }).catch(() => []);
    tel = phones[0]?.phone ?? '';
  }
  unarchiveNames([{ name: fullName, profile_id: account }]); // inscrit à une compétition : il sort des archives
  await backend.insert('registrations', {
    tournament_id: tournamentId,
    full_name: fullName.trim(),
    phone: tel || null,
    position: null,
    message: null,
    paid,
    manual: true,
    user_id: account,
  });
}

/* ---------- Calculs ---------- */

export interface StandingRow {
  team: Team;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  points: number;
}

/** Classements par poule, à partir des matchs terminés dont l'étape commence par « Poule ». */
export function computeStandings(teams: Team[], matches: Match[]): { group: string; rows: StandingRow[] }[] {
  const groups = new Map<string, StandingRow[]>();
  teams.forEach((team) => {
    const g = team.group_name ?? 'Classement';
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g)!.push({ team, played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, points: 0 });
  });
  const byTeam = new Map<string, StandingRow>();
  groups.forEach((rows) => rows.forEach((r) => byTeam.set(r.team.id, r)));

  matches
    .filter((m) => m.status === 'termine' && m.stage.toLowerCase().startsWith('poule'))
    .forEach((m) => {
      const h = byTeam.get(m.home_team_id);
      const a = byTeam.get(m.away_team_id);
      if (!h || !a) return;
      h.played++;
      a.played++;
      h.gf += m.home_score;
      h.ga += m.away_score;
      a.gf += m.away_score;
      a.ga += m.home_score;
      if (m.home_score > m.away_score) {
        h.won++;
        a.lost++;
        h.points += 3;
      } else if (m.home_score < m.away_score) {
        a.won++;
        h.lost++;
        a.points += 3;
      } else {
        h.drawn++;
        a.drawn++;
        h.points++;
        a.points++;
      }
    });

  return [...groups.entries()]
    .sort(([x], [y]) => x.localeCompare(y))
    .map(([group, rows]) => ({
      group,
      rows: rows.sort((x, y) => y.points - x.points || y.gf - y.ga - (x.gf - x.ga) || y.gf - x.gf),
    }));
}

export function topScorers(goals: Goal[], players: Player[]) {
  const count = new Map<string, number>();
  goals.forEach((g) => count.set(g.player_id, (count.get(g.player_id) ?? 0) + 1));
  return [...count.entries()]
    .map(([id, n]) => ({ player: players.find((p) => p.id === id), goals: n }))
    .filter((x): x is { player: Player; goals: number } => !!x.player)
    .sort((a, b) => b.goals - a.goals || a.player.name.localeCompare(b.player.name));
}

export function tallyVotes(votes: Vote[]) {
  const count = new Map<string, number>();
  votes.forEach((v) => count.set(v.player_id, (count.get(v.player_id) ?? 0) + 1));
  return count;
}

/** Le vote du public est réservé aux finales ; ailleurs, l'arbitre désigne l'homme du match. */
export const isFinal = (stage: string) => /^(grande\s+)?finale\b/i.test(stage.trim());

/* ---------- Formats ---------- */

export function fmtDate(iso: string | null, withTime = false) {
  if (!iso) return 'Date à venir';
  const d = new Date(iso);
  const date = d.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  if (!withTime || (d.getHours() === 0 && d.getMinutes() === 0)) return date; // heure non fixée
  return `${date} · ${d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`;
}

export function fmtTime(iso: string | null) {
  if (!iso) return '--:--';
  return new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

/** Jours avant l'événement, au calendrier (heure de Paris) : 0 = aujourd'hui, 1 = demain. */
export function daysUntil(iso: string | null) {
  if (!iso) return null;
  const day = (d: Date) => {
    const [y, m, j] = d.toLocaleDateString('fr-CA', { timeZone: 'Europe/Paris' }).split('-').map(Number);
    return Date.UTC(y, m - 1, j);
  };
  return Math.round((day(new Date(iso)) - day(new Date())) / 86_400_000);
}

/* ---------- Page visiteur : résultats du dernier événement ---------- */

export interface LastEvent {
  tournament: Tournament;
  champion: string | null;
  final: { home: string; away: string; homeScore: number; awayScore: number; penalties: string | null } | null;
  mvp: string | null;
  soulier: string | null;
  scorers: { name: string; goals: number }[];
}

/** Noms des inscrits d'un tournoi (visibles par les membres ; téléphones et paiements restent au président). */
export async function getRegisteredNames(tid: string) {
  const [rows, names] = await Promise.all([
    backend.rpcRows<{ full_name: string; position: Registration['position'] }>('registered_names', { tid }).catch(() => []),
    getNameResolver().catch(() => null),
  ]);
  // Nom corrigé par le Président (nom de la carte) plutôt que celui tapé à l'inscription
  return names ? rows.map((r) => ({ ...r, full_name: names(null, r.full_name) })) : rows;
}

/** Places des compétitions : nombre d'inscrits et ma place dans la liste (1 = premier inscrit). */
export interface Spots {
  total: number;
  myRank: number | null;
}
/** Places de chaque compétition. Si le serveur ne répond pas, l'erreur remonte : on n'affiche jamais un faux « 0 inscrit ». */
export async function getRegistrationSpots(): Promise<Map<string, Spots>> {
  const rows = await backend.rpcRows<{ tournament_id: string; total: number; my_rank: number | null }>('registration_spots');
  return new Map(rows.map((r) => [r.tournament_id, { total: r.total, myRank: r.my_rank ?? null }]));
}

/** « 10 » → « 10 € » ; « 10 € » ou « 15 €/pers » restent tels quels. */
export function fmtPrice(price: string | null | undefined) {
  const p = (price ?? '').trim();
  if (!p) return '';
  return /^\d+([.,]\d+)?$/.test(p) ? `${p} €` : p;
}
/** Le montant d'un prix (« 10 € » → 10), ou null s'il n'y a pas de chiffre. */
export function priceAmount(price: string | null | undefined) {
  const m = (price ?? '').replace(',', '.').match(/\d+(\.\d+)?/);
  return m ? Number(m[0]) : null;
}
/** 25 → « 25 € », 12.5 → « 12,50 € ». */
export const fmtEuros = (n: number) => `${Number.isInteger(n) ? n : n.toFixed(2).replace('.', ',')} €`;

/** Le 8 contre 8 n'est pas une compétition officielle (pas de titre). */
export const isEightVsEight = (name: string) => /\b8\s*(v|vs|contre|c)\s*8\b|8v8/i.test(name);

export interface Champion {
  tournament: Tournament;
  team: string;
}

/** Vainqueurs des dernières compétitions terminées (sans le 8 contre 8), éventuellement d'un seul type. */
export async function getChampions(limit = 3, only?: RegExp): Promise<Champion[]> {
  const tournaments = (await backend.list<Tournament>('tournaments'))
    .filter((t) => t.status === 'termine' && !t.test && t.date && !isEightVsEight(t.name) && (!only || only.test(t.name)))
    .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))
    .slice(0, limit);
  if (!tournaments.length) return [];
  const ids = tournaments.map((t) => t.id);
  const [teams, matches] = await Promise.all([
    backend.list<Team>('teams', { in: { column: 'tournament_id', values: ids } }),
    backend.list<Match>('matches', { in: { column: 'tournament_id', values: ids } }),
  ]);
  const name = (id: string | null | undefined) => teams.find((x) => x.id === id)?.name ?? null;
  return tournaments
    .map((t) => {
      const f = matches.find((m) => m.tournament_id === t.id && isFinal(m.stage) && m.status === 'termine');
      let winner = t.winner_team_id ?? null;
      if (!winner && f) {
        const pens = f.penalties?.match(/(\d+)\s*[–-]\s*(\d+)/);
        if (f.home_score !== f.away_score) winner = f.home_score > f.away_score ? f.home_team_id : f.away_team_id;
        else if (pens) winner = Number(pens[1]) > Number(pens[2]) ? f.home_team_id : f.away_team_id;
      }
      const team = name(winner);
      return team ? { tournament: t, team } : null;
    })
    .filter(Boolean) as Champion[];
}

/** Une compétition du palmarès et ses éditions (de la plus récente à la plus ancienne), avec le vainqueur. */
export interface PalmaresGroup {
  name: string;
  title: boolean; // le 8 contre 8 ne compte pas comme un titre
  editions: { tournament: Tournament; winner: string | null; upcoming: boolean }[];
}

/**
 * Palmarès rangé par compétition : Coupe du Monde, Ligue des Champions, Copa Karim… puis le 8 contre 8.
 * Les prochaines éditions apparaissent en tête de leur compétition, marquées « Prochainement »
 * (une compétition qui n'a encore jamais eu lieu, comme la Copa Karim, a donc déjà sa place).
 */
export async function getPalmares(): Promise<PalmaresGroup[]> {
  const all = (await backend.list<Tournament>('tournaments')).filter((t) => !t.test);
  const past = all.filter((t) => t.status === 'termine');
  if (!all.length) return [];
  const ids = past.map((t) => t.id);
  const [teams, matches] = await Promise.all([
    backend.list<Team>('teams', { in: { column: 'tournament_id', values: ids } }),
    backend.list<Match>('matches', { in: { column: 'tournament_id', values: ids } }),
  ]);
  const teamName = (id: string | null | undefined) => teams.find((x) => x.id === id)?.name ?? null;
  const winnerOf = (t: Tournament) => {
    if (t.winner_team_id) return teamName(t.winner_team_id);
    const f = matches.find((m) => m.tournament_id === t.id && isFinal(m.stage) && m.status === 'termine');
    if (!f) return null;
    const pens = f.penalties?.match(/(\d+)\s*[–-]\s*(\d+)/);
    if (f.home_score !== f.away_score) return teamName(f.home_score > f.away_score ? f.home_team_id : f.away_team_id);
    if (pens) return teamName(Number(pens[1]) > Number(pens[2]) ? f.home_team_id : f.away_team_id);
    return null;
  };
  const groups = new Map<string, PalmaresGroup>();
  for (const t of all) {
    // Tous les 8 contre 8 ensemble, quel que soit leur titre (« 8 vs 8 : La tactique du Coach »…)
    const eight = isEightVsEight(t.name);
    const key = eight ? '8v8' : t.name.trim().toLowerCase();
    const g = groups.get(key) ?? { name: eight ? '8 contre 8' : t.name.trim(), title: !eight, editions: [] };
    const upcoming = t.status !== 'termine';
    g.editions.push({ tournament: t, winner: upcoming ? null : winnerOf(t), upcoming });
    groups.set(key, g);
  }
  const done = (g: PalmaresGroup) => g.editions.filter((e) => !e.upcoming).length;
  const latest = (g: PalmaresGroup) => g.editions.reduce((d, e) => ((e.tournament.date ?? '') > d ? (e.tournament.date ?? '') : d), '');
  return [...groups.values()]
    .map((g) => ({
      ...g,
      // Prochaines éditions d'abord, puis de la plus récente à la plus ancienne
      editions: [...g.editions].sort(
        (a, b) => Number(b.upcoming) - Number(a.upcoming) || (b.tournament.date ?? '9').localeCompare(a.tournament.date ?? '9'),
      ),
    }))
    .sort((a, b) => Number(b.title) - Number(a.title) || done(b) - done(a) || latest(b).localeCompare(latest(a)));
}

export async function getLastEvent(): Promise<LastEvent | null> {
  const tournaments = await backend.list<Tournament>('tournaments');
  const t = tournaments
    .filter((x) => x.status === 'termine' && !x.test && x.date)
    .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))[0];
  if (!t) return null;
  const [teams, players, matches, goals, awards] = await Promise.all([
    backend.list<Team>('teams', { eq: { tournament_id: t.id } }),
    backend.list<Player>('players'),
    backend.list<Match>('matches', { eq: { tournament_id: t.id } }),
    backend.list<Goal>('goals'),
    backend.list<Award>('awards', { eq: { tournament_id: t.id } }),
  ]);
  const teamName = (id: string | null) => teams.find((x) => x.id === id)?.name ?? null;
  const names = await getNameResolver();
  const playerName = (id: string | null | undefined) => {
    const p = players.find((x) => x.id === id);
    return p ? names(p.profile_id, p.name) : null;
  };
  const f = matches.find((m) => isFinal(m.stage) && m.status === 'termine');
  const champion =
    teamName(t.winner_team_id ?? null) ??
    (f && f.home_score !== f.away_score ? teamName(f.home_score > f.away_score ? f.home_team_id : f.away_team_id) : null);
  const mIds = new Set(matches.map((m) => m.id));
  const count = new Map<string, number>();
  goals.filter((g) => mIds.has(g.match_id)).forEach((g) => count.set(g.player_id, (count.get(g.player_id) ?? 0) + 1));
  const scorers = [...count.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([id, n]) => ({ name: playerName(id) ?? '?', goals: n }));
  return {
    tournament: t,
    champion,
    final: f
      ? {
          home: teamName(f.home_team_id) ?? '?',
          away: teamName(f.away_team_id) ?? '?',
          homeScore: f.home_score,
          awayScore: f.away_score,
          penalties: f.penalties ?? null,
        }
      : null,
    mvp: playerName(f?.motm_player_id) ?? playerName(awards.find((a) => a.category === 'mvp_finale')?.player_id),
    soulier: playerName(awards.find((a) => a.category === 'soulier_or')?.player_id) ?? scorers[0]?.name ?? null,
    scorers,
  };
}
