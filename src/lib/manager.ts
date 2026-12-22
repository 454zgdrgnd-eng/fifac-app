import { MANAGER } from '@/config';
import { backend, FriendlyError } from './backend';
import { getCareersCached, type Career } from './career';
import { CARD_KINDS, type EarnedCard } from './cards';
import type {
  Five,
  FiveRating,
  FiveSignup,
  ManagerBid,
  ManagerCardBid,
  ManagerCardDrop,
  ManagerLeague,
  ManagerLineup,
  ManagerListing,
  ManagerMember,
  ManagerSquad,
  ManagerTx,
  Position,
  Profile,
} from './types';

/* =====================================================================
   FIFAC Manager — ligues de 5 à 10 managers, mercato aux enchères,
   compo de 5 (GB, 2 DEF, 2 ATT) et duels à chaque five, sur les notes
   données par les organisateurs.
   Pièces : chaque duel en rapporte (victoire, nul, défaite). Chaque carte
   révélée par le Président part aux enchères 24 h dans chaque ligue.
   Mercato d'hiver après la phase aller : ventes entre coachs, vente à la
   banque, enchères sur les joueurs libres.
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

/** Une carte aux enchères : nouvelle carte révélée (24 h) ou carte libre au mercato d'hiver. */
export interface Auction {
  player: Career;
  /** Version : 'base' (carte or) ou l'identifiant de la carte spéciale. */
  cardId: string;
  card: EarnedCard | null;
  rating: number;
  bonus: number;
  endsAt: string;
  start: number;
  myBid: ManagerCardBid | null;
}

/** Version d'une carte d'un effectif : sa note et son bonus par match (note de la version − note de la carte or). */
export interface Version {
  card: EarnedCard | null;
  rating: number;
  bonus: number;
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
  careers: Career[];
  /** Pièces de chaque manager. */
  balance: Map<string, number>;
  /** Pièces gagnées en duels. */
  earnings: Map<string, number>;
  versionOf: (s: ManagerSquad) => Version;
  /** Nouvelles cartes aux enchères en ce moment. */
  drops: Auction[];
  /** Enchères terminées (les plus récentes d'abord). */
  results: ManagerCardDrop[];
  /** Mercato d'hiver : ouvert jusqu'à cette date, sinon null. */
  transferUntil: string | null;
  /** Date d'ouverture automatique (fin de la phase aller), si on n'y est pas encore. */
  transferAuto: string | null;
  listings: ManagerListing[];
  /** Cartes libres aux enchères pendant le mercato d'hiver. */
  freeAuctions: Auction[];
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
  const [members, profiles, squads0, ratings, fives, lineups, myBids, careers, tx0, listings, cardBids, drops0] = await Promise.all([
    backend.list<ManagerMember>('manager_members', { eq: { league_id: id }, order: { column: 'id' } }),
    backend.list<Profile>('profiles'),
    backend.list<ManagerSquad>('manager_squads', { eq: { league_id: id } }),
    backend.list<FiveRating>('five_ratings'),
    backend.list<Five>('fives', { order: { column: 'date' } }),
    backend.list<ManagerLineup>('manager_lineups', { eq: { league_id: id } }),
    me ? backend.list<ManagerBid>('manager_bids', { eq: { league_id: id, user_id: me } }) : Promise.resolve([] as ManagerBid[]),
    getCareersCached().catch(() => [] as Career[]),
    backend.list<ManagerTx>('manager_tx', { eq: { league_id: id } }).catch(() => [] as ManagerTx[]),
    backend.list<ManagerListing>('manager_listings', { eq: { league_id: id } }).catch(() => [] as ManagerListing[]),
    backend.list<ManagerCardBid>('manager_card_bids', { eq: { league_id: id } }).catch(() => [] as ManagerCardBid[]),
    backend.list<ManagerCardDrop>('manager_card_drops', { eq: { league_id: id } }).catch(() => [] as ManagerCardDrop[]),
  ]);
  let squads = squads0;
  let tx = tx0;
  let results = drops0;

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
  // Seuls les fives officiels comptent (l'entraînement ne fait pas de journée)
  const played = fives
    .filter((f) => f.kind !== 'entrainement' && ratedFiveIds.has(f.id) && new Date(f.date).getTime() >= started)
    .slice(0, totalRounds);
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

  // Versions des cartes : une carte spéciale vaut son écart de note avec la carte or, à chaque match joué
  const careerOf = (pid: string) => careers.find((c) => c.profile.id === pid) ?? null;
  const versionOf = (sq: ManagerSquad): Version => {
    const c = careerOf(sq.player_id);
    const gold = c?.rating ?? 0;
    const card = sq.card_id && sq.card_id !== 'base' ? (c?.allCards.find((x) => x.uid === sq.card_id) ?? null) : null;
    const rating = card?.rating ?? gold;
    return { card, rating, bonus: card ? rating - gold : 0 };
  };

  const journees: Journee[] = played.map((five, index) => {
    const rate = (pid: string) => ratings.find((r) => r.five_id === five.id && r.user_id === pid)?.rating ?? 0;
    const lu: Record<string, string[]> = {};
    ids.forEach((u) => (lu[u] = lineupFor(u, five.date)));
    const bonusOf = (u: string, pid: string) => {
      const sq = squads.find((x) => x.user_id === u && x.player_id === pid);
      return sq ? versionOf(sq).bonus : 0;
    };
    // Un joueur absent (0) ne profite pas du bonus de sa carte
    const total = (u: string) => lu[u].reduce((a, pid) => a + (pid && rate(pid) > 0 ? rate(pid) + bonusOf(u, pid) : 0), 0);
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

  // Pièces : gains des duels + achats et ventes (avant les mouvements enregistrés : les prix du mercato)
  // Pièces des duels de chaque journée ; Supabase les enregistre une seule fois (il vérifie qu'elles sont cohérentes)
  const C = MANAGER.coins;
  const coinsOf = (j: Journee) => {
    const m = new Map(ids.map((u) => [u, 0]));
    j.fixtures.forEach((f) => {
      if (!f.away) return;
      const [h, a] = f.homeGoals > f.awayGoals ? [C.win, C.loss] : f.homeGoals < f.awayGoals ? [C.loss, C.win] : [C.draw, C.draw];
      m.set(f.home, h);
      m.set(f.away, a);
    });
    return m;
  };
  const recorded = new Set(
    (await backend.list<{ five_id: string }>('manager_journees', { eq: { league_id: id } }).catch(() => null))?.map((x) => x.five_id) ?? [],
  );
  const isMember = mv.some((m) => m.user_id === me);
  const toRecord = journees.filter((j) => !recorded.has(j.five.id));
  if (isMember && toRecord.length && league.status !== 'mercato') {
    let done = false;
    for (const j of toRecord) {
      const results = [...coinsOf(j).entries()].map(([user, coins]) => ({ user, coins }));
      await backend
        .rpc('manager_record_journee', { league: id, five: j.five.id, results })
        .then(() => {
          recorded.add(j.five.id);
          done = true;
        })
        .catch(() => {});
    }
    if (done) tx = await backend.list<ManagerTx>('manager_tx', { eq: { league_id: id } }).catch(() => tx);
  }
  // Gains déjà enregistrés + ceux d'une journée pas encore enregistrée (affichés en attendant)
  const earnings = new Map(ids.map((u) => [u, 0]));
  tx.filter((t) => t.reason === 'Duel').forEach((t) => earnings.set(t.user_id, (earnings.get(t.user_id) ?? 0) + t.amount));
  const pending = new Map(ids.map((u) => [u, 0]));
  journees.filter((j) => !recorded.has(j.five.id)).forEach((j) => coinsOf(j).forEach((c, u) => pending.set(u, (pending.get(u) ?? 0) + c)));
  pending.forEach((c, u) => earnings.set(u, (earnings.get(u) ?? 0) + c));

  // Mercato d'hiver : 7 jours après la dernière journée aller (ou ouvert / fermé à la main par le créateur)
  const now = Date.now();
  const half = totalRounds / 2;
  const lastAller = half && journees.length >= half ? journees[half - 1].five.date : null;
  const autoStart = lastAller ? new Date(lastAller).getTime() : null;
  const autoEnd = autoStart ? autoStart + MANAGER.transferDays * 86_400_000 : null;
  const manual = league.transfer_until ? new Date(league.transfer_until).getTime() : null;
  let until: number | null = null;
  if (league.status === 'en_cours' && !finished) {
    if (manual && manual > now) until = manual;
    else if (autoStart && autoEnd && now >= autoStart && now < autoEnd && !(manual && manual >= autoStart)) until = autoEnd;
  }
  const transferUntil = until ? new Date(until).toISOString() : null;
  const transferAuto = !transferUntil && autoStart == null && league.status === 'en_cours' && !finished ? 'après la phase aller' : null;

  // Enchères : chaque carte révélée depuis le lancement de la ligue, 24 h
  const myCardBids = cardBids.filter((x) => x.user_id === me);
  const settled = (pid: string, card: string, ends: string) =>
    results.some((r) => r.player_id === pid && r.card_id === card && new Date(r.ends_at).getTime() === new Date(ends).getTime());
  const allDrops: Auction[] = [];
  if (league.status === 'en_cours' && league.started_at) {
    const since = new Date(league.started_at).getTime();
    careers
      .filter((c) => c.hasAccount)
      .forEach((c) =>
        c.allCards
          .filter((x) => x.revealedAt && new Date(x.revealedAt).getTime() >= since && x.kind !== 'arbitre')
          .forEach((x) => {
            const endsAt = new Date(new Date(x.revealedAt!).getTime() + MANAGER.dropHours * 3_600_000).toISOString();
            const rating = x.rating ?? c.rating;
            allDrops.push({
              player: c,
              cardId: x.uid,
              card: x,
              rating,
              bonus: rating - c.rating,
              endsAt,
              start: MANAGER.dropStart[CARD_KINDS[x.kind].tier],
              myBid: myCardBids.find((bd) => bd.card_id === x.uid && bd.player_id === c.profile.id) ?? null,
            });
          }),
      );
  }
  // Enchères terminées pas encore réglées : n'importe quel membre les règle (une seule fois)
  const toSettle = [
    ...allDrops
      .filter((d) => new Date(d.endsAt).getTime() <= now)
      .map((d) => ({ player: d.player.profile.id, card: d.cardId, ends: d.endsAt })),
    ...cardBids
      .filter((bd) => new Date(bd.ends_at).getTime() <= now)
      .map((bd) => ({ player: bd.player_id, card: bd.card_id, ends: bd.ends_at })),
  ].filter(
    (x, i, arr) =>
      !settled(x.player, x.card, x.ends) && arr.findIndex((y) => y.player === x.player && y.card === x.card && y.ends === x.ends) === i,
  );
  if (isMember && toSettle.length) {
    for (const x of toSettle.slice(0, 20))
      await backend.rpc('manager_settle_drop', { league: id, player: x.player, card: x.card, ends: x.ends }).catch(() => {});
    [squads, tx, results] = await Promise.all([
      backend.list<ManagerSquad>('manager_squads', { eq: { league_id: id } }),
      backend.list<ManagerTx>('manager_tx', { eq: { league_id: id } }).catch(() => tx),
      backend.list<ManagerCardDrop>('manager_card_drops', { eq: { league_id: id } }).catch(() => results),
    ]);
  }
  const drops = allDrops.filter((d) => new Date(d.endsAt).getTime() > now);

  // Mercato d'hiver : les cartes libres (cartes or sans coach, cartes spéciales restées sans preneur)
  const freeAuctions: Auction[] = [];
  if (transferUntil) {
    const owned = new Set(squads.map((x) => `${x.player_id}|${x.card_id ?? 'base'}`));
    const bidFor = (pid: string, card: string) =>
      myCardBids.find((bd) => bd.player_id === pid && bd.card_id === card && new Date(bd.ends_at).getTime() === until) ?? null;
    careers
      .filter((c) => c.hasAccount && !owned.has(`${c.profile.id}|base`) && pool.some((p) => p.id === c.profile.id))
      .forEach((c) =>
        freeAuctions.push({
          player: c,
          cardId: 'base',
          card: null,
          rating: c.rating,
          bonus: 0,
          endsAt: transferUntil,
          start: MANAGER.freeSigningPrice,
          myBid: bidFor(c.profile.id, 'base'),
        }),
      );
    allDrops
      .filter((d) => new Date(d.endsAt).getTime() <= now && !owned.has(`${d.player.profile.id}|${d.cardId}`))
      .forEach((d) => freeAuctions.push({ ...d, endsAt: transferUntil, myBid: bidFor(d.player.profile.id, d.cardId) }));
  }

  // Solde (le même que Supabase) : budget de départ + tous les mouvements enregistrés (gains des duels, achats, ventes)
  // + les gains d'une journée pas encore enregistrée. Ligues d'avant les mouvements : les prix payés au mercato.
  const balance = new Map(
    ids.map((u) => {
      const moves = tx.length
        ? tx.filter((t) => t.user_id === u).reduce((a, t) => a + t.amount, 0)
        : -squads.filter((x) => x.user_id === u).reduce((a, x) => a + x.price, 0);
      return [u, league.budget + moves + (pending.get(u) ?? 0)];
    }),
  );

  // Prochain five (pas encore noté, pas encore passé de plus de 3 h) ; plus rien à composer une fois la saison finie
  const nextFive = finished
    ? null
    : (fives.find((f) => f.kind !== 'entrainement' && !ratedFiveIds.has(f.id) && new Date(f.date).getTime() > Date.now() - 3 * 3600_000) ??
      null);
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
    careers,
    balance,
    earnings,
    versionOf,
    drops,
    results: [...results].sort((a, b) => (a.ends_at < b.ends_at ? 1 : -1)),
    transferUntil,
    transferAuto,
    listings,
    freeAuctions,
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
    await backend.insert('manager_tx', {
      league_id: b.league.id,
      user_id: bid.user_id,
      amount: -bid.amount,
      reason: 'Mercato',
      created_at: new Date().toISOString(),
    });
  }
}

/** Pièces d'un manager. */
export const budgetLeft = (b: LeagueBundle, userId: string) => b.balance.get(userId) ?? 0;

/* ---------- Enchères des cartes et mercato d'hiver ---------- */

/** Offre secrète sur une carte aux enchères (0 : retirer l'offre). */
export async function bidCard(b: LeagueBundle, a: Auction, amount: number) {
  if (!b.me) return;
  if (amount > 0 && amount < a.start) throw new FriendlyError(`Mise de départ : ${a.start} pièces.`);
  if (amount > budgetLeft(b, b.me)) throw new FriendlyError(`Tu n'as que ${budgetLeft(b, b.me)} pièces.`);
  const mine = b.squads.filter((s) => s.user_id === b.me);
  const replaces = mine.some((s) => s.player_id === a.player.profile.id);
  if (amount > 0 && !replaces && mine.length >= MANAGER.squadMax)
    throw new FriendlyError(`Ton effectif est complet (${MANAGER.squadMax}). Vends un joueur d'abord.`);
  if (a.myBid) {
    if (amount <= 0) await backend.remove('manager_card_bids', a.myBid.id);
    else await backend.update('manager_card_bids', a.myBid.id, { amount });
    return;
  }
  if (amount <= 0) return;
  await backend.insert('manager_card_bids', {
    league_id: b.league.id,
    user_id: b.me,
    player_id: a.player.profile.id,
    card_id: a.cardId,
    ends_at: a.endsAt,
    amount,
    created_at: new Date().toISOString(),
  });
}

/** Mercato d'hiver : met une carte en vente à prix fixe (le premier qui l'achète l'emporte). */
export async function listCard(b: LeagueBundle, squad: ManagerSquad, price: number) {
  if (!b.me || !b.transferUntil) throw new FriendlyError("Le mercato d'hiver est fermé.");
  if (!(price >= 1 && price <= 9999)) throw new FriendlyError('Prix entre 1 et 9999 pièces.');
  await backend.insert('manager_listings', {
    league_id: b.league.id,
    squad_id: squad.id,
    seller: b.me,
    price: Math.round(price),
    created_at: new Date().toISOString(),
  });
}

export const unlistCard = (listingId: string) => backend.remove('manager_listings', listingId);

/** Achète une carte mise en vente par un autre coach. */
export async function buyListing(b: LeagueBundle, l: ManagerListing) {
  if (!b.me || !b.transferUntil) throw new FriendlyError("Le mercato d'hiver est fermé.");
  if (l.price > budgetLeft(b, b.me)) throw new FriendlyError(`Tu n'as que ${budgetLeft(b, b.me)} pièces.`);
  await backend.rpc('manager_buy_listing', { listing: l.id });
}

/** Vente rapide à la banque : la moitié du prix payé. */
export async function bankSell(b: LeagueBundle, squad: ManagerSquad) {
  if (!b.transferUntil) throw new FriendlyError("Le mercato d'hiver est fermé.");
  if (b.squads.filter((s) => s.user_id === b.me).length <= MANAGER.squadMin)
    throw new FriendlyError(`Garde au moins ${MANAGER.squadMin} joueurs : recrute avant de vendre.`);
  await backend.rpc('manager_bank_sell', { squad: squad.id });
}

/** Créateur : ouvre le mercato d'hiver pour 7 jours, ou le ferme. */
export async function setTransferWindow(b: LeagueBundle, open: boolean) {
  if (!b.isCreator) throw new FriendlyError('Seul le créateur de la ligue peut le faire.');
  const until = open ? new Date(Date.now() + MANAGER.transferDays * 86_400_000) : new Date();
  await backend.update('manager_leagues', b.league.id, { transfer_until: until.toISOString() });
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
