import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { useFocusToTop } from '@/components/ui';
import { C, R, S } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { backend } from '@/lib/backend';
import { getArchived } from '@/lib/archive';
import { getCareersCached, nickOf, playersOnly } from '@/lib/career';
import type { Identity, Profile } from '@/lib/types';

export interface PickedProfile {
  id: string;
  pseudo: string;
  realName: string;
}

async function loadProfiles(): Promise<PickedProfile[]> {
  const [profiles, ids] = await Promise.all([
    backend.list<Profile>('profiles', { order: { column: 'pseudo' } }),
    backend.list<Identity>('profile_identities'),
  ]);
  return profiles.map((p) => {
    const i = ids.find((x) => x.id === p.id);
    return { id: p.id, pseudo: p.pseudo, realName: i ? `${i.first_name} ${i.last_name}` : '' };
  });
}

/** Recherche d'un compte joueur (par pseudo ou vrai nom) — réservé aux admins. */
export function ProfilePicker({
  value,
  onChange,
  placeholder = 'Lier à un compte (pseudo ou nom)…',
}: {
  value: string | null | undefined;
  onChange: (p: PickedProfile | null) => void;
  placeholder?: string;
}) {
  const { data } = useLoad(loadProfiles);
  const [q, setQ] = useState('');
  const [searchRef, onSearchFocus] = useFocusToTop();
  const current = data?.find((p) => p.id === value);

  if (current) {
    return (
      <View style={styles.linked}>
        <Ionicons name="link" size={14} color={C.gold} />
        <Text style={styles.linkedText} numberOfLines={1}>
          {current.realName || current.pseudo}
          {!!current.realName && <Text style={{ color: C.muted }}> · {current.pseudo}</Text>}
        </Text>
        <Pressable hitSlop={10} onPress={() => onChange(null)}>
          <Ionicons name="close" size={16} color={C.muted} />
        </Pressable>
      </View>
    );
  }

  const n = q.trim().toLowerCase();
  const matches = n
    ? (data ?? []).filter((p) => p.pseudo.toLowerCase().includes(n) || p.realName.toLowerCase().includes(n)).slice(0, 4)
    : [];

  return (
    <View style={{ gap: 6 }}>
      <TextInput
        ref={searchRef}
        onFocus={onSearchFocus}
        value={q}
        onChangeText={setQ}
        placeholder={placeholder}
        placeholderTextColor={C.faint}
        style={styles.search}
        autoCapitalize="none"
      />
      {matches.map((p) => (
        <Pressable
          key={p.id}
          onPress={() => {
            onChange(p);
            setQ('');
          }}
          style={styles.option}>
          <Text style={styles.optionText}>
            {p.realName || p.pseudo}
            {!!p.realName && <Text style={{ color: C.muted }}> · {p.pseudo}</Text>}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  search: {
    backgroundColor: C.cardAlt,
    borderRadius: R.sm,
    borderWidth: 1,
    borderColor: C.border,
    color: C.text,
    paddingHorizontal: S.md,
    paddingVertical: 8,
    fontSize: 14,
  },
  option: { paddingVertical: 8, paddingHorizontal: S.md, borderRadius: R.sm, backgroundColor: C.goldSoft },
  optionText: { color: C.text, fontSize: 14, fontWeight: '600' },
  linked: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: C.goldSoft,
    borderRadius: R.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
    maxWidth: '100%',
  },
  linkedText: { color: C.gold, fontSize: 13, fontWeight: '700', flexShrink: 1 },
});

/**
 * Champ « nom du joueur » qui propose les comptes correspondants pendant la saisie.
 * Choisir une suggestion lie le joueur à son compte (stats + Hall of Fame).
 */
export function PlayerNameInput({
  label,
  name,
  profileId,
  onChange,
}: {
  label: string;
  name: string;
  profileId: string | null | undefined;
  onChange: (name: string, profileId: string | null) => void;
}) {
  // Tous les joueurs (comptes et historique), toujours sous leur prénom et nom, le pseudo à côté
  const { data } = useLoad(() => getCareersCached().then(playersOnly)); // pas les supporters
  const archived = useLoad(() => getArchived());
  const [searchRef, onSearchFocus] = useFocusToTop();
  const n = name.trim().toLowerCase();
  // Les joueurs archivés ne sont plus proposés (on peut toujours taper leur nom : ils sortent alors des archives)
  // Nom déjà choisi (joueur de l'historique sans compte) : plus de suggestion, et on le dit
  const exact = !profileId ? (data ?? []).find((c) => c.cardName.toLowerCase() === n) : undefined;
  const suggestions =
    !profileId && !exact && n.length >= 2
      ? (data ?? [])
          .filter((c) => !archived.data?.has(c.profile.id))
          .filter((c) => `${c.cardName} ${c.profile.pseudo} ${c.realName ?? ''}`.toLowerCase().includes(n))
          .slice(0, 4)
      : [];
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ color: C.muted, fontSize: 13 }}>
        {label}
        {profileId ? <Text style={{ color: C.gold }}> · compte lié</Text> : null}
        {exact ? <Text style={{ color: C.muted }}> · joueur de l&apos;historique (pas encore de compte)</Text> : null}
      </Text>
      <View>
        <TextInput
          ref={searchRef}
          onFocus={onSearchFocus}
          value={name}
          onChangeText={(v) => onChange(v, null)}
          placeholder="Prénom et nom"
          placeholderTextColor={C.faint}
          style={[styles.search, { fontSize: 16, paddingVertical: 12, paddingRight: 36 }, !!profileId && { borderColor: C.gold }]}
        />
        {!!profileId && <Ionicons name="link" size={18} color={C.gold} style={{ position: 'absolute', right: 12, top: 14 }} />}
      </View>
      {suggestions.map((c) => (
        <Pressable key={c.profile.id} onPress={() => onChange(c.cardName, c.hasAccount ? c.profile.id : null)} style={styles.option}>
          <Text style={styles.optionText}>
            {c.cardName}
            {!!nickOf(c) && <Text style={{ color: C.muted }}> · {nickOf(c)}</Text>}
            {!c.hasAccount && <Text style={{ color: C.faint }}> · sans compte</Text>}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}
