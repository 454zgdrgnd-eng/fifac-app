import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { PlayerNameInput } from '@/components/profile-picker';
import { Button, Card, Chips, DateField, Empty, Field, Loading, Row, Screen, SectionTitle, T } from '@/components/ui';
import { C, R, S } from '@/constants/theme';
import { confirm, parseLocalDateTime, previewDateTime, toast, toLocalInput, useAdminGuard } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { getTournaments } from '@/lib/api';
import { clearResult, deleteCallup, getCallups, publishResult, resultLine, saveCallup, type CallupView } from '@/lib/callups';

type Role = 'liste' | 'equipe_b' | 'reserviste';

const ROLE_LABEL: Record<Role, string> = { liste: 'Équipe A', equipe_b: 'Équipe B', reserviste: 'Réserviste' };
// Appuyer sur l'étiquette d'un joueur : équipe A → équipe B → réserviste → équipe A
const NEXT: Record<Role, Role> = { liste: 'equipe_b', equipe_b: 'reserviste', reserviste: 'liste' };
type DraftPlayer = { name: string; profile_id: string | null; role: Role };

/**
 * Président : convocations d'une sélection (Euro 2027…). Convocation n°1, n°2… puis la liste finale,
 * avec les convoqués, les réservistes, la date et le lieu du rassemblement. Tous les membres sont prévenus.
 */
export default function AdminCallups() {
  const ok = useAdminGuard();
  const params = useLocalSearchParams<{ t?: string }>();
  const tournaments = useLoad(getTournaments);
  // Seulement les sélections FIFAC (Euro 2027…) pas encore terminées
  const open = (tournaments.data ?? []).filter((t) => t.selection && t.status !== 'termine' && !t.test);
  const [picked, setPicked] = useState<string | null>(null);
  const tid = picked ?? params.t ?? open[0]?.id ?? null;
  const tournament = open.find((t) => t.id === tid) ?? tournaments.data?.find((t) => t.id === tid) ?? null;
  const callups = useLoad(() => (tid ? getCallups(tid) : Promise.resolve(null)), [tid]);

  // Formulaire
  const [editing, setEditing] = useState<string | null>(null); // id de la convocation corrigée
  const [formOpen, setFormOpen] = useState(false);
  const [final, setFinal] = useState(false);
  const [date, setDate] = useState('');
  const [location, setLocation] = useState('');
  const [message, setMessage] = useState('');
  const [opponent, setOpponent] = useState('');
  const [players, setPlayers] = useState<DraftPlayer[]>([]);
  const [name, setName] = useState('');
  const [profileId, setProfileId] = useState<string | null>(null);
  const [role, setRole] = useState<Role>('liste');
  const [busy, setBusy] = useState(false);

  if (!ok || !tournaments.data) return <Loading />;
  if (!open.length && !tournament)
    return (
      <Empty
        icon="people-outline"
        title="Aucune sélection FIFAC"
        text="Dans Tournois, ouvre la compétition (Euro 2027…) et coche « Sélection FIFAC (convocations) » dans ses réglages."
      />
    );
  const list = callups.data?.callups ?? [];

  const reset = () => {
    setEditing(null);
    setFormOpen(false);
    setFinal(false);
    setDate('');
    setLocation('');
    setMessage('');
    setOpponent('');
    setPlayers([]);
    setName('');
    setProfileId(null);
  };
  const startNew = () => {
    reset();
    // On repart de la dernière liste : il n'y a plus qu'à ajouter ou retirer quelques joueurs
    const last = list[0];
    if (last) {
      setPlayers(last.players.map((p) => ({ name: p.name, profile_id: p.profile_id, role: p.role })));
      setLocation(last.location ?? '');
    }
    setFormOpen(true);
  };
  const startEdit = (c: CallupView) => {
    reset();
    setEditing(c.id);
    setFinal(c.final);
    setDate(c.event_date ? toLocalInput(c.event_date) : '');
    setLocation(c.location ?? '');
    setMessage(c.message ?? '');
    setOpponent(c.opponent ?? '');
    setPlayers(c.players.map((p) => ({ name: p.name, profile_id: p.profile_id, role: p.role })));
    setFormOpen(true);
  };
  const addPlayer = () => {
    const n = name.trim();
    if (n.length < 2) return;
    if (players.some((p) => p.name.toLowerCase() === n.toLowerCase())) return toast('Déjà dans la liste', n);
    setPlayers([...players, { name: n, profile_id: profileId, role }]);
    setName('');
    setProfileId(null);
  };
  const iso = date.trim() ? parseLocalDateTime(date) : null;

  const save = () => {
    if (!tid || !tournament) return;
    if (date.trim() && !iso) return toast('Date', 'Format : 18:00 15/01/2027');
    const go = async () => {
      setBusy(true);
      try {
        await saveCallup(
          { id: editing ?? undefined, tournament_id: tid, final, event_date: iso, location, message, opponent, players },
          tournament.name,
          list,
        );
        toast(editing ? 'Convocation corrigée ✅' : 'Convocation publiée 📣', editing ? '' : 'Tous les membres sont prévenus.');
        reset();
        callups.reload();
      } catch (e) {
        toast('Erreur', e instanceof Error ? e.message : String(e));
      } finally {
        setBusy(false);
      }
    };
    if (editing) go();
    else
      confirm(
        final ? 'Publier la liste finale ?' : `Publier la convocation n°${Math.max(0, ...list.map((c) => c.number)) + 1} ?`,
        'Tous les membres la verront et recevront une notification.',
        go,
      );
  };

  const nA = players.filter((p) => p.role === 'liste').length;
  const nB = players.filter((p) => p.role === 'equipe_b').length;
  const nRes = players.filter((p) => p.role === 'reserviste').length;

  return (
    <Screen>
      {open.length > 1 && (
        <Chips<string>
          value={tid}
          onChange={(v) => {
            setPicked(v);
            reset();
          }}
          options={open.map((t) => ({ value: t.id, label: t.name }))}
        />
      )}
      <T variant="h2">{tournament?.name}</T>

      {!formOpen && <Button title={list.length ? 'Nouvelle convocation' : 'Première convocation'} icon="add" onPress={startNew} />}

      {formOpen && (
        <Card gold style={{ gap: S.md }}>
          <T variant="label" style={{ color: C.gold }}>
            {editing ? 'Corriger la convocation' : 'Nouvelle convocation'}
          </T>
          <Chips<'non' | 'oui'>
            value={final ? 'oui' : 'non'}
            onChange={(v) => setFinal(v === 'oui')}
            options={[
              { value: 'non', label: 'Convocation' },
              { value: 'oui', label: '🏆 Liste finale' },
            ]}
          />
          <Field
            label="Match contre (facultatif)"
            value={opponent}
            onChangeText={setOpponent}
            placeholder="Ex. Sélection de Lyon"
            maxLength={80}
          />
          <DateField label="Rassemblement (facultatif)" value={date} onChangeText={setDate} preview={previewDateTime(date)} />
          <Field label="Lieu (facultatif)" value={location} onChangeText={setLocation} placeholder="Ex. Five Paris 18" maxLength={120} />
          <Field
            label="Message (facultatif)"
            value={message}
            onChangeText={setMessage}
            placeholder="Ex. Tenue noire, rendez-vous 20h45"
            multiline
            maxLength={1000}
          />

          <SectionTitle>
            Équipe A · {nA}
            {nB ? ` · Équipe B · ${nB}` : ''}
            {nRes ? ` · Réservistes · ${nRes}` : ''}
          </SectionTitle>
          <T variant="small" style={{ color: C.muted }}>
            Une seule équipe convoquée ? Mets tout le monde en équipe A : les membres verront simplement « Convoqués ». Appuie sur
            l&apos;étiquette d&apos;un joueur pour le changer d&apos;équipe.
          </T>
          {players.map((p, i) => (
            <Row key={`${p.name}-${i}`} style={{ justifyContent: 'space-between' }}>
              <Text style={{ color: C.text, fontWeight: '700', flex: 1 }} numberOfLines={1}>
                {p.name}
                {!!p.profile_id && <Text style={{ color: C.gold }}> · compte</Text>}
              </Text>
              {/* Appuyer pour passer de convoqué à réserviste et inversement */}
              <Pressable
                onPress={() => setPlayers(players.map((x, k) => (k === i ? { ...x, role: NEXT[x.role] } : x)))}
                style={{
                  borderWidth: 1,
                  borderColor: p.role === 'reserviste' ? C.border : C.gold,
                  borderRadius: R.pill,
                  paddingHorizontal: 10,
                  paddingVertical: 4,
                  marginRight: S.sm,
                }}>
                <Text style={{ color: p.role === 'reserviste' ? C.muted : C.gold, fontSize: 12, fontWeight: '800' }}>
                  {ROLE_LABEL[p.role]}
                </Text>
              </Pressable>
              <Pressable hitSlop={8} onPress={() => setPlayers(players.filter((_, k) => k !== i))} accessibilityLabel="Retirer">
                <Ionicons name="close-circle" size={22} color={C.faint} />
              </Pressable>
            </Row>
          ))}

          <View style={{ gap: S.sm, borderTopWidth: 1, borderTopColor: C.border, paddingTop: S.md }}>
            <PlayerNameInput
              label="Ajouter un joueur"
              name={name}
              profileId={profileId}
              onChange={(n, pid) => {
                setName(n);
                setProfileId(pid);
              }}
            />
            <Chips<Role>
              value={role}
              onChange={setRole}
              options={[
                { value: 'liste', label: 'Équipe A' },
                { value: 'equipe_b', label: 'Équipe B' },
                { value: 'reserviste', label: 'Réserviste' },
              ]}
            />
            <Button title="Ajouter" icon="person-add-outline" variant="ghost" disabled={name.trim().length < 2} onPress={addPlayer} />
          </View>

          <Button
            title={editing ? 'Enregistrer' : 'Publier'}
            icon={editing ? 'save-outline' : 'megaphone-outline'}
            loading={busy}
            onPress={save}
          />
          <Button title="Annuler" variant="ghost" onPress={reset} />
        </Card>
      )}

      {!!list.length && <SectionTitle>Convocations publiées</SectionTitle>}
      {list.map((c) => (
        <Card key={c.id} style={{ gap: 4 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <T style={{ fontWeight: '800' }}>{c.final ? '🏆 Liste finale' : `Convocation n°${c.number}`}</T>
            <Row>
              <Pressable hitSlop={8} onPress={() => startEdit(c)} accessibilityLabel="Corriger">
                <Ionicons name="create-outline" size={20} color={C.gold} />
              </Pressable>
              <Pressable
                hitSlop={8}
                onPress={() =>
                  confirm('Supprimer cette convocation ?', 'Elle disparaîtra pour tout le monde.', async () => {
                    await deleteCallup(c);
                    callups.reload();
                  })
                }
                accessibilityLabel="Supprimer">
                <Ionicons name="trash-outline" size={20} color={C.live} />
              </Pressable>
            </Row>
          </Row>
          <T variant="small" style={{ color: C.muted }}>
            {c.teamB.length
              ? `Équipe A ${c.teamA.length} · Équipe B ${c.teamB.length}`
              : `${c.teamA.length} convoqué${c.teamA.length > 1 ? 's' : ''}`}
            {c.reserves.length ? ` · ${c.reserves.length} réserviste${c.reserves.length > 1 ? 's' : ''}` : ''} · publiée le{' '}
            {new Date(c.published_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}
          </T>
          {!!c.opponent && (
            <T variant="small" style={{ color: C.text }}>
              Match contre {c.opponent}
            </T>
          )}
          <ResultEditor c={c} onDone={callups.reload} />
        </Card>
      ))}
      {!!tid && !!list.length && (
        <Button title="Voir comme les membres" icon="eye-outline" variant="ghost" onPress={() => router.push(`/convocations/${tid}`)} />
      )}
    </Screen>
  );
}

/** Le score du match : une fois publié, la convocation quitte la une de l'Accueil. */
function ResultEditor({ c, onDone }: { c: CallupView; onDone: () => void }) {
  const [ours, setOurs] = useState('');
  const [theirs, setTheirs] = useState('');
  const line = resultLine(c);
  const run = (fn: () => Promise<void>) =>
    fn()
      .then(onDone)
      .catch((e) => toast('Erreur', e instanceof Error ? e.message : String(e)));
  if (line)
    return (
      <Row style={{ justifyContent: 'space-between', marginTop: S.xs }}>
        <T style={{ fontWeight: '800', color: C.gold }}>🏁 {line}</T>
        <Pressable
          hitSlop={8}
          onPress={() =>
            confirm('Retirer le résultat ?', "La convocation reviendra à la une si c'est la dernière.", () => run(() => clearResult(c)))
          }>
          <T variant="small" style={{ color: C.muted }}>
            Retirer
          </T>
        </Pressable>
      </Row>
    );
  const ok = /^\d{1,2}$/.test(ours) && /^\d{1,2}$/.test(theirs);
  return (
    <View style={{ gap: S.sm, marginTop: S.sm }}>
      <T variant="small" style={{ color: C.muted }}>
        Match joué ? Publie le score : la convocation quittera la une de l&apos;Accueil.
      </T>
      <Row style={{ gap: S.sm }}>
        <View style={{ flex: 1 }}>
          <Field
            label="FIFAC"
            value={ours}
            onChangeText={(v) => setOurs(v.replace(/\D/g, '').slice(0, 2))}
            keyboardType="number-pad"
            placeholder="3"
          />
        </View>
        <View style={{ flex: 1 }}>
          <Field
            label={c.opponent || 'Adversaire'}
            value={theirs}
            onChangeText={(v) => setTheirs(v.replace(/\D/g, '').slice(0, 2))}
            keyboardType="number-pad"
            placeholder="2"
          />
        </View>
      </Row>
      <Button
        title="Publier le résultat"
        icon="flag"
        variant="ghost"
        disabled={!ok}
        onPress={() => run(() => publishResult(c, Number(ours), Number(theirs)))}
      />
    </View>
  );
}
