import { backend, FriendlyError } from './backend';
import { findCareer, getCareersCached, nickOf, type Career } from './career';
import { getSeason } from './season';
import type { Bet, BetCategory, BetEntry, BetKind, FiveSignup, Player, Profile, Registration, Team } from './types';

export type BetScope = 'five' | 'season' | 'tournament' | 'free';

export interface BetTemplate {
  label: string;
  icon: string;
  kind: BetKind;
  pick_count: number;
  points: number;
  title: string;
  hint: string;
  /** À quoi le pari se rattache : un five, la saison, une compétition, ou rien. */
  scope: BetScope;
  /** Réponses proposées d'office (questions Oui / Non…). */
  options?: string[];
}

/** Modèles de paris proposés au président : il choisit, ajuste le titre, le nombre de choix et les points. */
export const BET_TEMPLATES: Record<BetCategory, BetTemplate> = {
  totw: {
    label: 'Équipe de la semaine',
    icon: 'people',
    kind: 'players',
    pick_count: 5,
    points: 2,
    title: 'Équipe de la semaine',
    hint: 'Les 5 joueurs de la prochaine équipe de la semaine, parmi les inscrits du five.',
    scope: 'five',
  },
  potm: {
    label: 'Joueur du mois',
    icon: 'star',
    kind: 'players',
    pick_count: 1,
    points: 10,
    title: 'Joueur du mois',
    hint: 'Qui sera le joueur du mois ?',
    scope: 'season',
  },
  gotm: {
    label: 'Gardien du mois',
    icon: 'hand-left',
    kind: 'players',
    pick_count: 1,
    points: 10,
    title: 'Gardien du mois',
    hint: 'Qui sera le gardien du mois ?',
    scope: 'season',
  },
  ballon: {
    label: "Ballon d'Or",
    icon: 'trophy',
    kind: 'players',
    pick_count: 1,
    points: 30,
    title: "Ballon d'Or de la saison",
    hint: "Qui gagnera le Ballon d'Or ?",
    scope: 'season',
  },
  soulier: {
    label: "Soulier d'or",
    icon: 'football',
    kind: 'players',
    pick_count: 1,
    points: 20,
    title: "Soulier d'or de la saison",
    hint: 'Qui finira meilleur buteur de la saison ?',
    scope: 'season',
  },
  yashin: {
    label: "Main d'or",
    icon: 'hand-left',
    kind: 'players',
    pick_count: 1,
    points: 20,
    title: "Main d'or de la saison",
    hint: 'Qui sera le meilleur gardien ?',
    scope: 'season',
  },
  winner: {
    label: 'Vainqueur',
    icon: 'trophy',
    kind: 'team',
    pick_count: 1,
    points: 15,
    title: 'Vainqueur',
    hint: 'Quelle équipe va gagner ?',
    scope: 'tournament',
  },
  finalists: {
    label: 'Les finalistes',
    icon: 'git-merge',
    kind: 'team',
    pick_count: 2,
    points: 6,
    title: 'Les deux finalistes',
    hint: 'Quelles équipes iront en finale ?',
    scope: 'tournament',
  },
  semis: {
    label: 'Demi-finalistes',
    icon: 'git-network',
    kind: 'team',
    pick_count: 4,
    points: 3,
    title: 'Les demi-finalistes',
    hint: 'Quelles équipes iront en demi-finale ?',
    scope: 'tournament',
  },
  best_attack: {
    label: 'Meilleure attaque',
    icon: 'flame',
    kind: 'team',
    pick_count: 1,
    points: 8,
    title: 'Meilleure attaque',
    hint: 'Quelle équipe marquera le plus ?',
    scope: 'tournament',
  },
  top_scorer: {
    label: 'Meilleur buteur',
    icon: 'football',
    kind: 'players',
    pick_count: 1,
    points: 12,
    title: 'Meilleur buteur du tournoi',
    hint: "Qui finira Soulier d'or du tournoi ?",
    scope: 'tournament',
  },
  first_goal: {
    label: 'Premier buteur',
    icon: 'flash',
    kind: 'players',
    pick_count: 1,
    points: 10,
    title: 'Premier buteur du tournoi',
    hint: 'Qui marquera le premier but ?',
    scope: 'tournament',
  },
  mvp_final: {
    label: 'MVP de la finale',
    icon: 'star',
    kind: 'players',
    pick_count: 1,
    points: 12,
    title: 'MVP de la finale',
    hint: 'Qui sera le MVP de la finale ?',
    scope: 'tournament',
  },
  best_keeper: {
    label: 'Meilleur gardien',
    icon: 'hand-left',
    kind: 'players',
    pick_count: 1,
    points: 10,
    title: 'Meilleur gardien du tournoi',
    hint: 'Qui sera élu meilleur gardien ?',
    scope: 'tournament',
  },
  best_defender: {
    label: 'Meilleur défenseur',
    icon: 'shield',
    kind: 'players',
    pick_count: 1,
    points: 10,
    title: 'Meilleur défenseur du tournoi',
    hint: 'Qui sera élu meilleur défenseur ?',
    scope: 'tournament',
  },
  first_yellow: {
    label: 'Premier carton jaune',
    icon: 'square',
    kind: 'players',
    pick_count: 1,
    points: 10,
    title: 'Premier carton jaune',
    hint: 'Qui prendra le premier carton jaune ?',
    scope: 'tournament',
  },
  first_red: {
    label: 'Premier carton rouge',
    icon: 'square',
    kind: 'players',
    pick_count: 1,
    points: 15,
    title: 'Premier carton rouge',
    hint: 'Qui prendra le premier carton rouge ?',
    scope: 'tournament',
  },
  any_red: {
    label: 'Un carton rouge ?',
    icon: 'alert-circle',
    kind: 'choice',
    pick_count: 1,
    points: 4,
    title: 'Y aura-t-il un carton rouge ?',
    hint: 'Au moins un carton rouge pendant le tournoi ?',
    scope: 'tournament',
    options: ['Oui', 'Non'],
  },
  shootout: {
    label: 'Tirs au but ?',
    icon: 'locate',
    kind: 'choice',
    pick_count: 1,
    points: 4,
    title: 'Une séance de tirs au but ?',
    hint: 'Au moins un match se finira aux tirs au but ?',
    scope: 'tournament',
    options: ['Oui', 'Non'],
  },
  total_goals: {
    label: 'Nombre de buts',
    icon: 'stats-chart',
    kind: 'choice',
    pick_count: 1,
    points: 6,
    title: 'Combien de buts dans le tournoi ?',
    hint: 'Tous les buts de tous les matchs.',
    scope: 'tournament',
    options: ['Moins de 30', '30 à 45', '46 à 60', 'Plus de 60'],
  },
  selection: {
    label: 'Sélection',
    icon: 'list',
    kind: 'players',
    pick_count: 8,
    points: 2,
    title: 'Les joueurs appelés',
    hint: 'Qui sera appelé ?',
    scope: 'tournament',
  },
  award: {
    label: 'Autre récompense',
    icon: 'ribbon',
    kind: 'players',
    pick_count: 1,
    points: 10,
    title: 'Récompense du tournoi',
    hint: 'Qui aura cette récompense ?',
    scope: 'tournament',
  },
  other: {
    label: 'Question libre',
    icon: 'help-circle',
    kind: 'choice',
    pick_count: 1,
    points: 5,
    title: '',
    hint: 'Choisis ta réponse.',
    scope: 'free',
  },
};

/** Les modèles rangés pour le président. */
export const TEMPLATE_SECTIONS: { title: string; cats: BetCategory[] }[] = [
  { title: 'Fives', cats: ['totw'] },
  { title: 'Saison', cats: ['potm', 'gotm', 'ballon', 'soulier', 'yashin'] },
  {
    title: 'Compétition',
    cats: [
      'winner',
      'finalists',
      'semis',
      'best_attack',
      'top_scorer',
      'first_goal',
      'mvp_final',
      'best_keeper',
      'best_defender',
      'first_yellow',
      'first_red',
      'any_red',
      'shootout',
      'total_goals',
      'selection',
      'award',
    ],
  },
  { title: 'Autre', cats: ['other'] },
];

/** Groupe d'un pari pour les membres : une compétition, l'équipe de la semaine, les joueurs du mois… */
export interface BetGroup {
  key: string;
  title: string;
  icon: string;
}

export function groupOf(b: Bet, tournamentName: (id: string) => string | null, fiveName?: (id: string) => string | null): BetGroup {
  if (b.tournament_id)
    return { key: `t:${b.tournament_id}`, title: `Pronos · ${tournamentName(b.tournament_id) ?? 'Compétition'}`, icon: 'trophy' };
  // Une liste par five : « Équipe de la semaine · Five du 3 janvier »
  if (b.category === 'totw' && b.five_id) {
    const f = fiveName?.(b.five_id);
    return { key: `f:${b.five_id}`, title: f ? `Équipe de la semaine · ${f}` : 'Équipe de la semaine', icon: 'people' };
  }
  if (b.category === 'totw') return { key: 'c:totw', title: 'Équipe de la semaine', icon: 'people' };
  if (b.category === 'potm' || b.category === 'gotm') {
    // Une liste par mois : « Joueurs du mois · janvier 2027 »
    const m = b.closes_at ? new Date(b.closes_at).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }) : null;
    return { key: `c:month:${m ?? ''}`, title: m ? `Joueurs du mois · ${m}` : 'Joueurs du mois', icon: 'star' };
  }
  if (b.category === 'ballon' || b.category === 'soulier' || b.category === 'yashin')
    return { key: 'c:season', title: 'Trophées de la saison', icon: 'medal' };
  return { key: 'c:other', title: 'Autres pronos', icon: 'help-circle' };
}

export interface PlayerChoice {
  id: string;
  name: string;
  nick: string | null;
}

/**
 * Joueurs proposés pour un pari : seulement ceux qui jouent vraiment.
 * - compétition : les joueurs de ses équipes et ses inscrits ;
 * - five : les inscrits du five ;
 * - saison : les joueurs de la saison (compétitions, équipes de la semaine) et les inscrits aux fives.
 */
export async function getPlayerChoices(ctx?: {
  tournament_id?: string | null;
  five_id?: string | null;
  category?: BetCategory;
}): Promise<PlayerChoice[]> {
  const careers = await getCareersCached();
  const out = new Map<string, PlayerChoice>();
  const add = (name: string, profileId?: string | null) => {
    if (!name?.trim()) return;
    const c = findCareer(careers, { name, profile_id: profileId });
    const choice = c ? { id: c.profile.id, name: c.cardName, nick: nickOf(c) } : { id: `n:${name.trim()}`, name: name.trim(), nick: null };
    if (!out.has(choice.id)) out.set(choice.id, choice);
  };
  const scope = ctx?.category ? BET_TEMPLATES[ctx.category].scope : 'season';

  if (ctx?.tournament_id) {
    const [teams, regs] = await Promise.all([
      backend.list<Team>('teams', { eq: { tournament_id: ctx.tournament_id } }),
      backend.list<Registration>('registrations', { eq: { tournament_id: ctx.tournament_id } }).catch(() => [] as Registration[]),
    ]);
    const ids = teams.map((t) => t.id);
    const players = ids.length ? await backend.list<Player>('players', { in: { column: 'team_id', values: ids } }) : [];
    players.forEach((p) => add(p.name, p.profile_id));
    regs.forEach((r) => add(r.full_name));
  } else if (ctx?.five_id) {
    const signups = await backend.list<FiveSignup>('five_signups', { eq: { five_id: ctx.five_id } });
    const profiles = await backend.list<Profile>('profiles');
    signups.forEach((s) => add(s.guest_name ?? profiles.find((p) => p.id === s.user_id)?.pseudo ?? '', s.user_id));
  } else if (scope !== 'free') {
    const [season, signups, profiles] = await Promise.all([
      getSeason().catch(() => null),
      backend.list<FiveSignup>('five_signups').catch(() => [] as FiveSignup[]),
      backend.list<Profile>('profiles'),
    ]);
    season?.players.forEach((p) => add(p.name, p.profileId));
    signups.forEach((s) => add(s.guest_name ?? profiles.find((p) => p.id === s.user_id)?.pseudo ?? '', s.user_id));
  }
  return [...out.values()].sort((a, b) => a.name.localeCompare(b.name, 'fr'));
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
  if (!me) throw new FriendlyError('Connecte-toi pour jouer.');
  if (!betIsOpen(bet)) throw new FriendlyError('Trop tard, les pronos sont fermés.');
  const uniq = [...new Set(picks)];
  if (uniq.length !== bet.pick_count) throw new FriendlyError(`Choisis ${bet.pick_count} réponse${bet.pick_count > 1 ? 's' : ''}.`);
  const mine = await backend.list<BetEntry>('bet_entries', { eq: { bet_id: bet.id, user_id: me } });
  if (mine.length) throw new FriendlyError('Tu as déjà validé ce prono : il ne peut plus être changé.');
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
  if (!b.title.trim()) throw new FriendlyError('Donne un titre au prono.');
  if (b.kind !== 'players' && (!b.options || b.options.length < 2)) throw new FriendlyError('Ajoute au moins 2 choix.');
  if (b.pick_count < 1) throw new FriendlyError('Au moins 1 choix à faire.');
  if (b.kind !== 'players' && b.options && b.options.length <= b.pick_count)
    throw new FriendlyError('Il faut plus de choix possibles que de choix à faire.');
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

/** Range les paris par rubrique (une compétition, l'équipe de la semaine, les joueurs du mois…). */
export function groupBets(list: BetView[], tName: (id: string) => string | null, fName?: (id: string) => string | null) {
  const out: { group: BetGroup; items: BetView[] }[] = [];
  list.forEach((b) => {
    const g = groupOf(b.bet, tName, fName);
    const found = out.find((x) => x.group.key === g.key);
    if (found) found.items.push(b);
    else out.push({ group: g, items: [b] });
  });
  // L'événement qui ferme le plus tôt en premier
  const closes = (x: { items: BetView[] }) =>
    Math.min(...x.items.map((b) => (b.bet.closes_at ? new Date(b.bet.closes_at).getTime() : Infinity)));
  return out.sort((a, b) => closes(a) - closes(b));
}
