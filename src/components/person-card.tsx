import type { Career } from '@/lib/career';
import { findCareer } from '@/lib/career';
import { DEFAULT_CARD_TYPES } from '@/lib/demo-data';
import { boostStats, FutCard } from './fut-card';

/**
 * Carte FUT d'un joueur cité dans l'équipe de la semaine ou les joueurs du mois.
 * Habillage du type demandé (TOTW, POTM…) ; note de la carte spéciale si le président l'a donnée, sinon celle de sa carte.
 */
export function PersonCard({
  careers,
  name,
  profileId,
  photo,
  typeId,
  rating,
  period,
  width,
}: {
  careers: Career[];
  name: string;
  profileId?: string | null;
  photo?: string | null;
  typeId: string;
  rating?: number | null;
  period: string;
  width: number;
}) {
  const c = findCareer(careers, { name, profile_id: profileId });
  const type = c?.cardTypes.find((t) => t.id === typeId) ?? DEFAULT_CARD_TYPES.find((t) => t.id === typeId) ?? null;
  // La carte spéciale de cette période, si le président l'a donnée.
  const given = c?.specials.find((s) => s.type_id === typeId && s.period === period) ?? c?.specials.find((s) => s.type_id === typeId);
  const base = c?.rating ?? 70;
  const r = rating ?? given?.rating ?? base;
  return (
    <FutCard
      width={width}
      name={c?.cardName ?? name}
      rating={r}
      position={c?.profile.position ?? null}
      photo={given?.photo_url ?? photo ?? c?.photo ?? c?.profile.avatar_url ?? null}
      stats={boostStats(c?.stats ?? null, base, r)}
      special={{ type, period }}
    />
  );
}
