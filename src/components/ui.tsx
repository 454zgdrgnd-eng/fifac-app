import { Backdrop } from './backdrop';
import Ionicons from '@expo/vector-icons/Ionicons';
import { createContext, useContext, useMemo, useRef, type ComponentProps, type ReactNode, type RefObject } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type HostInstance,
  type ScrollViewInstance,
  type TextInputInstance,
  type ViewInstance,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DATASET, DEMO_MODE } from '@/config';
import { lastUpdate, useOffline } from '@/lib/offline';
import { C, Fonts, R, S, tint } from '@/constants/theme';
import { bump, tap } from '@/lib/haptics';

export { tint };
export type IconName = ComponentProps<typeof Ionicons>['name'];

/** Largeur max du contenu sur les grands écrans (iPhone Duo ouvert). */
export const MAX_WIDTH = 680;

/**
 * Recherche dans une page : quand on touche le champ, la page remonte pour le mettre en haut,
 * et les résultats restent visibles au-dessus du clavier (plus besoin de baisser le clavier pour les voir).
 */
type ScreenScroll = { toTop: (node: HostInstance | null) => void };
const ScreenScrollContext = createContext<ScreenScroll | null>(null);

export function useFocusToTop<N extends HostInstance = TextInputInstance>() {
  const ctx = useContext(ScreenScrollContext);
  const ref = useRef<N | null>(null);
  const onFocus = () => ctx?.toTop(ref.current);
  return [ref, onFocus] as const;
}

/** Champ de recherche d'une page : il remonte en haut quand on le touche (les résultats restent visibles au-dessus du clavier). */
export function SearchInput(props: TextInputProps) {
  const [ref, onTop] = useFocusToTop();
  return (
    <TextInput
      placeholderTextColor={C.faint}
      autoCorrect={false}
      {...props}
      ref={ref}
      onFocus={(e) => {
        onTop();
        props.onFocus?.(e);
      }}
    />
  );
}

export function Screen({
  children,
  refreshing,
  onRefresh,
  topInset = false,
  contentStyle,
  scrollRef,
  footer,
}: {
  children: ReactNode;
  /** Barre fixe en bas de l'écran (ex. « Valider mon prono ») : toujours visible, même en faisant défiler. */
  footer?: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  topInset?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  /** Pour remonter en haut de la page (ex. formulaire de modification). */
  scrollRef?: RefObject<ScrollViewInstance | null>;
}) {
  const insets = useSafeAreaInsets();
  const ownRef = useRef<ScrollViewInstance | null>(null);
  const sv = scrollRef ?? ownRef;
  const box = useRef<ViewInstance | null>(null);
  const offset = useRef(0);
  const scroll = useMemo<ScreenScroll>(
    () => ({
      toTop: (node) => {
        if (!node) return;
        // On attend que le clavier soit sorti, puis on place le champ en haut de la page
        setTimeout(() => {
          box.current?.measureInWindow((_x, top) => {
            node.measureInWindow((_x2, y) => {
              sv.current?.scrollTo({ y: Math.max(0, offset.current + y - top - S.md), animated: true });
            });
          });
        }, 280);
      },
    }),
    [sv],
  );
  return (
    <View ref={box} style={{ flex: 1, backgroundColor: C.bg }}>
      {/* Fond animé (dessins qui tombent), fixe derrière le contenu qui défile */}
      <Backdrop />
      <ScrollView
        ref={sv}
        onScroll={(e) => {
          offset.current = e.nativeEvent.contentOffset.y;
        }}
        scrollEventThrottle={32}
        style={{ flex: 1, backgroundColor: 'transparent' }}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[
          {
            padding: S.lg,
            paddingTop: topInset ? insets.top + S.md : S.lg,
            paddingBottom: 48,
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
        // Le clavier ne cache plus le champ en cours : la page remonte, et on le baisse en glissant vers le bas
        automaticallyAdjustKeyboardInsets
        keyboardDismissMode="interactive"
        refreshControl={
          onRefresh ? (
            <RefreshControl
              refreshing={!!refreshing}
              onRefresh={() => {
                bump();
                onRefresh();
              }}
              tintColor={C.gold}
            />
          ) : undefined
        }>
        <OfflineBanner />
        <ScreenScrollContext.Provider value={scroll}>{children}</ScreenScrollContext.Provider>
      </ScrollView>
      {!!footer && (
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, S.md) }]}>
          <View style={{ width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', gap: S.sm }}>{footer}</View>
        </View>
      )}
    </View>
  );
}

export function T({
  children,
  style,
  variant = 'body',
  numberOfLines,
  onPress,
}: {
  children: ReactNode;
  style?: StyleProp<TextStyle>;
  variant?: 'h1' | 'h2' | 'h3' | 'body' | 'small' | 'label' | 'serif';
  numberOfLines?: number;
  onPress?: () => void;
}) {
  return (
    <Text numberOfLines={numberOfLines} onPress={onPress} suppressHighlighting style={[styles.t, styles[variant], style]}>
      {children}
    </Text>
  );
}

export function Card({
  children,
  style,
  onPress,
  gold,
  link,
  chevron,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  gold?: boolean;
  /** Cadre cliquable : texte du lien affiché en bas à droite (« Voir le five »), toujours avec la flèche ›. */
  link?: string;
  /** Petit cadre cliquable dans une liste : flèche › à droite (au lieu du lien en bas). */
  chevron?: boolean;
}) {
  const s = [styles.card, gold && styles.cardGold, style];
  if (!onPress) return <View style={s}>{children}</View>;
  if (chevron) {
    const { gap = S.sm, alignItems } = StyleSheet.flatten(style) ?? {};
    return (
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          tap();
          onPress();
        }}
        style={({ pressed }) => [
          s,
          { flexDirection: 'row', alignItems: 'center', gap: S.md },
          pressed && { opacity: 0.8, transform: [{ scale: 0.985 }] },
        ]}>
        <View style={{ flex: 1, gap, alignItems }}>{children}</View>
        <Ionicons name="chevron-forward" size={18} color={C.faint} />
      </Pressable>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [s, pressed && { opacity: 0.8, transform: [{ scale: 0.985 }] }]}>
      {children}
      {!!link && <CardLink label={link} />}
    </Pressable>
  );
}

/** « Voir le five › » : la même marque partout sur ce qui s'ouvre. */
export function CardLink({ label }: { label: string }) {
  return (
    <View style={styles.cardLink}>
      <Text style={styles.cardLinkText}>{label}</Text>
      <View style={styles.cardLinkArrow}>
        <Ionicons name="chevron-forward" size={13} color={C.bg} />
      </View>
    </View>
  );
}

/**
 * Titre d'un grand bloc de l'accueil (« Tes prochains rendez-vous », « Le Journal »…) :
 * bien plus visible qu'un titre de rubrique, pour qu'on sente qu'on change de partie.
 */
export function BlockTitle({
  icon,
  title,
  sub,
  action,
  onAction,
}: {
  icon: IconName;
  title: string;
  sub?: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.block}>
      <View style={styles.blockLine} />
      <Row style={{ gap: S.md }}>
        <View style={styles.blockIcon}>
          <Ionicons name={icon} size={16} color={C.gold} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.blockTitle}>{title}</Text>
          {!!sub && <Text style={styles.blockSub}>{sub}</Text>}
        </View>
        {!!action && <SeeAll label={action} onPress={onAction} />}
      </Row>
    </View>
  );
}

/** « Tout voir › » : lien de rubrique, toujours doré avec sa flèche. */
function SeeAll({ label, onPress }: { label: string; onPress?: () => void }) {
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => {
        tap();
        onPress?.();
      }}
      hitSlop={10}
      style={({ pressed }) => [styles.seeAll, pressed && { opacity: 0.6 }]}>
      <Text style={styles.seeAllText}>{label}</Text>
      <Ionicons name="chevron-forward" size={14} color={C.gold} />
    </Pressable>
  );
}

/** Étiquette du type d'événement : « Compétition » en or, « Five » en vert. */
export function KindChip({ kind }: { kind: 'competition' | 'five' }) {
  const five = kind === 'five';
  const color = five ? C.five : C.gold;
  return (
    <View style={[styles.kind, { backgroundColor: tint(color) }]}>
      <Ionicons name={five ? 'football' : 'trophy'} size={12} color={color} />
      <Text style={[styles.kindText, { color }]}>{five ? 'FIVE' : 'COMPÉTITION'}</Text>
    </View>
  );
}

export function SectionTitle({ children, action, onAction }: { children: ReactNode; action?: string; onAction?: () => void }) {
  return (
    <View style={styles.sectionRow}>
      <T variant="label">{children}</T>
      {action && <SeeAll label={action} onPress={onAction} />}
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
  variant?: 'gold' | 'five' | 'ghost' | 'danger';
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const fg = variant === 'gold' || variant === 'five' ? C.bg : variant === 'danger' ? C.live : C.text;
  return (
    <Pressable
      onPress={() => {
        tap();
        onPress();
      }}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.btn,
        variant === 'gold' && { backgroundColor: C.gold },
        variant === 'five' && { backgroundColor: C.five },
        variant !== 'gold' && variant !== 'five' && { backgroundColor: C.cardAlt, borderWidth: 1, borderColor: C.border },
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

/**
 * Étiquette d'information (jamais cliquable) : fond teinté, sans contour, coins peu arrondis.
 * À ne pas confondre avec les boutons (pleins ou encadrés) et les filtres (arrondis avec contour).
 */
export function Pill({ label, color = C.gold, dot }: { label: string; color?: string; dot?: boolean }) {
  return (
    <View style={[styles.pill, { backgroundColor: tint(color) }]}>
      {dot && <View style={[styles.dot, { backgroundColor: color }]} />}
      <Text style={[styles.pillText, { color }]}>{label}</Text>
    </View>
  );
}

export function Chips<V extends string>({
  options,
  value,
  onChange,
  wrap,
}: {
  options: { value: V; label: string }[];
  value: V | null;
  onChange: (v: V) => void;
  /** Sur plusieurs lignes au lieu d'une ligne qui défile (pour voir tous les choix d'un coup). */
  wrap?: boolean;
}) {
  const items = options.map((o) => {
    const on = o.value === value;
    return (
      <Pressable
        key={o.value}
        onPress={() => {
          tap();
          onChange(o.value);
        }}
        style={[styles.chip, on && { backgroundColor: C.gold, borderColor: C.gold }]}>
        <Text style={[styles.chipText, on && { color: C.bg }]}>{o.label}</Text>
      </Pressable>
    );
  });
  if (wrap) return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: S.sm }}>{items}</View>;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ flexGrow: 0 }}
      contentContainerStyle={{ gap: S.sm, alignItems: 'center' }}>
      {items}
    </ScrollView>
  );
}

/**
 * Fenêtre qui monte du bas (choisir un joueur…). Elle reste au-dessus du clavier :
 * le champ de recherche en haut, la liste juste en dessous, toujours visible.
 */
export function Sheet({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose}>
          <View style={{ flex: 1, backgroundColor: '#000000A0' }} />
        </Pressable>
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, S.lg), marginTop: insets.top + S.xl }]}>{children}</View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** La liste d'une Sheet : elle prend la place qui reste et défile ; un toucher choisit tout de suite, même clavier ouvert. */
export function SheetList({ children }: { children: ReactNode }) {
  return (
    <ScrollView style={{ flexShrink: 1 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
      {children}
    </ScrollView>
  );
}

export function Field({
  label,
  toTop,
  ...props
}: TextInputProps & { label: string; /** Champ de recherche : remonte en haut au toucher. */ toTop?: boolean }) {
  const [focusRef, onFocusTop] = useFocusToTop();
  return (
    <View style={{ gap: 6 }}>
      {!!label && (
        <T variant="small" style={{ color: C.muted }}>
          {label}
        </T>
      )}
      <TextInput
        placeholderTextColor={C.faint}
        {...props}
        ref={toTop ? focusRef : undefined}
        onFocus={(e) => {
          if (toTop) onFocusTop();
          props.onFocus?.(e);
        }}
        style={[styles.input, props.multiline && { minHeight: 110, textAlignVertical: 'top' }, props.style]}
      />
    </View>
  );
}

/** Champ de date et heure à la française (heure d'abord), avec l'aperçu en toutes lettres en dessous. */
export function DateField({
  label = 'Heure et date',
  value,
  onChangeText,
  preview,
}: {
  label?: string;
  value: string;
  onChangeText: (v: string) => void;
  preview: string;
}) {
  return (
    <View style={{ gap: 4 }}>
      <Field
        label={`${label} (HH:MM JJ/MM/AAAA)`}
        value={value}
        onChangeText={onChangeText}
        placeholder="21:00 17/12/2026"
        keyboardType="numbers-and-punctuation"
      />
      {!!preview && (
        <T variant="small" style={{ color: preview.startsWith('Format') ? C.live : C.gold }}>
          {preview}
        </T>
      )}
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
  // Seulement pour les données fictives : avec les vraies données, rien à signaler.
  if (!DEMO_MODE || DATASET !== 'demo') return null;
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

/** Liste groupée façon Réglages iPhone. */
export function ListGroup({ children, title, footer }: { children: ReactNode; title?: string; footer?: string }) {
  const items = (Array.isArray(children) ? children : [children]).flat().filter(Boolean);
  return (
    <View style={{ gap: 6 }}>
      {!!title && <Text style={styles.groupTitle}>{title}</Text>}
      <View style={styles.group}>
        {items.map((child, i) => (
          <View key={i}>
            {i > 0 && <View style={styles.sep} />}
            {child}
          </View>
        ))}
      </View>
      {!!footer && <Text style={styles.groupFooter}>{footer}</Text>}
    </View>
  );
}

export function ListRow({
  icon,
  iconBg = C.goldSoft,
  iconColor = C.gold,
  title,
  subtitle,
  value,
  onPress,
  left,
  danger,
  chevron = true,
  color,
}: {
  icon?: IconName;
  iconBg?: string;
  iconColor?: string;
  title: string;
  /** Deuxième ligne, plus petite, sous le titre. */
  subtitle?: string | null;
  value?: string | null;
  onPress?: () => void;
  left?: ReactNode;
  danger?: boolean;
  chevron?: boolean;
  /** Couleur du titre et de la valeur (ex. or pour le Président). */
  color?: string;
}) {
  return (
    <Pressable
      disabled={!onPress}
      onPress={() => {
        tap();
        onPress?.();
      }}
      style={({ pressed }) => [styles.listRow, pressed && { backgroundColor: C.cardAlt }]}>
      {left ??
        (icon && (
          <View style={[styles.listIcon, { backgroundColor: iconBg }]}>
            <Ionicons name={icon} size={17} color={iconColor} />
          </View>
        ))}
      {subtitle ? (
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[styles.listTitle, { flex: 0 }, danger && { color: C.live }]} numberOfLines={1}>
            {title}
          </Text>
          <Text style={{ color: C.muted, fontSize: 13 }} numberOfLines={1}>
            {subtitle}
          </Text>
        </View>
      ) : (
        <Text style={[styles.listTitle, danger && { color: C.live }, !!color && { color }]} numberOfLines={1}>
          {title}
        </Text>
      )}
      {!!value && (
        <Text style={[styles.listValue, !!color && { color, opacity: 0.8 }]} numberOfLines={1}>
          {value}
        </Text>
      )}
      {onPress && chevron && <Ionicons name="chevron-forward" size={16} color={C.faint} />}
    </Pressable>
  );
}

/** Sélecteur à onglets façon iPhone (2 à 4 choix). */
export function Segmented<V extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: V; label: string }[];
  value: V;
  onChange: (v: V) => void;
}) {
  return (
    <View style={styles.seg}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => {
              if (!on) tap();
              onChange(o.value);
            }}
            style={[styles.segItem, on && styles.segOn]}>
            <Text style={[styles.segText, on && { color: C.bg }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Cartes à faire glisser sur le côté. */
export function Carousel({ children, itemWidth }: { children: ReactNode; itemWidth: number }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      snapToInterval={itemWidth + S.md}
      decelerationRate="fast"
      style={{ marginHorizontal: -S.lg, flexGrow: 0 }}
      contentContainerStyle={{ paddingHorizontal: S.lg, gap: S.md }}>
      {children}
    </ScrollView>
  );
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
  sheet: {
    backgroundColor: C.card,
    padding: S.lg,
    gap: S.md,
    borderTopLeftRadius: R.lg,
    borderTopRightRadius: R.lg,
    flexShrink: 1,
    width: '100%',
    maxWidth: MAX_WIDTH,
    alignSelf: 'center',
  },
  kind: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  kindText: { fontSize: 11, fontWeight: '900', letterSpacing: 1.5 },
  t: { color: C.text, fontSize: 15 },
  h1: { fontSize: 30, fontWeight: '800', letterSpacing: -0.5 },
  h2: { fontSize: 19, fontWeight: '800', letterSpacing: -0.2 },
  h3: { fontSize: 17, fontWeight: '700' },
  body: { fontSize: 15, lineHeight: 21 },
  small: { fontSize: 13, lineHeight: 18 },
  label: { fontSize: 12, fontWeight: '700', letterSpacing: 1.2, textTransform: 'uppercase', color: C.muted },
  serif: { fontFamily: Fonts.serif, fontSize: 17, lineHeight: 27 },
  card: { backgroundColor: C.glass, borderRadius: R.md, padding: S.lg, borderWidth: 1, borderColor: C.border, gap: S.sm },
  cardGold: { borderColor: C.gold, backgroundColor: C.goldCard },
  footer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: C.border,
    backgroundColor: C.bg,
    paddingHorizontal: S.lg,
    paddingTop: S.md,
  },
  cardLink: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-end', gap: 6, marginTop: 2 },
  cardLinkText: { color: C.gold, fontSize: 14, fontWeight: '800' },
  cardLinkArrow: { width: 20, height: 20, borderRadius: 10, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center' },
  block: { marginTop: S.lg, gap: S.md },
  blockLine: { height: 1, backgroundColor: C.border },
  blockIcon: { width: 32, height: 32, borderRadius: 9, backgroundColor: C.goldSoft, alignItems: 'center', justifyContent: 'center' },
  blockTitle: { color: C.text, fontSize: 18, fontWeight: '900', letterSpacing: -0.2 },
  blockSub: { color: C.muted, fontSize: 13, marginTop: 1 },
  seeAll: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  seeAllText: { color: C.gold, fontSize: 13, fontWeight: '800' },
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
    borderRadius: 6,
    paddingHorizontal: 8,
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
  seg: { flexDirection: 'row', backgroundColor: C.card, borderRadius: 10, padding: 3, borderWidth: 1, borderColor: C.border },
  segItem: { flex: 1, paddingVertical: 8, borderRadius: 8, alignItems: 'center' },
  segOn: { backgroundColor: C.gold },
  segText: { color: C.text, fontSize: 14, fontWeight: '700' },
  group: { backgroundColor: C.glass, borderRadius: R.md, borderWidth: 1, borderColor: C.border, overflow: 'hidden' },
  groupTitle: { color: C.muted, fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1.2 },
  groupFooter: { color: C.faint, fontSize: 12, marginHorizontal: S.md },
  sep: { height: StyleSheet.hairlineWidth, backgroundColor: C.border, marginLeft: 56 },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingHorizontal: S.md, minHeight: 52, paddingVertical: 8 },
  listIcon: { width: 30, height: 30, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  listTitle: { flex: 1, color: C.text, fontSize: 16, fontWeight: '500' },
  listValue: { color: C.muted, fontSize: 15, maxWidth: '45%' },
});

/** Bandeau discret quand il n'y a pas de réseau : on voit la dernière version, mise à jour dès que ça revient. */
export function OfflineBanner() {
  const { offline } = useOffline();
  const at = lastUpdate();
  if (!offline) return null;
  // Heure des infos affichées (la dernière fois que le réseau a répondu)
  const when = at
    ? ` · infos de ${new Date(at).toLocaleString('fr-FR', { weekday: 'short', hour: '2-digit', minute: '2-digit' }).replace(':', 'h')}`
    : '';
  return (
    <View style={offlineStyles.banner}>
      <Ionicons name="cloud-offline-outline" size={15} color={C.muted} />
      <Text style={offlineStyles.text} numberOfLines={1}>
        Pas de réseau{when}
      </Text>
    </View>
  );
}

const offlineStyles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'center',
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 99,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  text: { color: C.muted, fontSize: 12, fontWeight: '600' },
});
