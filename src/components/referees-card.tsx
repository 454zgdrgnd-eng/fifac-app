import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable } from 'react-native';

import { C, S } from '@/constants/theme';
import { confirm, toast } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { backend } from '@/lib/backend';
import { getCareersCached, type Career } from '@/lib/career';
import type { Profile, TournamentReferee } from '@/lib/types';
import { ProfilePicker } from './profile-picker';
import { Card, Row, T } from './ui';

/** Admin : arbitres désignés pour une compétition (accès retiré en les enlevant). */
export function RefereesCard({ tournamentId }: { tournamentId: string }) {
  const { data, reload } = useLoad(async () => {
    const [refs, profiles, careers] = await Promise.all([
      backend.list<TournamentReferee>('tournament_referees', { eq: { tournament_id: tournamentId } }),
      backend.list<Profile>('profiles'),
      getCareersCached().catch(() => [] as Career[]),
    ]);
    // Prénom et nom, pas le pseudo du compte
    return refs.map((r) => ({
      ...r,
      pseudo: careers.find((c) => c.profile.id === r.profile_id)?.cardName ?? profiles.find((p) => p.id === r.profile_id)?.pseudo ?? '?',
    }));
  }, [tournamentId]);

  const run = async (fn: () => Promise<void>) => {
    try {
      await fn();
      reload();
    } catch (e) {
      toast('Erreur', e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <Card style={{ gap: S.md }}>
      <T variant="label">Arbitres de la compétition</T>
      <T variant="small" style={{ color: C.muted }}>
        Ils peuvent tenir les feuilles de match de cette compétition uniquement. Retire-les pour leur enlever l&apos;accès.
      </T>
      {data?.map((r) => (
        <Row key={r.id} style={{ justifyContent: 'space-between' }}>
          <Row>
            <Ionicons name="flag" size={16} color={C.gold} />
            <T style={{ fontWeight: '700' }}>{r.pseudo}</T>
          </Row>
          <Pressable
            hitSlop={10}
            onPress={() =>
              confirm(`Retirer ${r.pseudo} ?`, "Il n'aura plus l'accès arbitre.", () =>
                run(() => backend.remove('tournament_referees', r.id)),
              )
            }>
            <Ionicons name="close-circle-outline" size={20} color={C.live} />
          </Pressable>
        </Row>
      ))}
      <ProfilePicker
        value={null}
        onChange={(p) => {
          if (p && !data?.some((r) => r.profile_id === p.id)) {
            run(() => backend.insert('tournament_referees', { tournament_id: tournamentId, profile_id: p.id }));
          }
        }}
      />
    </Card>
  );
}
