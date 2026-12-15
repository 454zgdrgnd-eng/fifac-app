import { backend, FriendlyError } from './backend';
import { notifyAll } from './push';
import type { Callup, CallupPlayer, Tournament } from './types';

/**
 * Convocations d'une sélection (Euro 2027…) : le président publie la convocation n°1, n°2…
 * jusqu'à la liste finale, avec les convoqués et les réservistes. Tous les membres les voient et sont prévenus.
 */

export interface CallupView extends Callup {
  players: CallupPlayer[];
  list: CallupPlayer[]; // tous les convoqués (équipe A + équipe B)
  teamA: CallupPlayer[];
  teamB: CallupPlayer[]; // vide quand une seule équipe est convoquée
  reserves: CallupPlayer[];
}

export async function getCallups(tournamentId: string): Promise<{ tournament: Tournament | null; callups: CallupView[] }> {
  const [tournament, callups] = await Promise.all([
    backend.get<Tournament>('tournaments', tournamentId),
    backend.list<Callup>('callups', { eq: { tournament_id: tournamentId } }),
  ]);
  const ids = callups.map((c) => c.id);
  const players = ids.length ? await backend.list<CallupPlayer>('callup_players', { in: { column: 'callup_id', values: ids } }) : [];
  const views = callups
    .map((c) => {
      const ps = players.filter((p) => p.callup_id === c.id).sort((a, b) => a.position - b.position);
      const teamA = ps.filter((p) => p.role === 'liste');
      const teamB = ps.filter((p) => p.role === 'equipe_b');
      return { ...c, players: ps, list: [...teamA, ...teamB], teamA, teamB, reserves: ps.filter((p) => p.role === 'reserviste') };
    })
    .sort((a, b) => b.number - a.number); // la plus récente d'abord
  return { tournament, callups: views };
}

export interface CallupDraft {
  id?: string;
  tournament_id: string;
  final: boolean;
  event_date: string | null;
  location: string;
  message: string;
  players: { name: string; profile_id: string | null; role: CallupPlayer['role'] }[];
}

/** Publie une nouvelle convocation (tout le monde est prévenu) ou corrige une convocation existante (sans nouvelle alerte). */
export async function saveCallup(d: CallupDraft, tournamentName: string, existing: CallupView[]) {
  const players = d.players.map((p) => ({ ...p, name: p.name.trim() })).filter((p) => p.name.length >= 2);
  if (!players.some((p) => p.role === 'liste')) throw new FriendlyError('Ajoute au moins un joueur en équipe A.');
  const fields = {
    final: d.final,
    event_date: d.event_date,
    location: d.location.trim() || null,
    message: d.message.trim() || null,
  };
  let id = d.id;
  let number = existing.find((c) => c.id === id)?.number ?? 0;
  if (id) {
    await backend.update('callups', id, fields);
    for (const p of existing.find((c) => c.id === id)?.players ?? []) await backend.remove('callup_players', p.id);
  } else {
    number = Math.max(0, ...existing.map((c) => c.number)) + 1;
    id = newId();
    await backend.insert('callups', { id, tournament_id: d.tournament_id, number, ...fields, published_at: new Date().toISOString() });
  }
  for (const [i, p] of players.entries()) {
    await backend.insert('callup_players', { callup_id: id, name: p.name, profile_id: p.profile_id, role: p.role, position: i });
  }
  if (!d.id) {
    const title = d.final ? `🏆 Liste finale · ${tournamentName}` : `📣 Convocation n°${number} · ${tournamentName}`;
    await notifyAll(title, 'Découvre les joueurs convoqués dans l’appli FIFAC.', `/convocations/${d.tournament_id}`).catch(() => {});
  }
}

export const deleteCallup = async (c: CallupView) => {
  for (const p of c.players) await backend.remove('callup_players', p.id);
  await backend.remove('callups', c.id);
};

const newId = () =>
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const r = (Math.random() * 16) | 0;
    return (ch === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
