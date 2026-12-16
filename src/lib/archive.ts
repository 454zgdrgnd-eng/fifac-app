import { backend } from './backend';
import { normName } from './names';

/**
 * Joueurs archivés : anciens joueurs de l'historique cachés de l'Espace président et des suggestions de noms.
 * Ils restent partout dans l'histoire (palmarès, Hall of Fame, classements). Seul le Président les voit et les gère.
 */

export interface ArchivedRow {
  id: string; // id du compte, ou « n:nom » (joueur de l'historique)
  archived_at: string;
}

let cache: Promise<Set<string>> | null = null;

export function getArchived(force = false): Promise<Set<string>> {
  if (force || !cache)
    cache = backend
      .list<ArchivedRow>('archived_players')
      .then((rows) => new Set(rows.map((r) => r.id)))
      .catch(() => new Set<string>());
  return cache;
}

export async function archivePlayers(keys: string[]) {
  for (const key of keys) await backend.upsert('archived_players', { id: key, archived_at: new Date().toISOString() }).catch(() => {});
  await getArchived(true);
}

export async function unarchivePlayers(keys: string[]) {
  const archived = await getArchived();
  for (const key of keys.filter((k) => archived.has(k))) await backend.remove('archived_players', key).catch(() => {});
  await getArchived(true);
}

/** Un joueur rejoue (équipe, TOTW, convocation…) : il sort des archives tout seul. */
export function unarchiveNames(players: { name: string; profile_id?: string | null }[]) {
  const keys = players.flatMap((p) => [p.profile_id, p.name?.trim() ? `n:${normName(p.name)}` : null]).filter((k): k is string => !!k);
  return keys.length ? unarchivePlayers(keys).catch(() => {}) : Promise.resolve();
}
