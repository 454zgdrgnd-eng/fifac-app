import AsyncStorage from '@react-native-async-storage/async-storage';

import { ALL_TIME_POINTS, HALL_OF_FAME } from '@/config';
import { backend } from './backend';
import { displayName, normName } from './names';
import { cardDataMap, monthLabel } from './player-photo';
import { isEightVsEight as isEight, isFinal } from './api';
import {
  autoRevealed,
  CARD_KINDS,
  CARDS_SINCE,
  currentSeason,
  isPermanent,
  seasonOf,
  type CardAward,
  type CardKind,
  type CardReveal,
  type CardSeason,
  type EarnedCard,
} from './cards';
import { loadAdminIds, loadPresident } from './president';
import { dataVersion } from './data-version';
import { withoutTest } from './test-competition';
import type {
  Award,
  Callup,
  CallupPlayer,
  Goal,
  Identity,
  Legacy,
  Match,
  MonthlyAward,
  Player,
  Profile,
  SeasonAward,
  Team,
  Tournament,
  WeeklyTeam,
} from './types';
import { AWARD_LABELS } from './types';

export interface Career {
  /** id = id du compte si le joueur en a un, sinon « n:nom-normalisé » (joueurs de l'historique). */
  profile: Profile;
  hasAccount: boolean;
  /** Supporter : membre qui ne joue pas (pas de carte, pas dans les classements ni la Collection). Choisi par le Président. */
  supporter: boolean;
  /** Arbitre (statut donné par le Président) : carte Arbitre au lieu de la carte or, pas dans les classements ni les choix d'équipe. */
  referee: boolean;
  matches: number;
  goals: number;
  motm: number; // hommes du match
  weekly: number; // sélections équipe de la semaine
  titles: { label: string; past?: boolean }[]; // compétitions remportées
  awards: { label: string; past?: boolean }[]; // récompenses individuelles
  podiums: string[]; // 2e / 3e du Ballon d'Or (ne comptent pas comme récompense)
  rating: number; // note /99 (choisie par le président, sinon calculée)
  stats: number[] | null; // 6 stats de la carte, réglées par le président
  allTime: number; // points du classement général (jamais affichés)
  monthly: string[]; // « Joueur du mois · novembre 2026 » (ne compte pas pour le Hall of Fame)
  hof: { titles: number; awards: number; weekly: number; met: number; inducted: boolean };
  /** Prénom et nom sur la carte : choisis par le président, sinon ceux de l'historique, sinon ceux du compte, sinon le pseudo. */
  cardName: string;
  /** Le président a déjà fixé le nom de la carte. */
  cardNameSet: boolean;
  /** Prénom et nom donnés à l'inscription (lisibles par le président et par le joueur lui-même). */
  realName: string | null;
  /** Photo de la carte : posée par le président seul. */
  photo: string | null;
  /** Poste (choisi par le président, sinon celui du profil). */
  position: string | null;
  /** Recadrage de la photo choisi par le président. */
  crop: { scale: number; dx: number; dy: number } | null;
  /** Carte de base : or classique, ou Président / Orga / Arbitre. */
  baseKind: CardKind;
  /** Cartes sur le profil : saison en cours + cartes à vie (révélées par le Président). */
  cards: EarnedCard[];
  /** Toutes les cartes révélées, toutes saisons confondues (Collection FIFAC). */
  allCards: EarnedCard[];
  /** Cartes en attente de révélation (visibles par le Président seulement). */
  pendingCards: EarnedCard[];
}

export { normName };

/** Calcule la carrière de tous les joueurs : comptes + joueurs de l'historique (par nom). */
export async function getCareers(): Promise<Career[]> {
  const [
    profiles,
    allPlayers,
    allTeams,
    allTournaments,
    allMatches,
    allGoals,
    allAwards,
    weekly,
    legacy,
    seasonAwards,
    monthlyRows,
    avatars,
    callups,
    callupPlayers,
    reveals,
    awardsCards,
    seasons,
    presidentId,
    adminIds,
    supporterRows,
  ] = await Promise.all([
    backend.list<Profile>('profiles'),
    backend.list<Player>('players'),
    backend.list<Team>('teams'),
    backend.list<Tournament>('tournaments'),
    backend.list<Match>('matches'),
    backend.list<Goal>('goals'),
    backend.list<Award>('awards'),
    backend.list<WeeklyTeam>('weekly_teams'),
    backend.list<Legacy>('profile_legacy'),
    backend.list<SeasonAward>('season_awards').catch(() => [] as SeasonAward[]),
    backend.list<MonthlyAward>('monthly_awards', { order: { column: 'month', ascending: false } }).catch(() => [] as MonthlyAward[]),
    cardDataMap(),
    backend.list<Callup>('callups').catch(() => [] as Callup[]),
    backend.list<CallupPlayer>('callup_players').catch(() => [] as CallupPlayer[]),
    backend.list<CardReveal>('card_reveals').catch(() => [] as CardReveal[]),
    backend.list<CardAward>('card_awards').catch(() => [] as CardAward[]),
    backend.list<CardSeason>('card_seasons').catch(() => [] as CardSeason[]),
    loadPresident().catch(() => null),
    loadAdminIds().catch(() => new Set<string>()),
    backend.list<{ id: string; role?: string | null }>('supporters').catch(() => [] as { id: string; role?: string | null }[]),
  ]);
  // Non-joueurs : supporter (pas de carte) ou arbitre (carte Arbitre au lieu de la carte or)
  const roleOf = new Map(supporterRows.map((r) => [r.id, r.role === 'arbitre' ? ('arbitre' as const) : ('supporter' as const)]));
  const season = currentSeason(seasons);
  const revealOf = new Map(reveals.map((r) => [r.id, r]));
  // La compétition de test (mode arbitre) ne compte jamais
  const { players, teams, tournaments, matches, goals, awards } = withoutTest({
    tournaments: allTournaments,
    teams: allTeams,
    players: allPlayers,
    matches: allMatches,
    goals: allGoals,
    awards: allAwards,
  });
  const identities = await backend.list<Identity>('profile_identities').catch(() => [] as Identity[]);
  const realNameOf = new Map(identities.map((i) => [i.id, `${i.first_name} ${i.last_name}`.trim()]));

  const teamById = new Map(teams.map((t) => [t.id, t]));
  const isEightVsEight = (tid: string) => isEight(tournaments.find((t) => t.id === tid)?.name ?? '');
  const tName = (id: string) => {
    const t = tournaments.find((x) => x.id === id);
    return t ? [t.name, t.edition].filter(Boolean).join(' · ') : 'Tournoi';
  };

  // Champions : vainqueur déclaré, sinon vainqueur de la finale (tirs au but compris)
  const champions = new Map<string, string>(); // tournament_id -> team_id
  tournaments.forEach((t) => t.winner_team_id && champions.set(t.id, t.winner_team_id));
  matches
    .filter((m) => m.status === 'termine' && isFinal(m.stage) && !champions.has(m.tournament_id) && m.home_score !== m.away_score)
    .forEach((m) => champions.set(m.tournament_id, m.home_score > m.away_score ? m.home_team_id : m.away_team_id));

  // Soulier d'or : déclaré, sinon meilleur(s) buteur(s)
  const souliers = new Map<string, Set<string>>();
  tournaments
    .filter((t) => t.status === 'termine' && !awards.some((a) => a.tournament_id === t.id && a.category === 'soulier_or'))
    .forEach((t) => {
      const mids = new Set(matches.filter((m) => m.tournament_id === t.id).map((m) => m.id));
      const count = new Map<string, number>();
      goals.filter((g) => mids.has(g.match_id)).forEach((g) => count.set(g.player_id, (count.get(g.player_id) ?? 0) + 1));
      const max = Math.max(0, ...count.values());
      if (max > 0) souliers.set(t.id, new Set([...count.entries()].filter(([, n]) => n === max).map(([id]) => id)));
    });

  // Cartes : seulement depuis le lancement de l'appli (pas l'historique), sauf les récompenses de saison
  const recent = (iso: string | null | undefined) => !!iso && iso.slice(0, 10) >= CARDS_SINCE;
  const weekLabel = (iso: string) =>
    `Semaine du ${new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }).replace('.', '')}`;

  // Première sélection : la toute première convocation de chaque joueur (une seule carte, à vie)
  const callupAt = new Map(callups.map((cu) => [cu.id, cu.published_at]));
  const firstCallup = new Map<string, { id: string; at: string }>(); // clé du joueur -> première convocation

  // Regroupement : compte du joueur, sinon nom
  const keyOfProfile = (id: string) => id;
  // Un compte relié à un nom de l'historique récupère tout ce qui a été fait sous ce nom
  const linked = new Map(profiles.filter((p) => p.player_key).map((p) => [`n:${p.player_key}`, p.id]));
  // Prénom et nom tels qu'écrits dans l'historique (pour la carte), par joueur
  const histName = new Map<string, string>();
  // Nom corrigé par le Président (nom de la carte) : un joueur noté sous son nouveau nom reste le même joueur
  const cardAlias = new Map<string, string>();
  // Seulement les joueurs de l'historique renommés par le Président : un compte ne récupère jamais un palmarès
  // par son seul nom (sinon quelqu'un qui s'inscrit sous le nom d'un autre prendrait son palmarès)
  avatars.forEach((card, k) => {
    if (k.startsWith('n:') && card.id.startsWith('n:') && card.id !== k && !cardAlias.has(k)) cardAlias.set(k, card.id);
  });
  const keyOfName = (name: string) => {
    const n = `n:${normName(name)}`;
    const alias = cardAlias.get(n);
    const key = linked.get(n) ?? (alias ? (linked.get(alias) ?? alias) : n);
    if (!histName.has(key) && /\s/.test(name.trim())) histName.set(key, displayName(name));
    return key;
  };
  const byKey = new Map<string, { profile: Profile; hasAccount: boolean; playerIds: Set<string>; teamIds: Set<string> }>();
  const get = (key: string, profile: Profile, hasAccount: boolean) => {
    if (!byKey.has(key)) byKey.set(key, { profile, hasAccount, playerIds: new Set(), teamIds: new Set() });
    return byKey.get(key)!;
  };
  profiles.forEach((p) => get(keyOfProfile(p.id), p, true));
  players.forEach((pl) => {
    const prof = pl.profile_id ? profiles.find((p) => p.id === pl.profile_id) : null;
    const owner = prof ?? profiles.find((p) => p.id === keyOfName(pl.name));
    const entry = owner
      ? get(keyOfProfile(owner.id), owner, true)
      : get(keyOfName(pl.name), { id: keyOfName(pl.name), pseudo: displayName(pl.name), position: pl.position }, false);
    entry.playerIds.add(pl.id);
    entry.teamIds.add(pl.team_id);
  });
  const weeklyKey = (wp: { name: string; profile_id?: string | null }) =>
    wp.profile_id ? keyOfProfile(wp.profile_id) : keyOfName(wp.name);
  weekly.forEach((w) =>
    w.players.forEach((wp) => {
      if (!wp.name || wp.name === '—') return;
      if (!byKey.has(weeklyKey(wp)) && !wp.profile_id)
        get(keyOfName(wp.name), { id: keyOfName(wp.name), pseudo: displayName(wp.name), position: null }, false);
    }),
  );
  seasonAwards.forEach((s) => {
    const key = s.profile_id ? keyOfProfile(s.profile_id) : keyOfName(s.player_name);
    if (!byKey.has(key) && !s.profile_id) get(key, { id: key, pseudo: displayName(s.player_name), position: null }, false);
  });

  monthlyRows.forEach((m) => {
    const key = m.profile_id ? keyOfProfile(m.profile_id) : keyOfName(m.name);
    if (!byKey.has(key) && !m.profile_id) get(key, { id: key, pseudo: displayName(m.name), position: null }, false);
  });

  callupPlayers
    .filter((cp) => cp.role !== 'reserviste' && cp.response !== 'non' && callupAt.get(cp.callup_id))
    .forEach((cp) => {
      const k = cp.profile_id ? keyOfProfile(cp.profile_id) : keyOfName(cp.name);
      const at = callupAt.get(cp.callup_id)!;
      const cur = firstCallup.get(k);
      if (!cur || at < cur.at) firstCallup.set(k, { id: cp.callup_id, at });
    });

  return [...byKey.entries()].map(([key, e]) => {
    const ids = e.playerIds;
    const titles: Career['titles'] = [];
    const awardsList: Career['awards'] = [];
    const podiums: string[] = [];
    let allTime = 0;
    const titlePoints = (tid: string) => {
      const n = tournaments.find((t) => t.id === tid)?.name ?? '';
      return /coupe du monde/i.test(n) ? ALL_TIME_POINTS.cdm : /ligue des champions/i.test(n) ? ALL_TIME_POINTS.ldc : ALL_TIME_POINTS.other;
    };

    players
      .filter((p) => ids.has(p.id))
      .forEach((p) => {
        const team = teamById.get(p.team_id);
        if (!team) return;
        // Le 8 contre 8 n'est pas une compétition : sa victoire ne compte pas comme un titre
        if (champions.get(team.tournament_id) === team.id && !isEightVsEight(team.tournament_id)) {
          titles.push({ label: tName(team.tournament_id) });
          allTime += titlePoints(team.tournament_id);
        }
        if (souliers.get(team.tournament_id)?.has(p.id)) {
          awardsList.push({ label: `${AWARD_LABELS.soulier_or} · ${tName(team.tournament_id)}` });
          allTime += ALL_TIME_POINTS.award;
        }
      });
    awards
      .filter((a) => ids.has(a.player_id))
      .forEach((a) => {
        awardsList.push({ label: `${AWARD_LABELS[a.category]} · ${tName(a.tournament_id)}` });
        allTime +=
          a.category === 'mvp_finale'
            ? ALL_TIME_POINTS.mvpFinal
            : a.category === 'meilleur_coach'
              ? ALL_TIME_POINTS.coach
              : ALL_TIME_POINTS.award;
      });
    seasonAwards
      .filter((s) => (s.profile_id ? keyOfProfile(s.profile_id) : keyOfName(s.player_name)) === key)
      .forEach((s) => {
        if (s.rank && s.rank > 1) podiums.push(`${s.rank}e du ${s.title} ${s.season}`);
        else awardsList.push({ label: `${s.title} ${s.season}` });
        if (/ballon/i.test(s.title)) allTime += ALL_TIME_POINTS.ballonDor[(s.rank ?? 1) - 1] ?? 0;
        else allTime += ALL_TIME_POINTS.seasonAward;
      });

    const past = e.hasAccount ? legacy.find((l) => l.id === e.profile.id) : undefined;
    for (let i = 0; i < (past?.titles ?? 0); i++) titles.push({ label: 'Titre avant l’appli', past: true });
    for (let i = 0; i < (past?.awards ?? 0); i++) awardsList.push({ label: 'Récompense avant l’appli', past: true });

    const goalsN = goals.filter((g) => ids.has(g.player_id)).length;
    const motm = matches.filter((m) => m.motm_player_id && ids.has(m.motm_player_id)).length;
    const played = matches.filter((m) => m.status === 'termine' && (e.teamIds.has(m.home_team_id) || e.teamIds.has(m.away_team_id))).length;
    const weeklyN = weekly.filter((w) => w.players.some((p) => p.name && weeklyKey(p) === key)).length;

    const met =
      Number(titles.length >= HALL_OF_FAME.titles) +
      Number(awardsList.length >= HALL_OF_FAME.awards) +
      Number(weeklyN >= HALL_OF_FAME.weekly);
    const rating = Math.min(
      99,
      Math.round(60 + Math.min(goalsN, 40) * 0.4 + titles.length * 3 + awardsList.length * 2 + weeklyN + motm * 0.5),
    );

    // Cartes préparées toutes seules (TOTW, POTM, GOTM, Première sélection), puis révélées par le Président
    type Raw = { id: string; kind: CardKind; label: string; period: string | null; at: string; photo?: string | null };
    const auto: Raw[] = [];
    weekly
      .filter((w) => recent(w.date) && w.players.some((p) => p.name && p.name !== '—' && weeklyKey(p) === key))
      .forEach((w) => auto.push({ id: `tw-${w.id}`, kind: 'totw', label: weekLabel(w.date), period: null, at: w.date }));
    monthlyRows
      .filter((m) => m.month >= CARDS_SINCE.slice(0, 7) && (m.profile_id ? keyOfProfile(m.profile_id) : keyOfName(m.name)) === key)
      .forEach((m) =>
        auto.push({
          id: `mo-${m.id}`,
          kind: m.category === 'joueur' ? 'potm' : 'gotm',
          label: monthLabel(m.month),
          period: monthLabel(m.month),
          at: `${m.month}-01`,
          photo: m.photo_url,
        }),
      );
    const first = firstCallup.get(key) ?? (e.profile.player_key ? firstCallup.get(`n:${e.profile.player_key}`) : undefined);
    if (first && recent(first.at))
      auto.push({ id: `se-${first.id}`, kind: 'premiere_selection', label: 'Première sélection', period: null, at: first.at });

    const earned: EarnedCard[] = auto.map((c) => {
      const revealKey = `${key}|${c.id}`;
      const r = revealOf.get(revealKey);
      const status = r?.status === 'ignored' ? 'ignored' : r?.status === 'revealed' || autoRevealed(c.kind, c.at) ? 'revealed' : 'pending';
      return {
        uid: revealKey,
        kind: c.kind,
        period: c.period,
        label: c.label,
        at: c.at,
        revealedAt: r?.revealed_at ?? (status === 'revealed' ? c.at : null),
        rating: r?.rating ?? null,
        stats: r?.stats ?? null,
        photo: r?.photo_url ?? c.photo ?? null,
        status,
        source: 'auto',
        season: seasonOf(c.at, seasons),
      };
    });
    // Cartes données à la main par le Président
    awardsCards
      .filter((a) => a.player_key === key || (!!e.profile.player_key && a.player_key === `n:${e.profile.player_key}`))
      .forEach((a) =>
        earned.push({
          uid: `aw-${a.id}`,
          kind: a.kind,
          period: CARD_KINDS[a.kind]?.monthly ? a.period : null,
          label: a.period || CARD_KINDS[a.kind]?.name || 'Carte',
          at: a.created_at,
          revealedAt: a.revealed_at,
          rating: a.rating,
          stats: a.stats,
          photo: a.photo_url,
          status: a.status === 'revealed' ? 'revealed' : 'pending',
          source: 'manual',
          endedAt: a.ended_at,
          season: seasonOf(a.created_at, seasons),
        }),
      );
    earned.sort((x, y) => (x.at < y.at ? 1 : -1));
    const revealed = earned.filter((c) => c.status === 'revealed' && CARD_KINDS[c.kind]);
    // Carte de base : Président, Orga (les autres admins), Arbitre (donnée par le Président), sinon or
    const isArbitre = roleOf.get(e.profile.id) === 'arbitre' || revealed.some((c) => c.kind === 'arbitre' && !c.endedAt);
    const baseKind: CardKind =
      e.hasAccount && presidentId === e.profile.id
        ? 'president'
        : e.hasAccount && adminIds.has(e.profile.id)
          ? 'orga'
          : isArbitre
            ? 'arbitre'
            : 'base';

    return {
      profile: e.profile,
      hasAccount: e.hasAccount,
      supporter: roleOf.get(e.profile.id) === 'supporter',
      referee: roleOf.get(e.profile.id) === 'arbitre',
      matches: played,
      goals: goalsN,
      motm,
      weekly: weeklyN,
      titles,
      awards: awardsList,
      podiums,
      rating: avatars.get(key)?.rating ?? rating,
      allTime,
      monthly: monthlyRows
        .filter((m) => (m.profile_id ? keyOfProfile(m.profile_id) : keyOfName(m.name)) === key)
        .map((m) => `${m.category === 'joueur' ? 'Joueur' : 'Gardien'} du mois · ${monthLabel(m.month).toLowerCase()}`),
      hof: {
        titles: Math.min(titles.length, HALL_OF_FAME.titles),
        awards: Math.min(awardsList.length, HALL_OF_FAME.awards),
        weekly: Math.min(weeklyN, HALL_OF_FAME.weekly),
        met,
        inducted: met === 3,
      },
      cardName: avatars.get(key)?.name?.trim() || histName.get(key) || realNameOf.get(key) || e.profile.pseudo,
      cardNameSet: !!avatars.get(key)?.name?.trim(),
      realName: realNameOf.get(key) || null,
      photo: avatars.get(key)?.url ?? null,
      stats: avatars.get(key)?.stats ?? null,
      position: avatars.get(key)?.position ?? e.profile.position ?? null,
      crop: avatars.get(key)?.crop ?? null,
      baseKind,
      // Profil : la saison en cours + les cartes à vie (GOAT : seulement pendant son règne), sans la carte Arbitre (carte de base)
      cards: revealed.filter((c) => c.kind !== 'arbitre' && !c.endedAt && (isPermanent(c.kind) || !season || c.season === season.id)),
      allCards: revealed,
      pendingCards: earned.filter((c) => c.status === 'pending'),
    };
  });
}

/** Avancement global vers le Hall of Fame (0 → 1). */
export function hofProgress(c: Career) {
  return (c.hof.titles / HALL_OF_FAME.titles + c.hof.awards / HALL_OF_FAME.awards + c.hof.weekly / HALL_OF_FAME.weekly) / 3;
}

/** Classement général toutes saisons (barème du site FIFAC ; points jamais affichés). */
export async function getAllTime() {
  const careers = await getCareersCached();
  return careers.filter((c) => c.allTime > 0).sort((a, b) => b.allTime - a.allTime || b.titles.length - a.titles.length);
}

/* ---------- Rapidité : les cartes calculées une fois, puis réutilisées ----------
   Supabase tient un numéro de version qui change à chaque modification des données des cartes
   (matchs, buts, récompenses, cartes, profils…). Tant qu'il ne bouge pas, le téléphone réutilise
   les carrières déjà calculées (gardées sur le téléphone) : une seule petite requête au lieu de 18. */
const STORE = 'fifac.careers.v1';
/** À changer quand le calcul des carrières change, pour tout recalculer après une mise à jour de l'appli. */
const CALC = '2026-12-31';

async function loadCareers(): Promise<Career[]> {
  const [row, me] = await Promise.all([
    backend.get<{ id: string; v: number }>('data_versions', 'careers').catch(() => null),
    backend.userId().catch(() => null),
  ]);
  const version = row ? `${CALC}|${row.v}|${me ?? ''}` : null;
  if (version) {
    try {
      const raw = await AsyncStorage.getItem(STORE);
      const saved = raw ? (JSON.parse(raw) as { version: string; data: Career[] }) : null;
      if (saved?.version === version && Array.isArray(saved.data)) return saved.data;
    } catch {
      // cache illisible : on recalcule
    }
  }
  const data = await getCareers();
  if (version) AsyncStorage.setItem(STORE, JSON.stringify({ version, data })).catch(() => {});
  return data;
}

let careersCache: { at: number; v: number; p: Promise<Career[]> } | null = null;
/** Carrières partagées entre les écrans : vérifiées toutes les 20 s (et tout de suite après une modification). */
export function getCareersCached() {
  if (!careersCache || careersCache.v !== dataVersion() || Date.now() - careersCache.at > 20_000)
    careersCache = { at: Date.now(), v: dataVersion(), p: loadCareers() };
  careersCache.p.catch(() => {
    careersCache = null;
  });
  return careersCache.p;
}

/** Les joueurs seulement (sans les supporters ni les arbitres) : Collection (cartes or), Ballon d'Or, choix d'équipe. */
export const playersOnly = (careers: Career[]) => careers.filter((c) => !c.supporter && !c.referee);

/** Nom officiel (celui de la carte) d'un inscrit ou d'un invité : par son compte, sinon par son nom (ancien ou corrigé). */
export function officialName(careers: Career[] | null | undefined, name: string, profileId?: string | null): string {
  if (!careers?.length || !name?.trim()) return name;
  const byId = profileId ? careers.find((c) => c.profile.id === profileId) : null;
  if (byId) return byId.cardName;
  const n = normName(name);
  const c = careers.find((x) => x.profile.id === `n:${n}` || x.profile.player_key === n || normName(x.cardName) === n);
  return c?.cardName ?? name;
}

/** Retrouve la carrière (donc la carte) d'un joueur cité par son nom, et son compte s'il en a un. */
export function findCareer(careers: Career[], p: { name: string; profile_id?: string | null }): Career | null {
  const n = normName(p.name);
  return (
    (p.profile_id && careers.find((c) => c.profile.id === p.profile_id)) ||
    careers.find((c) => c.profile.id === `n:${n}` || c.profile.player_key === n) ||
    careers.find((c) => normName(c.profile.pseudo) === n) ||
    careers.find((c) => normName(c.cardName) === n) ||
    null
  );
}

/** Pseudo à afficher à côté du prénom et du nom, s'il est différent. */
export function nickOf(c: Career): string | null {
  // Joueur de l'historique sans compte : pas de pseudo (sinon on verrait l'ancien nom des feuilles de match)
  if (c.profile.id.startsWith('n:')) return null;
  const nick = c.profile.pseudo?.trim();
  return nick && normName(nick) !== normName(c.cardName) ? nick : null;
}

/**
 * Espace président : fixe une fois pour toutes le prénom et le nom sur la carte des joueurs inscrits
 * sans historique (pour que tout le monde voie la même carte, pas seulement le président).
 */
export async function syncCardNames(careers: Career[]) {
  const todo = careers.filter((c) => c.hasAccount && !c.cardNameSet && c.realName && c.cardName === c.realName);
  await Promise.all(todo.map((c) => backend.upsert('player_cards', { id: c.profile.id, name: c.realName })));
  return todo.length;
}
