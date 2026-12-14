import { useLoad } from '@/hooks/use-load';
import { findCareer, getCareersCached } from '@/lib/career';

/**
 * Nom à afficher pour un joueur cité (équipe de la semaine, joueurs du mois…) :
 * son prénom et son nom comme sur sa carte, jamais le pseudo du compte.
 */
export function useNames() {
  const { data } = useLoad(getCareersCached);
  return (name: string, profileId?: string | null) => (data ? findCareer(data, { name, profile_id: profileId })?.cardName : null) ?? name;
}
