import { HALL_OF_FAME } from '@/config';
import { backend } from './backend';
import { isFinal } from './api';
import type { Award, Goal, Legacy, Match, Player, Profile, Team, Tournament, WeeklyTeam } from './types';
import { AWARD_LABELS } from './types';

export interface Career {
  profile: Profile;
  matches: number;
  goals: number;
  motm: number; // hommes du match
  weekly: number; // sélections équipe de la semaine
  titles: { label: string; past?: boolean }[]; // compétitions remportées
  awards: { label: string; past?: boolean }[]; // récompenses individuelles
  rating: number; // note /99
  hof: { titles: number; awards: number; weekly: number; met: number; inducted: boolean };
}

/** Calcule la carrière de tous les joueurs ayant un compte. */
export async function getCareers(): Promise<Career[]> {
  const [profiles, players, teams, tournaments, matches, goals, awards, weekly, legacy] = await Promise.all([
    backend.list<Profile>('profiles'),
    backend.list<Player>('players'),
    backend.list<Team>('teams'),
    backend.list<Tournament>('tournaments'),
    backend.list<Match>('matches'),
    backend.list<Goal>('goals'),
    backend.list<Award>('awards'),
    backend.list<WeeklyTeam>('weekly_teams'),
    backend.list<Legacy>('profile_legacy'),
  ]);

  const teamById = new Map(teams.map((t) => [t.id, t]));
  const tName = (id: string) => {
    const t = tournaments.find((x) => x.id === id);
    return t ? [t.name, t.edition].filter(Boolean).join(' · ') : 'Tournoi';
  };

  // Champions : vainqueur de la finale terminée de chaque tournoi
  const champions = new Map<string, string>(); // tournament_id -> team_id
  matches
    .filter((m) => m.status === 'termine' && isFinal(m.stage) && m.home_score !== m.away_score)
    .forEach((m) => champions.set(m.tournament_id, m.home_score > m.away_score ? m.home_team_id : m.away_team_id));

  // Soulier d'or : meilleur(s) buteur(s) de chaque tournoi terminé
  const souliers = new Map<string, Set<string>>(); // tournament_id -> player ids
  tournaments
    .filter((t) => t.status === 'termine')
    .forEach((t) => {
      const mids = new Set(matches.filter((m) => m.tournament_id === t.id).map((m) => m.id));
      const count = new Map<string, number>();
      goals.filter((g) => mids.has(g.match_id)).forEach((g) => count.set(g.player_id, (count.get(g.player_id) ?? 0) + 1));
      const max = Math.max(0, ...count.values());
      if (max > 0) souliers.set(t.id, new Set([...count.entries()].filter(([, n]) => n === max).map(([id]) => id)));
    });

  return profiles.map((profile) => {
    const mine = players.filter((p) => p.profile_id === profile.id);
    const ids = new Set(mine.map((p) => p.id));
    const myTeams = new Set(mine.map((p) => p.team_id));

    const titles: Career['titles'] = [];
    const awardsList: Career['awards'] = [];
    mine.forEach((p) => {
      const team = teamById.get(p.team_id);
      if (!team) return;
      if (champions.get(team.tournament_id) === team.id) titles.push({ label: tName(team.tournament_id) });
      if (souliers.get(team.tournament_id)?.has(p.id)) awardsList.push({ label: `${AWARD_LABELS.soulier_or} · ${tName(team.tournament_id)}` });
    });
    awards
      .filter((a) => a.category !== 'soulier_or' && ids.has(a.player_id))
      .forEach((a) => awardsList.push({ label: `${AWARD_LABELS[a.category]} · ${tName(a.tournament_id)}` }));

    const past = legacy.find((l) => l.id === profile.id);
    for (let i = 0; i < (past?.titles ?? 0); i++) titles.push({ label: 'Titre avant l’appli', past: true });
    for (let i = 0; i < (past?.awards ?? 0); i++) awardsList.push({ label: 'Récompense avant l’appli', past: true });

    const goalsN = goals.filter((g) => ids.has(g.player_id)).length;
    const motm = matches.filter((m) => m.motm_player_id && ids.has(m.motm_player_id)).length;
    const played = matches.filter(
      (m) => m.status === 'termine' && (myTeams.has(m.home_team_id) || myTeams.has(m.away_team_id)),
    ).length;
    const weeklyN = weekly.filter((w) => w.players.some((p) => p.profile_id === profile.id)).length;

    const hofT = Math.min(titles.length, HALL_OF_FAME.titles);
    const hofA = Math.min(awardsList.length, HALL_OF_FAME.awards);
    const hofW = Math.min(weeklyN, HALL_OF_FAME.weekly);
    const met =
      Number(titles.length >= HALL_OF_FAME.titles) +
      Number(awardsList.length >= HALL_OF_FAME.awards) +
      Number(weeklyN >= HALL_OF_FAME.weekly);

    const rating = Math.min(
      99,
      Math.round(60 + Math.min(goalsN, 40) * 0.4 + titles.length * 3 + awardsList.length * 2 + weeklyN + motm * 0.5),
    );

    return {
      profile,
      matches: played,
      goals: goalsN,
      motm,
      weekly: weeklyN,
      titles,
      awards: awardsList,
      rating,
      hof: { titles: hofT, awards: hofA, weekly: hofW, met, inducted: met === 3 },
    };
  });
}

/** Avancement global vers le Hall of Fame (0 → 1). */
export function hofProgress(c: Career) {
  return (
    (c.hof.titles / HALL_OF_FAME.titles + c.hof.awards / HALL_OF_FAME.awards + c.hof.weekly / HALL_OF_FAME.weekly) / 3
  );
}
