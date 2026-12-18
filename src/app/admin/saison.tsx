import { useState } from 'react';
import { KeyboardAvoidingView, Platform } from 'react-native';

import { PlayerNameInput } from '@/components/profile-picker';
import { Button, Card, Field, Loading, Screen, T } from '@/components/ui';
import { SEASON } from '@/config';
import { C, S } from '@/constants/theme';
import { confirm, toast, useAdminGuard } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { backend } from '@/lib/backend';
import { getSeason } from '@/lib/season';
import { FIVE_SLOTS, SUB_INDEX, type SeasonAward, type SeasonTeam } from '@/lib/types';

type Pick = { name: string; profile_id: string | null };
const empty = (): Pick => ({ name: '', profile_id: null });

/** Les récompenses de fin de saison, validées par le Président (le classement sert de suggestion). */
const AWARDS = [
  { title: "Ballon d'Or", rank: 1, label: "Ballon d'Or · 1er" },
  { title: "Ballon d'Or", rank: 2, label: "Ballon d'Argent · 2e" },
  { title: "Ballon d'Or", rank: 3, label: 'Ballon de Bronze · 3e' },
  { title: "Main d'or", rank: null, label: "Main d'or" },
  { title: "Soulier d'or de la saison", rank: null, label: "Soulier d'or de la saison" },
] as const;

/**
 * Président : à la fin de la saison, il valide le podium du Ballon d'Or, la Main d'or, le Soulier d'or
 * et compose la Team of the Year (6 joueurs). Chaque révélation envoie une notif à tous, sans dire qui.
 */
export default function AdminSaison() {
  const ok = useAdminGuard();
  const [season, setSeason] = useState(SEASON.label);
  const { data, reload } = useLoad(async () => {
    const [awards, teams, ranking] = await Promise.all([
      backend.list<SeasonAward>('season_awards').catch(() => [] as SeasonAward[]),
      backend.list<SeasonTeam>('season_teams').catch(() => [] as SeasonTeam[]),
      getSeason().catch(() => null),
    ]);
    return { awards, teams, ranking };
  });
  // Ce que le Président a modifié à la main (sinon : ce qui est publié, sinon le classement actuel)
  const [edits, setEdits] = useState<Record<number, Pick>>({});
  const [totyEdits, setTotyEdits] = useState<Record<number, Pick>>({});
  const [busy, setBusy] = useState(false);

  if (!ok || !data) return <Loading />;
  const r = data.ranking;
  const suggestion: (Pick | null)[] = [
    r?.ballonDor[0] ? { name: r.ballonDor[0].name, profile_id: r.ballonDor[0].profileId } : null,
    r?.ballonDor[1] ? { name: r.ballonDor[1].name, profile_id: r.ballonDor[1].profileId } : null,
    r?.ballonDor[2] ? { name: r.ballonDor[2].name, profile_id: r.ballonDor[2].profileId } : null,
    r?.mainDor[0] ? { name: r.mainDor[0].name, profile_id: r.mainDor[0].profileId } : null,
    r?.soulierDor[0] ? { name: r.soulierDor[0].name, profile_id: r.soulierDor[0].profileId } : null,
  ];
  const picks: Pick[] = AWARDS.map((a, i) => {
    if (edits[i]) return edits[i];
    const done = data.awards.find((x) => x.season === season && x.title === a.title && (x.rank ?? null) === a.rank);
    return done ? { name: done.player_name, profile_id: done.profile_id ?? null } : (suggestion[i] ?? empty());
  });
  const teamDone = data.teams.find((t) => t.season === season);
  const toty: Pick[] = FIVE_SLOTS.map(
    (_, i) => totyEdits[i] ?? { name: teamDone?.players[i]?.name ?? '', profile_id: teamDone?.players[i]?.profile_id ?? null },
  );
  const changeSeason = (v: string) => {
    setSeason(v);
    setEdits({});
    setTotyEdits({});
  };
  const published = (i: number) =>
    data.awards.some((x) => x.season === season && x.title === AWARDS[i].title && (x.rank ?? null) === AWARDS[i].rank);
  const totyDone = data.teams.find((t) => t.season === season);

  const saveAwards = () =>
    confirm(
      'Publier les récompenses ?',
      `Saison ${season}. Tout le monde reçoit une notif, sans le nom du vainqueur : ils ouvrent l'appli pour découvrir.`,
      async () => {
        setBusy(true);
        try {
          for (const [i, a] of AWARDS.entries()) {
            const p = picks[i];
            if (p.name.trim().length < 2) continue;
            const done = data.awards.find((x) => x.season === season && x.title === a.title && (x.rank ?? null) === a.rank);
            const row = { season, title: a.title, rank: a.rank, player_name: p.name.trim(), profile_id: p.profile_id };
            if (done) await backend.update('season_awards', done.id, row);
            else await backend.insert('season_awards', row);
          }
          toast('Récompenses publiées 🏅', 'Les cartes sont dans les profils des vainqueurs.');
          setEdits({});
          reload();
        } catch (e) {
          toast('Erreur', e instanceof Error ? e.message : String(e));
        } finally {
          setBusy(false);
        }
      },
    );

  const saveToty = () => {
    if (toty.slice(0, SUB_INDEX).some((p) => p.name.trim().length < 2))
      return toast('Il manque des joueurs', 'Les 5 titulaires sont obligatoires.');
    confirm('Publier la Team of the Year ?', `Saison ${season}. Notif pour tous : « T'en fais partie ? 👀 »`, async () => {
      setBusy(true);
      try {
        const players = toty.map((p) => ({ name: p.name.trim() || '—', profile_id: p.profile_id, note: '' }));
        if (totyDone) await backend.update('season_teams', totyDone.id, { players });
        else await backend.insert('season_teams', { season, players, created_at: new Date().toISOString() });
        toast('Team of the Year publiée 🌍', 'Les 6 joueurs ont leur carte TOTY.');
        setTotyEdits({});
        reload();
      } catch (e) {
        toast('Erreur', e instanceof Error ? e.message : String(e));
      } finally {
        setBusy(false);
      }
    });
  };

  const cancelAwards = () =>
    confirm(
      'Annuler la publication ?',
      `Les récompenses de la saison ${season} sont retirées, et les cartes disparaissent des profils. La notif déjà envoyée ne peut pas être rappelée.`,
      async () => {
        for (const a of data.awards.filter((x) => x.season === season && AWARDS.some((w) => w.title === x.title)))
          await backend.remove('season_awards', a.id);
        setEdits({});
        toast('Publication annulée');
        reload();
      },
    );
  const cancelToty = () =>
    confirm('Annuler la TOTY ?', `La Team of the Year ${season} est retirée, avec ses cartes.`, async () => {
      if (totyDone) await backend.remove('season_teams', totyDone.id);
      setTotyEdits({});
      toast('TOTY annulée');
      reload();
    });

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        <Field label="Saison" value={season} onChangeText={changeSeason} maxLength={20} />
        <T variant="small" style={{ color: C.muted }}>
          Les noms proposés viennent du classement actuel : change-les si besoin. Les cartes vont automatiquement aux vainqueurs.
        </T>

        <Card gold style={{ gap: S.md }}>
          <T variant="label" style={{ color: C.gold }}>
            Récompenses individuelles
          </T>
          {AWARDS.map((a, i) => (
            <PlayerNameInput
              key={a.label}
              label={`${a.label}${published(i) ? ' ✅' : ''}`}
              name={picks[i].name}
              profileId={picks[i].profile_id}
              onChange={(name, profile_id) => setEdits((e) => ({ ...e, [i]: { name, profile_id } }))}
            />
          ))}
          <Button title="Publier les récompenses" icon="trophy" onPress={saveAwards} loading={busy} />
          {AWARDS.some((_, i) => published(i)) && (
            <Button title="Annuler la publication" icon="arrow-undo" variant="danger" onPress={cancelAwards} />
          )}
        </Card>

        <Card style={{ gap: S.md }}>
          <T variant="label">Team of the Year {totyDone ? '✅' : ''}</T>
          {FIVE_SLOTS.map((slot, i) => (
            <PlayerNameInput
              key={i}
              label={i === SUB_INDEX ? 'Remplaçant' : slot.label}
              name={toty[i].name}
              profileId={toty[i].profile_id}
              onChange={(name, profile_id) => setTotyEdits((e) => ({ ...e, [i]: { name, profile_id } }))}
            />
          ))}
          <Button title={totyDone ? 'Corriger la TOTY' : 'Publier la TOTY'} icon="planet" onPress={saveToty} loading={busy} />
          {!!totyDone && <Button title="Annuler la TOTY" icon="arrow-undo" variant="danger" onPress={cancelToty} />}
        </Card>
      </Screen>
    </KeyboardAvoidingView>
  );
}
