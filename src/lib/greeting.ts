/**
 * Le message d'accueil : « Salam la légende, ça dit quoi ? 🔥 » par défaut,
 * et des messages selon le moment (anniversaire, lendemain de victoire en FIFAC League, jour de five officiel).
 */
import { backend } from './backend';
import { computeStandings, type FiveLeague, type LeagueGoal, type LeagueMatch } from './ligue';
import type { Five, Profile } from './types';

export interface Greeting {
  title: string;
  sub?: string;
}

export const DEFAULT_GREETING: Greeting = { title: 'Salam la légende, ça dit quoi ? 🔥' };

const parisDay = (d: Date) => d.toLocaleDateString('fr-CA', { timeZone: 'Europe/Paris' }); // AAAA-MM-JJ

export async function getGreeting(userId: string | null, profile: Profile | null, first: string | null): Promise<Greeting> {
  if (!userId) return DEFAULT_GREETING;
  const now = new Date();
  const today = parisDay(now);

  // 🎂 Son anniversaire
  const [, mm, dd] = today.split('-');
  if (profile?.birthday === `${dd}-${mm}`) return { title: 'Joyeux anniversaire la légende 🎂', sub: 'Toute la FIFAC te le souhaite' };

  const fives = await backend.list<Five>('fives').catch(() => [] as Five[]);
  const official = fives.filter((f) => f.kind === 'officiel');

  // 🏆 Son équipe a gagné le dernier five (le soir même ou le lendemain)
  const yesterday = parisDay(new Date(now.getTime() - 86_400_000));
  const recent = official.filter((f) => [today, yesterday].includes(parisDay(new Date(f.date))));
  for (const f of recent) {
    const league = await backend.get<FiveLeague>('five_leagues', f.id).catch(() => null);
    if (!league || league.status !== 'fini') continue;
    const [matches, goals] = await Promise.all([
      backend.list<LeagueMatch>('five_league_matches', { eq: { five_id: f.id } }).catch(() => [] as LeagueMatch[]),
      backend.list<LeagueGoal>('five_league_goals', { eq: { five_id: f.id } }).catch(() => [] as LeagueGoal[]),
    ]);
    const top = computeStandings(league, matches, goals)[0];
    if (top && league.teams[top.team]?.players.some((p) => p.u === userId))
      return { title: 'Salam le vainqueur 🏆', sub: 'Ton équipe a gagné le five' };
  }

  // ⚽ Jour de five officiel
  if (official.some((f) => parisDay(new Date(f.date)) === today))
    return { title: `Jour de five${first ? `, ${first}` : ''} 🔥`, sub: 'Sors le grand jeu' };

  return DEFAULT_GREETING;
}
