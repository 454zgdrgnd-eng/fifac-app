import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button, Card, Field, Row, T } from '@/components/ui';
import { C, R, S } from '@/constants/theme';
import { confirm, toast } from '@/hooks/use-admin';
import { backend } from '@/lib/backend';
import type { Career } from '@/lib/career';

/**
 * Espace président, page d'un joueur : son palmarès en un coup d'œil, et s'il est bien relié
 * à son palmarès d'avant l'app. Si ce n'est pas le cas, le Président peut le relier à la main.
 */
export function PalmaresBox({ c, careers, reload }: { c: Career; careers: Career[]; reload: () => void }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const hasAccount = !c.profile.id.startsWith('n:');
  const linked = hasAccount && !!c.profile.player_key;
  // Joueurs de l'historique encore sans compte (ceux déjà reliés ne sont plus dans la liste)
  const history = careers
    .filter((x) => x.profile.id.startsWith('n:'))
    .filter((x) => !q.trim() || x.cardName.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => b.matches - a.matches || a.cardName.localeCompare(b.cardName));

  const link = (h: Career) =>
    confirm(
      `Relier à « ${h.cardName} » ?`,
      `Le palmarès de « ${h.cardName} » (${h.matches} matchs, ${h.goals} buts, ${h.titles.length} titre${h.titles.length > 1 ? 's' : ''}) sera regroupé avec le compte de ${c.cardName}.`,
      async () => {
        try {
          await backend.update('profiles', c.profile.id, { player_key: h.profile.id.slice(2) });
          setOpen(false);
          toast('Palmarès relié ✅', `${c.cardName} retrouve tout son historique.`);
          reload();
        } catch (e) {
          toast('Erreur', e instanceof Error ? e.message : String(e));
        }
      },
    );

  const unlink = () =>
    confirm(
      'Délier son palmarès ?',
      'Son ancien palmarès redevient une ligne à part, sans compte. Tu pourras le relier à nouveau.',
      async () => {
        try {
          await backend.update('profiles', c.profile.id, { player_key: null });
          reload();
        } catch (e) {
          toast('Erreur', e instanceof Error ? e.message : String(e));
        }
      },
    );

  const stats: [string, number][] = [
    ['Matchs', c.matches],
    ['Buts', c.goals],
    ['Titres', c.titles.length],
    ['Récomp.', c.awards.length],
    ['TOTW', c.weekly],
  ];

  return (
    <Card style={{ gap: S.md }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <T variant="label">Son palmarès</T>
        <Pressable onPress={() => router.push({ pathname: '/joueur/[id]', params: { id: c.profile.id } })} hitSlop={8}>
          <Row style={{ gap: 2 }}>
            <T variant="small" style={{ color: C.gold, fontWeight: '700' }}>
              Voir sa page
            </T>
            <Ionicons name="chevron-forward" size={14} color={C.gold} />
          </Row>
        </Pressable>
      </Row>
      <Row style={{ justifyContent: 'space-between' }}>
        {stats.map(([label, v]) => (
          <View key={label} style={{ alignItems: 'center', flex: 1 }}>
            <Text style={styles.value}>{v}</Text>
            <Text style={styles.label}>{label}</Text>
          </View>
        ))}
      </Row>
      {c.titles.length > 0 && (
        <T variant="small" style={{ color: C.muted }}>
          🏆{' '}
          {[
            ...c.titles.filter((t) => !t.past).map((t) => t.label),
            ...(c.titles.some((t) => t.past)
              ? [
                  `${c.titles.filter((t) => t.past).length} titre${c.titles.filter((t) => t.past).length > 1 ? 's' : ''} ajouté${c.titles.filter((t) => t.past).length > 1 ? 's' : ''} à la main`,
                ]
              : []),
          ].join(' · ')}
        </T>
      )}

      {!hasAccount && (
        <View style={styles.status}>
          <T variant="small" style={{ color: C.muted }}>
            Pas encore de compte. Il sera relié tout seul à ce palmarès s&apos;il s&apos;inscrit avec le nom « {c.cardName} ».
          </T>
        </View>
      )}
      {linked && (
        <View style={[styles.status, { borderColor: C.green }]}>
          <Row style={{ justifyContent: 'space-between', gap: S.sm }}>
            <T variant="small" style={{ color: C.text, flex: 1 }}>
              ✅ Relié à son palmarès d&apos;avant l&apos;app
            </T>
            <Pressable onPress={unlink} hitSlop={8}>
              <T variant="small" style={{ color: C.faint }}>
                Délier
              </T>
            </Pressable>
          </Row>
        </View>
      )}
      {hasAccount && !linked && (
        <>
          <View style={[styles.status, { borderColor: C.gold }]}>
            <T variant="small" style={{ color: C.text }}>
              Pas relié à un palmarès d&apos;avant l&apos;app. Si son nom était écrit autrement dans l&apos;historique, relie-le ici.
            </T>
          </View>
          <Button title="Relier à son palmarès" icon="link" variant="ghost" onPress={() => setOpen(true)} />
        </>
      )}

      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)} />
        <View style={styles.sheet}>
          <Row style={{ justifyContent: 'space-between', marginBottom: S.sm }}>
            <T variant="h3">Son ancien nom</T>
            <Pressable onPress={() => setOpen(false)} hitSlop={10}>
              <Ionicons name="close" size={24} color={C.muted} />
            </Pressable>
          </Row>
          <Field label="" value={q} onChangeText={setQ} placeholder="Rechercher dans l'historique" autoCapitalize="none" />
          <ScrollView style={{ maxHeight: 420, marginTop: S.sm }}>
            {history.map((h) => (
              <Pressable key={h.profile.id} onPress={() => link(h)} style={({ pressed }) => [styles.pick, pressed && { opacity: 0.6 }]}>
                <T style={{ fontWeight: '700' }}>{h.cardName}</T>
                <T variant="small" style={{ color: C.muted }}>
                  {h.matches} matchs · {h.goals} buts
                  {h.titles.length ? ` · ${h.titles.length} titre${h.titles.length > 1 ? 's' : ''}` : ''}
                </T>
              </Pressable>
            ))}
            {!history.length && <T style={{ color: C.muted, paddingVertical: S.md }}>Aucun joueur de l&apos;historique ne correspond.</T>}
          </ScrollView>
        </View>
      </Modal>
    </Card>
  );
}

const styles = StyleSheet.create({
  value: { color: C.text, fontSize: 20, fontWeight: '900', fontVariant: ['tabular-nums'] },
  label: { color: C.faint, fontSize: 11, fontWeight: '700' },
  status: { borderWidth: 1, borderColor: C.border, borderRadius: R.sm, padding: S.md },
  backdrop: { flex: 1, backgroundColor: '#0008' },
  sheet: {
    backgroundColor: C.card,
    borderTopLeftRadius: R.lg,
    borderTopRightRadius: R.lg,
    padding: S.lg,
    paddingBottom: S.xxl,
    borderWidth: 1,
    borderColor: C.border,
  },
  pick: { paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.border, gap: 2 },
});
