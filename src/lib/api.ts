import AsyncStorage from '@react-native-async-storage/async-storage';

import { backend } from './backend';
import type {
  Article,
  Award,
  Goal,
  Identity,
  Match,
  Player,
  Profile,
  Registration,
  Team,
  Tournament,
  TournamentReferee,
  Vote,
  WeeklyTeam,
} from './types';

/* ---------- Lecture ---------- */

export const getTournaments = () =>
  backend.list<Tournament>('tournaments', { order: { column: 'date', ascending: false } });

export const getTournament = (id: string) => backend.get<Tournament>('tournaments', id);

export interface TournamentBundle {
  tournament: Tournament;
  teams: Team[];
  players: Player[];
  matches: Match[];
  goals: Goal[];
  awards: Award[];
}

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
  const [players, goals] = await Promise.all([
    teamIds.length ? backend.list<Player>('players', { in: { column: 'team_id', values: teamIds } }) : [],
    matchIds.length ? backend.list<Goal>('goals', { in: { column: 'match_id', values: matchIds } }) : [],
  ]);
  return { tournament, teams, players, matches, goals, awards };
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
  const [tournament, home, away, players, goals, votes] = await Promise.all([
    getTournament(match.tournament_id),
    backend.get<Team>('teams', match.home_team_id),
    backend.get<Team>('teams', match.away_team_id),
    backend.list<Player>('players', { in: { column: 'team_id', values: [match.home_team_id, match.away_team_id] } }),
    backend.list<Goal>('goals', { eq: { match_id: id }, order: { column: 'minute' } }),
    backend.list<Vote>('motm_votes', { eq: { match_id: id }, columns: 'match_id,player_id' }),
  ]);
  return { match, tournament, home, away, players, goals, votes };
}

export const getArticles = (limit?: number) =>
  backend.list<Article>('articles', { order: { column: 'published_at', ascending: false }, limit });

export const getArticle = (id: string) => backend.get<Article>('articles', id);

export const getWeeklyTeams = () =>
  backend.list<WeeklyTeam>('weekly_teams', { order: { column: 'date', ascending: false } });

export interface HomeData {
  weekly: WeeklyTeam | null;
  tournaments: Tournament[];
  live: Match[];
  recent: Match[];
  teams: Team[];
  article: Article | null;
}

export async function getHome(): Promise<HomeData> {
  const [tournaments, live, recent, articles, weekly] = await Promise.all([
    getTournaments(),
    backend.list<Match>('matches', { eq: { status: 'en_direct' } }),
    backend.list<Match>('matches', { eq: { status: 'termine' }, order: { column: 'kickoff', ascending: false }, limit: 3 }),
    getArticles(1),
    backend.list<WeeklyTeam>('weekly_teams', { order: { column: 'date', ascending: false }, limit: 1 }),
  ]);
  const teamIds = [...new Set([...live, ...recent].flatMap((m) => [m.home_team_id, m.away_team_id]))];
  const teams = teamIds.length ? await backend.list<Team>('teams', { in: { column: 'id', values: teamIds } }) : [];
  return { weekly: weekly[0] ?? null, tournaments, live, recent, teams, article: articles[0] ?? null };
}

/* ---------- Compte connecté ---------- */

export interface Me {
  userId: string | null;
  profile: Profile | null;
  identity: Identity | null;
  isAdmin: boolean;
  /** Compétitions où ce compte est arbitre. */
  refTournaments: string[];
}

export async function getMe(): Promise<Me> {
  const userId = await backend.userId();
  if (!userId) return { userId: null, profile: null, identity: null, isAdmin: false, refTournaments: [] };
  const [profile, identity, isAdmin, refs] = await Promise.all([
    backend.get<Profile>('profiles', userId),
    backend.get<Identity>('profile_identities', userId),
    backend.isAdmin(),
    backend.list<TournamentReferee>('tournament_referees', { eq: { profile_id: userId } }),
  ]);
  return { userId, profile, identity, isAdmin, refTournaments: refs.map((r) => r.tournament_id) };
}

/* ---------- Vote homme du match (1 vote par téléphone) ---------- */

const DEVICE_KEY = 'fifac.device_id';
const VOTED_KEY = (matchId: string) => `fifac.voted.${matchId}`;

async function deviceId(): Promise<string> {
  let id = await AsyncStorage.getItem(DEVICE_KEY);
  if (!id) {
    id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
    await AsyncStorage.setItem(DEVICE_KEY, id);
  }
  return id;
}

export async function myVote(matchId: string): Promise<string | null> {
  return AsyncStorage.getItem(VOTED_KEY(matchId));
}

export async function voteMotm(matchId: string, playerId: string) {
  await backend.insert('motm_votes', { match_id: matchId, player_id: playerId, device_id: await deviceId() });
  await AsyncStorage.setItem(VOTED_KEY(matchId), playerId);
}

/* ---------- Inscriptions ---------- */

export const submitRegistration = (r: Omit<Registration, 'id' | 'created_at'>) =>
  backend.insert('registrations', r);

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
      h.played++; a.played++;
      h.gf += m.home_score; h.ga += m.away_score;
      a.gf += m.away_score; a.ga += m.home_score;
      if (m.home_score > m.away_score) { h.won++; a.lost++; h.points += 3; }
      else if (m.home_score < m.away_score) { a.won++; h.lost++; a.points += 3; }
      else { h.drawn++; a.drawn++; h.points++; a.points++; }
    });

  return [...groups.entries()]
    .sort(([x], [y]) => x.localeCompare(y))
    .map(([group, rows]) => ({
      group,
      rows: rows.sort((x, y) => y.points - x.points || (y.gf - y.ga) - (x.gf - x.ga) || y.gf - x.gf),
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
  if (!withTime) return date;
  return `${date} · ${d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`;
}

export function fmtTime(iso: string | null) {
  if (!iso) return '--:--';
  return new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

export function daysUntil(iso: string | null) {
  if (!iso) return null;
  const ms = new Date(iso).getTime() - Date.now();
  return Math.ceil(ms / 86_400_000);
}
