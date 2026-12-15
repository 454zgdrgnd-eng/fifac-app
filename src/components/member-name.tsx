import { Text, type StyleProp, type TextStyle } from 'react-native';

import { C } from '@/constants/theme';
import { usePresidentId } from '@/lib/president';

/**
 * Nom d'un membre (et son pseudo à côté). Pour le président : nom et pseudo en or, avec une couronne.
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
  const isPresident = useIsPresident(userId);
  return (
    <Text style={[style, isPresident && { color: C.gold }]} numberOfLines={numberOfLines}>
      {name}
      {isPresident && ' 👑'}
      {!!nick && nick !== name && <Text style={[nickStyle, isPresident && { color: C.gold, opacity: 0.8 }]}> {nick}</Text>}
      {suffix}
    </Text>
  );
}

export function useIsPresident(userId: string | null | undefined) {
  const president = usePresidentId();
  return !!userId && userId === president;
}
