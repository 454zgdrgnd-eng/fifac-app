import { MANAGER } from '@/config';
import { backend, FriendlyError } from './backend';
import type {
  Five,
  FiveRating,
  FiveSignup,
  ManagerBid,
  ManagerLeague,
  ManagerLineup,
  ManagerMember,
  ManagerSquad,
  Position,
  Profile,
} from './types';

/* =====================================================================
   FIFAC Manager — ligues de 5 à 10 managers, mercato aux enchères,
   compo de 5 (GB, 2 DEF, 2 ATT) et duels à chaque five, sur les notes
   données par les organisateurs.
   ===================================================================== */

export const SLOTS = ['GB', 'DEF', 'DEF', 'ATT', 'ATT'] as const;

export interface PoolPlayer {
  id: string;
  pseudo: string;
  position: Position | null;
  avg: number | null; // moyenne des notes
  games: number; // fives notés
}

export interface MemberView extends ManagerMember {
  pseudo: string;
}

export interface Fixture {
  home: string; // user_id
  away: string | null; // null = exempt
  homeTotal: number;
  awayTotal: number;
  homeGoals: number;
  awayGoals: number;
}

export interface Journee {
  index: number;
  leg: 'aller' | 'retour';
  five: Five;
  fixtures: Fixture[];
  lineups: Record<string, string[]>; // user_id -> 5 joueurs alignés
}

export interface StandingRow {
  member: MemberView;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  points: number;
  total: number; // cumul des notes
}

export interface LeagueBundle {
  league: ManagerLeague;
  me: string | null;
  isCreator: boolean;
  members: MemberView[];
  mine: MemberView | null;
  pool: PoolPlayer[];
  squads: ManagerSquad[];
  myBids: ManagerBid[];
  ratings: FiveRating[];
  journees: Journee[];
  standings: StandingRow[];
  totalRounds: number; // journées de la saison (aller + retour)
  finished: boolean; // toutes les journées jouées : classement figé
  champion: StandingRow | null;
  nextFive: Five | null; // five pour lequel on compose
  nextSignups: string[]; // inscrits au prochain five
  myLineup: string[] | null;
}

const randomCode = () => Array.from({ length: 6 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 31)]).join('');

export async function getMyLeagues() {
  const me = await backend.userId();
  if (!me) return { me: null, leagues: [] as (ManagerLeague & { team: string; managers: number })[] };
  const [mine, leagues, members] = await Promise.all([
    backend.list<ManagerMember>('manager_members', { eq: { user_id: me } }),
    backend.list<ManagerLeague>('manager_leagues'),
    backend.list<ManagerMember>('manager_members'),
  ]);
  return {
    me,
    leagues: mine
      .map((m) => {
        const l = leagues.find((x) => x.id === m.league_id);
        return l ? { ...l, team: m.team_name, managers: members.filter((x) => x.league_id === l.id).length } : null;
      })
      .filter((x): x is ManagerLeague & { team: string; managers: number } => !!x),
  };
}

export async function createLeague(name: string, teamName: string) {
  const me = await backend.userId();
  if (!me) throw new FriendlyError('Connecte-toi pour créer une ligue.');
  const code = randomCode();
  await backend.insert('manager_leagues', {
    name: name.trim(),
    code,
    created_by: me,
    status: 'mercato',
    budget: MANAGER.budget,
    max_managers: MANAGER.maxManagers,
    started_at: null,
  });
  const league = (await backend.list<ManagerLeague>('manager_leagues', { eq: { code } }))[0];
  await backend.insert('manager_members', { league_id: league.id, user_id: me, team_name: teamName.trim() });
  return league;
}

export async function joinLeague(code: string, teamName: string) {
  const me = await backend.userId();
  if (!me) throw new FriendlyError('Connecte-toi pour rejoindre une ligue.');
  const league = (await backend.list<ManagerLeague>('manager_leagues', { eq: { code: code.trim().toUpperCase() } }))[0];
  if (!league) throw new FriendlyError('Code inconnu.');
  if (league.status !== 'mercato') throw new FriendlyError('Le mercato de cette ligue est terminé.');
  const members = await backend.list<ManagerMember>('manager_members', { eq: { league_id: league.id } });
  if (members.some((m) => m.user_id === me)) return league;
  if (members.length >= league.max_managers) throw new FriendlyError('Cette ligue est complète.');
  await backend.insert('manager_members', { league_id: league.id, user_id: me, team_name: teamName.trim() });
  return league;
}

/* ---------- Calculs ---------- */

/** Nombre de journées d'une ligue : tout le monde affronte tout le monde, à l'aller puis au retour. */
export const roundsFor = (managers: number) => {
  const n = managers % 2 ? managers + 1 : managers; // nombre impair : un exempt par journée
  return n < 2 ? 0 : 2 * (n - 1);
};

/** Affiches d'une journée : phase aller, puis phase retour avec domicile et extérieur inversés. */
function fixturesFor(ids: string[], round: number): { leg: 'aller' | 'retour'; pairs: [string, string | null][] } {
  const half = roundsFor(ids.length) / 2;
  const leg = round < half ? 'aller' : 'retour';
  const base = pairings(ids, half ? round % half : 0);
  return { leg, pairs: leg === 'aller' ? base : base.map(([h, a]) => (a ? [a, h] : [h, a])) };
}

/** Appariements « toutes rondes » : chaque journée, chacun affronte un adversaire différent. */
function pairings(ids: string[], round: number): [string, string | null][] {
  const list: (string | null)[] = [...ids];
  if (list.length % 2) list.push(null);
  const n = list.length;
  const fixed = list[0];
  const rest = list.slice(1);
  const r = round % (n - 1);
  const rotated = [...rest.slice(rest.length - r), ...rest.slice(0, rest.length - r)];
  const arr = [fixed, ...rotated];
  const out: [string, string | null][] = [];
  for (let i = 0; i < n / 2; i++) {
    const a = arr[i];
    const b = arr[n - 1 - i];
    if (a) out.push([a, b]);
    else if (b) out.push([b, null]);
  }
  return out;
}

/** Notes → buts : 20 points de notes = 0 but, puis 1 but tous les 4 points. */
export const goalsFromTotal = (t: number) => Math.max(0, Math.floor((t - 20) / 4));

export async function getLeague(id: string): Promise<LeagueBundle | null> {
  const league = await backend.get<ManagerLeague>('manager_leagues', id);
  if (!league) return null;
  const me = await backend.userId();
  const [members, profiles, squads, ratings, fives, lineups, myBids] = await Promise.all([
    backend.list<ManagerMember>('manager_members', { eq: { league_id: id }, order: { column: 'id' } }),
    backend.list<Profile>('profiles'),
    backend.list<ManagerSquad>('manager_squads', { eq: { league_id: id } }),
    backend.list<FiveRating>('five_ratings'),
    backend.list<Five>('fives', { order: { column: 'date' } }),
    backend.list<ManagerLineup>('manager_lineups', { eq: { league_id: id } }),
    me ? backend.list<ManagerBid>('manager_bids', { eq: { league_id: id, user_id: me } }) : Promise.resolve([] as ManagerBid[]),
  ]);

  const pseudo = (u: string) => profiles.find((p) => p.id === u)?.pseudo ?? 'Manager';
  const mv: MemberView[] = members.map((m) => ({ ...m, pseudo: pseudo(m.user_id) }));

  // Joueurs disponibles + moyenne des notes
  const pool: PoolPlayer[] = profiles
    .map((p) => {
      const rs = ratings.filter((r) => r.user_id === p.id);
      return {
        id: p.id,
        pseudo: p.pseudo,
        position: p.position,
        games: rs.length,
        avg: rs.length ? rs.reduce((a, r) => a + r.rating, 0) / rs.length : null,
      };
    })
    .sort((a, b) => (b.avg ?? 0) - (a.avg ?? 0) || a.pseudo.localeCompare(b.pseudo));

  // Journées = fives notés depuis le début de la ligue
  const ratedFiveIds = new Set(ratings.map((r) => r.five_id));
  const started = league.started_at ? new Date(league.started_at).getTime() : Infinity;
  const totalRounds = roundsFor(members.length);
  // La saison s'arrête après la dernière journée retour : les fives suivants ne comptent plus
  const played = fives.filter((f) => ratedFiveIds.has(f.id) && new Date(f.date).getTime() >= started).slice(0, totalRounds);
  const finished = league.status !== 'mercato' && totalRounds > 0 && played.length >= totalRounds;
  const ids = mv.map((m) => m.user_id);

  const squadOf = (u: string) => squads.filter((s) => s.user_id === u).map((s) => s.player_id);
  const posOf = (pid: string) => profiles.find((p) => p.id === pid)?.position ?? null;
  const autoLineup = (u: string): string[] => {
    const sq = squadOf(u);
    const gk = sq.find((p) => posOf(p) === 'Gardien');
    const field = sq.filter((p) => p !== gk).slice(0, 4);
    return [gk ?? '', ...field];
  };
  const lineupFor = (u: string, fiveDate: string) => {
    const before = lineups
      .filter((l) => l.user_id === u)
      .map((l) => ({ l, d: fives.find((f) => f.id === l.five_id)?.date ?? '' }))
      .filter((x) => x.d && x.d <= fiveDate)
      .sort((a, b) => (a.d < b.d ? 1 : -1));
    return before[0]?.l.players ?? autoLineup(u); // sinon : dernière compo, ou compo auto
  };

  const journees: Journee[] = played.map((five, index) => {
    const rate = (pid: string) => ratings.find((r) => r.five_id === five.id && r.user_id === pid)?.rating ?? 0;
    const lu: Record<string, string[]> = {};
    ids.forEach((u) => (lu[u] = lineupFor(u, five.date)));
    const total = (u: string) => lu[u].reduce((a, pid) => a + (pid ? rate(pid) : 0), 0);
    const { leg, pairs } = fixturesFor(ids, index);
    const fixtures = pairs.map(([h, a]) => {
      const ht = total(h);
      const at = a ? total(a) : 0;
      return { home: h, away: a, homeTotal: ht, awayTotal: at, homeGoals: goalsFromTotal(ht), awayGoals: a ? goalsFromTotal(at) : 0 };
    });
    return { index, leg, five, fixtures, lineups: lu };
  });

  // Classement
  const table = new Map<string, StandingRow>();
  mv.forEach((m) => table.set(m.user_id, { member: m, played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, points: 0, total: 0 }));
  journees.forEach((j) =>
    j.fixtures.forEach((f) => {
      const h = table.get(f.home);
      if (!h) return;
      h.total += f.homeTotal;
      if (!f.away) return;
      const a = table.get(f.away)!;
      a.total += f.awayTotal;
      h.played++;
      a.played++;
      h.gf += f.homeGoals;
      h.ga += f.awayGoals;
      a.gf += f.awayGoals;
      a.ga += f.homeGoals;
      if (f.homeGoals > f.awayGoals) {
        h.won++;
        a.lost++;
        h.points += 3;
      } else if (f.homeGoals < f.awayGoals) {
        a.won++;
        h.lost++;
        a.points += 3;
      } else {
        h.drawn++;
        a.drawn++;
        h.points++;
        a.points++;
      }
    }),
  );
  const standings = [...table.values()].sort((x, y) => y.points - x.points || y.gf - y.ga - (x.gf - x.ga) || y.total - x.total);

  // Prochain five (pas encore noté, pas encore passé de plus de 3 h) ; plus rien à composer une fois la saison finie
  const nextFive = finished
    ? null
    : (fives.find((f) => !ratedFiveIds.has(f.id) && new Date(f.date).getTime() > Date.now() - 3 * 3600_000) ?? null);
  // Fin de saison : le créateur passe la ligue en « Terminée » (une seule fois) et tous les managers apprennent le champion
  if (finished && league.status !== 'termine' && league.created_by === me) {
    const champion = standings[0]?.member.team_name ?? '';
    backend
      .rpc('finish_league', { league: league.id, champion })
      .then(() => backend.update('manager_leagues', league.id, { status: 'termine' }))
      .catch(() => {});
  }
  const nextSignups = nextFive
    ? (await backend.list<FiveSignup>('five_signups', { eq: { five_id: nextFive.id } })).flatMap((s) => (s.user_id ? [s.user_id] : []))
    : [];
  const myLineup = me && nextFive ? (lineups.find((l) => l.user_id === me && l.five_id === nextFive.id)?.players ?? null) : null;

  return {
    league,
    me,
    isCreator: league.created_by === me,
    members: mv,
    mine: mv.find((m) => m.user_id === me) ?? null,
    pool,
    squads,
    myBids,
    ratings,
    journees,
    standings,
    totalRounds,
    finished,
    champion: finished ? (standings[0] ?? null) : null,
    nextFive,
    nextSignups,
    myLineup,
  };
}

/* ---------- Mercato ---------- */

export async function setBid(leagueId: string, playerId: string, amount: number) {
  const me = await backend.userId();
  if (!me) return;
  const mine = await backend.list<ManagerBid>('manager_bids', { eq: { league_id: leagueId, user_id: me, player_id: playerId } });
  if (amount <= 0) {
    if (mine[0]) await backend.remove('manager_bids', mine[0].id);
    return;
  }
  if (mine[0]) await backend.update('manager_bids', mine[0].id, { amount });
  else await backend.insert('manager_bids', { league_id: leagueId, user_id: me, player_id: playerId, amount });
}

/**
 * Clôture du mercato (créateur de la ligue) : les offres sont traitées de la plus haute à la plus basse ;
 * un joueur va au plus offrant, si celui-ci a encore le budget et de la place dans son effectif.
 */
export async function closeMercato(b: LeagueBundle) {
  if (!b.isCreator) throw new FriendlyError('Seul le créateur de la ligue peut clôturer le mercato.');
  if (b.members.length < MANAGER.minManagers) {
    throw new FriendlyError(`Il faut au moins ${MANAGER.minManagers} managers (${b.members.length} pour l'instant).`);
  }
  await backend.update('manager_leagues', b.league.id, { status: 'en_cours', started_at: new Date().toISOString() });
  const bids = await backend.list<ManagerBid>('manager_bids', { eq: { league_id: b.league.id } }); // visibles une fois le mercato clos
  const budget = new Map(b.members.map((m) => [m.user_id, b.league.budget]));
  const count = new Map(b.members.map((m) => [m.user_id, 0]));
  const taken = new Set<string>();
  const sorted = [...bids].sort((x, y) => y.amount - x.amount || x.id.localeCompare(y.id));
  for (const bid of sorted) {
    if (taken.has(bid.player_id)) continue;
    if ((budget.get(bid.user_id) ?? 0) < bid.amount) continue;
    if ((count.get(bid.user_id) ?? 0) >= MANAGER.squadMax) continue;
    taken.add(bid.player_id);
    budget.set(bid.user_id, (budget.get(bid.user_id) ?? 0) - bid.amount);
    count.set(bid.user_id, (count.get(bid.user_id) ?? 0) + 1);
    await backend.insert('manager_squads', { league_id: b.league.id, user_id: bid.user_id, player_id: bid.player_id, price: bid.amount });
  }
}

export function budgetLeft(b: LeagueBundle, userId: string) {
  return b.league.budget - b.squads.filter((s) => s.user_id === userId).reduce((a, s) => a + s.price, 0);
}

/** Recrue libre après le mercato (joueur non pris). */
export async function freeSign(b: LeagueBundle, playerId: string) {
  if (!b.me) return;
  if (b.squads.some((s) => s.player_id === playerId)) throw new FriendlyError('Ce joueur est déjà pris.');
  if (b.squads.filter((s) => s.user_id === b.me).length >= MANAGER.squadMax) throw new FriendlyError('Ton effectif est complet.');
  if (budgetLeft(b, b.me) < MANAGER.freeSigningPrice) throw new FriendlyError('Budget insuffisant.');
  await backend.insert('manager_squads', { league_id: b.league.id, user_id: b.me, player_id: playerId, price: MANAGER.freeSigningPrice });
}

export async function releasePlayer(squadId: string) {
  await backend.remove('manager_squads', squadId);
}

export async function saveLineup(b: LeagueBundle, players: string[]) {
  if (!b.me || !b.nextFive) return;
  const existing = await backend.list<ManagerLineup>('manager_lineups', {
    eq: { league_id: b.league.id, user_id: b.me, five_id: b.nextFive.id },
  });
  if (existing[0]) await backend.update('manager_lineups', existing[0].id, { players });
  else await backend.insert('manager_lineups', { league_id: b.league.id, user_id: b.me, five_id: b.nextFive.id, players });
}

/* ---------- Supprimer / quitter (pendant le mercato seulement) ---------- */

/** Le créateur supprime sa ligue tant qu'elle n'est pas lancée (pas assez de monde, erreur…). */
export async function deleteLeague(b: LeagueBundle) {
  if (!b.isCreator) throw new FriendlyError('Seul le créateur peut supprimer la ligue.');
  if (b.league.status !== 'mercato') throw new FriendlyError('Une ligue lancée ne peut plus être supprimée.');
  await backend.remove('manager_leagues', b.league.id);
}

/** Un manager quitte la ligue pendant le mercato (ses offres partent avec lui). */
export async function leaveLeague(b: LeagueBundle) {
  if (!b.mine) return;
  if (b.isCreator) throw new FriendlyError('Le créateur ne peut pas quitter sa ligue : il peut la supprimer.');
  if (b.league.status !== 'mercato') throw new FriendlyError('Une ligue lancée ne peut plus être quittée.');
  for (const bid of b.myBids) await backend.remove('manager_bids', bid.id);
  await backend.remove('manager_members', b.mine.id);
}
