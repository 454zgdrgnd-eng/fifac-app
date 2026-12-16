import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, Card, Loading, Row, Screen, T } from '@/components/ui';
import { C, R, S } from '@/constants/theme';
import { toast, useAdminGuard } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { getMe } from '@/lib/api';
import { fmtFiveDate, getFive, getRatings, saveRatings } from '@/lib/fives';

/** Admin : noter chaque joueur présent au five (sur 10, par demi-point). */
export default function NotesFive() {
  const ok = useAdminGuard('staff');
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data } = useLoad(async () => ({ b: await getFive(id), ratings: await getRatings(id) }), [id]);
  const [edits, setEdits] = useState<Record<string, number>>({});
  const [absent, setAbsent] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const me = useLoad(getMe);

  if (!ok || !data?.b) return <Loading />;
  const b = data.b;
  // Les inscrits ajoutés à la main sans compte ne sont pas notés (pas de FIFAC Manager)
  const people = b.confirmed.filter((s): s is typeof s & { user_id: string } => !!s.user_id);
  const value = (u: string) => edits[u] ?? data.ratings.find((r) => r.user_id === u)?.rating ?? 6;
  const set = (u: string, d: number) => setEdits((n) => ({ ...n, [u]: Math.min(10, Math.max(0, value(u) + d)) }));

  const save = async () => {
    setBusy(true);
    try {
      const notes: Record<string, number> = {};
      people.forEach((s) => {
        if (!absent[s.user_id]) notes[s.user_id] = value(s.user_id);
      });
      await saveRatings(id, notes);
      toast('Notes enregistrées ✅', 'Elles comptent pour FIFAC Manager.');
      // Le Président enchaîne sur l'équipe de la semaine (préparée avec les meilleures notes) ; un admin a fini
      if (me.data?.isAdmin) setSaved(true);
      else router.back();
    } catch (e) {
      toast('Erreur', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <T style={{ color: C.muted, textTransform: 'capitalize' }}>{fmtFiveDate(b.five.date)}</T>
      <T variant="small" style={{ color: C.muted }}>
        Note de 0 à 10. Touche « absent ? » pour un inscrit qui n&apos;est pas venu : il aura 0 dans FIFAC Manager.
      </T>
      <Card style={{ gap: S.md }}>
        {people.map((s) => {
          const off = !!absent[s.user_id];
          const v = value(s.user_id);
          return (
            <Row key={s.id} style={{ justifyContent: 'space-between' }}>
              <View style={{ flex: 1 }}>
                <T style={{ fontWeight: '700', opacity: off ? 0.4 : 1 }}>{s.pseudo}</T>
                <Pressable onPress={() => setAbsent((a) => ({ ...a, [s.user_id]: !off }))} hitSlop={6}>
                  <T variant="small" style={{ color: off ? C.live : C.faint }}>
                    {off ? 'absent ✕' : 'absent ?'}
                  </T>
                </Pressable>
              </View>
              {!off && (
                <Row>
                  <Pressable style={styles.step} onPress={() => set(s.user_id, -0.5)}>
                    <Ionicons name="remove" size={18} color={C.gold} />
                  </Pressable>
                  <Text style={[styles.note, { color: v >= 7 ? C.green : v < 5 ? C.live : C.text }]}>{v.toFixed(1)}</Text>
                  <Pressable style={styles.step} onPress={() => set(s.user_id, 0.5)}>
                    <Ionicons name="add" size={18} color={C.gold} />
                  </Pressable>
                </Row>
              )}
            </Row>
          );
        })}
      </Card>
      <Button title="Enregistrer les notes" icon="checkmark" onPress={save} loading={busy} disabled={!b.confirmed.length} />
      {saved && (
        <Card gold style={{ gap: S.sm }}>
          <T style={{ fontWeight: '800' }}>⭐ Et maintenant, la TOTW ?</T>
          <T variant="small" style={{ color: C.muted }}>
            L&apos;équipe de la semaine est préparée avec les 6 meilleures notes (5 titulaires + 1 remplaçant). Tu pourras tout changer
            avant de publier.
          </T>
          <Button title="Créer l'équipe de la semaine" icon="star" onPress={() => router.replace(`/admin/equipe-semaine?five=${id}`)} />
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  step: {
    width: 40,
    height: 38,
    borderRadius: R.sm,
    backgroundColor: C.cardAlt,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  note: { width: 48, textAlign: 'center', fontSize: 20, fontWeight: '900', fontVariant: ['tabular-nums'] },
});
