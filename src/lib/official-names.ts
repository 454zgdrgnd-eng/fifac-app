/**
 * Le nom officiel d'un joueur = le nom de sa carte (fixé par le Président dans « Carte du joueur »).
 * Corrigé une fois, il s'affiche partout : feuilles de match, compétitions, équipe de la semaine,
 * joueurs du mois… Les anciennes données ne sont pas modifiées : on affiche juste le bon nom par-dessus.
 * (Les calculs de stats gardent le nom d'origine pour reconnaître les joueurs.)
 */
import { backend } from './backend';
import { normName } from './names';
import type { Profile } from './types';

export type NameResolver = (profileId: string | null | undefined, name: string) => string;

export async function getNameResolver(): Promise<NameResolver> {
  const [cards, profiles] = await Promise.all([
    backend
      .list<{ id: string; name: string | null }>('player_cards', { columns: 'id,name' })
      .catch(() => [] as { id: string; name: string | null }[]),
    backend.list<Profile>('profiles').catch(() => [] as Profile[]),
  ]);
  const names = new Map(cards.filter((c) => c.name?.trim()).map((c) => [c.id, c.name!.trim()]));
  if (!names.size) return (_p, name) => name;
  const linked = new Map(profiles.filter((p) => p.player_key).map((p) => [`n:${p.player_key}`, p.id]));
  return (profileId, name) => {
    if (!name || name === '—') return name;
    const byName = `n:${normName(name)}`;
    const key = profileId || linked.get(byName);
    return (key && names.get(key)) || names.get(byName) || name;
  };
}

/** Applique les noms officiels à une liste (joueurs, récompenses…) qui a un nom et parfois un compte. */
export function withNames<T extends { name: string; profile_id?: string | null }>(rows: T[], r: NameResolver): T[] {
  return rows.map((x) => ({ ...x, name: r(x.profile_id, x.name) }));
}
