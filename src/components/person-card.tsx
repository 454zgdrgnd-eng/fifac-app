import type { Career } from '@/lib/career';
import { findCareer } from '@/lib/career';
import { cardRating, type CardKind } from '@/lib/cards';
import { boostStats, FutCard } from './fut-card';

/**
 * Carte FUT d'un joueur cité dans l'équipe de la semaine ou les joueurs du mois.
 * Habillage du type demandé (TOTW, POTM…) ; la note = celle de sa carte + le bonus du type. Photo détourée seulement.
 */
export function PersonCard({
  careers,
  name,
  profileId,
  photo,
  kind,
  period,
  width,
}: {
  careers: Career[];
  name: string;
  profileId?: string | null;
  photo?: string | null;
  kind: CardKind;
  period: string;
  width: number;
}) {
  const c = findCareer(careers, { name, profile_id: profileId });
  const base = c?.rating ?? 70;
  const r = cardRating(base, kind);
  return (
    <FutCard
      width={width}
      name={c?.cardName ?? name}
      rating={r}
      position={c?.profile.position ?? null}
      photo={(photo && /\.png($|\?)/i.test(photo) ? photo : null) ?? c?.photo ?? null}
      stats={boostStats(c?.stats ?? null, base, r)}
      special={{ kind, period }}
    />
  );
}
