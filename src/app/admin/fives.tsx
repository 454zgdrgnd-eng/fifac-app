import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, Text, View, type ScrollViewInstance } from 'react-native';

import { FiveKindBadge } from '@/components/five-badge';
import { Button, Card, Chips, DateField, Field, Loading, Row, Screen, SectionTitle, T, type IconName } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { confirm, parseLocalDateTime, previewDateTime, toast, toLocalInput, useAdminGuard } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { backend } from '@/lib/backend';
import { fmtPrice } from '@/lib/api';
import { fiveStarted, fmtFiveDate, getFives } from '@/lib/fives';
import { setArchived } from '@/lib/history';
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
  const live = (data ?? []).filter((f) => !f.archived_at);
  const upcoming = live.filter((f) => !fiveStarted(f.date)).sort((a, b) => a.date.localeCompare(b.date));
  const past = live.filter((f) => fiveStarted(f.date)).sort((a, b) => b.date.localeCompare(a.date));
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

      {/* À venir d'abord ; les fives passés restent ici jusqu'à ce qu'on les archive (ensuite : l'Historique) */}
      {!!upcoming.length && <SectionTitle>À venir</SectionTitle>}
      {upcoming.map((f) => (
        <FiveRow key={f.id} f={f} onEdit={() => edit(f)} reload={reload} />
      ))}
      {!!past.length && <SectionTitle>Passés · à archiver</SectionTitle>}
      {!!past.length && (
        <T variant="small" style={{ color: C.muted }}>
          Note les joueurs des fives officiels, puis archive le five quand tout est payé : il part dans l&apos;Historique.
        </T>
      )}
      {past.map((f) => (
        <FiveRow key={f.id} f={f} past rated={rated.has(f.id)} onEdit={() => edit(f)} reload={reload} />
      ))}
      {!upcoming.length && !past.length && !showForm && (
        <T style={{ color: C.muted, textAlign: 'center' }}>Aucun five en cours. Les anciens sont dans l&apos;Historique.</T>
      )}
      <Button title="Historique" icon="archive-outline" variant="ghost" onPress={() => router.push('/admin/historique')} />
    </Screen>
  );
}

/** Un five de la liste : les infos en entier, puis les actions sur une ligne à part (lisibles, pas serrées). */
function FiveRow({ f, past, rated, onEdit, reload }: { f: Five; past?: boolean; rated?: boolean; onEdit: () => void; reload: () => void }) {
  const open = f.status === 'ouvert';
  const actions: { icon: IconName; label: string; color?: string; onPress: () => void }[] = [
    { icon: 'create-outline', label: 'Modifier', onPress: onEdit },
    past
      ? {
          icon: 'archive-outline',
          label: 'Archiver',
          onPress: () =>
            confirm('Archiver ce five ?', "Il sort de la liste et des alertes, et reste dans l'Historique.", async () => {
              await setArchived('five', f.id, true);
              toast('Five archivé ✅', "Tu le retrouves dans l'Historique.");
              reload();
            }),
        }
      : {
          icon: open ? 'lock-closed-outline' : 'lock-open-outline',
          label: open ? 'Fermer' : 'Rouvrir',
          onPress: async () => {
            await backend.update('fives', f.id, { status: open ? 'ferme' : 'ouvert' });
            reload();
          },
        },
    {
      icon: 'trash-outline',
      label: 'Supprimer',
      color: C.live,
      onPress: () =>
        confirm('Supprimer ce five ?', 'Les inscriptions seront supprimées.', async () => {
          await backend.remove('fives', f.id);
          reload();
        }),
    },
  ];
  return (
    <Card chevron onPress={() => router.push(`/five/${f.id}`)} style={{ gap: S.sm }}>
      <View style={{ gap: 4 }}>
        <FiveKindBadge kind={f.kind} />
        <T variant="h3" style={{ textTransform: 'capitalize' }}>
          {fmtFiveDate(f.date)}
        </T>
        <T variant="small" style={{ color: C.muted }}>
          {[
            f.location,
            `${f.capacity} places`,
            fmtPrice(f.price) || 'gratuit',
            past ? null : open ? 'inscriptions ouvertes' : 'inscriptions fermées',
          ]
            .filter(Boolean)
            .join(' · ')}
        </T>
      </View>
      {past && f.kind !== 'entrainement' && (
        <Button
          title={rated ? 'Modifier les notes' : 'Noter les joueurs'}
          icon="star-half-outline"
          variant={rated ? 'ghost' : 'gold'}
          onPress={() => router.push(`/admin/notes/${f.id}`)}
        />
      )}
      <Row style={{ borderTopWidth: 1, borderTopColor: C.border, paddingTop: S.sm, justifyContent: 'space-around' }}>
        {actions.map((a) => (
          <Pressable
            key={a.label}
            onPress={a.onPress}
            hitSlop={8}
            accessibilityRole="button"
            style={({ pressed }) => [
              { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6, paddingHorizontal: 8 },
              pressed && { opacity: 0.6 },
            ]}>
            <Ionicons name={a.icon} size={17} color={a.color ?? C.gold} />
            <Text style={{ color: a.color ?? C.gold, fontWeight: '700', fontSize: 14 }}>{a.label}</Text>
          </Pressable>
        ))}
      </Row>
    </Card>
  );
}
