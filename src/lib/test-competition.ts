import { backend } from './backend';
import type { Award, Goal, Match, Player, Position, Team, Tournament } from './types';

/**
 * Compétition inventée de A à Z pour tester le mode arbitre (et voir un match en direct).
 * Elle est marquée `test` : jamais comptée dans les stats, classements, palmarès ni cartes.
 */

const uuid = () =>
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });

const TEAMS: { name: string; color: string; players: [string, Position][] }[] = [
  {
    name: 'Les Lions du 93',
    color: '#E4572E',
    players: [
      ['Yanis Kaddour', 'Gardien'],
      ['Samir Benali', 'Défenseur'],
      ['Ilyes Haddad', 'Milieu'],
      ['Kenzo Marchal', 'Attaquant'],
      ['Nassim Ferhat', 'Attaquant'],
    ],
  },
  {
    name: 'Atlético Banlieue',
    color: '#2E86AB',
    players: [
      ['Théo Lambert', 'Gardien'],
      ['Adam Sow', 'Défenseur'],
      ['Rayane Moussa', 'Milieu'],
      ['Lucas Diallo', 'Attaquant'],
      ['Ismaël Cherif', 'Attaquant'],
    ],
  },
  {
    name: 'Real Mozzarella',
    color: '#F2C14E',
    players: [
      ['Hugo Petit', 'Gardien'],
      ['Mehdi Ouali', 'Défenseur'],
      ['Sofiane Rahmani', 'Milieu'],
      ['Enzo Bertrand', 'Attaquant'],
      ['Walid Nasser', 'Attaquant'],
    ],
  },
  {
    name: 'Inter Mi-Temps',
    color: '#7B2CBF',
    players: [
      ['Bilel Amrani', 'Gardien'],
      ['Jordan Morel', 'Défenseur'],
      ['Karim Saadi', 'Milieu'],
      ['Moussa Traoré', 'Attaquant'],
      ['Elias Bouzid', 'Attaquant'],
    ],
  },
];

export async function getTestCompetition(): Promise<Tournament | null> {
  const all = await backend.list<Tournament>('tournaments');
  return all.find((t) => t.test) ?? null;
}

/** Crée la compétition de test : 4 équipes, 20 joueurs, 6 matchs de poule + une finale, et toi comme arbitre. */
export async function createTestCompetition(refereeId: string) {
  const old = await getTestCompetition();
  if (old) await deleteTestCompetition();

  const start = new Date();
  start.setSeconds(0, 0);
  start.setMinutes(Math.floor(start.getMinutes() / 5) * 5 - 40); // premier match il y a 40 min
  const at = (i: number) => new Date(start.getTime() + i * 20 * 60_000).toISOString();

  const tid = uuid();
  await backend.upsert('tournaments', {
    id: tid,
    name: 'Coupe Test',
    edition: 'Simulation',
    date: at(0),
    location: 'Five de test',
    referees: 'Toi',
    description: 'Compétition inventée pour tester le mode arbitre. Elle ne compte nulle part : ni stats, ni classements, ni palmarès.',
    status: 'en_cours',
    registrations_open: false,
    price: null,
    winner_team_id: null,
    test: true,
  });

  const teams: { id: string; players: string[] }[] = [];
  for (const t of TEAMS) {
    const id = uuid();
    await backend.upsert('teams', { id, tournament_id: tid, name: t.name, group_name: 'Poule A', color: t.color });
    const players: string[] = [];
    for (let i = 0; i < t.players.length; i++) {
      const pid = uuid();
      const [name, position] = t.players[i];
      await backend.upsert('players', { id: pid, team_id: id, profile_id: null, name, number: i === 0 ? 1 : i + 6, position });
      players.push(pid);
    }
    teams.push({ id, players });
  }

  const [A, B, C, D] = teams;
  const schedule: [typeof A, typeof A, string][] = [
    [A, B, 'Poule A'],
    [C, D, 'Poule A'],
    [A, C, 'Poule A'],
    [B, D, 'Poule A'],
    [A, D, 'Poule A'],
    [B, C, 'Poule A'],
    [A, B, 'Finale'],
  ];
  for (let i = 0; i < schedule.length; i++) {
    const [h, a, stage] = schedule[i];
    const id = uuid();
    // Match 1 déjà joué (exemple), match 2 en direct, le reste à arbitrer
    const done = i === 0;
    const live = i === 1;
    await backend.upsert('matches', {
      id,
      tournament_id: tid,
      home_team_id: h.id,
      away_team_id: a.id,
      stage,
      kickoff: at(i),
      home_score: done ? 2 : live ? 1 : 0,
      away_score: done ? 1 : 0,
      status: done ? 'termine' : live ? 'en_direct' : 'a_venir',
      motm_player_id: done ? h.players[3] : null,
      penalties: null,
      duration_min: 10,
      // Match en direct : chrono lancé il y a 4 minutes
      clock_started_at: live ? new Date(Date.now() - 4 * 60_000).toISOString() : null,
      clock_elapsed_ms: done ? 10 * 60_000 : 0,
    });
    if (done) {
      await backend.upsert('goals', { id: uuid(), match_id: id, player_id: h.players[3], team_id: h.id, minute: 4 });
      await backend.upsert('goals', { id: uuid(), match_id: id, player_id: a.players[4], team_id: a.id, minute: 9 });
      await backend.upsert('goals', { id: uuid(), match_id: id, player_id: h.players[4], team_id: h.id, minute: 17 });
    }
    if (live) await backend.upsert('goals', { id: uuid(), match_id: id, player_id: h.players[2], team_id: h.id, minute: 2 });
  }

  await backend.upsert('tournament_referees', { id: uuid(), tournament_id: tid, profile_id: refereeId });
  return tid;
}

/** Efface la compétition de test et tout ce qui a été saisi dessus (buts, votes, pronos, inscriptions…). */
export async function deleteTestCompetition() {
  const tests = (await backend.list<Tournament>('tournaments')).filter((t) => t.test);
  for (const t of tests) {
    const [teams, matches, refs, awards, regs] = await Promise.all([
      backend.list<Team>('teams', { eq: { tournament_id: t.id } }),
      backend.list<Match>('matches', { eq: { tournament_id: t.id } }),
      backend.list<{ id: string }>('tournament_referees', { eq: { tournament_id: t.id } }),
      backend.list<Award>('awards', { eq: { tournament_id: t.id } }),
      backend.list<{ id: string }>('registrations', { eq: { tournament_id: t.id } }),
    ]);
    const mIds = matches.map((m) => m.id);
    const tIds = teams.map((x) => x.id);
    const [goals, votes, preds, players] = await Promise.all([
      mIds.length ? backend.list<Goal>('goals', { in: { column: 'match_id', values: mIds } }) : [],
      mIds.length ? backend.list<{ id: string }>('motm_votes', { in: { column: 'match_id', values: mIds } }) : [],
      mIds.length ? backend.list<{ id: string }>('predictions', { in: { column: 'match_id', values: mIds } }).catch(() => []) : [],
      tIds.length ? backend.list<Player>('players', { in: { column: 'team_id', values: tIds } }) : [],
    ]);
    const priv = await Promise.all(mIds.map((id) => backend.get<{ id: string }>('match_private', id).catch(() => null)));
    for (const g of goals) await backend.remove('goals', g.id);
    for (const v of votes) await backend.remove('motm_votes', v.id);
    for (const p of preds) await backend.remove('predictions', p.id);
    for (const p of priv) if (p) await backend.remove('match_private', p.id);
    for (const a of awards) await backend.remove('awards', a.id);
    for (const r of regs) await backend.remove('registrations', r.id);
    for (const r of refs) await backend.remove('tournament_referees', r.id);
    for (const m of matches) await backend.remove('matches', m.id);
    for (const p of players) await backend.remove('players', p.id);
    for (const x of teams) await backend.remove('teams', x.id);
    await backend.remove('tournaments', t.id);
  }
}

/** Retire la compétition de test des données servant aux stats, classements, palmarès et cartes. */
export function withoutTest(d: {
  tournaments: Tournament[];
  teams: Team[];
  players: Player[];
  matches: Match[];
  goals: Goal[];
  awards: Award[];
}) {
  const bad = new Set(d.tournaments.filter((t) => t.test).map((t) => t.id));
  if (!bad.size) return d;
  const badTeams = new Set(d.teams.filter((t) => bad.has(t.tournament_id)).map((t) => t.id));
  const badMatches = new Set(d.matches.filter((m) => bad.has(m.tournament_id)).map((m) => m.id));
  return {
    tournaments: d.tournaments.filter((t) => !bad.has(t.id)),
    teams: d.teams.filter((t) => !badTeams.has(t.id)),
    players: d.players.filter((p) => !badTeams.has(p.team_id)),
    matches: d.matches.filter((m) => !badMatches.has(m.id)),
    goals: d.goals.filter((g) => !badMatches.has(g.match_id)),
    awards: d.awards.filter((a) => !bad.has(a.tournament_id)),
  };
}
