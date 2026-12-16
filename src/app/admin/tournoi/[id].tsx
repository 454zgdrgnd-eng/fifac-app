import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { MatchCard } from '@/components/cards';
import { PlayerNameInput, ProfilePicker } from '@/components/profile-picker';
import { RefereesCard } from '@/components/referees-card';
import { Button, Card, DateField, Chips, Field, Loading, Row, Screen, SectionTitle, T, TeamDot } from '@/components/ui';
import { C, R, S } from '@/constants/theme';
import { confirm, parseLocalDateTime, previewDateTime, toast, toLocalInput, useAdminGuard } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { getTournamentBundle, isEightVsEight } from '@/lib/api';
import { backend } from '@/lib/backend';
import { AWARD_LABELS, POSITIONS, type AwardCategory, type Position, type TournamentStatus } from '@/lib/types';
import { unarchiveNames } from '@/lib/archive';

const TEAM_COLORS = ['#E5484D', '#F5D90A', '#30A46C', '#3E63DD', '#70B8FF', '#F1F1F1', '#8E4EC6', '#F76B15', '#111111'];
type Section = 'reglages' | 'equipes' | 'matchs' | 'recompenses';

export default function AdminTournoi() {
  const ok = useAdminGuard();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: b, reload, refresh, refreshing } = useLoad(() => getTournamentBundle(id), [id]);
  const [section, setSection] = useState<Section>('equipes');

  if (!ok || !b) return <Loading />;

  const run = async (fn: () => Promise<void>) => {
    try {
      await fn();
      reload();
    } catch (e) {
      toast('Erreur', e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <Stack.Screen options={{ title: b.tournament.name }} />
      <Chips<Section>
        value={section}
        onChange={setSection}
        options={[
          { value: 'equipes', label: 'Équipes' },
          { value: 'matchs', label: 'Matchs' },
          // 8v8 : seulement l'homme du match, désigné sur chaque feuille de match
          ...(isEightVsEight(b.tournament.name) ? [] : [{ value: 'recompenses' as Section, label: 'Récompenses' }]),
          { value: 'reglages', label: 'Réglages' },
        ]}
      />
      {section === 'reglages' && <Settings b={b} run={run} />}
      {section === 'equipes' && <Teams b={b} run={run} />}
      {section === 'matchs' && <Matches b={b} run={run} />}
      {section === 'recompenses' && <Awards b={b} run={run} />}
    </Screen>
  );
}

type Bundle = NonNullable<Awaited<ReturnType<typeof getTournamentBundle>>>;
type Run = (fn: () => Promise<void>) => Promise<void>;

/* ---------------- Réglages ---------------- */

function Settings({ b, run }: { b: Bundle; run: Run }) {
  const t = b.tournament;
  const [name, setName] = useState(t.name);
  const [edition, setEdition] = useState(t.edition ?? '');
  const [date, setDate] = useState(toLocalInput(t.date));
  const [location, setLocation] = useState(t.location ?? '');
  const [referees, setReferees] = useState(t.referees ?? '');
  const [price, setPrice] = useState(t.price ?? '');
  const [capacity, setCapacity] = useState(t.capacity ? String(t.capacity) : '');
  const [description, setDescription] = useState(t.description ?? '');

  return (
    <>
      <Card style={{ gap: S.md }}>
        <T variant="label">Statut</T>
        <Chips<TournamentStatus>
          value={t.status}
          onChange={(v) => run(() => backend.update('tournaments', t.id, { status: v }))}
          options={[
            { value: 'a_venir', label: 'À venir' },
            { value: 'en_cours', label: 'En cours' },
            { value: 'termine', label: 'Terminé' },
          ]}
        />
        <Button
          title={t.registrations_open ? 'Fermer les inscriptions' : 'Ouvrir les inscriptions'}
          icon={t.registrations_open ? 'lock-closed-outline' : 'lock-open-outline'}
          variant={t.registrations_open ? 'ghost' : 'gold'}
          onPress={() => run(() => backend.update('tournaments', t.id, { registrations_open: !t.registrations_open }))}
        />
        {/* Sélection FIFAC : compétition contre d'autres communautés, avec des convocations (Euro 2027…) */}
        <Pressable
          onPress={() => run(() => backend.update('tournaments', t.id, { selection: !t.selection }))}
          style={{ flexDirection: 'row', alignItems: 'center', gap: S.md }}>
          <Ionicons name={t.selection ? 'checkbox' : 'square-outline'} size={24} color={t.selection ? C.gold : C.muted} />
          <View style={{ flex: 1 }}>
            <T style={{ fontWeight: '700' }}>Sélection FIFAC (convocations)</T>
            <T variant="small" style={{ color: C.muted }}>
              Contre d&apos;autres communautés : tu convoques les joueurs au lieu d&apos;ouvrir les inscriptions.
            </T>
          </View>
        </Pressable>
      </Card>
      <RefereesCard tournamentId={t.id} />
      <Card style={{ gap: S.md }}>
        <Field label="Nom" value={name} onChangeText={setName} />
        <Field label="Édition" value={edition} onChangeText={setEdition} />
        <DateField value={date} onChangeText={setDate} preview={previewDateTime(date)} />
        <Field label="Lieu" value={location} onChangeText={setLocation} />
        <Field label="Arbitres (texte affiché)" value={referees} onChangeText={setReferees} />
        <Field label="Prix de l'inscription par joueur (vide = gratuit)" value={price} onChangeText={setPrice} placeholder="10 €" />
        <Field
          label="Places max (vide = illimité ; au-delà : liste d'attente)"
          value={capacity}
          onChangeText={(v) => setCapacity(v.replace(/\D/g, '').slice(0, 3))}
          placeholder="36"
          keyboardType="number-pad"
        />
        <Field label="Description" value={description} onChangeText={setDescription} multiline />
        <Button
          title="Enregistrer"
          onPress={() =>
            run(async () => {
              await backend.update('tournaments', t.id, {
                name: name.trim(),
                edition: edition.trim() || null,
                date: parseLocalDateTime(date),
                location: location.trim() || null,
                referees: referees.trim() || null,
                price: price.trim() || null,
                capacity: Number(capacity) > 0 ? Number(capacity) : null,
                description: description.trim() || null,
              });
              toast('Enregistré ✅');
            })
          }
        />
      </Card>
      <Button
        title="Supprimer le tournoi"
        variant="danger"
        icon="trash-outline"
        onPress={() =>
          confirm('Supprimer ce tournoi ?', 'Équipes, matchs et stats seront supprimés.', () =>
            run(async () => {
              await backend.remove('tournaments', t.id);
              router.back();
            }),
          )
        }
      />
    </>
  );
}

/* ---------------- Équipes & joueurs ---------------- */

function Teams({ b, run }: { b: Bundle; run: Run }) {
  const [teamName, setTeamName] = useState('');
  const [group, setGroup] = useState('Poule A');
  const [color, setColor] = useState(TEAM_COLORS[0]);
  const [openTeam, setOpenTeam] = useState<string | null>(null);
  const [pName, setPName] = useState('');
  const [pNum, setPNum] = useState('');
  const [pPos, setPPos] = useState<Position | null>(null);
  const [pProfile, setPProfile] = useState<string | null>(null);
  const [linking, setLinking] = useState<string | null>(null);

  const addPlayer = (teamId: string) =>
    run(async () => {
      await backend.insert('players', {
        team_id: teamId,
        name: pName.trim(),
        number: pNum ? parseInt(pNum, 10) : null,
        position: pPos,
        profile_id: pProfile,
      });
      unarchiveNames([{ name: pName, profile_id: pProfile }]); // il rejoue : il sort des archives
      setPName('');
      setPNum('');
      setPProfile(null);
    });

  return (
    <>
      <Card gold style={{ gap: S.md }}>
        <T variant="label" style={{ color: C.gold }}>
          Ajouter une équipe
        </T>
        <Field label="Nom" value={teamName} onChangeText={setTeamName} placeholder="Ex. Liban" />
        <Field label="Poule (laisser vide si pas de poule)" value={group} onChangeText={setGroup} />
        <Row style={{ flexWrap: 'wrap' }}>
          {TEAM_COLORS.map((c) => (
            <Pressable
              key={c}
              onPress={() => setColor(c)}
              style={{ padding: 3, borderRadius: R.pill, borderWidth: 2, borderColor: c === color ? C.gold : 'transparent' }}>
              <TeamDot color={c} size={24} />
            </Pressable>
          ))}
        </Row>
        <Button
          title="Ajouter l'équipe"
          disabled={teamName.trim().length < 2}
          onPress={() =>
            run(async () => {
              await backend.insert('teams', {
                tournament_id: b.tournament.id,
                name: teamName.trim(),
                group_name: group.trim() || null,
                color,
              });
              setTeamName('');
            })
          }
        />
      </Card>

      {b.teams.map((t) => {
        const ps = b.players.filter((p) => p.team_id === t.id);
        const open = openTeam === t.id;
        return (
          <Card key={t.id}>
            <Pressable onPress={() => setOpenTeam(open ? null : t.id)}>
              <Row>
                <TeamDot color={t.color} size={14} />
                <T variant="h3" style={{ flex: 1 }}>
                  {t.name}
                </T>
                <T variant="small" style={{ color: C.muted }}>
                  {t.group_name ?? ''} · {ps.length} joueurs
                </T>
                <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={C.gold} />
              </Row>
            </Pressable>
            {open && (
              <View style={{ gap: S.sm, marginTop: S.sm }}>
                {ps.map((p) => (
                  <View key={p.id} style={{ gap: 6 }}>
                    <Row style={{ justifyContent: 'space-between' }}>
                      <T style={{ flex: 1 }}>
                        {p.number != null ? `#${p.number} ` : ''}
                        {p.name}
                        <T variant="small" style={{ color: C.muted }}>
                          {p.position ? `  ${p.position}` : ''}
                        </T>
                      </T>
                      <Pressable hitSlop={10} onPress={() => setLinking(linking === p.id ? null : p.id)} style={{ marginRight: 14 }}>
                        <Ionicons name={p.profile_id ? 'link' : 'link-outline'} size={20} color={p.profile_id ? C.gold : C.faint} />
                      </Pressable>
                      <Pressable
                        hitSlop={10}
                        onPress={() => confirm(`Retirer ${p.name} ?`, '', () => run(() => backend.remove('players', p.id)))}>
                        <Ionicons name="close-circle-outline" size={20} color={C.live} />
                      </Pressable>
                    </Row>
                    {linking === p.id && (
                      <ProfilePicker
                        value={p.profile_id}
                        onChange={(pr) => run(() => backend.update('players', p.id, { profile_id: pr?.id ?? null }))}
                      />
                    )}
                  </View>
                ))}
                <View style={{ gap: S.sm, borderTopWidth: 1, borderTopColor: C.border, paddingTop: S.md }}>
                  <PlayerNameInput
                    label="Nouveau joueur"
                    name={pName}
                    profileId={pProfile}
                    onChange={(name, pid) => {
                      setPName(name);
                      setPProfile(pid);
                    }}
                  />
                  <Field label="" value={pNum} onChangeText={setPNum} keyboardType="number-pad" placeholder="Numéro (optionnel)" />
                  <Chips value={pPos} onChange={setPPos} options={POSITIONS.map((p) => ({ value: p, label: p }))} />
                  <Button
                    title="Ajouter le joueur"
                    icon="person-add-outline"
                    disabled={pName.trim().length < 2}
                    onPress={() => addPlayer(t.id)}
                  />
                  <Button
                    title="Supprimer l'équipe"
                    variant="danger"
                    onPress={() =>
                      confirm(`Supprimer ${t.name} ?`, 'Ses joueurs seront supprimés.', () => run(() => backend.remove('teams', t.id)))
                    }
                  />
                </View>
              </View>
            )}
          </Card>
        );
      })}
    </>
  );
}

/* ---------------- Matchs ---------------- */

function Matches({ b, run }: { b: Bundle; run: Run }) {
  const [home, setHome] = useState<string | null>(null);
  const [away, setAway] = useState<string | null>(null);
  const [stage, setStage] = useState('Poule A');
  const [kickoff, setKickoff] = useState(toLocalInput(b.tournament.date));
  const teamOpts = b.teams.map((t) => ({ value: t.id, label: t.name }));

  return (
    <>
      {b.teams.length >= 2 ? (
        <Card gold style={{ gap: S.md }}>
          <T variant="label" style={{ color: C.gold }}>
            Programmer un match
          </T>
          <T variant="small" style={{ color: C.muted }}>
            Domicile
          </T>
          <Chips value={home} onChange={setHome} options={teamOpts} />
          <T variant="small" style={{ color: C.muted }}>
            Extérieur
          </T>
          <Chips value={away} onChange={setAway} options={teamOpts.filter((o) => o.value !== home)} />
          <Field label="Étape" value={stage} onChangeText={setStage} placeholder="Poule A, Demi-finale, Finale…" />
          <DateField label="Coup d'envoi" value={kickoff} onChangeText={setKickoff} preview={previewDateTime(kickoff)} />
          <Button
            title="Ajouter le match"
            disabled={!home || !away || home === away || !stage.trim()}
            onPress={() =>
              run(async () => {
                await backend.insert('matches', {
                  tournament_id: b.tournament.id,
                  home_team_id: home,
                  away_team_id: away,
                  stage: stage.trim(),
                  kickoff: parseLocalDateTime(kickoff),
                  home_score: 0,
                  away_score: 0,
                  status: 'a_venir',
                  motm_player_id: null,
                });
                setHome(null);
                setAway(null);
              })
            }
          />
        </Card>
      ) : (
        <T style={{ color: C.muted }}>Ajoute au moins 2 équipes pour programmer des matchs.</T>
      )}
      <SectionTitle>Feuilles de match</SectionTitle>
      {b.matches.map((m) => (
        <MatchCard key={m.id} match={m} teams={b.teams} href={`/admin/match/${m.id}`} />
      ))}
    </>
  );
}

/* ---------------- Récompenses ---------------- */

function Awards({ b, run }: { b: Bundle; run: Run }) {
  const [picking, setPicking] = useState<AwardCategory | null>(null);
  const cats: AwardCategory[] = ['mvp_finale', 'meilleur_gardien', 'meilleur_defenseur'];

  const assign = (cat: AwardCategory, playerId: string) =>
    run(async () => {
      const existing = b.awards.find((a) => a.category === cat);
      if (existing) await backend.update('awards', existing.id, { player_id: playerId });
      else await backend.insert('awards', { tournament_id: b.tournament.id, category: cat, player_id: playerId });
      setPicking(null);
    });

  return (
    <>
      <T variant="small" style={{ color: C.muted }}>
        Le Soulier d&apos;or est calculé automatiquement à partir des buts.
      </T>
      {cats.map((cat) => {
        const current = b.players.find((p) => p.id === b.awards.find((a) => a.category === cat)?.player_id);
        return (
          <Card key={cat}>
            <Row style={{ justifyContent: 'space-between' }}>
              <View>
                <T variant="label" style={{ color: C.gold }}>
                  {AWARD_LABELS[cat]}
                </T>
                <T variant="h3">{current?.name ?? '—'}</T>
              </View>
              <Button
                title={picking === cat ? 'Fermer' : 'Choisir'}
                variant="ghost"
                onPress={() => setPicking(picking === cat ? null : cat)}
                style={{ height: 38 }}
              />
            </Row>
            {picking === cat &&
              b.teams.map((t) => (
                <View key={t.id} style={{ gap: 6, marginTop: S.sm }}>
                  <T variant="small" style={{ color: C.muted }}>
                    {t.name}
                  </T>
                  <Chips
                    value={current?.id ?? null}
                    onChange={(pid) => assign(cat, pid)}
                    options={b.players.filter((p) => p.team_id === t.id).map((p) => ({ value: p.id, label: p.name }))}
                  />
                </View>
              ))}
          </Card>
        );
      })}
    </>
  );
}
