import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, View, type ScrollViewInstance } from 'react-native';

import { FiveKindBadge } from '@/components/five-badge';
import { Button, Card, Chips, DateField, Field, Loading, Row, Screen, SectionTitle, T } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { confirm, parseLocalDateTime, previewDateTime, toast, toLocalInput, useAdminGuard } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { backend } from '@/lib/backend';
import { fmtPrice } from '@/lib/api';
import { fiveStarted, fmtFiveDate, getFives } from '@/lib/fives';
import type { Five, FiveRating } from '@/lib/types';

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
  const [kind, setKind] = useState<'officiel' | 'entrainement'>('officiel');
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<string | null>(null); // five en cours de modification
  // Comme pour les compétitions : la liste d'abord, le formulaire seulement quand on crée ou modifie
  const [showForm, setShowForm] = useState(false);
  const scroll = useRef<ScrollViewInstance>(null);

  if (!ok) return <Loading />;
  const iso = parseLocalDateTime(date);
  const cap = parseInt(capacity, 10);

  const reset = () => {
    setEditing(null);
    setShowForm(false);
    setDate('');
    setNotes('');
    setPrice('');
    setCapacity('10');
    setLocation('Five Paris 18');
    setKind('officiel');
  };
  const edit = (f: Five) => {
    setEditing(f.id);
    setDate(toLocalInput(f.date));
    setLocation(f.location ?? '');
    setCapacity(String(f.capacity));
    setPrice(f.price ?? '');
    setNotes(f.notes ?? '');
    setKind(f.kind === 'entrainement' ? 'entrainement' : 'officiel');
    scroll.current?.scrollTo({ y: 0, animated: true });
  };

  const create = async () => {
    setBusy(true);
    try {
      const fields = {
        date: iso,
        location: location.trim() || null,
        capacity: cap,
        price: price.trim() || null,
        notes: notes.trim() || null,
        kind,
      };
      if (editing) {
        await backend.update('fives', editing, fields);
        toast('Five modifié ✅');
      } else {
        await backend.insert('fives', { ...fields, status: 'ouvert' });
        toast('Five créé ⚽', 'Les joueurs peuvent réserver leur place.');
      }
      reset();
      reload();
    } catch (e) {
      toast('Erreur', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen scrollRef={scroll}>
      {!showForm && !editing && <Button title="Nouveau five" icon="add" onPress={() => setShowForm(true)} />}
      {(showForm || !!editing) && (
        <Card gold style={{ gap: S.md }}>
          <T variant="label" style={{ color: C.gold }}>
            {editing ? 'Modifier le five' : 'Nouveau five'}
          </T>
          <Chips<'officiel' | 'entrainement'>
            options={[
              { value: 'officiel', label: '🏆 Officiel' },
              { value: 'entrainement', label: '🏃 Entraînement' },
            ]}
            value={kind}
            onChange={setKind}
          />
          <T variant="small" style={{ color: C.muted }}>
            {kind === 'officiel'
              ? 'Compte pour la saison : notes, équipe de la semaine, cartes, FIFAC Manager.'
              : 'Pour jouer : pas de notes, ne compte pas pour la saison.'}
          </T>
          <DateField value={date} onChangeText={setDate} preview={previewDateTime(date)} />
          <Field label="Lieu" value={location} onChangeText={setLocation} />
          <Row>
            <View style={{ flex: 1 }}>
              <Field label="Nombre de places" value={capacity} onChangeText={setCapacity} keyboardType="number-pad" />
            </View>
            <View style={{ flex: 1 }}>
              <Field label="Prix par joueur (vide = gratuit)" value={price} onChangeText={setPrice} placeholder="8 €" />
            </View>
          </Row>
          <Field label="Infos (optionnel)" value={notes} onChangeText={setNotes} placeholder="Chasubles fournies…" multiline />
          <Button
            title={editing ? 'Enregistrer les modifications' : 'Créer le five'}
            icon={editing ? 'checkmark' : 'add'}
            onPress={create}
            loading={busy}
            disabled={!iso || !(cap >= 2 && cap <= 100)}
          />
          <Button title="Annuler" variant="ghost" onPress={reset} />
        </Card>
      )}

      {!!data?.length && <SectionTitle>Fives</SectionTitle>}
      {!!data?.length && (
        <T variant="small" style={{ color: C.muted }}>
          Après chaque five officiel, note les joueurs sur 10 : ces notes font les scores de FIFAC Manager. Les entraînements ne se notent
          pas.
        </T>
      )}
      {data?.map((f) => (
        <Card key={f.id} chevron onPress={() => router.push(`/five/${f.id}`)}>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}>
              <View style={{ gap: 4 }}>
                <FiveKindBadge kind={f.kind} />
                <T variant="h3" style={{ textTransform: 'capitalize' }}>
                  {fmtFiveDate(f.date)}
                </T>
              </View>
              <T variant="small" style={{ color: C.muted }}>
                {[f.location, `${f.capacity} places`, fmtPrice(f.price) || 'gratuit', f.status === 'ferme' ? 'fermé' : 'ouvert']
                  .filter(Boolean)
                  .join(' · ')}
              </T>
            </View>
            <Pressable hitSlop={10} style={{ marginRight: S.lg }} onPress={() => edit(f)} accessibilityLabel="Modifier le five">
              <Ionicons name="create-outline" size={20} color={C.gold} />
            </Pressable>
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
          {fiveStarted(f.date) && f.kind !== 'entrainement' && (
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
