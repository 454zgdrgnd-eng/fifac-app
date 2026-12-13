import Ionicons from '@expo/vector-icons/Ionicons';
import { Linking, Pressable, View } from 'react-native';

import { Card, Empty, Loading, Row, Screen, SectionTitle, T } from '@/components/ui';
import { C } from '@/constants/theme';
import { confirm, toast, useAdminGuard } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { fmtDate, getTournaments } from '@/lib/api';
import { backend } from '@/lib/backend';
import type { Registration } from '@/lib/types';

export default function AdminInscriptions() {
  const ok = useAdminGuard();
  const { data, reload, refresh, refreshing } = useLoad(async () => {
    const [regs, tournaments] = await Promise.all([
      backend.list<Registration>('registrations', { order: { column: 'created_at', ascending: false } }),
      getTournaments(),
    ]);
    return { regs, tournaments };
  });

  if (!ok || !data) return <Loading />;
  if (!data.regs.length) return <Empty icon="people-outline" title="Aucune inscription pour l'instant" />;

  const groups = data.tournaments.map((t) => ({ t, regs: data.regs.filter((r) => r.tournament_id === t.id) })).filter((g) => g.regs.length);

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      {groups.map(({ t, regs }) => (
        <View key={t.id} style={{ gap: 12 }}>
          <SectionTitle>
            {t.name} · {regs.length} inscrits{t.price ? ` · ${regs.filter((r) => r.paid).length} payés` : ''}
          </SectionTitle>
          {regs.map((r) => (
            <Card key={r.id}>
              <Row style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <T variant="h3">{r.full_name}</T>
                  <T variant="small" style={{ color: C.muted }}>
                    {[r.position, fmtDate(r.created_at)].filter(Boolean).join(' · ')}
                  </T>
                </View>
                {/\d{6}/.test(r.phone) && (
                  <Pressable hitSlop={10} onPress={() => Linking.openURL(`tel:${r.phone.replace(/\s/g, '')}`)}>
                    <Ionicons name="call" size={20} color={C.gold} />
                  </Pressable>
                )}
                <Pressable
                  hitSlop={10}
                  style={{ marginLeft: 16 }}
                  onPress={() =>
                    confirm(`Supprimer ${r.full_name} ?`, '', async () => {
                      try {
                        await backend.remove('registrations', r.id);
                        reload();
                      } catch (e) {
                        toast('Erreur', String(e));
                      }
                    })
                  }>
                  <Ionicons name="trash-outline" size={20} color={C.live} />
                </Pressable>
              </Row>
              <Row style={{ justifyContent: 'space-between' }}>
                <T variant="small">{r.phone}</T>
                {!!t.price && (
                  <Pressable
                    hitSlop={8}
                    onPress={async () => {
                      try {
                        await backend.update('registrations', r.id, { paid: !r.paid });
                        reload();
                      } catch (e) {
                        toast('Erreur', String(e));
                      }
                    }}>
                    <Row style={{ gap: 4 }}>
                      <Ionicons name={r.paid ? 'checkmark-circle' : 'ellipse-outline'} size={20} color={r.paid ? C.green : C.faint} />
                      <T variant="small" style={{ color: r.paid ? C.green : C.faint, fontWeight: '700' }}>
                        {r.paid ? 'Payé' : 'À payer'}
                      </T>
                    </Row>
                  </Pressable>
                )}
              </Row>
              {r.message && (
                <T variant="small" style={{ color: C.muted, fontStyle: 'italic' }}>
                  « {r.message} »
                </T>
              )}
            </Card>
          ))}
        </View>
      ))}
    </Screen>
  );
}
