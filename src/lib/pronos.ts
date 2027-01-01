import { PRONO_POINTS } from '@/config';
import { backend, FriendlyError } from './backend';
import { betPoints, getBets } from './bets';
import { findCareer } from './career';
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
  /** Prénom et nom (comme sur sa carte), sinon le pseudo. */
  name: string;
  points: number;
  exact: number; // scores exacts
  played: number; // pronos de matchs et paris joués
  won: number; // paris gagnés (au moins un bon choix)
}

export function pronoPoints(p: { home: number; away: number }, m: Match) {
  if (m.status !== 'termine') return null;
  if (p.home === m.home_score && p.away === m.away_score) return PRONO_POINTS.exact;
  return Math.sign(p.home - p.away) === Math.sign(m.home_score - m.away_score) ? PRONO_POINTS.outcome : 0;
}

export const isOpen = (m: Match) => m.status === 'a_venir' && (!m.kickoff || new Date(m.kickoff).getTime() > Date.now());

export async function getPronos() {
  const me = await backend.userId();
  const [allMatches, teams, tournaments, preds, profiles, betsData, fives] = await Promise.all([
    backend.list<Match>('matches', { order: { column: 'kickoff' } }),
    backend.list<Team>('teams'),
    backend.list<Tournament>('tournaments'),
    backend.list<Prediction>('predictions'),
    backend.list<Profile>('profiles'),
    getBets(),
    backend.list<{ id: string; date: string }>('fives', { columns: 'id,date' }).catch(() => [] as { id: string; date: string }[]),
  ]);
  const { careers, entries } = betsData;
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

  // Classement de tous les membres : pronos de matchs + paris du président
  const nameOf = (p: Profile) => findCareer(careers, { name: p.pseudo, profile_id: p.id })?.cardName ?? p.pseudo;
  const table = new Map<string, PronoRow>(
    profiles.map((p) => [p.id, { userId: p.id, pseudo: p.pseudo, name: nameOf(p), points: 0, exact: 0, played: 0, won: 0 }]),
  );
  const row = (uid: string) => table.get(uid);
  preds.forEach((p) => {
    const m = matches.find((x) => x.id === p.match_id);
    const pts = m ? pronoPoints(p, m) : null;
    const r = row(p.user_id);
    if (pts == null || !r) return;
    r.points += pts;
    r.played++;
    if (pts === PRONO_POINTS.exact) r.exact++;
  });
  betsData.bets.forEach(({ bet }) => {
    if (bet.status !== 'regle') return;
    entries
      .filter((e) => e.bet_id === bet.id)
      .forEach((e) => {
        const r = row(e.user_id);
        const pts = betPoints(bet, e, careers) ?? 0;
        if (!r) return;
        r.points += pts;
        r.played++;
        if (pts > 0) r.won++;
      });
  });
  const ranking = [...table.values()].sort((a, b) => b.points - a.points || b.exact - a.exact || a.name.localeCompare(b.name, 'fr'));
  const tNames: Record<string, string> = Object.fromEntries(
    tournaments.map((t) => [t.id, [t.name, t.edition].filter(Boolean).join(' · ')]),
  );
  // « Five du 3 janvier » : pour ranger les pronos de l'équipe de la semaine par five
  const fNames: Record<string, string> = Object.fromEntries(
    fives.map((f) => [f.id, `Five du ${new Date(f.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}`]),
  );
  return { me, upcoming, past, ranking, bets: betsData.bets, careers, tNames, fNames };
}

export async function savePrediction(match: Match, home: number, away: number) {
  const me = await backend.userId();
  if (!me) throw new FriendlyError('Connecte-toi pour pronostiquer.');
  if (!isOpen(match)) throw new FriendlyError('Trop tard, le match a commencé !');
  const mine = await backend.list<Prediction>('predictions', { eq: { match_id: match.id, user_id: me } });
  // Une fois validé, le prono ne se change plus
  if (mine[0]) throw new FriendlyError('Tu as déjà validé ce prono : il ne peut plus être changé.');
  await backend.insert('predictions', { match_id: match.id, user_id: me, home, away });
}
