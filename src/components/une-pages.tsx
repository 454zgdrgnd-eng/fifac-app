import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View, type ImageSourcePropType } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { R, S } from '@/constants/theme';
import { tap } from '@/lib/haptics';

const RATIO = 1080 / 1920;

/** Une page entière, à la largeur de son conteneur (taille mesurée : pas de zoom ni de recadrage). */
function PageImage({ source }: { source: ImageSourcePropType }) {
  const [w, setW] = useState(0);
  return (
    <View style={{ width: '100%' }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {w > 0 && <Image source={source} style={{ width: w, height: w / RATIO }} resizeMode="stretch" />}
    </View>
  );
}

/** Haut de la une (titre et photo), recadré : pour les cartes. */
export function UneCover({ source, height = 300 }: { source: ImageSourcePropType; height?: number }) {
  return (
    <View style={[styles.cover, { height }]}>
      <PageImage source={source} />
    </View>
  );
}

/** Toutes les pages d'une une, l'une sous l'autre ; on touche une page pour la lire en grand (zoom). */
export function UnePages({ pages }: { pages: ImageSourcePropType[] }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <View style={{ gap: S.md }}>
      {pages.map((p, i) => (
        <Pressable
          key={i}
          onPress={() => {
            tap();
            setOpen(i);
          }}
          style={styles.page}>
          <PageImage source={p} />
          <View style={styles.zoomHint}>
            <Ionicons name="expand" size={14} color="#fff" />
            <Text style={styles.zoomText}>
              {i + 1} / {pages.length}
            </Text>
          </View>
        </Pressable>
      ))}
      <Viewer pages={pages} start={open} onClose={() => setOpen(null)} />
    </View>
  );
}

function Viewer({ pages, start, onClose }: { pages: ImageSourcePropType[]; start: number | null; onClose: () => void }) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const pageH = Math.min(height, width / RATIO);
  return (
    <Modal visible={start !== null} animationType="fade" onRequestClose={onClose} supportedOrientations={['portrait', 'landscape']}>
      <View style={{ flex: 1, backgroundColor: '#000' }}>
        <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} contentOffset={{ x: (start ?? 0) * width, y: 0 }}>
          {pages.map((p, i) => (
            <ScrollView
              key={i}
              style={{ width, height }}
              contentContainerStyle={{ width, minHeight: height, alignItems: 'center', justifyContent: 'center' }}
              maximumZoomScale={4}
              minimumZoomScale={1}
              centerContent
              showsVerticalScrollIndicator={false}
              showsHorizontalScrollIndicator={false}>
              <Image source={p} style={{ width: pageH * RATIO, height: pageH }} resizeMode="contain" />
            </ScrollView>
          ))}
        </ScrollView>
        <Pressable onPress={onClose} style={[styles.close, { top: insets.top + S.sm }]} hitSlop={12} accessibilityLabel="Fermer">
          <Ionicons name="close" size={24} color="#fff" />
        </Pressable>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  cover: { width: '100%', overflow: 'hidden', borderRadius: R.sm, backgroundColor: '#F4F1EA' },
  page: { borderRadius: R.sm, overflow: 'hidden', backgroundColor: '#F4F1EA' },
  zoomHint: {
    position: 'absolute',
    right: S.sm,
    bottom: S.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(0,0,0,0.6)',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  zoomText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  close: {
    position: 'absolute',
    right: S.lg,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
