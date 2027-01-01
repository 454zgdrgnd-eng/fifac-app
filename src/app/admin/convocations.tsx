import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { PlayerNameInput } from '@/components/profile-picker';
import { Button, Card, Chips, DateField, Empty, Field, Loading, Row, Screen, SectionTitle, T } from '@/components/ui';
import { C, R, S } from '@/constants/theme';
import { confirm, parseLocalDateTime, previewDateTime, toast, toLocalInput, useAdminGuard } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { getTournaments } from '@/lib/api';
import {
  cardsLine,
  clearResult,
  deleteCallup,
  getCallups,
  getDeclineReasons,
  isLive,
  promoteReserve,
  resultLine,
  saveCallup,
  scorersLine,
  setResponse,
  type CallupView,
} from '@/lib/callups';
import type { CallupPlayer } from '@/lib/types';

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
  const reasons = useLoad(getDeclineReasons, [tid]);
  const tname = tournament?.name ?? '';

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
        text="Dans Compétitions, ouvre la compétition (Euro 2027…) et coche « Sélection FIFAC (convocations) » dans ses réglages."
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
              { value: 'non', label: '⚽ Match de sélection' },
              { value: 'oui', label: '🏆 Liste finale' },
            ]}
          />
          <Field
            label={final ? 'Premier match contre (facultatif)' : 'Match contre'}
            value={opponent}
            onChangeText={setOpponent}
            placeholder="Ex. Sélection de Lyon"
            maxLength={80}
          />
          <DateField
            label="Date et heure du coup d'envoi (facultatif)"
            value={date}
            onChangeText={setDate}
            preview={previewDateTime(date)}
          />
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
            <T style={{ fontWeight: '800' }}>
              {c.final ? '🏆 Liste finale' : c.opponent ? `⚽ Match vs ${c.opponent}` : `Convocation n°${c.number}`}
            </T>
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
          <Responses c={c} tournamentName={tname} reasons={reasons.data ?? []} onDone={callups.reload} />
          <MatchBlock c={c} onDone={callups.reload} />
        </Card>
      ))}
      {!!tid && !!list.length && (
        <Button title="Voir comme les membres" icon="eye-outline" variant="ghost" onPress={() => router.push(`/convocations/${tid}`)} />
      )}
    </Screen>
  );
}

/** Réponses des joueurs (✅ / ❌ / ⏳), motif des refus, remplacement par un réserviste. */
function Responses({
  c,
  tournamentName,
  reasons,
  onDone,
}: {
  c: CallupView;
  tournamentName: string;
  reasons: { id: string; reason: string }[];
  onDone: () => void;
}) {
  const [replacing, setReplacing] = useState<string | null>(null);
  const run = (fn: () => Promise<unknown>) =>
    fn()
      .then(onDone)
      .catch((e) => toast('Erreur', e instanceof Error ? e.message : String(e)));
  const open = !c.result_at;
  const yes = c.players.filter((p) => p.response === 'oui').length;
  const no = c.players.filter((p) => p.response === 'non').length;
  const wait = c.players.length - yes - no;
  // Réservistes encore disponibles (pas déclinés)
  const freeReserves = c.reserves.filter((p) => p.response !== 'non');
  // Le Président peut noter une réponse lui-même (joueur sans compte, réponse donnée de vive voix)
  const cycle = (p: CallupPlayer) => {
    const next = p.response == null ? 'oui' : p.response === 'oui' ? 'non' : null;
    run(() => setResponse(p.id, next));
  };
  const line = (p: CallupPlayer) => {
    const reason = reasons.find((r) => r.id === p.id)?.reason;
    return (
      <View key={p.id} style={{ gap: 4 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <T style={{ flex: 1, opacity: p.response === 'non' ? 0.5 : 1 }} numberOfLines={1}>
            {p.name}
            {p.role === 'reserviste' ? ' · réserviste' : c.teamB.length ? ` · équipe ${p.role === 'equipe_b' ? 'B' : 'A'}` : ''}
          </T>
          {p.response === 'non' && p.role !== 'reserviste' && open && freeReserves.length > 0 && (
            <Pressable hitSlop={6} onPress={() => setReplacing(replacing === p.id ? null : p.id)} style={{ marginRight: S.sm }}>
              <T variant="small" style={{ color: C.gold, fontWeight: '800' }}>
                Remplacer
              </T>
            </Pressable>
          )}
          <Pressable hitSlop={8} onPress={() => open && cycle(p)} accessibilityLabel={`Réponse de ${p.name}`}>
            <Text style={{ fontSize: 17 }}>{p.response === 'oui' ? '✅' : p.response === 'non' ? '❌' : '⏳'}</Text>
          </Pressable>
        </Row>
        {!!reason && (
          <T variant="small" style={{ color: C.muted }}>
            Motif : {reason}
          </T>
        )}
        {replacing === p.id && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: S.xs }}>
            {freeReserves.map((r) => (
              <Pressable
                key={r.id}
                onPress={() =>
                  confirm(`${r.name} remplace ${p.name} ?`, 'Il passe dans l’équipe et reçoit « LE PRÉSIDENT T’A CONVOQUÉ ».', () =>
                    run(async () => {
                      await promoteReserve(c, p, r, tournamentName);
                      setReplacing(null);
                    }),
                  )
                }
                style={[styles.chip, { borderColor: C.gold }]}>
                <Text style={[styles.chipText, { color: C.gold }]}>
                  {r.name}
                  {r.response === 'oui' ? ' ✅' : ''}
                </Text>
              </Pressable>
            ))}
          </View>
        )}
      </View>
    );
  };
  return (
    <View style={{ gap: S.xs, marginTop: S.sm }}>
      <T variant="label">
        Réponses · ✅ {yes} · ❌ {no} · ⏳ {wait}
      </T>
      {c.players.map(line)}
      {open && (
        <T variant="small" style={{ color: C.faint }}>
          Touche ✅ / ❌ / ⏳ pour noter toi-même une réponse (joueur sans compte…).
        </T>
      )}
    </View>
  );
}

/** Le match : bouton vers l'écran en direct, puis le résultat publié (et « Corriger »). */
function MatchBlock({ c, onDone }: { c: CallupView; onDone: () => void }) {
  const line = resultLine(c);
  if (line)
    return (
      <View style={{ gap: 2, marginTop: S.sm }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <T style={{ fontWeight: '800', color: C.gold, flex: 1 }}>🏁 {line}</T>
          <Pressable
            hitSlop={8}
            onPress={() =>
              confirm(
                'Corriger le résultat ?',
                'Le match repasse en cours : corrige-le puis termine-le à nouveau (sans nouvelle notification).',
                () =>
                  clearResult(c)
                    .then(onDone)
                    .catch((e) => toast('Erreur', e instanceof Error ? e.message : String(e))),
              )
            }>
            <T variant="small" style={{ color: C.muted }}>
              Corriger
            </T>
          </Pressable>
        </Row>
        {!!scorersLine(c) && <T variant="small">⚽ {scorersLine(c)}</T>}
        {!!cardsLine(c) && <T variant="small">{cardsLine(c)}</T>}
        {!!c.motm_name && <T variant="small">⭐ Homme du match : {c.motm_name}</T>}
      </View>
    );
  return (
    <Button
      title={isLive(c) ? `🔴 Match en cours · FIFAC ${c.our_score ?? 0} – ${c.their_score ?? 0}` : '⚽ Match'}
      variant={isLive(c) ? 'gold' : 'ghost'}
      onPress={() => router.push(`/admin/match-selection/${c.id}`)}
      style={{ marginTop: S.sm }}
    />
  );
}

const styles = StyleSheet.create({
  chip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: C.border },
  chipText: { color: C.text, fontSize: 13, fontWeight: '700' },
});
