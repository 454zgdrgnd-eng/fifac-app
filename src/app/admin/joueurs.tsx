import { useState } from 'react';
import { View } from 'react-native';

import { Button, Card, Field, Loading, Row, Screen, T } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { toast, useAdminGuard } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { backend } from '@/lib/backend';
import { getCareers } from '@/lib/career';
import type { Identity, Legacy } from '@/lib/types';

/** Liste des comptes joueurs (vrais noms) + palmarès d'avant l'appli. */
export default function AdminJoueurs() {
  const ok = useAdminGuard();
  const { data, reload, refresh, refreshing } = useLoad(async () => {
    const [careers, ids, legacy] = await Promise.all([
      getCareers(),
      backend.list<Identity>('profile_identities'),
      backend.list<Legacy>('profile_legacy'),
    ]);
    return { careers, ids, legacy };
  });
  const [open, setOpen] = useState<string | null>(null);
  const [titles, setTitles] = useState('0');
  const [awards, setAwards] = useState('0');
  const [q, setQ] = useState('');

  if (!ok || !data) return <Loading />;

  const n = q.trim().toLowerCase();
  const rows = data.careers
    .map((c) => ({ c, id: data.ids.find((i) => i.id === c.profile.id), past: data.legacy.find((l) => l.id === c.profile.id) }))
    .filter(({ c, id }) => !n || c.profile.pseudo.toLowerCase().includes(n) || `${id?.first_name} ${id?.last_name}`.toLowerCase().includes(n))
    .sort((a, b) => a.c.profile.pseudo.localeCompare(b.c.profile.pseudo));

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <T variant="small" style={{ color: C.muted }}>
        {data.careers.length} comptes. Touche un joueur pour saisir son palmarès d&apos;avant l&apos;appli (titres et récompenses déjà gagnés).
      </T>
      <Field label="Rechercher" value={q} onChangeText={setQ} placeholder="Pseudo ou nom" autoCapitalize="none" />
      {rows.map(({ c, id, past }) => (
        <Card
          key={c.profile.id}
          onPress={() => {
            setOpen(open === c.profile.id ? null : c.profile.id);
            setTitles(String(past?.titles ?? 0));
            setAwards(String(past?.awards ?? 0));
          }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}>
              <T variant="h3">{c.profile.pseudo}</T>
              <T variant="small" style={{ color: C.muted }}>
                {id ? `${id.first_name} ${id.last_name}` : '—'} · {c.profile.position ?? 'poste ?'}
              </T>
            </View>
            <T style={{ color: C.gold, fontWeight: '800' }}>{c.rating}</T>
          </Row>
          {open === c.profile.id && (
            <View style={{ gap: S.md, marginTop: S.sm }}>
              <Row>
                <View style={{ flex: 1 }}>
                  <Field label="Titres avant l'appli" value={titles} onChangeText={setTitles} keyboardType="number-pad" />
                </View>
                <View style={{ flex: 1 }}>
                  <Field label="Récompenses avant" value={awards} onChangeText={setAwards} keyboardType="number-pad" />
                </View>
              </Row>
              <Button
                title="Enregistrer le palmarès"
                onPress={async () => {
                  try {
                    await backend.upsert('profile_legacy', {
                      id: c.profile.id,
                      titles: Math.max(0, parseInt(titles, 10) || 0),
                      awards: Math.max(0, parseInt(awards, 10) || 0),
                    });
                    setOpen(null);
                    reload();
                  } catch (e) {
                    toast('Erreur', String(e));
                  }
                }}
              />
            </View>
          )}
        </Card>
      ))}
    </Screen>
  );
}
