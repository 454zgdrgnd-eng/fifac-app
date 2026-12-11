import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { TournamentStatusPill } from '@/components/cards';
import { Button, Card, DemoBanner, ErrorBox, Field, Loading, Row, Screen, SectionTitle, T } from '@/components/ui';
import { DEMO_MODE } from '@/config';
import { C, S } from '@/constants/theme';
import { parseLocalDateTime, toast } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { fmtDate, getTournaments } from '@/lib/api';
import { backend, DEMO_ADMIN_PASSWORD } from '@/lib/backend';

export default function AdminHome() {
  const auth = useLoad(() => backend.isAdmin());
  if (auth.loading && auth.data === null) return <Loading />;
  return auth.data ? <Dashboard onLogout={auth.reload} /> : <Login onLogin={auth.reload} />;
}

function Login({ onLogin }: { onLogin: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await backend.signIn(email.trim(), password);
      if (!(await backend.isAdmin())) {
        await backend.signOut();
        throw new Error("Ce compte n'a pas les droits président.");
      }
      onLogin();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Connexion impossible');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <View style={{ alignItems: 'center', gap: S.sm, paddingVertical: S.xl }}>
        <Ionicons name="shield-checkmark" size={48} color={C.gold} />
        <T variant="h2">Accès réservé</T>
        <T style={{ color: C.muted, textAlign: 'center' }}>Le président et l&apos;équipe FIFAC uniquement.</T>
      </View>
      {DEMO_MODE && (
        <Card gold>
          <T variant="small">
            Mode démo : n&apos;importe quel email, mot de passe « {DEMO_ADMIN_PASSWORD} ».
          </T>
        </Card>
      )}
      <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
      <Field label="Mot de passe" value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" onSubmitEditing={submit} />
      {error && <ErrorBox message={error} />}
      <Button title="Se connecter" onPress={submit} loading={busy} disabled={!password} />
    </Screen>
  );
}

function Dashboard({ onLogout }: { onLogout: () => void }) {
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
      setName(''); setEdition(''); setDate(''); setLocation('');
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
        <Button title="Nouvelle une" icon="newspaper-outline" onPress={() => router.push('/admin/article')} style={{ flex: 1 }} />
        <Button title="Inscriptions" icon="create-outline" variant="ghost" onPress={() => router.push('/admin/inscriptions')} style={{ flex: 1 }} />
      </Row>

      <Button title="Équipe de la semaine" icon="people" variant="ghost" onPress={() => router.push('/admin/equipe-semaine')} />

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

      <Button
        title="Se déconnecter"
        icon="log-out-outline"
        variant="danger"
        onPress={async () => {
          await backend.signOut();
          onLogout();
        }}
      />
    </Screen>
  );
}
