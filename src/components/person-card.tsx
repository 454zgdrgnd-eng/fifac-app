import type { Career } from '@/lib/career';
import { findCareer } from '@/lib/career';
import type { CardKind } from '@/lib/cards';
import { TemplateCard } from './template-card';

/**
 * Carte FUT d'un joueur cité dans l'équipe de la semaine ou les joueurs du mois.
 * Modèle du type demandé (TOTW, POTM…), avec la note et les stats de sa carte or. Photo détourée seulement.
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
  period?: string | null;
  width: number;
}) {
  const c = findCareer(careers, { name, profile_id: profileId });
  const own = photo && /\.png($|\?)/i.test(photo) ? photo : null;
  return (
    <TemplateCard
      kind={kind}
      width={width}
      name={c?.cardName ?? name}
      rating={c?.rating ?? 70}
      position={c?.position ?? null}
      photo={own ?? c?.photo ?? null}
      crop={own ? null : c?.crop}
      stats={c?.stats ?? null}
      period={period}
    />
  );
}
