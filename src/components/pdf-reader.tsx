import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { R, S } from '@/constants/theme';
import { tap } from '@/lib/haptics';
import { PdfView } from './pdf-view';

/** Une en PDF : un aperçu ; on touche pour la lire en plein écran (défilement et zoom). */
export function PdfReader({ uri }: { uri: string }) {
  const [open, setOpen] = useState(false);
  const insets = useSafeAreaInsets();
  return (
    <>
      <Pressable
        onPress={() => {
          tap();
          setOpen(true);
        }}
        style={styles.preview}>
        <PdfView uri={uri} style={{ height: 520 }} />
        <View style={styles.hint}>
          <Ionicons name="expand" size={14} color="#fff" />
          <Text style={styles.hintText}>Lire la une</Text>
        </View>
      </Pressable>
      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <View style={{ flex: 1, backgroundColor: '#000', paddingTop: insets.top }}>
          <PdfView uri={uri} interactive style={{ flex: 1 }} />
          <Pressable
            onPress={() => setOpen(false)}
            style={[styles.close, { top: insets.top + S.sm }]}
            hitSlop={12}
            accessibilityLabel="Fermer">
            <Ionicons name="close" size={24} color="#fff" />
          </Pressable>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  preview: { borderRadius: R.sm, overflow: 'hidden' },
  hint: {
    position: 'absolute',
    right: S.sm,
    bottom: S.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(0,0,0,0.7)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  hintText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  close: {
    position: 'absolute',
    right: S.lg,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
