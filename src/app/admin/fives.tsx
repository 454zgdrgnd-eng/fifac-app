import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Button, Card, Field, Loading, Row, Screen, SectionTitle, T } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { confirm, parseLocalDateTime, toast, useAdminGuard } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { backend } from '@/lib/backend';
import { fiveStarted, fmtFiveDate, getFives } from '@/lib/fives';
import type { FiveRating } from '@/lib/types';

/** Admin : créer un five (nombre de places au choix), l'ouvrir / le fermer, noter les joueurs après le five (FIFAC Manager). */
export default function AdminFives() {
  const ok = useAdminGuard();
  const { data, reload } = useLoad(getFives);
  const ratings = useLoad(() => backend.list<FiveRating>('five_ratings', { columns: 'five_id' }));
  const rated = new Set((ratings.data ?? []).map((r) => r.five_id));
  const [date, setDate] = useState('');
  const [location, setLocation] = useState('Five Paris 18');
  const [capacity, setCapacity] = useState('10');
  const [price, setPrice] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);

  if (!ok) return <Loading />;
  const iso = parseLocalDateTime(date);
  const cap = parseInt(capacity, 10);

  const create = async () => {
    setBusy(true);
    try {
      await backend.insert('fives', {
        date: iso,
        location: location.trim() || null,
        capacity: cap,
        price: price.trim() || null,
        notes: notes.trim() || null,
        status: 'ouvert',
      });
      setDate('');
      setNotes('');
      reload();
      toast('Five créé ⚽', 'Les joueurs peuvent réserver leur place.');
    } catch (e) {
      toast('Erreur', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Card gold style={{ gap: S.md }}>
        <T variant="label" style={{ color: C.gold }}>
          Nouveau five
        </T>
        <Field label="Date et heure (AAAA-MM-JJ HH:MM)" value={date} onChangeText={setDate} placeholder="2026-12-17 21:00" />
        <Field label="Lieu" value={location} onChangeText={setLocation} />
        <Row>
          <View style={{ flex: 1 }}>
            <Field label="Nombre de places" value={capacity} onChangeText={setCapacity} keyboardType="number-pad" />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Prix (optionnel)" value={price} onChangeText={setPrice} placeholder="8 €" />
          </View>
        </Row>
        <Field label="Infos (optionnel)" value={notes} onChangeText={setNotes} placeholder="Chasubles fournies…" multiline />
        <Button title="Créer le five" icon="add" onPress={create} loading={busy} disabled={!iso || !(cap >= 2 && cap <= 100)} />
      </Card>

      {!!data?.length && <SectionTitle>Fives</SectionTitle>}
      {!!data?.length && (
        <T variant="small" style={{ color: C.muted }}>
          Après chaque five, note les joueurs sur 10 : ces notes font les scores de FIFAC Manager.
        </T>
      )}
      {data?.map((f) => (
        <Card key={f.id} onPress={() => router.push(`/five/${f.id}`)}>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}>
              <T variant="h3" style={{ textTransform: 'capitalize' }}>
                {fmtFiveDate(f.date)}
              </T>
              <T variant="small" style={{ color: C.muted }}>
                {[f.location, `${f.capacity} places`, f.price, f.status === 'ferme' ? 'fermé' : 'ouvert'].filter(Boolean).join(' · ')}
              </T>
            </View>
            <Pressable
              hitSlop={10}
              style={{ marginRight: S.lg }}
              onPress={async () => {
                await backend.update('fives', f.id, { status: f.status === 'ouvert' ? 'ferme' : 'ouvert' });
                reload();
              }}>
              <Ionicons name={f.status === 'ouvert' ? 'lock-open-outline' : 'lock-closed'} size={20} color={C.gold} />
            </Pressable>
            <Pressable
              hitSlop={10}
              onPress={() =>
                confirm('Supprimer ce five ?', 'Les inscriptions seront supprimées.', async () => {
                  await backend.remove('fives', f.id);
                  reload();
                })
              }>
              <Ionicons name="trash-outline" size={20} color={C.live} />
            </Pressable>
          </Row>
          {fiveStarted(f.date) && (
            <View style={{ marginTop: S.md }}>
              <Button
                title={rated.has(f.id) ? 'Modifier les notes' : 'Noter les joueurs'}
                icon="star-half-outline"
                variant={rated.has(f.id) ? 'ghost' : 'gold'}
                onPress={() => router.push(`/admin/notes/${f.id}`)}
              />
            </View>
          )}
        </Card>
      ))}
    </Screen>
  );
}
