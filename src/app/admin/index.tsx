import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { TournamentStatusPill } from '@/components/cards';
import { Button, Card, DemoBanner, Field, Loading, Row, Screen, SectionTitle, T } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { confirm, parseLocalDateTime, toast } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { fmtDate, getMe, getTournaments } from '@/lib/api';
import { backend } from '@/lib/backend';
import { notifyAll } from '@/lib/push';
import type { AppSettings } from '@/lib/types';
import { TWITCH_URL } from '@/config';

export default function AdminHome() {
  const me = useLoad(getMe);
  if (me.loading && !me.data) return <Loading />;
  if (me.data?.isAdmin) return <Dashboard />;
  return (
    <Screen>
      <View style={{ alignItems: 'center', gap: S.sm, paddingVertical: S.xl }}>
        <Ionicons name="shield-checkmark" size={48} color={C.gold} />
        <T variant="h2">Accès réservé</T>
        <T style={{ color: C.muted, textAlign: 'center' }}>
          {me.data?.userId
            ? "Ton compte n'a pas les droits président. Demande à la FIFAC de te les donner."
            : "Connecte-toi d'abord avec ton compte dans l'onglet Profil."}
        </T>
      </View>
      {!me.data?.userId && <Button title="Aller au profil" onPress={() => router.replace('/profil')} />}
    </Screen>
  );
}

function Dashboard() {
  const { data, refreshing, refresh, reload } = useLoad(getTournaments);
  const [showNew, setShowNew] = useState(false);
  const [name, setName] = useState('');
  const [edition, setEdition] = useState('');
  const [date, setDate] = useState('');
  const [location, setLocation] = useState('');
  const [busy, setBusy] = useState(false);

  const create = async () => {
    setBusy(true);
    try {
      await backend.insert('tournaments', {
        name: name.trim(),
        edition: edition.trim() || null,
        date: parseLocalDateTime(date),
        location: location.trim() || null,
        status: 'a_venir',
        registrations_open: false,
      });
      setName('');
      setEdition('');
      setDate('');
      setLocation('');
      setShowNew(false);
      reload();
    } catch (e) {
      toast('Erreur', String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <DemoBanner />
      <Row style={{ gap: S.md }}>
        <Button title="Journal" icon="newspaper-outline" onPress={() => router.push('/admin/journal')} style={{ flex: 1 }} />
        <Button
          title="Inscriptions"
          icon="create-outline"
          variant="ghost"
          onPress={() => router.push('/admin/inscriptions')}
          style={{ flex: 1 }}
        />
      </Row>

      <Row style={{ gap: S.md }}>
        <Button title="Fives" icon="football" variant="ghost" onPress={() => router.push('/admin/fives')} style={{ flex: 1 }} />
        <Button
          title="Semaine / mois"
          icon="people"
          variant="ghost"
          onPress={() => router.push('/admin/equipe-semaine')}
          style={{ flex: 1 }}
        />
      </Row>
      <Row style={{ gap: S.md }}>
        <Button title="Joueurs" icon="person" variant="ghost" onPress={() => router.push('/admin/joueurs')} style={{ flex: 1 }} />
        <Button
          title="Signalements"
          icon="flag-outline"
          variant="ghost"
          onPress={() => router.push('/admin/moderation')}
          style={{ flex: 1 }}
        />
      </Row>
      <Row style={{ gap: S.md }}>
        <Button
          title="Cartes joueurs"
          icon="id-card-outline"
          variant="ghost"
          onPress={() => router.push('/admin/cartes')}
          style={{ flex: 1 }}
        />
        <Button
          title="Cartes spéciales"
          icon="sparkles-outline"
          variant="ghost"
          onPress={() => router.push('/admin/cartes-speciales')}
          style={{ flex: 1 }}
        />
      </Row>

      <Button
        title="Annoncer le live 🔴"
        icon="notifications-outline"
        onPress={() =>
          confirm('Envoyer la notification ?', 'Tout le monde recevra : « La FIFAC est en live ».', async () => {
            try {
              await notifyAll('🔴 La FIFAC est en live', 'Rejoins le live maintenant sur Twitch', TWITCH_URL);
              toast('Envoyé 📣');
            } catch (e) {
              toast('Erreur', String(e));
            }
          })
        }
      />

      <InviteCode />

      <SectionTitle action={showNew ? 'Fermer' : '+ Nouveau'} onAction={() => setShowNew(!showNew)}>
        Tournois
      </SectionTitle>

      {showNew && (
        <Card gold style={{ gap: S.md }}>
          <Field label="Nom" value={name} onChangeText={setName} placeholder="Ex. Coupe du Monde FIFAC" />
          <Field label="Édition" value={edition} onChangeText={setEdition} placeholder="Ex. 7e édition" />
          <Field label="Date et heure (AAAA-MM-JJ HH:MM)" value={date} onChangeText={setDate} placeholder="2027-06-12 21:00" />
          <Field label="Lieu" value={location} onChangeText={setLocation} placeholder="Paris 18e" />
          <Button title="Créer le tournoi" onPress={create} loading={busy} disabled={name.trim().length < 2} />
        </Card>
      )}

      {data?.map((t) => (
        <Card key={t.id} onPress={() => router.push(`/admin/tournoi/${t.id}`)}>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1, gap: 4 }}>
              <TournamentStatusPill t={t} />
              <T variant="h3">{t.name}</T>
              <T variant="small" style={{ color: C.muted }}>
                {fmtDate(t.date)}
              </T>
            </View>
            <Ionicons name="settings-outline" size={20} color={C.gold} />
          </Row>
        </Card>
      ))}
    </Screen>
  );
}

/** Code d'invitation : à donner aux membres de la commu pour créer leur compte. */
function InviteCode() {
  const { data, reload } = useLoad(() => backend.get<AppSettings>('app_settings', '1'));
  const [code, setCode] = useState<string | null>(null);
  const value = code ?? data?.invite_code ?? '';
  const save = async () => {
    const next = value.trim().toUpperCase();
    if (next.length < 4) return toast('Code trop court', '4 caractères minimum.');
    try {
      await backend.update('app_settings', '1', { invite_code: next });
      setCode(null);
      reload();
      toast('Code changé', `Nouveau code : ${next}. Les comptes déjà créés ne sont pas touchés.`);
    } catch (e) {
      toast('Erreur', String(e));
    }
  };
  return (
    <Card style={{ gap: S.md }}>
      <Row>
        <Ionicons name="key-outline" size={18} color={C.gold} />
        <T style={{ fontWeight: '800', flex: 1 }}>Code d&apos;invitation</T>
      </Row>
      <T variant="small" style={{ color: C.muted }}>
        Il faut ce code pour créer un compte. Donne-le seulement à la commu, et change-le s&apos;il circule trop.
      </T>
      <Field label="" value={value} onChangeText={setCode} autoCapitalize="characters" autoCorrect={false} />
      {code !== null && code.trim().toUpperCase() !== data?.invite_code && <Button title="Enregistrer le nouveau code" onPress={save} />}
    </Card>
  );
}
