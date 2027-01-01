import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button, Card, DemoBanner, ErrorBox, Field, Loading, Pill, Row, Screen, SectionTitle, T } from '@/components/ui';
import { MANAGER } from '@/config';
import { C, S } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { createLeague, getMyLeagues, joinLeague } from '@/lib/manager';

export default function ManagerHome() {
  const { data, loading, reload, refresh, refreshing } = useLoad(getMyLeagues);
  const [mode, setMode] = useState<'join' | 'create' | null>(null);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [team, setTeam] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (loading && !data) return <Loading />;
  if (!data?.me) {
    return (
      <Screen>
        <Rules />
        <Button title="Connecte-toi pour jouer" icon="person-circle-outline" onPress={() => router.push('/profil')} />
      </Screen>
    );
  }

  const go = async () => {
    setBusy(true);
    setError(null);
    try {
      const l = mode === 'create' ? await createLeague(name, team) : await joinLeague(code, team);
      setMode(null);
      reload();
      router.push(`/jeux/manager/${l.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <DemoBanner />
      <SectionTitle>Mes ligues</SectionTitle>
      {data.leagues.map((l) => (
        <Card key={l.id} chevron onPress={() => router.push(`/jeux/manager/${l.id}`)}>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1, gap: 2 }}>
              <T variant="h3">{l.name}</T>
              <T variant="small" style={{ color: C.muted }}>
                {l.team} · {l.managers} managers
              </T>
            </View>
            <Pill
              label={l.status === 'mercato' ? 'Mercato' : l.status === 'en_cours' ? 'En cours' : 'Terminée'}
              color={l.status === 'mercato' ? C.gold : C.green}
            />
          </Row>
        </Card>
      ))}
      {!data.leagues.length && (
        <T style={{ color: C.muted }}>Tu n&apos;es dans aucune ligue. Rejoins tes potes avec leur code, ou crée la tienne.</T>
      )}

      <Row style={{ gap: S.md }}>
        <Button
          title="Rejoindre"
          icon="enter-outline"
          variant={mode === 'join' ? 'gold' : 'ghost'}
          onPress={() => setMode(mode === 'join' ? null : 'join')}
          style={{ flex: 1 }}
        />
        <Button
          title="Créer"
          icon="add"
          variant={mode === 'create' ? 'gold' : 'ghost'}
          onPress={() => setMode(mode === 'create' ? null : 'create')}
          style={{ flex: 1 }}
        />
      </Row>
      {mode && (
        <Card gold style={{ gap: S.md }}>
          {mode === 'join' ? (
            <Field
              label="Code de la ligue"
              value={code}
              onChangeText={setCode}
              autoCapitalize="characters"
              placeholder="Ex. LEG7K2"
              maxLength={6}
            />
          ) : (
            <Field label="Nom de la ligue" value={name} onChangeText={setName} placeholder="Ex. Ligue des Légendes" />
          )}
          <Field label="Nom de ton équipe" value={team} onChangeText={setTeam} placeholder="Ex. Real Benz" maxLength={24} />
          {error && <ErrorBox message={error} />}
          <Button
            title={mode === 'join' ? 'Rejoindre la ligue' : 'Créer la ligue'}
            onPress={go}
            loading={busy}
            disabled={team.trim().length < 2 || (mode === 'join' ? code.trim().length < 6 : name.trim().length < 3)}
          />
          {mode === 'create' && (
            <T variant="small" style={{ color: C.muted }}>
              Tu recevras un code à partager. Il faut entre {MANAGER.minManagers} et {MANAGER.maxManagers} managers.
            </T>
          )}
        </Card>
      )}
      <Rules />
    </Screen>
  );
}

function Rules() {
  const items: [React.ComponentProps<typeof Ionicons>['name'], string][] = [
    ['people', `Des ligues de ${MANAGER.minManagers} à ${MANAGER.maxManagers} managers, entre potes.`],
    [
      'cash',
      `Mercato aux enchères secrètes : ${MANAGER.budget} pièces pour recruter ${MANAGER.squadMin} à ${MANAGER.squadMax} joueurs de la commu. Le plus offrant l'emporte.`,
    ],
    ['football', 'À chaque five, aligne 5 joueurs (1 GB, 2 DEF, 2 ATT). Choisis ceux qui sont inscrits au five !'],
    ['star-half', 'Les organisateurs notent les joueurs sur 10 après le five. Tes 5 notes font ton score.'],
    ['trophy', 'Chaque semaine, duel contre un autre manager. Victoire 3 pts, nul 1 pt.'],
  ];
  return (
    <Card style={{ gap: S.md }}>
      <T variant="label" style={{ color: C.gold }}>
        Comment ça marche
      </T>
      {items.map(([icon, text]) => (
        <Row key={text} style={{ alignItems: 'flex-start' }}>
          <Ionicons name={icon} size={18} color={C.gold} style={{ marginTop: 2 }} />
          <T variant="small" style={{ flex: 1 }}>
            {text}
          </T>
        </Row>
      ))}
    </Card>
  );
}
