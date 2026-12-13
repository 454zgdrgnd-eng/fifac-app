import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { Field, ListGroup, ListRow, Loading, Screen, T } from '@/components/ui';
import { C } from '@/constants/theme';
import { toast, useAdminGuard } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { getCareers } from '@/lib/career';
import { setCardPhoto } from '@/lib/player-photo';

/** Espace président : tous les joueurs (avec ou sans compte) et la photo de leur carte. Seul le président la change. */
export default function AdminCartes() {
  const ok = useAdminGuard();
  const { data, reload } = useLoad(getCareers);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  if (!ok || !data) return <Loading />;

  const n = q.trim().toLowerCase();
  const list = data
    .filter((c) => !n || c.profile.pseudo.toLowerCase().includes(n))
    .sort((a, b) => Number(!!a.photo) - Number(!!b.photo) || a.profile.pseudo.localeCompare(b.profile.pseudo));
  const withPhoto = data.filter((c) => c.photo).length;

  const change = async (key: string) => {
    setBusy(key);
    try {
      if (await setCardPhoto(key)) reload();
    } catch (e) {
      toast('Photo', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Screen>
      <T variant="small" style={{ color: C.muted }}>
        {withPhoto} carte{withPhoto > 1 ? 's' : ''} avec photo sur {data.length} joueurs. Touche un joueur pour changer la photo de sa
        carte.
      </T>
      <Field label="" value={q} onChangeText={setQ} placeholder="Rechercher un joueur" autoCapitalize="none" />
      <ListGroup>
        {list.map((c) => (
          <ListRow
            key={c.profile.id}
            title={c.profile.pseudo}
            value={busy === c.profile.id ? 'Envoi…' : c.photo ? null : 'Pas de photo'}
            onPress={() => change(c.profile.id)}
            chevron={false}
            left={
              <View>
                <Avatar name={c.profile.pseudo} url={c.photo} size={40} gold={!!c.photo} />
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{c.rating}</Text>
                </View>
              </View>
            }
          />
        ))}
      </ListGroup>
      <T variant="small" style={{ color: C.faint }}>
        Pour voir une carte ou retirer sa photo, ouvre la fiche du joueur (Classements, Hall of Fame).
      </T>
    </Screen>
  );
}

const styles = StyleSheet.create({
  badge: {
    position: 'absolute',
    right: -6,
    bottom: -4,
    backgroundColor: C.gold,
    borderRadius: 8,
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: C.bg,
  },
  badgeText: { color: C.bg, fontSize: 10, fontWeight: '900' },
});
