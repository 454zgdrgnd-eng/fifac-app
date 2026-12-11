import { BALLON_DOR_POINTS as P, SEASON } from '@/config';
import { isFinal } from './api';
import { backend } from './backend';
import type { Award, Goal, Match, Player, Profile, Team, Tournament, WeeklyTeam } from './types';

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
  mvpFinal: number;
  awards: number; // autres récompenses individuelles
  weekly: number;
  weeklyStar: number;
  // Gardien
  isKeeper: boolean;
  cleanSheets: number;
  conceded: number;
  keeperMatches: number;
  keeperAwards: number; // meilleur gardien
  weeklyKeeper: number; // sélections au poste de gardien
  // Classements
  points: number; // Ballon d'Or
  chance: number; // % de chances de gagner le Ballon d'Or
  glovePoints: number; // Main d'or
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

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]/g, '');

/** Chances de victoire : plus la saison avance, plus les écarts de points comptent. */
function chances(points: number[], progress: number) {
  if (!points.length) return [];
  const temp = 3 + 12 * (1 - progress); // début de saison : tout reste ouvert
  const max = Math.max(...points);
  const w = points.map((p) => Math.exp((p - max) / temp));
  const sum = w.reduce((a, b) => a + b, 0);
  return w.map((x) => (x / sum) * 100);
}

export async function getSeason(): Promise<SeasonData> {
  const [tournaments, teams, players, matches, goals, awards, weekly, profiles] = await Promise.all([
    backend.list<Tournament>('tournaments'),
    backend.list<Team>('teams'),
    backend.list<Player>('players'),
    backend.list<Match>('matches'),
    backend.list<Goal>('goals'),
    backend.list<Award>('awards'),
    backend.list<WeeklyTeam>('weekly_teams'),
    backend.list<Profile>('profiles'),
  ]);

  const start = new Date(SEASON.start).getTime();
  const end = new Date(SEASON.end).getTime();
  const inSeason = (iso: string | null) => !!iso && new Date(iso).getTime() >= start && new Date(iso).getTime() <= end;
  const progress = Math.min(1, Math.max(0, (Date.now() - start) / (end - start)));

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
  const get = (profileId: string | null | undefined, name: string) => {
    const key = profileId ? profileId : `n:${norm(name)}`;
    let s = map.get(key);
    if (!s) {
      s = {
        key,
        name: (profileId && pseudo(profileId)) || name,
        profileId: profileId ?? null,
        team: null,
        goals: 0, matches: 0, motm: 0, titles: 0, mvpFinal: 0, awards: 0, weekly: 0, weeklyStar: 0,
        isKeeper: false, cleanSheets: 0, conceded: 0, keeperMatches: 0, keeperAwards: 0, weeklyKeeper: 0,
        points: 0, chance: 0, glovePoints: 0, gloveChance: 0,
      };
      map.set(key, s);
    }
    return s;
  };
  const byPlayerId = new Map(sPlayers.map((p) => [p.id, get(p.profile_id, p.name)]));
  const teamById = new Map(sTeams.map((t) => [t.id, t]));

  // Champions
  const champions = new Set<string>();
  tournaments.filter((t) => tIds.has(t.id) && t.winner_team_id).forEach((t) => champions.add(t.winner_team_id!));
  sMatches
    .filter((m) => isFinal(m.stage) && m.home_score !== m.away_score && !tournaments.find((t) => t.id === m.tournament_id)?.winner_team_id)
    .forEach((m) => champions.add(m.home_score > m.away_score ? m.home_team_id : m.away_team_id));

  sPlayers.forEach((p) => {
    const s = byPlayerId.get(p.id)!;
    const tn = teamById.get(p.team_id)?.name;
    if (tn && tn !== 'Autres joueurs récompensés') s.team = tn;
    if (champions.has(p.team_id)) s.titles++;
    if (p.position === 'Gardien') s.isKeeper = true;
    sMatches
      .filter((m) => m.home_team_id === p.team_id || m.away_team_id === p.team_id)
      .forEach((m) => {
        s.matches++;
        if (p.position === 'Gardien') {
          const against = m.home_team_id === p.team_id ? m.away_score : m.home_score;
          s.keeperMatches++;
          s.conceded += against;
          if (against === 0) s.cleanSheets++;
        }
      });
  });

  sGoals.forEach((g) => {
    const s = byPlayerId.get(g.player_id);
    if (s) s.goals++;
  });
  sMatches.forEach((m) => {
    const s = m.motm_player_id ? byPlayerId.get(m.motm_player_id) : null;
    if (!s) return;
    if (isFinal(m.stage)) s.mvpFinal++;
    else s.motm++;
  });

  // Soulier d'or de chaque tournoi = récompense
  tIds.forEach((tid) => {
    if (awards.some((a) => a.tournament_id === tid && a.category === 'soulier_or')) return; // Soulier d'or déclaré
    const ms = new Set(sMatches.filter((m) => m.tournament_id === tid).map((m) => m.id));
    const c = new Map<string, number>();
    sGoals.filter((g) => ms.has(g.match_id)).forEach((g) => c.set(g.player_id, (c.get(g.player_id) ?? 0) + 1));
    const max = Math.max(0, ...c.values());
    if (max > 0) [...c.entries()].filter(([, n]) => n === max).forEach(([pid]) => byPlayerId.get(pid) && byPlayerId.get(pid)!.awards++);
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
      if (a.category === 'mvp_finale') s.mvpFinal++;
      else s.awards++;
      if (a.category === 'meilleur_gardien') {
        s.keeperAwards++;
        s.isKeeper = true;
      }
    });

  sWeekly.forEach((w) =>
    w.players.forEach((wp, i) => {
      if (!wp.name || wp.name === '—') return;
      const s = get(wp.profile_id, wp.name);
      s.weekly++;
      if (w.star_index === i) s.weeklyStar++;
      if (i === 0) {
        s.weeklyKeeper++;
        s.isKeeper = true;
      }
    }),
  );

  const all = [...map.values()];
  all.forEach((s) => {
    s.points =
      s.titles * P.title + s.mvpFinal * P.mvpFinal + s.awards * P.award + s.motm * P.motm + s.goals * P.goal + s.weekly * P.weekly + s.weeklyStar * P.weeklyStar;
    s.glovePoints = Math.max(
      0,
      s.cleanSheets * 4 + s.keeperAwards * 10 + s.weeklyKeeper * 3 + (s.motm + s.mvpFinal) * 3 + s.titles * 3 - s.conceded * 0.5,
    );
  });

  const ballonDor = all.filter((s) => s.points > 0).sort((a, b) => b.points - a.points);
  chances(ballonDor.map((s) => s.points), progress).forEach((c, i) => (ballonDor[i].chance = c));
  const mainDor = all.filter((s) => s.isKeeper && s.glovePoints > 0).sort((a, b) => b.glovePoints - a.glovePoints);
  chances(mainDor.map((s) => s.glovePoints), progress).forEach((c, i) => (mainDor[i].gloveChance = c));
  const soulierDor = all.filter((s) => s.goals > 0).sort((a, b) => b.goals - a.goals || a.matches - b.matches);

  const declaredSouliers = awards
    .filter((a) => tIds.has(a.tournament_id) && a.category === 'soulier_or')
    .map((a) => {
      const t = tournaments.find((x) => x.id === a.tournament_id);
      return { name: byPlayerId.get(a.player_id)?.name ?? '?', tournament: [t?.name, t?.edition].filter(Boolean).join(' · ') };
    });
  return { players: all, progress, ballonDor, mainDor, soulierDor, declaredSouliers };
}

export const fmtChance = (c: number) => (c >= 1 ? `${Math.round(c)} %` : '< 1 %');
