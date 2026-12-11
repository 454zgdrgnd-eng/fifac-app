import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { C, R, S } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { backend } from '@/lib/backend';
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
}: {
  value: string | null | undefined;
  onChange: (p: PickedProfile | null) => void;
}) {
  const { data } = useLoad(loadProfiles);
  const [q, setQ] = useState('');
  const current = data?.find((p) => p.id === value);

  if (current) {
    return (
      <View style={styles.linked}>
        <Ionicons name="link" size={14} color={C.gold} />
        <Text style={styles.linkedText} numberOfLines={1}>
          {current.pseudo} · {current.realName}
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
        value={q}
        onChangeText={setQ}
        placeholder="Lier à un compte (pseudo ou nom)…"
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
            {p.pseudo} <Text style={{ color: C.muted }}>· {p.realName}</Text>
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
  const { data } = useLoad(loadProfiles);
  const n = name.trim().toLowerCase();
  const suggestions =
    !profileId && n.length >= 2
      ? (data ?? []).filter((p) => p.pseudo.toLowerCase().includes(n) || p.realName.toLowerCase().includes(n)).slice(0, 3)
      : [];
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ color: C.muted, fontSize: 13 }}>
        {label}
        {profileId ? <Text style={{ color: C.gold }}>  · compte lié</Text> : null}
      </Text>
      <View>
        <TextInput
          value={name}
          onChangeText={(v) => onChange(v, null)}
          placeholder="Pseudo ou nom"
          placeholderTextColor={C.faint}
          style={[styles.search, { fontSize: 16, paddingVertical: 12, paddingRight: 36 }, !!profileId && { borderColor: C.gold }]}
        />
        {!!profileId && (
          <Ionicons name="link" size={18} color={C.gold} style={{ position: 'absolute', right: 12, top: 14 }} />
        )}
      </View>
      {suggestions.map((p) => (
        <Pressable key={p.id} onPress={() => onChange(p.pseudo, p.id)} style={styles.option}>
          <Text style={styles.optionText}>
            {p.pseudo} <Text style={{ color: C.muted }}>· {p.realName}</Text>
          </Text>
        </Pressable>
      ))}
    </View>
  );
}
