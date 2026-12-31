/**
 * FIFAC League : chaque five officiel devient un mini-championnat.
 * Équipes équilibrées, programme sur 1 ou 2 terrains, scores et buteurs en direct,
 * puis sur la saison : le meilleur buteur et le meilleur gardien.
 */
import { SEASON } from '@/config';
import { backend, FriendlyError } from './backend';
import { getCareersCached, type Career } from './career';
import { getFive, type FiveBundle, type SignupView } from './fives';
import type { Five, FiveSignup } from './types';

export interface LeaguePlayer {
  /** id de l'inscription au five */
  s: string;
  /** compte du joueur (null : ajouté à la main sans compte, ne compte pas pour la saison) */
  u: string | null;
  /** nom affiché */
  n: string;
}

export interface LeagueTeam {
  name: string;
  color: string;
  players: LeaguePlayer[];
  /** gardien fixe de l'équipe (id d'inscription), ou null : équipe sans gardien */
  keeper: string | null;
}

export interface FiveLeague {
  id: string; // = id du five
  teams: LeagueTeam[];
  fields: number; // 1 ou 2 terrains
  minutes: number; // durée d'un match
  cycles: number; // nombre de tours (chaque équipe affronte toutes les autres à chaque tour)
  status: 'equipes' | 'direct' | 'fini';
  started_at: string | null;
  updated_at?: string;
}

export interface LeagueMatch {
  id: string; // « five:n »
  five_id: string;
  n: number;
  slot: number; // créneau (avec 2 terrains, deux matchs par créneau)
  field: number;
  home: number;
  away: number;
  status: 'a_venir' | 'en_cours' | 'fini';
  started_at: string | null;
  home_keeper: string | null;
  away_keeper: string | null;
}

export interface LeagueGoal {
  id: string;
  five_id: string;
  match_id: string;
  team: number; // équipe qui marque
  scorer: string | null; // id d'inscription, null : contre son camp / on ne sait pas
  user_id: string | null;
  created_at: string;
}

/** Les chasubles. */
export const TEAM_COLORS: { name: string; color: string }[] = [
  { name: 'Jaunes', color: '#F5C542' },
  { name: 'Bleus', color: '#3E8BFF' },
  { name: 'Rouges', color: '#E5484D' },
  { name: 'Verts', color: '#30A46C' },
];

/** Temps de jeu visé sur un five (le créneau fait 1 h 30 grand max). */
export const PLAY_MINUTES = 80;

/** Réglages proposés selon le nombre d'inscrits. */
export function defaultSetup(n: number) {
  const teams = n <= 12 ? 2 : n <= 18 ? 3 : 4;
  const fields = n > 18 ? 2 : 1;
  return { teams, fields, minutes: 12 };
}

/** Tous les matchs d'un tour (méthode du cercle) : chaque équipe affronte toutes les autres une fois. */
function roundRobin(t: number): [number, number][][] {
  const ids = [...Array(t).keys()];
  if (t % 2) ids.push(-1);
  const m = ids.length;
  const rounds: [number, number][][] = [];
  for (let r = 0; r < m - 1; r++) {
    const pairs: [number, number][] = [];
    for (let i = 0; i < m / 2; i++) {
      const a = ids[i];
      const b = ids[m - 1 - i];
      if (a >= 0 && b >= 0) pairs.push(r % 2 ? [b, a] : [a, b]);
    }
    rounds.push(pairs);
    ids.splice(1, 0, ids.pop()!);
  }
  return rounds;
}

/** Nombre de créneaux pour un tour. */
export function slotsPerCycle(teams: number, fields: number) {
  const rounds = roundRobin(teams);
  return fields >= 2 ? rounds.length : rounds.flat().length;
}

/** Combien de tours tiennent dans le temps de jeu. */
export function cyclesFor(teams: number, fields: number, minutes: number) {
  return Math.max(1, Math.floor(PLAY_MINUTES / minutes / slotsPerCycle(teams, fields)));
}

/** Le programme de la soirée : qui joue contre qui, sur quel terrain et dans quel ordre. */
export function buildSchedule(teams: number, fields: number, cycles: number) {
  const rounds = roundRobin(teams);
  const out: { slot: number; field: number; home: number; away: number }[] = [];
  let slot = 0;
  for (let c = 0; c < cycles; c++) {
    rounds.forEach((pairs) => {
      if (fields >= 2) {
        pairs.forEach(([h, a], i) => out.push({ slot, field: (i % 2) + 1, home: c % 2 ? a : h, away: c % 2 ? h : a }));
        slot++;
      } else {
        pairs.forEach(([h, a]) => out.push({ slot: slot++, field: 1, home: c % 2 ? a : h, away: c % 2 ? h : a }));
      }
    });
  }
  return out;
}

/** Matchs joués par chaque équipe (pour vérifier que c'est équitable). */
export function matchesPerTeam(teams: number, fields: number, cycles: number) {
  return buildSchedule(teams, fields, cycles).filter((m) => m.home === 0 || m.away === 0).length;
}

const isKeeper = (c: Career | undefined) => c?.position === 'Gardien';

/** Équipes équilibrées : les gardiens d'abord (un par équipe), puis les joueurs du plus fort au moins fort. */
export function makeTeams(players: SignupView[], careers: Career[], count: number): LeagueTeam[] {
  const careerOf = (p: SignupView) => careers.find((c) => c.profile.id === p.user_id);
  const level = (p: SignupView) => careerOf(p)?.rating ?? 70;
  const teams: LeagueTeam[] = TEAM_COLORS.slice(0, count).map((t) => ({ ...t, players: [], keeper: null }));
  const sum = teams.map(() => 0);
  const cap = Math.ceil(players.length / count);
  const keepers = players.filter((p) => isKeeper(careerOf(p))).sort((a, b) => level(b) - level(a));
  const used = new Set<string>();
  // Le meilleur gardien va à l'équipe qui choisit en dernier
  keepers.slice(0, count).forEach((k, i) => {
    const t = count - 1 - i;
    teams[t].players.push({ s: k.id, u: k.user_id, n: k.pseudo });
    teams[t].keeper = k.id;
    sum[t] += level(k);
    used.add(k.id);
  });
  players
    .filter((p) => !used.has(p.id))
    .sort((a, b) => level(b) - level(a))
    .forEach((p) => {
      let best = -1;
      teams.forEach((t, i) => {
        if (t.players.length >= cap) return;
        if (best < 0 || sum[i] < sum[best] || (sum[i] === sum[best] && t.players.length < teams[best].players.length)) best = i;
      });
      if (best < 0) best = 0;
      teams[best].players.push({ s: p.id, u: p.user_id, n: p.pseudo });
      sum[best] += level(p);
    });
  return teams;
}

/** Niveau moyen d'une équipe (sur la note des cartes) : pour montrer que c'est équilibré. */
export function teamLevel(team: LeagueTeam, careers: Career[]) {
  if (!team.players.length) return 0;
  const total = team.players.reduce((s, p) => s + (careers.find((c) => c.profile.id === p.u)?.rating ?? 70), 0);
  return Math.round(total / team.players.length);
}

/* ---------------- Lecture ---------------- */

export interface Standing {
  team: number;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  pts: number;
}

export interface NightScorer {
  s: string;
  name: string;
  team: number;
  goals: number;
}

export interface LeagueBundle {
  b: FiveBundle;
  league: FiveLeague | null;
  matches: LeagueMatch[];
  goals: LeagueGoal[];
  standings: Standing[];
  scorers: NightScorer[];
  careers: Career[];
}

export const scoreOf = (m: LeagueMatch, goals: LeagueGoal[]) => ({
  home: goals.filter((g) => g.match_id === m.id && g.team === m.home).length,
  away: goals.filter((g) => g.match_id === m.id && g.team === m.away).length,
});

export function computeStandings(league: FiveLeague, matches: LeagueMatch[], goals: LeagueGoal[]): Standing[] {
  const rows: Standing[] = league.teams.map((_, team) => ({ team, played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, pts: 0 }));
  matches
    .filter((m) => m.status === 'fini')
    .forEach((m) => {
      const sc = scoreOf(m, goals);
      const h = rows[m.home];
      const a = rows[m.away];
      if (!h || !a) return;
      h.played++;
      a.played++;
      h.gf += sc.home;
      h.ga += sc.away;
      a.gf += sc.away;
      a.ga += sc.home;
      if (sc.home > sc.away) {
        h.won++;
        h.pts += 3;
        a.lost++;
      } else if (sc.home < sc.away) {
        a.won++;
        a.pts += 3;
        h.lost++;
      } else {
        h.drawn++;
        a.drawn++;
        h.pts++;
        a.pts++;
      }
    });
  return rows.sort((x, y) => y.pts - x.pts || y.gf - y.ga - (x.gf - x.ga) || y.gf - x.gf);
}

export async function getLeague(fiveId: string): Promise<LeagueBundle | null> {
  const b = await getFive(fiveId);
  if (!b) return null;
  const [league, matches, goals, careers] = await Promise.all([
    backend.get<FiveLeague>('five_leagues', fiveId).catch(() => null),
    backend.list<LeagueMatch>('five_league_matches', { eq: { five_id: fiveId }, order: { column: 'n' } }).catch(() => []),
    backend.list<LeagueGoal>('five_league_goals', { eq: { five_id: fiveId }, order: { column: 'created_at' } }).catch(() => []),
    getCareersCached().catch(() => [] as Career[]),
  ]);
  const standings = league ? computeStandings(league, matches, goals) : [];
  const byScorer = new Map<string, NightScorer>();
  goals.forEach((g) => {
    if (!g.scorer || !league) return;
    const team = league.teams.findIndex((t) => t.players.some((p) => p.s === g.scorer));
    const name = league.teams[team]?.players.find((p) => p.s === g.scorer)?.n ?? 'Joueur';
    const cur = byScorer.get(g.scorer) ?? { s: g.scorer, name, team, goals: 0 };
    cur.goals++;
    byScorer.set(g.scorer, cur);
  });
  const scorers = [...byScorer.values()].sort((x, y) => y.goals - x.goals || x.name.localeCompare(y.name));
  return { b, league, matches, goals, standings, scorers, careers };
}

/* ---------------- Écriture (Président et admins) ---------------- */

export async function saveTeams(fiveId: string, setup: Pick<FiveLeague, 'teams' | 'fields' | 'minutes' | 'cycles'>) {
  const cur = await backend.get<FiveLeague>('five_leagues', fiveId).catch(() => null);
  if (cur && cur.status !== 'equipes') throw new FriendlyError('La soirée a déjà commencé : les équipes ne bougent plus.');
  await backend.upsert('five_leagues', { id: fiveId, ...setup, status: 'equipes', started_at: null, updated_at: new Date().toISOString() });
}

/** Lance la soirée : le programme des matchs est créé. */
export async function startLeague(fiveId: string, setup: Pick<FiveLeague, 'teams' | 'fields' | 'minutes' | 'cycles'>) {
  if (setup.teams.some((t) => !t.players.length)) throw new FriendlyError('Chaque équipe doit avoir des joueurs.');
  const existing = await backend.list<LeagueMatch>('five_league_matches', { eq: { five_id: fiveId } }).catch(() => [] as LeagueMatch[]);
  if (existing.some((m) => m.status !== 'a_venir')) throw new FriendlyError('La soirée a déjà commencé.');
  // Si un premier essai a été coupé (réseau), on refait le programme proprement
  for (const m of existing) await backend.remove('five_league_matches', m.id);
  const plan = buildSchedule(setup.teams.length, setup.fields, setup.cycles);
  for (const [n, m] of plan.entries()) {
    await backend.insert('five_league_matches', {
      id: `${fiveId}:${n + 1}`,
      five_id: fiveId,
      n: n + 1,
      ...m,
      status: 'a_venir',
      started_at: null,
      home_keeper: setup.teams[m.home].keeper,
      away_keeper: setup.teams[m.away].keeper,
    });
  }
  await backend.upsert('five_leagues', { id: fiveId, ...setup, status: 'direct', started_at: new Date().toISOString() });
}

export const startMatch = (id: string) =>
  backend.update('five_league_matches', id, { status: 'en_cours', started_at: new Date().toISOString() });
export const endMatch = (id: string) => backend.update('five_league_matches', id, { status: 'fini' });
export const reopenMatch = (id: string) => backend.update('five_league_matches', id, { status: 'en_cours' });
export const setMatchKeeper = (id: string, side: 'home' | 'away', keeper: string | null) =>
  backend.update('five_league_matches', id, { [`${side}_keeper`]: keeper });

export async function addGoal(m: LeagueMatch, team: number, scorer: LeaguePlayer | null) {
  await backend.insert('five_league_goals', {
    five_id: m.five_id,
    match_id: m.id,
    team,
    scorer: scorer?.s ?? null,
    user_id: scorer?.u ?? null,
    created_at: new Date().toISOString(),
  });
}

export const removeGoal = (id: string) => backend.remove('five_league_goals', id);

export async function finishLeague(fiveId: string) {
  await backend.update('five_leagues', fiveId, { status: 'fini' });
}

/** Revenir aux équipes (seulement si aucun match n'a commencé). */
export async function cancelLeague(fiveId: string) {
  const matches = await backend.list<LeagueMatch>('five_league_matches', { eq: { five_id: fiveId } });
  if (matches.some((m) => m.status !== 'a_venir')) throw new FriendlyError('Des matchs ont déjà été joués.');
  await Promise.all(matches.map((m) => backend.remove('five_league_matches', m.id)));
  await backend.update('five_leagues', fiveId, { status: 'equipes', started_at: null });
}

/* ---------------- Saison : meilleur buteur et meilleur gardien ---------------- */

export interface LigueRow {
  key: string; // compte du joueur
  name: string;
  matches: number;
  goals: number;
  won: number;
  drawn: number;
  lost: number;
  /** fives officiels gagnés (son équipe finit 1re de la soirée) */
  fivesWon: number;
  fives: number;
}

export interface MurRow {
  key: string;
  name: string;
  matches: number; // matchs dans les buts
  cleanSheets: number;
  conceded: number;
}

export interface LigueSeason {
  pichichi: LigueRow[];
  /** Bilan de chaque joueur : matchs joués, gagnés, nuls, perdus, fives gagnés */
  bilan: LigueRow[];
  mur: MurRow[];
  nights: number; // soirées de Ligue jouées
  nextOfficial: string | null; // date du prochain five officiel
  champions: { team: string; color: string; date: string; players: string[] }[];
}

export async function getLigueSeason(): Promise<LigueSeason> {
  const [fives, leagues, matches, goals, signups, careers] = await Promise.all([
    backend.list<Five>('fives'),
    backend.list<FiveLeague>('five_leagues').catch(() => [] as FiveLeague[]),
    backend.list<LeagueMatch>('five_league_matches').catch(() => [] as LeagueMatch[]),
    backend.list<LeagueGoal>('five_league_goals').catch(() => [] as LeagueGoal[]),
    backend.list<FiveSignup>('five_signups').catch(() => [] as FiveSignup[]),
    getCareersCached().catch(() => [] as Career[]),
  ]);
  const inSeason = (iso: string) => iso.slice(0, 10) >= SEASON.start && iso.slice(0, 10) <= SEASON.end;
  const official = new Map(fives.filter((f) => f.kind === 'officiel' && inSeason(f.date)).map((f) => [f.id, f]));
  const nameOf = (u: string, fallback: string) => careers.find((c) => c.profile.id === u)?.cardName ?? fallback;
  const userOf = (s: string | null) => (s ? (signups.find((x) => x.id === s)?.user_id ?? null) : null);

  const scorers = new Map<string, LigueRow>();
  const blank = (key: string, name: string): LigueRow => ({
    key,
    name,
    matches: 0,
    goals: 0,
    won: 0,
    drawn: 0,
    lost: 0,
    fivesWon: 0,
    fives: 0,
  });
  const keepers = new Map<string, MurRow>();
  const champions: LigueSeason['champions'] = [];
  let nights = 0;

  leagues.forEach((l) => {
    const five = official.get(l.id);
    if (!five || l.status === 'equipes') return;
    const ms = matches.filter((m) => m.five_id === l.id && m.status === 'fini');
    if (!ms.length) return;
    nights++;
    const gs = goals.filter((g) => g.five_id === l.id);
    ms.forEach((m) => {
      const sc = scoreOf(m, gs);
      ([m.home, m.away] as const).forEach((t, side) => {
        const team = l.teams[t];
        if (!team) return;
        const keeperS = side === 0 ? m.home_keeper : m.away_keeper;
        const mine = side === 0 ? sc.home : sc.away;
        const theirs = side === 0 ? sc.away : sc.home;
        team.players.forEach((p) => {
          if (!p.u) return;
          const row = scorers.get(p.u) ?? blank(p.u, nameOf(p.u, p.n));
          row.matches++;
          if (mine > theirs) row.won++;
          else if (mine < theirs) row.lost++;
          else row.drawn++;
          scorers.set(p.u, row);
        });
        const ku = userOf(keeperS) ?? team.players.find((p) => p.s === keeperS)?.u ?? null;
        if (ku) {
          const against = side === 0 ? sc.away : sc.home;
          const row = keepers.get(ku) ?? { key: ku, name: nameOf(ku, 'Gardien'), matches: 0, cleanSheets: 0, conceded: 0 };
          row.matches++;
          row.conceded += against;
          if (against === 0) row.cleanSheets++;
          keepers.set(ku, row);
        }
      });
    });
    gs.forEach((g) => {
      const u = g.user_id ?? userOf(g.scorer);
      if (!u || !ms.some((m) => m.id === g.match_id)) return;
      const row = scorers.get(u) ?? blank(u, nameOf(u, 'Joueur'));
      row.goals++;
      scorers.set(u, row);
    });
    l.teams.forEach((t) =>
      t.players.forEach((p) => {
        const row = p.u ? scorers.get(p.u) : undefined;
        if (row) row.fives++;
      }),
    );
    if (l.status === 'fini') {
      const top = computeStandings(l, ms, gs)[0];
      const team = top && l.teams[top.team];
      team?.players.forEach((p) => {
        const row = p.u ? scorers.get(p.u) : undefined;
        if (row) row.fivesWon++;
      });
      if (team) champions.push({ team: team.name, color: team.color, date: five.date, players: team.players.map((p) => p.n) });
    }
  });

  return {
    pichichi: [...scorers.values()]
      .filter((r) => r.goals > 0)
      .sort((a, b) => b.goals - a.goals || a.matches - b.matches || a.name.localeCompare(b.name)),
    bilan: [...scorers.values()]
      .filter((r) => r.matches > 0)
      .sort((a, b) => b.won - a.won || b.fivesWon - a.fivesWon || a.lost - b.lost || a.name.localeCompare(b.name)),
    mur: [...keepers.values()].sort(
      (a, b) => b.cleanSheets - a.cleanSheets || a.conceded / a.matches - b.conceded / b.matches || b.matches - a.matches,
    ),
    nights,
    nextOfficial:
      fives
        .filter((f) => f.kind === 'officiel' && new Date(f.date).getTime() > Date.now() - 3 * 3600_000)
        .sort((a, b) => a.date.localeCompare(b.date))[0]?.date ?? null,
    champions: champions.sort((a, b) => b.date.localeCompare(a.date)),
  };
}

/** La soirée de Ligue en cours (pour l'accueil), s'il y en a une. */
export async function getLiveLeague(): Promise<LeagueBundle | null> {
  const leagues = await backend.list<FiveLeague>('five_leagues', { eq: { status: 'direct' } }).catch(() => [] as FiveLeague[]);
  const l = leagues.sort((a, b) => (b.started_at ?? '').localeCompare(a.started_at ?? ''))[0];
  if (!l) return null;
  const bundle = await getLeague(l.id);
  // Soirée oubliée (pas clôturée) : on ne la montre plus à l'accueil le lendemain
  if (!bundle || new Date(bundle.b.five.date).getTime() < Date.now() - 12 * 3600_000) return null;
  return bundle;
}
