import { Text, type StyleProp, type TextStyle } from 'react-native';

import { C } from '@/constants/theme';
import { useAdminIds, usePresidentId } from '@/lib/president';

/**
 * Nom d'un membre (et son pseudo à côté). Le président : en or avec 👑 au bout ; les admins : en argent avec 🪖 ;
 * tous les autres : couleur normale, sans emoji.
 * À utiliser partout où l'on montre qui a publié, commenté, parié…
 */
export function MemberName({
  userId,
  name,
  nick,
  style,
  nickStyle,
  numberOfLines,
  suffix,
}: {
  userId: string | null | undefined;
  name: string;
  nick?: string | null;
  style?: StyleProp<TextStyle>;
  nickStyle?: StyleProp<TextStyle>;
  numberOfLines?: number;
  /** Texte ajouté après le nom (ex. l'heure d'un commentaire), dans le style d'origine. */
  suffix?: React.ReactNode;
}) {
  const role = useMemberRole(userId);
  const color = role === 'president' ? C.gold : role === 'admin' ? C.silver : undefined;
  return (
    <Text style={[style, !!color && { color }]} numberOfLines={numberOfLines}>
      {name}
      {!!nick && nick !== name && <Text style={[nickStyle, !!color && { color, opacity: 0.8 }]}> {nick}</Text>}
      {role === 'president' ? ' 👑' : role === 'admin' ? ' 🪖' : ''}
      {suffix}
    </Text>
  );
}

/** « president », « admin » ou null (membre). */
export function useMemberRole(userId: string | null | undefined): 'president' | 'admin' | null {
  const president = usePresidentId();
  const admins = useAdminIds();
  if (!userId) return null;
  if (userId === president) return 'president';
  return admins.has(userId) ? 'admin' : null;
}

export function useIsPresident(userId: string | null | undefined) {
  const president = usePresidentId();
  return !!userId && userId === president;
}
