import { BALLON_DOR_POINTS as P, MAIN_DOR_POINTS as M, SEASON } from '@/config';
import { displayName, normName } from './names';
import type { Award, Callup, CallupPlayer, MonthlyAward, Goal, Match, Player, Profile, Team, Tournament, WeeklyTeam } from './types';

/** Un joueur de la saison : son compte s'il en a un, sinon son nom. */
export interface SeasonPlayer {
  key: string;
  name: string;
  profileId: string | null;
  team: string | null; // dernière équipe en tournoi
  goals: number;
  matches: number;
  motm: number;
  titles: number;
  /** Compétitions gagnées cette saison (noms, pour l'icône et l'abréviation). */
  titleComps: string[];
  mvpFinal: number;
  awards: number; // récompenses individuelles de tournoi
  weekly: number;
  weeklyStar: number;
  monthly: number; // joueur ou gardien du mois
  isKeeper: boolean;
  conceded: number; // buts encaissés par son équipe
  cleanSheets: number; // matchs sans encaisser
  keeperAwards: number;
  weeklyKeeper: number;
  // Classements (points jamais affichés)
  points: number;
  chance: number;
  glovePoints: number;
  gloveChance: number;
}

export interface SeasonData {
  players: SeasonPlayer[];
  progress: number; // 0 → 1 : avancement de la saison
  ballonDor: SeasonPlayer[];
  mainDor: SeasonPlayer[];
  soulierDor: SeasonPlayer[];
  /** Souliers d'or déclarés des tournois de la saison (quand les buts ne sont pas saisis). */
  declaredSouliers: { name: string; tournament: string }[];
}

/** Chances de victoire : plus la saison avance, plus les écarts de points comptent. */
function chances(points: number[], progress: number) {
  if (!points.length) return [];
  const temp = 3 + 12 * (1 - progress); // début de saison : tout reste ouvert
  const max = Math.max(...points);
  const w = points.map((p) => Math.exp((p - max) / temp));
  const sum = w.reduce((a, b) => a + b, 0);
  return w.map((x) => (x / sum) * 100);
}

const isFinal = (stage: string) => /^(grande\s+)?finale\b/i.test(stage);
const isGroup = (stage: string) => /^poule/i.test(stage);
const isSemi = (stage: string) => /demi/i.test(stage);

export interface SeasonInput {
  tournaments: Tournament[];
  teams: Team[];
  players: Player[];
  matches: Match[];
  goals: Goal[];
  awards: Award[];
  weekly: WeeklyTeam[];
  profiles: Profile[];
  bonus: { player_id: string; ballon: number; glove: number }[];
  /** Prénom et nom à afficher par joueur (nom de la carte, sinon nom donné à l'inscription) : jamais le pseudo du compte. */
  names?: Map<string, string>;
  monthly?: MonthlyAward[];
  /** Convocations de sélection (avec leurs joueurs) : points pour les convoqués qui ont confirmé. */
  callups?: { callup: Callup; players: CallupPlayer[] }[];
  /** Nom corrigé d'une carte (« n:nouveau nom ») -> clé du joueur : noté sous son nouveau nom, c'est le même joueur. */
  aliases?: Map<string, string>;
}

/** Calcul pur (testable) du classement de la saison. */
export function computeSeason(
  { tournaments, teams, players, matches, goals, awards, weekly, profiles, bonus, monthly = [], names, callups = [], aliases }: SeasonInput,
  now = Date.now(),
): SeasonData {
  const start = new Date(SEASON.start).getTime();
  const end = new Date(SEASON.end).getTime();
  const inSeason = (iso: string | null) => !!iso && new Date(iso).getTime() >= start && new Date(iso).getTime() <= end;
  const progress = Math.min(1, Math.max(0, (now - start) / (end - start)));

  const tIds = new Set(tournaments.filter((t) => inSeason(t.date)).map((t) => t.id));
  const sTeams = teams.filter((t) => tIds.has(t.tournament_id));
  const teamIds = new Set(sTeams.map((t) => t.id));
  const sPlayers = players.filter((p) => teamIds.has(p.team_id));
  const sMatches = matches.filter((m) => tIds.has(m.tournament_id) && m.status === 'termine');
  const mIds = new Set(sMatches.map((m) => m.id));
  const sGoals = goals.filter((g) => mIds.has(g.match_id));
  const sWeekly = weekly.filter((w) => inSeason(w.date));

  const pseudo = (id: string) => profiles.find((p) => p.id === id)?.pseudo;
  const map = new Map<string, SeasonPlayer>();
  // Un compte relié à son nom de l'historique ne fait qu'un seul joueur : ses tournois (par nom) et ce qui
  // lui est donné sur son compte (joueur du mois, équipe de la semaine…) comptent ensemble.
  const linked = new Map(profiles.filter((p) => p.player_key).map((p) => [`n:${p.player_key}`, p.id]));
  const histName = new Map(profiles.filter((p) => p.player_key).map((p) => [p.id, '']));
  const get = (profileId: string | null | undefined, name: string) => {
    const byName = `n:${normName(name)}`;
    const alias = aliases?.get(byName);
    const key = profileId || linked.get(byName) || (alias ? linked.get(alias) || alias : byName);
    const isProfile = !!profileId || !key.startsWith('n:');
    // Le prénom et le nom de l'historique priment sur le pseudo du compte
    if (histName.has(key) && /\s/.test(name.trim()) && !profileId) histName.set(key, displayName(name));
    let s = map.get(key);
    if (s && histName.get(key) && s.name !== histName.get(key)) s.name = histName.get(key)!;
    if (!s) {
      s = {
        key,
        name: histName.get(key) || (isProfile && pseudo(key)) || displayName(name),
        profileId: isProfile ? key : null,
        team: null,
        goals: 0,
        matches: 0,
        motm: 0,
        titles: 0,
        titleComps: [],
        mvpFinal: 0,
        awards: 0,
        weekly: 0,
        weeklyStar: 0,
        monthly: 0,
        isKeeper: false,
        keeperAwards: 0,
        weeklyKeeper: 0,
        conceded: 0,
        cleanSheets: 0,
        points: 0,
        chance: 0,
        glovePoints: 0,
        gloveChance: 0,
      };
      map.set(key, s);
    }
    const realName = names?.get(key);
    if (realName && s.name !== realName) s.name = realName;
    return s;
  };
  const byPlayerId = new Map(sPlayers.map((p) => [p.id, get(p.profile_id, p.name)]));
  const teamById = new Map(sTeams.map((t) => [t.id, t]));
  const realTeam = (id: string) => teamById.get(id)?.name !== 'Autres joueurs récompensés';

  // Parcours de chaque équipe : champion, finaliste, demi-finaliste, 1er de poule
  const champions = new Set<string>();
  tournaments.filter((t) => tIds.has(t.id) && t.winner_team_id).forEach((t) => champions.add(t.winner_team_id!));
  sMatches
    .filter((m) => isFinal(m.stage) && m.home_score !== m.away_score && !tournaments.find((t) => t.id === m.tournament_id)?.winner_team_id)
    .forEach((m) => champions.add(m.home_score > m.away_score ? m.home_team_id : m.away_team_id));
  const finalists = new Set<string>();
  const semis = new Set<string>();
  sMatches.forEach((m) => {
    if (isFinal(m.stage)) [m.home_team_id, m.away_team_id].forEach((t) => !champions.has(t) && finalists.add(t));
  });
  sMatches.forEach((m) => {
    if (isSemi(m.stage)) [m.home_team_id, m.away_team_id].forEach((t) => !champions.has(t) && !finalists.has(t) && semis.add(t));
  });
  const groupWinners = new Set<string>();
  const groups = new Map<string, Map<string, { pts: number; gd: number; gf: number }>>();
  sMatches
    .filter((m) => isGroup(m.stage))
    .forEach((m) => {
      const key = `${m.tournament_id}|${m.stage}`;
      const g = groups.get(key) ?? new Map();
      groups.set(key, g);
      const row = (t: string) => g.get(t) ?? (g.set(t, { pts: 0, gd: 0, gf: 0 }), g.get(t)!);
      const h = row(m.home_team_id);
      const a = row(m.away_team_id);
      h.gf += m.home_score;
      a.gf += m.away_score;
      h.gd += m.home_score - m.away_score;
      a.gd += m.away_score - m.home_score;
      if (m.home_score > m.away_score) h.pts += 3;
      else if (m.home_score < m.away_score) a.pts += 3;
      else {
        h.pts++;
        a.pts++;
      }
    });
  groups.forEach((g) => {
    const best = [...g.entries()].sort((x, y) => y[1].pts - x[1].pts || y[1].gd - x[1].gd || y[1].gf - x[1].gf)[0];
    if (best) groupWinners.add(best[0]);
  });

  sPlayers.forEach((p) => {
    const s = byPlayerId.get(p.id)!;
    if (!realTeam(p.team_id)) return;
    s.team = teamById.get(p.team_id)?.name ?? s.team;
    if (p.position === 'Gardien') s.isKeeper = true;
    s.points += P.participation;
    if (champions.has(p.team_id)) {
      s.titles++;
      const comp = tournaments.find((t) => t.id === teamById.get(p.team_id)?.tournament_id)?.name;
      if (comp) s.titleComps.push(comp);
      s.points += P.champion;
    } else if (finalists.has(p.team_id)) s.points += P.finalist;
    else if (semis.has(p.team_id)) s.points += P.semi;
    if (groupWinners.has(p.team_id)) s.points += P.groupWinner;
    sMatches
      .filter((m) => m.home_team_id === p.team_id || m.away_team_id === p.team_id)
      .forEach((m) => {
        s.matches++;
        const home = m.home_team_id === p.team_id;
        const forG = home ? m.home_score : m.away_score;
        const against = home ? m.away_score : m.home_score;
        if (forG > against) s.points += P.win;
        else if (forG === against) s.points += P.draw; // tirs au but compris
        s.conceded += against;
        if (against === 0) {
          s.cleanSheets++;
          s.points += P.cleanSheet;
        }
      });
  });

  sGoals.forEach((g) => {
    const s = byPlayerId.get(g.player_id);
    if (!s) return;
    s.goals++;
    s.points += P.goal;
  });
  sMatches.forEach((m) => {
    const s = m.motm_player_id ? byPlayerId.get(m.motm_player_id) : null;
    if (!s) return;
    if (isFinal(m.stage)) {
      s.mvpFinal++;
      s.points += P.mvpFinal;
    } else {
      s.motm++;
      s.points += P.motm;
    }
  });

  awards
    .filter((a) => {
      if (!tIds.has(a.tournament_id)) return false;
      if (a.category !== 'mvp_finale') return true;
      // MVP déclaré sans finale saisie
      return !sMatches.some((m) => m.tournament_id === a.tournament_id && isFinal(m.stage) && m.motm_player_id);
    })
    .forEach((a) => {
      const s = byPlayerId.get(a.player_id);
      if (!s) return;
      if (a.category === 'mvp_finale') {
        s.mvpFinal++;
        s.points += P.mvpFinal;
        return;
      }
      s.awards++;
      s.points += P.award;
      if (a.category === 'meilleur_gardien') {
        s.keeperAwards++;
        s.isKeeper = true;
        s.glovePoints += M.keeperAward;
      }
    });

  bonus.forEach((b) => {
    const s = byPlayerId.get(b.player_id);
    if (!s) return;
    s.points += Number(b.ballon) || 0;
    s.glovePoints += Number(b.glove) || 0;
    if (Number(b.glove) > 0) s.isKeeper = true;
  });

  sWeekly.forEach((w) =>
    w.players.forEach((wp, i) => {
      if (!wp.name || wp.name === '—') return;
      const s = get(wp.profile_id, wp.name);
      s.weekly++;
      s.points += P.weekly;
      if (i === 0) {
        s.weeklyKeeper++;
        s.isKeeper = true;
        s.glovePoints += M.weeklyKeeper;
      }
    }),
  );

  monthly
    .filter((m) => inSeason(`${m.month}-15T12:00:00Z`))
    .forEach((m) => {
      const s = get(m.profile_id, m.name);
      s.monthly++;
      s.points += P.monthly;
      if (m.category === 'gardien') {
        s.isKeeper = true;
        s.glovePoints += M.keeperOfMonth;
      }
    });

  // Sélection FIFAC : convoqué +4, réserviste +1, victoire +2, homme du match +3 (seulement s'il a confirmé)
  const selectionGlove = new Map<string, number>();
  callups
    .filter(({ callup }) => inSeason(callup.event_date ?? callup.published_at))
    .forEach(({ callup, players: cps }) => {
      const won = !!callup.result_at && (callup.our_score ?? 0) > (callup.their_score ?? 0);
      cps
        .filter((cp) => cp.response === 'oui')
        .forEach((cp) => {
          const s = get(cp.profile_id, cp.name);
          let pts = cp.role === 'reserviste' ? P.reserve : P.selected;
          if (won && cp.role !== 'reserviste') pts += P.selectionWin;
          if (callup.motm_name && normName(callup.motm_name) === normName(cp.name)) pts += P.selectionMotm;
          s.points += pts;
          // Même barème pour la Main d'or, compté plus bas si le joueur est gardien
          selectionGlove.set(s.key, (selectionGlove.get(s.key) ?? 0) + pts);
        });
    });

  const all = [...map.values()];
  all.forEach((s) => {
    const keeperProfile = !!s.profileId && profiles.find((p) => p.id === s.profileId)?.position === 'Gardien';
    if (selectionGlove.has(s.key) && keeperProfile) s.isKeeper = true;
    if (s.isKeeper) s.glovePoints += s.titles * M.champion + (selectionGlove.get(s.key) ?? 0);
  });

  const byName = (a: SeasonPlayer, b: SeasonPlayer) => a.name.localeCompare(b.name, 'fr');
  const ballonDor = all.filter((s) => s.points > 0).sort((a, b) => b.points - a.points || b.goals - a.goals || byName(a, b));
  chances(
    ballonDor.map((s) => s.points),
    progress,
  ).forEach((c, i) => (ballonDor[i].chance = c));
  const mainDor = all.filter((s) => s.isKeeper && s.glovePoints > 0).sort((a, b) => b.glovePoints - a.glovePoints || byName(a, b));
  chances(
    mainDor.map((s) => s.glovePoints),
    progress,
  ).forEach((c, i) => (mainDor[i].gloveChance = c));
  const soulierDor = all.filter((s) => s.goals > 0).sort((a, b) => b.goals - a.goals || a.matches - b.matches || byName(a, b));

  const declaredSouliers = awards
    .filter((a) => tIds.has(a.tournament_id) && a.category === 'soulier_or')
    .map((a) => {
      const t = tournaments.find((x) => x.id === a.tournament_id);
      return { name: byPlayerId.get(a.player_id)?.name ?? '?', tournament: [t?.name, t?.edition].filter(Boolean).join(' · ') };
    });
  return { players: all, progress, ballonDor, mainDor, soulierDor, declaredSouliers };
}

export const fmtChance = (c: number) => (c >= 1 ? `${Math.round(c)} %` : '< 1 %');
