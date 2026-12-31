import { useEffect, useState } from 'react';
import { ActionSheetIOS, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { C, R, S } from '@/constants/theme';

export type MenuOption = { label: string; run: () => void; destructive?: boolean };
type Menu = { title?: string; message?: string; opts: MenuOption[] };

/**
 * Menu qui s'ouvre en bas de l'écran (Android et web).
 * Sur Android, une fenêtre d'alerte n'affiche que 3 boutons : avec ce menu, aucune option ne disparaît.
 * Sur iPhone, on garde le menu natif d'Apple.
 */
let listener: ((m: Menu | null) => void) | null = null;

export function openMenuSheet(m: Menu) {
  if (listener) listener(m);
}

/** Menu d'actions : feuille native sur iPhone, menu en bas de l'écran sur Android et web. */
export function showMenu(title: string, opts: MenuOption[]) {
  if (!opts.length) return;
  if (Platform.OS === 'ios') {
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title,
        options: [...opts.map((o) => o.label), 'Annuler'],
        cancelButtonIndex: opts.length,
        destructiveButtonIndex: opts.findIndex((o) => o.destructive),
      },
      (i) => opts[i]?.run(),
    );
    return;
  }
  openMenuSheet({ title, opts });
}

export function MenuSheetHost() {
  const [menu, setMenu] = useState<Menu | null>(null);
  const insets = useSafeAreaInsets();
  useEffect(() => {
    listener = setMenu;
    return () => {
      if (listener === setMenu) listener = null;
    };
  }, []);
  const close = () => setMenu(null);
  const pick = (o: MenuOption) => {
    setMenu(null);
    // On laisse le menu se fermer avant de lancer l'action (qui peut ouvrir une confirmation)
    setTimeout(o.run, 250);
  };
  return (
    <Modal visible={!!menu} transparent animationType="fade" onRequestClose={close} statusBarTranslucent navigationBarTranslucent>
      <Pressable style={styles.backdrop} onPress={close} accessibilityLabel="Fermer le menu">
        <Pressable style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, S.md) + S.sm }]} onPress={() => {}}>
          {menu?.title || menu?.message ? (
            <View style={styles.head}>
              {menu.title ? (
                <Text style={styles.title} numberOfLines={2}>
                  {menu.title}
                </Text>
              ) : null}
              {menu.message ? <Text style={styles.message}>{menu.message}</Text> : null}
            </View>
          ) : null}
          {menu?.opts.map((o, i) => (
            <Pressable
              key={`${i}-${o.label}`}
              onPress={() => pick(o)}
              accessibilityRole="button"
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
              <Text style={[styles.label, o.destructive && { color: C.live }]}>{o.label}</Text>
            </Pressable>
          ))}
          <Pressable
            onPress={close}
            accessibilityRole="button"
            style={({ pressed }) => [styles.row, styles.cancel, pressed && styles.pressed]}>
            <Text style={[styles.label, { fontWeight: '700' }]}>Annuler</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: '#000000A0', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: C.card,
    borderTopLeftRadius: R.lg,
    borderTopRightRadius: R.lg,
    paddingTop: S.sm,
    paddingHorizontal: S.md,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
  },
  head: { paddingVertical: S.md, alignItems: 'center', gap: S.xs },
  title: { color: C.muted, fontSize: 14, fontWeight: '700', textAlign: 'center' },
  message: { color: C.muted, fontSize: 13, textAlign: 'center' },
  row: { paddingVertical: 15, borderRadius: R.md, alignItems: 'center' },
  pressed: { backgroundColor: '#FFFFFF14' },
  label: { color: C.text, fontSize: 16 },
  cancel: { marginTop: S.xs, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#FFFFFF22', borderRadius: 0 },
});
