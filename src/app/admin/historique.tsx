import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Card, Chips, Empty, Loading, Row, Screen, T } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { confirm, toast, useAdminGuard } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { getHistory, setArchived, type HistoryItem } from '@/lib/history';

/** Président : tous les fives et toutes les compétitions depuis le début, année par année. Rien n'est jamais effacé ici. */
export default function Historique() {
  const ok = useAdminGuard();
  const { data, reload, refreshing } = useLoad(getHistory);
  const [year, setYear] = useState<string | null>(null);
  if (!ok || !data) return <Loading />;
  if (!data.length) return <Empty icon="archive-outline" title="Rien pour l'instant" />;

  const years = [...new Set(data.map((x) => (x.year ? String(x.year) : 'sans date')))];
  const thisYear = String(new Date().getFullYear());
  const current = year ?? (years.includes(thisYear) ? thisYear : years[0]);
  const list = data.filter((x) => (x.year ? String(x.year) : 'sans date') === current);
  const fives = list.filter((x) => x.kind === 'five').length;
  const officials = list.filter((x) => x.kind === 'five' && !x.training).length;
  const comps = list.filter((x) => x.kind === 'tournoi').length;
  const played = list.filter((x) => x.kind === 'five' && x.past).length;

  const toggle = (x: HistoryItem) =>
    confirm(
      x.archived ? 'Désarchiver ?' : 'Archiver ?',
      x.archived ? `${x.label} revient dans les inscriptions.` : `${x.label} sort des inscriptions et reste ici.`,
      async () => {
        try {
          await setArchived(x.kind, x.id, !x.archived);
          reload();
        } catch (e) {
          toast('Erreur', e instanceof Error ? e.message : String(e));
        }
      },
    );

  return (
    <Screen refreshing={refreshing} onRefresh={reload}>
      <Chips value={current} onChange={setYear} options={years.map((y) => ({ value: y, label: y }))} />
      <Row style={{ gap: S.md }}>
        <Card style={styles.stat}>
          <Text style={styles.statN}>{fives}</Text>
          <T variant="small" style={{ color: C.muted, textAlign: 'center' }}>
            five{fives > 1 ? 's' : ''} · {officials} officiel{officials > 1 ? 's' : ''}, {fives - officials} entraînement
            {fives - officials > 1 ? 's' : ''}
            {played !== fives ? ` · ${played} joué${played > 1 ? 's' : ''}` : ''}
          </T>
        </Card>
        <Card style={styles.stat}>
          <Text style={styles.statN}>{comps}</Text>
          <T variant="small" style={{ color: C.muted, textAlign: 'center' }}>
            compétition{comps > 1 ? 's' : ''}
          </T>
        </Card>
      </Row>
      <Card style={{ gap: 2, paddingVertical: S.sm }}>
        {list.map((x) => (
          <Pressable key={x.key} style={styles.row} onPress={() => router.push(x.kind === 'five' ? `/five/${x.id}` : `/tournoi/${x.id}`)}>
            <Ionicons name={x.kind === 'five' ? 'football-outline' : 'trophy-outline'} size={18} color={x.archived ? C.faint : C.gold} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.name, x.archived && { color: C.muted }]} numberOfLines={1}>
                {x.label}
              </Text>
              <Text style={styles.sub} numberOfLines={1}>
                {[
                  x.players ? `${x.players} joueur${x.players > 1 ? 's' : ''}` : null,
                  x.due ? `${x.paid}/${x.due} payés` : null,
                  x.archived ? 'archivé' : x.past ? 'à archiver' : 'à venir',
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
            </View>
            {x.past && (
              <Text style={[styles.action, x.archived && { color: C.muted }]} onPress={() => toggle(x)}>
                {x.archived ? 'Désarchiver' : 'Archiver'}
              </Text>
            )}
          </Pressable>
        ))}
      </Card>
      <T variant="small" style={{ color: C.faint, textAlign: 'center' }}>
        Archiver ne supprime rien : le five ou la compétition sort seulement des inscriptions et des alertes de paiement.
      </T>
    </Screen>
  );
}

const styles = StyleSheet.create({
  stat: { flex: 1, alignItems: 'center', gap: 2, paddingVertical: S.md },
  statN: { color: C.gold, fontSize: 30, fontWeight: '900' },
  row: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingVertical: 10 },
  name: { color: C.text, fontSize: 15, fontWeight: '700' },
  sub: { color: C.muted, fontSize: 12 },
  action: { color: C.gold, fontSize: 13, fontWeight: '800' },
});
