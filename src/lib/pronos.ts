import { PRONO_POINTS } from '@/config';
import { backend, FriendlyError } from './backend';
import type { Match, Prediction, Profile, Team, Tournament } from './types';

export interface PronoMatch {
  match: Match;
  tournament: string;
  home: Team | undefined;
  away: Team | undefined;
  mine: Prediction | null;
  open: boolean; // on peut encore pronostiquer
  points: number | null; // points gagnés (match terminé)
}

export interface PronoRow {
  userId: string;
  pseudo: string;
  points: number;
  exact: number;
  played: number;
}

export function pronoPoints(p: { home: number; away: number }, m: Match) {
  if (m.status !== 'termine') return null;
  if (p.home === m.home_score && p.away === m.away_score) return PRONO_POINTS.exact;
  return Math.sign(p.home - p.away) === Math.sign(m.home_score - m.away_score) ? PRONO_POINTS.outcome : 0;
}

export const isOpen = (m: Match) => m.status === 'a_venir' && (!m.kickoff || new Date(m.kickoff).getTime() > Date.now());

export async function getPronos() {
  const me = await backend.userId();
  const [allMatches, teams, tournaments, preds, profiles] = await Promise.all([
    backend.list<Match>('matches', { order: { column: 'kickoff' } }),
    backend.list<Team>('teams'),
    backend.list<Tournament>('tournaments'),
    backend.list<Prediction>('predictions'),
    backend.list<Profile>('profiles'),
  ]);
  // Pas de pronos sur la compétition de test
  const testIds = new Set(tournaments.filter((t) => t.test).map((t) => t.id));
  const matches = allMatches.filter((m) => !testIds.has(m.tournament_id));
  const view = (m: Match): PronoMatch => {
    const mine = preds.find((p) => p.match_id === m.id && p.user_id === me) ?? null;
    return {
      match: m,
      tournament: tournaments.find((t) => t.id === m.tournament_id)?.name ?? '',
      home: teams.find((t) => t.id === m.home_team_id),
      away: teams.find((t) => t.id === m.away_team_id),
      mine,
      open: isOpen(m),
      points: mine ? pronoPoints(mine, m) : null,
    };
  };
  const upcoming = matches.filter(isOpen).map(view);
  const past = matches
    .filter((m) => m.status !== 'a_venir')
    .reverse()
    .map(view)
    .filter((v) => v.mine);

  const table = new Map<string, PronoRow>();
  preds.forEach((p) => {
    const m = matches.find((x) => x.id === p.match_id);
    const pts = m ? pronoPoints(p, m) : null;
    if (pts == null) return;
    const r = table.get(p.user_id) ?? { userId: p.user_id, pseudo: profiles.find((x) => x.id === p.user_id)?.pseudo ?? 'Joueur', points: 0, exact: 0, played: 0 };
    r.points += pts;
    r.played++;
    if (pts === PRONO_POINTS.exact) r.exact++;
    table.set(p.user_id, r);
  });
  const ranking = [...table.values()].sort((a, b) => b.points - a.points || b.exact - a.exact);
  return { me, upcoming, past, ranking };
}

export async function savePrediction(match: Match, home: number, away: number) {
  const me = await backend.userId();
  if (!me) throw new FriendlyError('Connecte-toi pour pronostiquer.');
  if (!isOpen(match)) throw new FriendlyError('Trop tard, le match a commencé !');
  const mine = await backend.list<Prediction>('predictions', { eq: { match_id: match.id, user_id: me } });
  if (mine[0]) await backend.update('predictions', mine[0].id, { home, away });
  else await backend.insert('predictions', { match_id: match.id, user_id: me, home, away });
}
