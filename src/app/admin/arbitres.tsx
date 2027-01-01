import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { FiveKindBadge } from '@/components/five-badge';
import { RefereesCard } from '@/components/referees-card';
import { BlockTitle, Card, Empty, Loading, Row, Screen, Segmented, T } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { useAdminGuard } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { getTournaments } from '@/lib/api';
import { backend } from '@/lib/backend';
import type { Five } from '@/lib/types';

/**
 * Président : désigner les arbitres.
 * · Compétition : ils tiennent les feuilles de match de cette compétition.
 * · Five officiel : une fois la soirée lancée par le Président, ils tiennent les matchs (démarrer, buts, terminer).
 */
export default function AdminArbitres() {
  const ok = useAdminGuard();
  const [kind, setKind] = useState<'fives' | 'competitions'>('fives');
  const { data, refreshing, refresh } = useLoad(async () => {
    const [tournaments, fives] = await Promise.all([
      getTournaments(),
      backend.list<Five>('fives', { order: { column: 'date' } }).catch(() => [] as Five[]),
    ]);
    const since = Date.now() - 86400_000;
    return {
      tournaments: tournaments.filter((t) => t.status !== 'termine' && !t.test).sort((a, b) => (a.date ?? '').localeCompare(b.date ?? '')),
      fives: fives.filter((f) => f.kind === 'officiel' && !f.archived_at && new Date(f.date).getTime() > since).slice(0, 8),
    };
  });
  if (!ok || !data) return <Loading />;

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <T style={{ color: C.muted }}>
        Choisis qui tient les feuilles de match. L&apos;arbitre désigné reçoit une notification, et « Espace arbitre » apparaît dans son
        onglet Plus. Retire-le pour lui enlever l&apos;accès.
      </T>
      <Segmented
        value={kind}
        onChange={setKind}
        options={[
          { value: 'fives', label: 'Fives officiels' },
          { value: 'competitions', label: 'Compétitions' },
        ]}
      />

      {kind === 'fives' && (
        <>
          <BlockTitle icon="football" title="Fives officiels" sub="Tu lances la soirée, l'arbitre tient les matchs : démarrer, buts, terminer" />
          {!data.fives.length && <Empty icon="football-outline" title="Aucun five officiel à venir" text="Crée-le d'abord dans Fives." />}
          {data.fives.map((f) => (
            <Card key={f.id} style={{ gap: S.md }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <T style={{ fontWeight: '900', textTransform: 'capitalize' }}>
                  {new Date(f.date).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}
                </T>
                <FiveKindBadge kind={f.kind} />
              </Row>
              <RefereesCard fiveId={f.id} bare />
            </Card>
          ))}
        </>
      )}

      {kind === 'competitions' && (
        <>
          <BlockTitle icon="trophy" title="Compétitions" sub="L'arbitre tient les feuilles de match : chrono, buts, cartons" />
          {!data.tournaments.length && (
            <Empty icon="trophy-outline" title="Aucune compétition à venir" text="Crée d'abord la compétition dans Compétitions." />
          )}
          {data.tournaments.map((t) => (
            <Card key={t.id} style={{ gap: S.md }}>
              <T style={{ fontWeight: '900' }}>
                {t.name}
                {t.edition ? ` · ${t.edition}` : ''}
              </T>
              <RefereesCard tournamentId={t.id} bare />
            </Card>
          ))}
        </>
      )}

      {/* L'écran géant, à part */}
      <Card onPress={() => router.push('/arbitre')} link="Ouvrir l'Espace arbitre" style={{ gap: 4 }}>
        <Row style={{ gap: S.sm }}>
          <Ionicons name="tv-outline" size={20} color={C.gold} />
          <T style={{ fontWeight: '800' }}>Feuilles de match et écran géant</T>
        </Row>
        <View>
          <T variant="small" style={{ color: C.muted }}>
            Toi aussi tu peux arbitrer. L&apos;écran géant affiche le score et le chrono en grand sur une télé.
          </T>
        </View>
      </Card>
    </Screen>
  );
}
