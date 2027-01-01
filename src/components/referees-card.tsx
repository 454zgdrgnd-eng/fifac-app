import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable } from 'react-native';

import { C, S } from '@/constants/theme';
import { confirm, toast } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { backend } from '@/lib/backend';
import { getCareersCached, type Career } from '@/lib/career';
import type { FiveReferee, Profile, TournamentReferee } from '@/lib/types';
import { ProfilePicker } from './profile-picker';
import { Card, Row, T } from './ui';

/**
 * Président : arbitres désignés pour une compétition ou pour un five officiel (accès retiré en les enlevant).
 * Compétition : feuilles de match. Five : les matchs de la soirée de FIFAC League, une fois lancée par le Président.
 */
export function RefereesCard({ tournamentId, fiveId, bare }: { tournamentId?: string; fiveId?: string; bare?: boolean }) {
  const table = fiveId ? 'five_referees' : 'tournament_referees';
  const key = fiveId ? { five_id: fiveId } : { tournament_id: tournamentId! };
  const { data, reload } = useLoad(async () => {
    const [refs, profiles, careers] = await Promise.all([
      backend.list<TournamentReferee | FiveReferee>(table, { eq: key }),
      backend.list<Profile>('profiles'),
      getCareersCached().catch(() => [] as Career[]),
    ]);
    // Prénom et nom, pas le pseudo du compte
    return refs.map((r) => ({
      ...r,
      pseudo: careers.find((c) => c.profile.id === r.profile_id)?.cardName ?? profiles.find((p) => p.id === r.profile_id)?.pseudo ?? '?',
    }));
  }, [tournamentId, fiveId]);

  const run = async (fn: () => Promise<void>) => {
    try {
      await fn();
      reload();
    } catch (e) {
      toast('Erreur', e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <Card style={[{ gap: S.md }, bare && { padding: 0, borderWidth: 0, backgroundColor: 'transparent' }]}>
      {!data?.length && (
        <T variant="small" style={{ color: C.faint }}>
          Aucun arbitre pour l&apos;instant.
        </T>
      )}
      {data?.map((r) => (
        <Row key={r.id} style={{ justifyContent: 'space-between' }}>
          <Row>
            <Ionicons name="flag" size={16} color={C.gold} />
            <T style={{ fontWeight: '700' }}>{r.pseudo}</T>
          </Row>
          <Pressable
            hitSlop={10}
            onPress={() =>
              confirm(`Retirer ${r.pseudo} ?`, "Il n'aura plus l'accès arbitre.", () => run(() => backend.remove(table, r.id)))
            }>
            <Ionicons name="close-circle-outline" size={20} color={C.live} />
          </Pressable>
        </Row>
      ))}
      <ProfilePicker
        placeholder="➕ Ajouter un arbitre (pseudo ou nom)…"
        value={null}
        onChange={(p) => {
          if (p && !data?.some((r) => r.profile_id === p.id)) {
            run(() => backend.insert(table, { ...key, profile_id: p.id }));
          }
        }}
      />
    </Card>
  );
}
