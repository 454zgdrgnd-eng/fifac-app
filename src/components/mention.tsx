import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps, type TextStyle, type StyleProp } from 'react-native';

import { C, R, S } from '@/constants/theme';
import { useLoad } from '@/hooks/use-load';
import { tap } from '@/lib/haptics';
import { activeMention, getMentionables, insertMention, splitMentions, suggest } from '@/lib/mentions';
import { Face } from './face';
import { MemberName } from './member-name';

/**
 * Champ de commentaire avec identification : on tape « @ » puis des lettres (« @r »),
 * l'appli propose les membres dont le prénom, le nom ou le pseudo commence par ces lettres.
 */
export function MentionInput({ value, onChangeText, ...props }: TextInputProps & { value: string; onChangeText: (t: string) => void }) {
  const { data } = useLoad(getMentionables);
  const q = activeMention(value);
  const list = q != null && data ? suggest(data, q) : [];
  return (
    <View style={{ flex: 1 }}>
      {!!list.length && (
        <View style={styles.pop}>
          {list.map((m) => (
            <Pressable
              key={m.id}
              style={styles.item}
              onPress={() => {
                tap();
                onChangeText(insertMention(value, m));
              }}>
              <Face name={m.name} id={m.id} size={28} />
              <View style={{ flex: 1 }}>
                <MemberName userId={m.id} name={m.name} style={styles.name} numberOfLines={1} />
                {m.pseudo !== m.name && (
                  <Text style={styles.nick} numberOfLines={1}>
                    {m.pseudo}
                  </Text>
                )}
              </View>
            </Pressable>
          ))}
        </View>
      )}
      <TextInput value={value} onChangeText={onChangeText} {...props} />
    </View>
  );
}

/** Texte d'un commentaire, avec les personnes identifiées en couleur (on touche pour ouvrir leur fiche). */
export function MentionText({ body, style }: { body: string; style?: StyleProp<TextStyle> }) {
  const { data } = useLoad(getMentionables);
  const parts = splitMentions(body, data ?? []);
  return (
    <Text style={[styles.body, style]}>
      {parts.map((p, i) =>
        typeof p === 'string' ? (
          p
        ) : (
          <Text key={i} style={styles.tag} onPress={() => router.push({ pathname: '/joueur/[id]', params: { id: p.id } })}>
            @{p.name}
          </Text>
        ),
      )}
    </Text>
  );
}

const styles = StyleSheet.create({
  pop: {
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: R.sm,
    backgroundColor: C.card,
    marginBottom: S.sm,
    overflow: 'hidden',
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: S.sm,
    paddingHorizontal: S.md,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  name: { color: C.text, fontWeight: '700', fontSize: 15 },
  nick: { color: C.faint, fontSize: 12 },
  body: { color: C.text, fontSize: 15, lineHeight: 21 },
  tag: { color: C.gold, fontWeight: '800' },
});
