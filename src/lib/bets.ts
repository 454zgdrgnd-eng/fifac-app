import { backend, FriendlyError } from './backend';
import { findCareer, getCareersCached, nickOf, type Career } from './career';
import type { Bet, BetCategory, BetEntry, BetKind } from './types';

/** Modèles de paris proposés au président : il choisit, ajuste le titre, le nombre de choix et les points. */
export const BET_TEMPLATES: Record<
  BetCategory,
  { label: string; icon: string; kind: BetKind; pick_count: number; points: number; title: string; hint: string }
> = {
  totw: {
    label: 'Équipe de la semaine',
    icon: 'people',
    kind: 'players',
    pick_count: 5,
    points: 2,
    title: 'Équipe de la semaine',
    hint: 'Choisis les 5 joueurs de la prochaine équipe de la semaine.',
  },
  potm: {
    label: 'Joueur du mois',
    icon: 'star',
    kind: 'players',
    pick_count: 1,
    points: 10,
    title: 'Joueur du mois',
    hint: 'Qui sera le joueur du mois ?',
  },
  gotm: {
    label: 'Gardien du mois',
    icon: 'hand-left',
    kind: 'players',
    pick_count: 1,
    points: 10,
    title: 'Gardien du mois',
    hint: 'Qui sera le gardien du mois ?',
  },
  ballon: {
    label: "Ballon d'Or",
    icon: 'trophy',
    kind: 'players',
    pick_count: 1,
    points: 30,
    title: "Ballon d'Or de la saison",
    hint: "Qui gagnera le Ballon d'Or ?",
  },
  soulier: {
    label: "Soulier d'or",
    icon: 'football',
    kind: 'players',
    pick_count: 1,
    points: 20,
    title: "Soulier d'or de la saison",
    hint: 'Qui finira meilleur buteur ?',
  },
  yashin: {
    label: 'Trophée Yashin',
    icon: 'hand-left',
    kind: 'players',
    pick_count: 1,
    points: 20,
    title: 'Trophée Yashin de la saison',
    hint: 'Qui sera le meilleur gardien ?',
  },
  selection: {
    label: 'Sélection',
    icon: 'list',
    kind: 'players',
    pick_count: 8,
    points: 2,
    title: 'Les joueurs appelés',
    hint: 'Choisis les joueurs qui seront appelés.',
  },
  winner: {
    label: 'Vainqueur de tournoi',
    icon: 'medal',
    kind: 'team',
    pick_count: 1,
    points: 15,
    title: 'Vainqueur du tournoi',
    hint: 'Quelle équipe va gagner ?',
  },
  award: {
    label: 'Récompense de tournoi',
    icon: 'ribbon',
    kind: 'players',
    pick_count: 1,
    points: 10,
    title: 'Meilleur joueur du tournoi',
    hint: 'Qui aura cette récompense ?',
  },
  other: { label: 'Autre question', icon: 'help-circle', kind: 'choice', pick_count: 1, points: 5, title: '', hint: 'Choisis ta réponse.' },
};

export interface PlayerChoice {
  id: string;
  name: string;
  nick: string | null;
}

/** Tous les joueurs FIFAC (comptes et historique), par prénom et nom. */
export async function getPlayerChoices(): Promise<PlayerChoice[]> {
  const careers = await getCareersCached();
  return careers.map((c) => ({ id: c.profile.id, name: c.cardName, nick: nickOf(c) })).sort((a, b) => a.name.localeCompare(b.name, 'fr'));
}

/** Un joueur choisi peut avoir relié son compte depuis : on compare toujours avec son id actuel. */
const canonOf = (careers: Career[]) => (id: string) =>
  findCareer(careers, { name: id.startsWith('n:') ? id.slice(2) : '', profile_id: id })?.profile.id ?? id;

/** Nom à afficher pour un choix (joueur : prénom et nom ; équipe ou réponse : tel quel). */
export const labelOf = (careers: Career[] | null, bet: Bet, pick: string) => {
  if (bet.kind !== 'players' || !careers) return pick;
  return findCareer(careers, { name: pick.startsWith('n:') ? pick.slice(2) : '', profile_id: pick })?.cardName ?? pick.replace(/^n:/, '');
};

/** Points d'un choix : ceux fixés par le président pour ce joueur / cette équipe, sinon les points du pari. */
export function pointsFor(bet: Bet, pick: string, careers?: Career[] | null) {
  const odds = bet.odds ?? {};
  if (odds[pick] != null) return odds[pick];
  if (careers && bet.kind === 'players') {
    const canon = canonOf(careers);
    const c = canon(pick);
    for (const [k, v] of Object.entries(odds)) if (canon(k) === c) return v;
  }
  return bet.points;
}

const hasOdds = (bet: Bet) => Object.keys(bet.odds ?? {}).length > 0;

/** Règle des points, en clair. */
export function ruleOf(bet: Bet) {
  const many = bet.pick_count > 1 ? `${bet.pick_count} ${bet.kind === 'players' ? 'joueurs' : 'choix'} · ` : '';
  if (hasOdds(bet)) return `${many}points selon le ${bet.kind === 'players' ? 'joueur' : 'choix'}`;
  if (bet.pick_count > 1) return `${many}+${bet.points} pts par ${bet.kind === 'players' ? 'joueur trouvé' : 'bonne réponse'}`;
  return `+${bet.points} pts si tu as bon`;
}

export const betIsOpen = (b: Bet) => b.status === 'ouvert' && (!b.closes_at || new Date(b.closes_at).getTime() > Date.now());

/**
 * Points gagnés : la somme des points des bons choix (points gardés au moment du pari),
 * null tant que le président n'a pas donné la réponse.
 */
export function betPoints(b: Bet, e: BetEntry | null, careers: Career[]) {
  if (b.status !== 'regle' || !b.answer || !e) return null;
  const canon = b.kind === 'players' ? canonOf(careers) : (x: string) => x;
  const answer = new Set(b.answer.map(canon));
  return e.picks.reduce((sum, p, i) => (answer.has(canon(p)) ? sum + (e.pick_points?.[i] ?? pointsFor(b, p, careers)) : sum), 0);
}

export interface BetView {
  bet: Bet;
  mine: BetEntry | null;
  open: boolean;
  players: number; // nombre de membres qui ont parié
  points: number | null;
}

export async function getBets(): Promise<{ me: string | null; bets: BetView[]; entries: BetEntry[]; careers: Career[] }> {
  const [bets, entries, me, careers] = await Promise.all([
    backend.list<Bet>('bets', { order: { column: 'created_at', ascending: false } }).catch(() => [] as Bet[]),
    backend.list<BetEntry>('bet_entries').catch(() => [] as BetEntry[]),
    backend.userId(),
    getCareersCached().catch(() => [] as Career[]),
  ]);
  return {
    me,
    entries,
    careers,
    bets: bets.map((bet) => {
      const mine = entries.find((e) => e.bet_id === bet.id && e.user_id === me) ?? null;
      return {
        bet,
        mine,
        open: betIsOpen(bet),
        players: entries.filter((e) => e.bet_id === bet.id).length,
        points: betPoints(bet, mine, careers),
      };
    }),
  };
}

export async function getBet(id: string) {
  const all = await getBets();
  return { ...all, view: all.bets.find((b) => b.bet.id === id) ?? null };
}

/** Valider son pari : définitif, on ne peut plus le changer ensuite. */
export async function placeBet(bet: Bet, picks: string[]) {
  const me = await backend.userId();
  if (!me) throw new FriendlyError('Connecte-toi pour parier.');
  if (!betIsOpen(bet)) throw new FriendlyError('Trop tard, les paris sont fermés.');
  const uniq = [...new Set(picks)];
  if (uniq.length !== bet.pick_count) throw new FriendlyError(`Choisis ${bet.pick_count} réponse${bet.pick_count > 1 ? 's' : ''}.`);
  const mine = await backend.list<BetEntry>('bet_entries', { eq: { bet_id: bet.id, user_id: me } });
  if (mine.length) throw new FriendlyError('Tu as déjà validé ce pari : il ne peut plus être changé.');
  const careers = await getCareersCached().catch(() => [] as Career[]);
  await backend.insert('bet_entries', {
    bet_id: bet.id,
    user_id: me,
    picks: uniq,
    pick_points: uniq.map((p) => pointsFor(bet, p, careers)),
    created_at: new Date().toISOString(),
  });
}

/* ---------- Président ---------- */

export async function createBet(b: Omit<Bet, 'id' | 'status' | 'answer' | 'created_at'>) {
  if (!b.title.trim()) throw new FriendlyError('Donne un titre au pari.');
  if (b.kind !== 'players' && (!b.options || b.options.length < 2)) throw new FriendlyError('Ajoute au moins 2 choix.');
  if (b.pick_count < 1) throw new FriendlyError('Au moins 1 choix à faire.');
  await backend.insert('bets', { ...b, title: b.title.trim(), status: 'ouvert', answer: null, created_at: new Date().toISOString() });
}

/** Le président change les points d'un joueur / d'un choix (les paris déjà validés gardent leurs points). */
export const setOdds = (id: string, odds: Record<string, number>) => backend.update('bets', id, { odds });

/** Fermer les paris tout de suite (avant la date prévue). */
export const closeBet = (id: string) => backend.update('bets', id, { closes_at: new Date().toISOString() });

/** Donner la bonne réponse : les points sont distribués. */
export const settleBet = (id: string, answer: string[]) =>
  backend.update('bets', id, { status: 'regle', answer, closes_at: new Date().toISOString() });

/** Revenir sur une réponse (erreur de saisie). */
export const reopenSettlement = (id: string) => backend.update('bets', id, { status: 'ouvert', answer: null });

export async function deleteBet(id: string) {
  const entries = await backend.list<BetEntry>('bet_entries', { eq: { bet_id: id } });
  for (const e of entries) await backend.remove('bet_entries', e.id);
  await backend.remove('bets', id);
}
