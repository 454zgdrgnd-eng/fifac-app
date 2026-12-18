import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, View } from 'react-native';

import { AfterFiveSteps } from '@/components/after-five-steps';
import { Avatar } from '@/components/avatar';
import { MonthlyEditor } from '@/components/monthly-editor';
import { Button, Card, DateField, Field, Loading, Row, Screen, SectionTitle, T } from '@/components/ui';
import { PlayerNameInput } from '@/components/profile-picker';
import { WeeklyPitch } from '@/components/weekly-pitch';
import { C, S } from '@/constants/theme';
import { confirm, parseLocalDateTime, previewDateTime, toast, toLocalInput, useAdminGuard } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { getWeeklyTeams } from '@/lib/api';
import { getFive, getRatings } from '@/lib/fives';
import { backend } from '@/lib/backend';
import { pickPlayerCardData } from '@/lib/player-photo';
import { FIVE_SLOTS, SUB_INDEX, type Identity, type Profile, type WeeklyTeam } from '@/lib/types';
import { unarchiveNames } from '@/lib/archive';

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
  const [title, setTitle] = useState('Five de la semaine');
  const [location, setLocation] = useState('');
  const [players, setPlayers] = useState(emptyPlayers());
  const [busy, setBusy] = useState(false);
  const { five } = useLocalSearchParams<{ five?: string }>();

  // Après les notes d'un five : TOTW préparée avec les 6 meilleures notes (le gardien au poste de gardien)
  useEffect(() => {
    if (!five) return;
    let alive = true;
    prefillFromRatings(five)
      .then((r) => {
        if (!alive || !r) return;
        setDate(toLocalInput(r.date));
        setLocation(r.location);
        setPlayers(r.players);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [five]);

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
    star_index: null, // pas d'homme du five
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
      unarchiveNames(draft.players.filter((p) => p.name !== '—')); // dans la TOTW : ils sortent des archives
      toast(editing ? 'Équipe modifiée ✅' : 'Équipe de la semaine publiée 🔥');
      // Parcours « Après le five » : on enchaîne sur les cartes TOTW à révéler
      if (!editing && five) {
        router.replace(`/admin/cartes-a-reveler?five=${five}`);
        return;
      }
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
        {!!five && !editing && <AfterFiveSteps step={2} />}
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

/** Les 6 meilleures notes du five : 5 titulaires dans l'ordre des postes (un gardien en GB s'il y en a un), 6e remplaçant. */
async function prefillFromRatings(fiveId: string) {
  const [b, ratings, profiles, ids] = await Promise.all([
    getFive(fiveId),
    getRatings(fiveId),
    backend.list<Profile>('profiles').catch(() => [] as Profile[]),
    backend.list<Identity>('profile_identities').catch(() => [] as Identity[]),
  ]);
  if (!b || !ratings.length) return null;
  const top = [...ratings].sort((x, y) => y.rating - x.rating).slice(0, 6);
  const nameOf = (uid: string) => {
    const i = ids.find((x) => x.id === uid);
    return i ? `${i.first_name} ${i.last_name}` : (b.confirmed.find((s) => s.user_id === uid)?.pseudo ?? '');
  };
  // Le « petit mot » reste à écrire par le Président (la note sur 10 sert seulement au classement)
  const slot = (uid: string): Slot => ({
    name: nameOf(uid),
    note: '',
    profile_id: uid,
    photo_url: null,
  });
  // Gardien : le mieux noté des gardiens parmi les 5 premiers, sinon le 1er de la liste
  const starters = top.slice(0, 5);
  const gk = starters.find((r) => profiles.find((p) => p.id === r.user_id)?.position === 'Gardien');
  const ordered = gk ? [gk, ...starters.filter((r) => r !== gk)] : starters;
  const players = [...ordered, ...top.slice(5)].map((r) => slot(r.user_id));
  while (players.length < FIVE_SLOTS.length) players.push({ name: '', note: '', profile_id: null, photo_url: null });
  return { date: b.five.date, location: b.five.location ?? '', players };
}
