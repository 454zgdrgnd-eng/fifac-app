import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps, ReactNode } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DATASET, DEMO_MODE } from '@/config';
import { C, Fonts, R, S } from '@/constants/theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];

/** Largeur max du contenu sur les grands écrans (iPhone Duo ouvert). */
export const MAX_WIDTH = 680;

export function Screen({
  children,
  refreshing,
  onRefresh,
  topInset = false,
  contentStyle,
}: {
  children: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  topInset?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
}) {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: C.bg }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={[
        {
          padding: S.lg,
          paddingTop: topInset ? insets.top + S.md : S.lg,
          paddingBottom: 120,
          paddingLeft: Math.max(S.lg, insets.left),
          paddingRight: Math.max(S.lg, insets.right),
          gap: S.lg,
          // Grands écrans (iPhone Duo ouvert) : le contenu reste lisible, centré
          width: '100%',
          maxWidth: MAX_WIDTH,
          alignSelf: 'center',
        },
        contentStyle,
      ]}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={C.gold} /> : undefined
      }>
      {children}
    </ScrollView>
  );
}

export function T({
  children,
  style,
  variant = 'body',
  numberOfLines,
}: {
  children: ReactNode;
  style?: StyleProp<TextStyle>;
  variant?: 'h1' | 'h2' | 'h3' | 'body' | 'small' | 'label' | 'serif';
  numberOfLines?: number;
}) {
  return (
    <Text numberOfLines={numberOfLines} style={[styles.t, styles[variant], style]}>
      {children}
    </Text>
  );
}

export function Card({
  children,
  style,
  onPress,
  gold,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  gold?: boolean;
}) {
  const s = [styles.card, gold && styles.cardGold, style];
  if (!onPress) return <View style={s}>{children}</View>;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s, pressed && { opacity: 0.75 }]}>
      {children}
    </Pressable>
  );
}

export function SectionTitle({ children, action, onAction }: { children: ReactNode; action?: string; onAction?: () => void }) {
  return (
    <View style={styles.sectionRow}>
      <T variant="label">{children}</T>
      {action && (
        <Pressable onPress={onAction} hitSlop={10}>
          <T variant="small" style={{ color: C.gold }}>
            {action}
          </T>
        </Pressable>
      )}
    </View>
  );
}

export function Button({
  title,
  onPress,
  icon,
  variant = 'gold',
  disabled,
  loading,
  style,
}: {
  title: string;
  onPress: () => void;
  icon?: IconName;
  variant?: 'gold' | 'ghost' | 'danger';
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const fg = variant === 'gold' ? C.bg : variant === 'danger' ? C.live : C.text;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.btn,
        variant === 'gold' && { backgroundColor: C.gold },
        variant !== 'gold' && { backgroundColor: C.cardAlt, borderWidth: 1, borderColor: C.border },
        (pressed || disabled) && { opacity: 0.6 },
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon && <Ionicons name={icon} size={18} color={fg} />}
          <Text style={[styles.btnText, { color: fg }]}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

export function Pill({ label, color = C.gold, dot }: { label: string; color?: string; dot?: boolean }) {
  return (
    <View style={[styles.pill, { borderColor: color }]}>
      {dot && <View style={[styles.dot, { backgroundColor: color }]} />}
      <Text style={[styles.pillText, { color }]}>{label}</Text>
    </View>
  );
}

export function Chips<V extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: V; label: string }[];
  value: V | null;
  onChange: (v: V) => void;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ flexGrow: 0 }}
      contentContainerStyle={{ gap: S.sm, alignItems: 'center' }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            style={[styles.chip, on && { backgroundColor: C.gold, borderColor: C.gold }]}>
            <Text style={[styles.chipText, on && { color: C.bg }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={{ gap: 6 }}>
      {!!label && (
        <T variant="small" style={{ color: C.muted }}>
          {label}
        </T>
      )}
      <TextInput placeholderTextColor={C.faint} {...props} style={[styles.input, props.multiline && { minHeight: 110, textAlignVertical: 'top' }, props.style]} />
    </View>
  );
}

export function Loading() {
  return (
    <View style={styles.center}>
      <ActivityIndicator color={C.gold} size="large" />
    </View>
  );
}

export function Empty({ icon = 'football-outline', title, text }: { icon?: IconName; title: string; text?: string }) {
  return (
    <View style={[styles.center, { paddingVertical: S.xxl, gap: S.sm }]}>
      <Ionicons name={icon} size={36} color={C.faint} />
      <T variant="h3" style={{ textAlign: 'center' }}>
        {title}
      </T>
      {text && (
        <T variant="small" style={{ color: C.muted, textAlign: 'center' }}>
          {text}
        </T>
      )}
    </View>
  );
}

export function ErrorBox({ message }: { message: string }) {
  return (
    <Card style={{ borderColor: C.live }}>
      <T style={{ color: C.live }}>{message}</T>
    </Card>
  );
}

export function DemoBanner() {
  if (!DEMO_MODE) return null;
  return (
    <View style={styles.demo}>
      <Ionicons name="flask-outline" size={14} color={C.gold} />
      <Text style={styles.demoText}>{DATASET === 'demo' ? 'Mode démo — données fictives' : 'Aperçu hors ligne'}</Text>
    </View>
  );
}

export function Row({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: S.sm }, style]}>{children}</View>;
}

export function TeamDot({ color, size = 10 }: { color?: string | null; size?: number }) {
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color ?? C.muted }} />;
}

/** Logo FIFAC (wordmark crème et or). */
export function Logo({ width = 220 }: { width?: number }) {
  return (
    <Image
      source={require('@/assets/images/logo.png')}
      style={{ width, height: (width * 132) / 490 }}
      resizeMode="contain"
      accessibilityLabel="FIFAC"
    />
  );
}

const styles = StyleSheet.create({
  t: { color: C.text, fontSize: 15 },
  h1: { fontSize: 30, fontWeight: '800', letterSpacing: -0.5 },
  h2: { fontSize: 22, fontWeight: '800', letterSpacing: -0.3 },
  h3: { fontSize: 17, fontWeight: '700' },
  body: { fontSize: 15, lineHeight: 21 },
  small: { fontSize: 13, lineHeight: 18 },
  label: { fontSize: 12, fontWeight: '700', letterSpacing: 1.2, textTransform: 'uppercase', color: C.muted },
  serif: { fontFamily: Fonts.serif, fontSize: 17, lineHeight: 27 },
  card: { backgroundColor: C.card, borderRadius: R.md, padding: S.lg, borderWidth: 1, borderColor: C.border, gap: S.sm },
  cardGold: { borderColor: C.gold, backgroundColor: '#1E1910' },
  sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: -S.sm },
  btn: {
    height: 50,
    borderRadius: R.md,
    paddingHorizontal: S.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: S.sm,
  },
  btnText: { fontSize: 16, fontWeight: '700' },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: R.pill,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  pillText: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: R.pill, borderWidth: 1, borderColor: C.border, backgroundColor: C.card },
  chipText: { color: C.text, fontWeight: '600', fontSize: 14 },
  input: {
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: R.sm,
    color: C.text,
    paddingHorizontal: S.md,
    paddingVertical: 12,
    fontSize: 16,
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bg, padding: S.xl },
  demo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'center',
    backgroundColor: C.goldSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: R.pill,
  },
  demoText: { color: C.gold, fontSize: 12, fontWeight: '600' },
});
