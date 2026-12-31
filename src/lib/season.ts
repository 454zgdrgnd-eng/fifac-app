import { backend } from './backend';
import { withoutTest } from './test-competition';
import { normName } from './names';
import { computeSeason, type SeasonData } from './season-calc';
import type {
  Award,
  Callup,
  CallupPlayer,
  Goal,
  Identity,
  MonthlyAward,
  Match,
  Player,
  PlayerCardData,
  Profile,
  Team,
  Tournament,
  WeeklyTeam,
} from './types';

export { fmtChance, type SeasonData, type SeasonPlayer } from './season-calc';

export async function getSeason(): Promise<SeasonData> {
  const [allTournaments, allTeams, allPlayers, allMatches, allGoals, allAwards, weekly, profiles, bonus, monthly] = await Promise.all([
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
  // La compétition de test (mode arbitre) ne compte jamais
  const { tournaments, teams, players, matches, goals, awards } = withoutTest({
    tournaments: allTournaments,
    teams: allTeams,
    players: allPlayers,
    matches: allMatches,
    goals: allGoals,
    awards: allAwards,
  });
  // Prénom et nom : celui de la carte (fixé par le président), sinon celui de l'inscription quand on peut le lire
  const [cards, ids, callupRows, callupPlayers] = await Promise.all([
    backend.list<PlayerCardData>('player_cards').catch(() => [] as PlayerCardData[]),
    backend.list<Identity>('profile_identities').catch(() => [] as Identity[]),
    backend.list<Callup>('callups').catch(() => [] as Callup[]),
    backend.list<CallupPlayer>('callup_players').catch(() => [] as CallupPlayer[]),
  ]);
  // Convocations de sélection (sauf compétition de test)
  const testIds = new Set(allTournaments.filter((t) => t.test).map((t) => t.id));
  const callups = callupRows
    .filter((c) => !testIds.has(c.tournament_id))
    .map((callup) => ({ callup, players: callupPlayers.filter((p) => p.callup_id === callup.id) }));
  const names = new Map<string, string>();
  for (const i of ids) if (`${i.first_name} ${i.last_name}`.trim()) names.set(i.id, `${i.first_name} ${i.last_name}`.trim());
  for (const c of cards) if (c.name?.trim()) names.set(c.id, c.name.trim());
  const aliases = new Map<string, string>();
  for (const c of cards) {
    const k = c.name?.trim() ? `n:${normName(c.name)}` : null;
    // Seulement les joueurs de l'historique renommés (jamais un compte par son seul nom)
    if (k && c.id.startsWith('n:') && k !== c.id && !aliases.has(k)) aliases.set(k, c.id);
  }

  return computeSeason({ tournaments, teams, players, matches, goals, awards, weekly, profiles, bonus, monthly, names, callups, aliases });
}
