import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { MonthlyEditor } from '@/components/monthly-editor';
import { Button, Card, DateField, Chips, Field, Loading, Row, Screen, SectionTitle, T } from '@/components/ui';
import { PlayerNameInput } from '@/components/profile-picker';
import { WeeklyPitch } from '@/components/weekly-pitch';
import { C, S } from '@/constants/theme';
import { confirm, parseLocalDateTime, previewDateTime, toast, toLocalInput, useAdminGuard } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { getWeeklyTeams } from '@/lib/api';
import { backend } from '@/lib/backend';
import { pickPlayerCardData } from '@/lib/player-photo';
import { FIVE_SLOTS, SUB_INDEX, type WeeklyTeam } from '@/lib/types';

type Slot = { name: string; note: string; profile_id: string | null; photo_url: string | null };
const emptyPlayers = (): Slot[] => FIVE_SLOTS.map(() => ({ name: '', note: '', profile_id: null, photo_url: null }));

export default function AdminEquipeSemaine() {
  const ok = useAdminGuard();
  const { data, reload } = useLoad(getWeeklyTeams);
  // Équipes telles qu'enregistrées (sans les photos de profil ajoutées à l'affichage)
  const rawLoad = useLoad(() => backend.list<WeeklyTeam>('weekly_teams'));
  const raw = rawLoad.data ?? [];
  const [editing, setEditing] = useState<string | null>(null);
  const [date, setDate] = useState(toLocalInput(new Date().toISOString()));
  const [title, setTitle] = useState('Five du jeudi');
  const [location, setLocation] = useState('');
  const [players, setPlayers] = useState(emptyPlayers());
  const [star, setStar] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!ok) return <Loading />;

  const setP = (i: number, key: 'name' | 'note' | 'profile_id' | 'photo_url', v: string | null) =>
    setPlayers((ps) => ps.map((p, j) => (j === i ? { ...p, [key]: v } : p)));

  const load = (w: WeeklyTeam) => {
    setEditing(w.id);
    setDate(toLocalInput(w.date));
    setTitle(w.title ?? '');
    setLocation(w.location ?? '');
    setPlayers(
      FIVE_SLOTS.map((_, i) => ({
        name: w.players[i]?.name ?? '',
        note: w.players[i]?.note ?? '',
        profile_id: w.players[i]?.profile_id ?? null,
        // Seulement la photo ajoutée ici (la photo de profil s'affiche de toute façon)
        photo_url: raw.find((r) => r.id === w.id)?.players[i]?.photo_url ?? null,
      })),
    );
    setStar(w.star_index != null ? String(w.star_index) : null);
  };

  const addPhoto = async (i: number) => {
    try {
      const url = await pickPlayerCardData('joueur');
      if (url) setP(i, 'photo_url', url);
    } catch (e) {
      toast('Photo', e instanceof Error ? e.message : String(e));
    }
  };

  const reset = () => {
    setEditing(null);
    setPlayers(emptyPlayers());
    setStar(null);
  };

  // Le remplaçant est facultatif
  const valid = players.every((p, i) => i === SUB_INDEX || p.name.trim().length >= 2);

  const draft: WeeklyTeam = {
    id: 'draft',
    date: parseLocalDateTime(date) ?? new Date().toISOString(),
    title: title.trim() || null,
    location: location.trim() || null,
    players: players
      .map((p) => ({ name: p.name.trim() || '—', note: p.note.trim() || null, profile_id: p.profile_id, photo_url: p.photo_url }))
      .filter((p, i) => i !== SUB_INDEX || p.name !== '—'),
    star_index: star != null ? Number(star) : null,
  };

  const save = async () => {
    setBusy(true);
    try {
      const row = {
        date: draft.date,
        title: draft.title,
        location: draft.location,
        players: draft.players,
        star_index: draft.star_index,
      };
      if (editing) await backend.update('weekly_teams', editing, row);
      else await backend.insert('weekly_teams', row);
      toast(editing ? 'Équipe modifiée ✅' : 'Équipe de la semaine publiée 🔥');
      reset();
      reload();
      rawLoad.reload();
    } catch (e) {
      toast('Erreur', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        <Card gold style={{ gap: S.md }}>
          <T variant="label" style={{ color: C.gold }}>
            {editing ? 'Modifier l’équipe' : 'Nouvelle équipe de la semaine'}
          </T>
          <DateField label="Date du five" value={date} onChangeText={setDate} preview={previewDateTime(date)} />
          <Row>
            <View style={{ flex: 1 }}>
              <Field label="Titre" value={title} onChangeText={setTitle} />
            </View>
            <View style={{ flex: 1 }}>
              <Field label="Lieu" value={location} onChangeText={setLocation} placeholder="Five Paris 18" />
            </View>
          </Row>
          {FIVE_SLOTS.map((slot, i) => (
            <View key={i} style={{ gap: 6 }}>
              <PlayerNameInput
                label={i === SUB_INDEX ? 'Remplaçant (facultatif)' : slot.label}
                name={players[i].name}
                profileId={players[i].profile_id}
                onChange={(name, pid) => setPlayers((ps) => ps.map((p, j) => (j === i ? { ...p, name, profile_id: pid } : p)))}
              />
              <Row>
                <View style={{ flex: 1 }}>
                  <Field label="" value={players[i].note} onChangeText={(v) => setP(i, 'note', v)} placeholder="Petit mot (optionnel)" />
                </View>
                <Pressable onPress={() => addPhoto(i)} accessibilityLabel="Ajouter une photo" style={{ alignItems: 'center' }}>
                  {players[i].photo_url ? (
                    <Avatar name={players[i].name} url={players[i].photo_url} size={44} gold />
                  ) : (
                    <View style={styles.photoBtn}>
                      <Ionicons name="camera-outline" size={20} color={C.gold} />
                    </View>
                  )}
                </Pressable>
                {!!players[i].photo_url && (
                  <Pressable hitSlop={8} onPress={() => setP(i, 'photo_url', null)} accessibilityLabel="Retirer la photo">
                    <Ionicons name="close-circle" size={18} color={C.muted} />
                  </Pressable>
                )}
              </Row>
            </View>
          ))}
          <T variant="small" style={{ color: C.muted }}>
            Homme du five
          </T>
          <Chips
            value={star}
            onChange={setStar}
            options={players
              .map((p, i) => ({ value: String(i), label: p.name.trim() || FIVE_SLOTS[i].label }))
              .filter((o, i) => i !== SUB_INDEX || players[i].name.trim())}
          />
        </Card>

        <SectionTitle>Aperçu</SectionTitle>
        <WeeklyPitch team={draft} />

        <Button
          title={editing ? 'Enregistrer' : 'Publier l’équipe de la semaine'}
          icon="send"
          onPress={save}
          loading={busy}
          disabled={!valid}
        />
        {editing && <Button title="Annuler la modification" variant="ghost" onPress={reset} />}

        <MonthlyEditor />

        {!!data?.length && <SectionTitle>Équipes déjà publiées</SectionTitle>}
        {data?.map((w) => (
          <Card key={w.id} onPress={() => load(w)}>
            <Row style={{ justifyContent: 'space-between' }}>
              <View style={{ flex: 1 }}>
                <T variant="h3">
                  {w.title ?? 'Five'} · {new Date(w.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}
                </T>
                <T variant="small" style={{ color: C.muted }} numberOfLines={1}>
                  {w.players.map((p) => p.name).join(', ')}
                </T>
              </View>
              <Pressable
                hitSlop={10}
                onPress={() =>
                  confirm('Supprimer cette équipe ?', '', async () => {
                    await backend.remove('weekly_teams', w.id);
                    if (editing === w.id) reset();
                    reload();
                  })
                }>
                <Ionicons name="trash-outline" size={20} color={C.live} />
              </Pressable>
            </Row>
          </Card>
        ))}
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  photoBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: C.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
