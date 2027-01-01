import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { TournamentStatusPill } from '@/components/cards';
import { Button, Card, DateField, Field, Loading, Row, Screen, SectionTitle, T } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { parseLocalDateTime, previewDateTime, toast, useAdminGuard } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { fmtDate, getTournaments } from '@/lib/api';
import { backend } from '@/lib/backend';

/** Président : tous les tournois (à venir d'abord), et la création d'un nouveau. */
export default function AdminTournois() {
  const ok = useAdminGuard();
  const { data, refreshing, refresh, reload } = useLoad(getTournaments);
  const [showNew, setShowNew] = useState(false);
  const [name, setName] = useState('');
  const [edition, setEdition] = useState('');
  const [date, setDate] = useState('');
  const [location, setLocation] = useState('');
  const [price, setPrice] = useState('');
  const [capacity, setCapacity] = useState('');
  const [busy, setBusy] = useState(false);
  if (!ok) return <Loading />;

  const create = async () => {
    setBusy(true);
    try {
      await backend.insert('tournaments', {
        name: name.trim(),
        edition: edition.trim() || null,
        date: parseLocalDateTime(date),
        location: location.trim() || null,
        price: price.trim() || null,
        capacity: Number(capacity) > 0 ? Number(capacity) : null,
        status: 'a_venir',
        registrations_open: false,
      });
      setName('');
      setEdition('');
      setDate('');
      setLocation('');
      setPrice('');
      setCapacity('');
      setShowNew(false);
      reload();
    } catch (e) {
      toast('Erreur', String(e));
    } finally {
      setBusy(false);
    }
  };

  const list = [...(data ?? [])].sort(
    (a, b) =>
      Number(a.status === 'termine') - Number(b.status === 'termine') ||
      (a.status === 'termine' ? (b.date ?? '').localeCompare(a.date ?? '') : (a.date ?? '').localeCompare(b.date ?? '')),
  );

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <Button
        title={showNew ? 'Fermer' : 'Nouveau tournoi'}
        icon={showNew ? 'close' : 'add'}
        variant={showNew ? 'ghost' : 'gold'}
        onPress={() => setShowNew(!showNew)}
      />
      {showNew && (
        <Card gold style={{ gap: S.md }}>
          <Field label="Nom" value={name} onChangeText={setName} placeholder="Coupe du Monde FIFAC" />
          <Field label="Édition" value={edition} onChangeText={setEdition} placeholder="7e édition" />
          <DateField value={date} onChangeText={setDate} preview={previewDateTime(date)} />
          <Field label="Lieu" value={location} onChangeText={setLocation} placeholder="Paris 18e" />
          <Row>
            <View style={{ flex: 1 }}>
              <Field label="Prix par joueur (vide = gratuit)" value={price} onChangeText={setPrice} placeholder="20 €" />
            </View>
            <View style={{ flex: 1 }}>
              <Field
                label="Places max (vide = illimité)"
                value={capacity}
                onChangeText={(v) => setCapacity(v.replace(/\D/g, '').slice(0, 3))}
                placeholder="36"
                keyboardType="number-pad"
              />
            </View>
          </Row>
          <T variant="small" style={{ color: C.faint }}>
            Tout se modifie ensuite dans la compétition → Réglages (prix, places, inscriptions, sélection FIFAC).
          </T>
          <Button title="Créer le tournoi" onPress={create} loading={busy} disabled={name.trim().length < 2} />
        </Card>
      )}
      {list.map((t, i) => (
        <View key={t.id} style={{ gap: S.sm }}>
          {(i === 0 || (list[i - 1].status !== 'termine') !== (t.status !== 'termine')) && (
            <SectionTitle>{t.status === 'termine' ? 'Terminés' : 'À venir et en cours'}</SectionTitle>
          )}
          <Card chevron onPress={() => router.push(`/admin/tournoi/${t.id}`)}>
            <Row style={{ justifyContent: 'space-between' }}>
              <View style={{ flex: 1, gap: 4 }}>
                <TournamentStatusPill t={t} />
                <T variant="h3">
                  {t.name}
                  {t.edition ? ` · ${t.edition}` : ''}
                </T>
                <T variant="small" style={{ color: C.muted }}>
                  {fmtDate(t.date)}
                </T>
              </View>
              <Ionicons name="settings-outline" size={20} color={C.gold} />
            </Row>
          </Card>
        </View>
      ))}
    </Screen>
  );
}
