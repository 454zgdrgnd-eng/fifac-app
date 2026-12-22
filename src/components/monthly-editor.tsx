import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { C, S } from '@/constants/theme';
import { confirm, toast } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { getWeeklyTeams } from '@/lib/api';
import { backend } from '@/lib/backend';
import { monthLabel, pickPlayerCardData } from '@/lib/player-photo';
import type { Five, FiveRating, MonthlyAward } from '@/lib/types';
import { getCareersCached } from '@/lib/career';
import { Avatar } from './avatar';
import { PlayerNameInput } from './profile-picker';
import { Button, Card, Chips, Field, Row, SectionTitle, T } from './ui';

type Cat = MonthlyAward['category'];
type Pick = { name: string; profile_id: string | null; note: string; quote: string; photo_url: string | null };
const empty = (): Pick => ({ name: '', profile_id: null, note: '', quote: '', photo_url: null });

const monthOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

/** Espace président : désigner le joueur et le gardien du mois. */
export function MonthlyEditor() {
  const rows = useLoad(() => backend.list<MonthlyAward>('monthly_awards', { order: { column: 'month', ascending: false } }));
  const weekly = useLoad(getWeeklyTeams);
  const notes = useLoad(async () => {
    const [ratings, fives, careers] = await Promise.all([
      backend.list<FiveRating>('five_ratings').catch(() => [] as FiveRating[]),
      backend.list<Five>('fives').catch(() => [] as Five[]),
      getCareersCached().catch(() => []),
    ]);
    return { ratings, fives, careers };
  });
  const now = new Date();
  const months = [monthOf(now), monthOf(new Date(now.getFullYear(), now.getMonth() - 1, 1))];
  const [month, setMonth] = useState(months[0]);
  const [picks, setPicks] = useState<Record<Cat, Pick>>({ joueur: empty(), gardien: empty() });
  const [busy, setBusy] = useState(false);

  const existing = (c: Cat) => (rows.data ?? []).find((r) => r.month === month && r.category === c);
  const current = (c: Cat): Pick => {
    const p = picks[c];
    const e = existing(c);
    return p.name || !e ? p : { name: e.name, profile_id: e.profile_id, note: e.note ?? '', quote: e.quote ?? '', photo_url: e.photo_url };
  };
  const set = (c: Cat, patch: Partial<Pick>) => setPicks((ps) => ({ ...ps, [c]: { ...current(c), ...patch } }));

  // Suggestion : la meilleure moyenne des notes des fives du mois (au moins 2 fives ; gardien : poste de gardien)
  const best = (c: Cat) => {
    if (!notes.data) return null;
    const { ratings, fives, careers } = notes.data;
    const ids = new Set(fives.filter((f) => f.kind !== 'entrainement' && f.date.slice(0, 7) === month).map((f) => f.id));
    const by = new Map<string, number[]>();
    ratings.filter((r) => ids.has(r.five_id)).forEach((r) => by.set(r.user_id, [...(by.get(r.user_id) ?? []), r.rating]));
    const list = [...by.entries()]
      .map(([uid, rs]) => ({ c: careers.find((x) => x.profile.id === uid), avg: rs.reduce((a, b) => a + b, 0) / rs.length, n: rs.length }))
      .filter((x) => x.c && x.n >= 2 && (c === 'joueur' ? x.c.profile.position !== 'Gardien' : x.c.profile.position === 'Gardien'))
      .sort((a, b) => b.avg - a.avg || b.n - a.n);
    const top = list[0];
    return top?.c ? { name: top.c.cardName, profile_id: top.c.profile.id, avg: top.avg, n: top.n } : null;
  };

  // Sinon : les plus sélectionnés dans l'équipe de la semaine ce mois-ci (gardien : au poste de gardien)
  const suggest = (c: Cat) => {
    const n = new Map<string, number>();
    (weekly.data ?? [])
      .filter((w) => w.date.slice(0, 7) === month)
      .forEach((w) => w.players.forEach((p, i) => (c === 'joueur' || i === 0) && p.name && n.set(p.name, (n.get(p.name) ?? 0) + 1)));
    return [...n.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
  };

  const photo = async (c: Cat) => {
    try {
      const url = await pickPlayerCardData('joueur');
      if (url) set(c, { photo_url: url });
    } catch (e) {
      toast('Photo', e instanceof Error ? e.message : String(e));
    }
  };

  const save = async () => {
    setBusy(true);
    try {
      for (const c of ['joueur', 'gardien'] as Cat[]) {
        const p = current(c);
        if (p.name.trim().length < 2) continue;
        const row = {
          month,
          category: c,
          name: p.name.trim(),
          profile_id: p.profile_id,
          note: p.note.trim() || null,
          quote: p.quote.trim().replace(/^[«"“\s]+|[»"”\s]+$/g, '') || null,
          photo_url: p.photo_url,
        };
        const e = existing(c);
        if (e) await backend.update('monthly_awards', e.id, row);
        else await backend.insert('monthly_awards', row);
      }
      setPicks({ joueur: empty(), gardien: empty() });
      rows.reload();
      toast('Publié 🏅', `Joueur et gardien du mois de ${monthLabel(month).toLowerCase()}.`);
    } catch (e) {
      toast('Erreur', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const canSave = (['joueur', 'gardien'] as Cat[]).some((c) => current(c).name.trim().length >= 2);

  return (
    <>
      <SectionTitle>Joueur et gardien du mois</SectionTitle>
      <Card gold style={{ gap: S.md }}>
        <Chips
          value={month}
          onChange={(m) => {
            setMonth(m);
            setPicks({ joueur: empty(), gardien: empty() });
          }}
          options={months.map((m) => ({ value: m, label: monthLabel(m) }))}
        />
        {(['joueur', 'gardien'] as Cat[]).map((c) => {
          const p = current(c);
          const sug = suggest(c);
          const top = best(c);
          return (
            <View key={c} style={{ gap: 6 }}>
              <PlayerNameInput
                label={c === 'joueur' ? 'Joueur du mois' : 'Gardien du mois'}
                name={p.name}
                profileId={p.profile_id}
                onChange={(name, pid) => set(c, { name, profile_id: pid })}
              />
              {!!top && !p.name && (
                <Pressable onPress={() => set(c, { name: top.name, profile_id: top.profile_id })}>
                  <T variant="small" style={{ color: C.gold }}>
                    💡 Suggestion : {top.name} · moyenne {top.avg.toFixed(1).replace('.', ',')}/10 sur {top.n} fives — touche pour choisir
                  </T>
                </Pressable>
              )}
              {!top && !!sug.length && !p.name && (
                <T variant="small" style={{ color: C.muted }}>
                  Les plus sélectionnés ce mois-ci : {sug.map(([n, k]) => `${n} (${k})`).join(', ')}
                </T>
              )}
              <Row>
                <View style={{ flex: 1 }}>
                  <Field label="" value={p.note} onChangeText={(v) => set(c, { note: v })} placeholder="Pourquoi lui ? (optionnel)" />
                </View>
                <Pressable onPress={() => photo(c)} accessibilityLabel="Ajouter une photo">
                  <Avatar name={p.name || '?'} url={p.photo_url} size={44} gold />
                </Pressable>
              </Row>
              <Field
                label=""
                value={p.quote}
                onChangeText={(v) => set(c, { quote: v })}
                placeholder="Sa phrase, affichée entre guillemets (optionnel)"
                multiline
              />
            </View>
          );
        })}
        <T variant="small" style={{ color: C.muted }}>
          Touche le rond pour ajouter une photo. Sans photo, c&apos;est la photo de profil du joueur qui s&apos;affiche.
        </T>
        <Button title="Publier" icon="ribbon-outline" onPress={save} loading={busy} disabled={!canSave} />
      </Card>
      {(rows.data ?? []).map((r) => (
        <Card key={r.id}>
          <Row>
            <Avatar name={r.name} url={r.photo_url} size={36} />
            <View style={{ flex: 1 }}>
              <T style={{ fontWeight: '800' }}>{r.name}</T>
              <T variant="small" style={{ color: C.muted }}>
                {r.category === 'joueur' ? 'Joueur' : 'Gardien'} du mois · {monthLabel(r.month)}
              </T>
            </View>
            <Pressable
              hitSlop={10}
              onPress={() =>
                confirm('Supprimer ?', `${r.name} · ${monthLabel(r.month)}`, async () => {
                  await backend.remove('monthly_awards', r.id);
                  rows.reload();
                })
              }>
              <Ionicons name="trash-outline" size={20} color={C.live} />
            </Pressable>
          </Row>
        </Card>
      ))}
    </>
  );
}
