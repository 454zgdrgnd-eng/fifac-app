import { useLoad } from '@/hooks/use-load';
import { normName } from '@/lib/names';
import { getFacesCached } from '@/lib/player-photo';
import { Avatar } from './avatar';

/** Petite photo ronde d'un joueur (photo de profil, sinon photo de carte, sinon initiales). */
export function Face({ name, id, size = 28 }: { name: string; id?: string | null; size?: number }) {
  const { data } = useLoad(getFacesCached);
  const url = (id ? data?.get(id) : undefined) ?? data?.get(`n:${normName(name)}`) ?? null;
  return <Avatar name={name} url={url} size={size} />;
}
