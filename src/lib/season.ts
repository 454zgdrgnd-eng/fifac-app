import { backend } from './backend';
import { computeSeason, type SeasonData } from './season-calc';
import type { Award, Goal, MonthlyAward, Match, Player, Profile, Team, Tournament, WeeklyTeam } from './types';

export { fmtChance, type SeasonData, type SeasonPlayer } from './season-calc';

export async function getSeason(): Promise<SeasonData> {
  const [tournaments, teams, players, matches, goals, awards, weekly, profiles, bonus, monthly] = await Promise.all([
    backend.list<Tournament>('tournaments'),
    backend.list<Team>('teams'),
    backend.list<Player>('players'),
    backend.list<Match>('matches'),
    backend.list<Goal>('goals'),
    backend.list<Award>('awards'),
    backend.list<WeeklyTeam>('weekly_teams'),
    backend.list<Profile>('profiles'),
    // Bonus privés (défenseur / gardien du match, clean sheets des gardiens) : un total par joueur, sans le détail.
    backend.rpcRows<{ player_id: string; ballon: number; glove: number }>('season_bonus').catch(() => []),
    backend.list<MonthlyAward>('monthly_awards').catch(() => [] as MonthlyAward[]),
  ]);

  return computeSeason({ tournaments, teams, players, matches, goals, awards, weekly, profiles, bonus, monthly });
}
