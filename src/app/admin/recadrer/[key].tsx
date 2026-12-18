import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View, type GestureResponderEvent } from 'react-native';

import { CareerCard } from '@/components/fut-card';
import type { PhotoCrop } from '@/components/template-card';
import { Button, Loading, Row, T } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { toast, useAdminGuard } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { setCardCrop } from '@/lib/card-admin';
import { getCareers, type Career } from '@/lib/career';

const NONE: PhotoCrop = { scale: 1, dx: 0, dy: 0 };
const clampScale = (s: number) => Math.max(0.5, Math.min(2.5, s));
const clampMove = (d: number) => Math.max(-0.6, Math.min(0.6, d));

/**
 * Recadrer la photo d'un joueur : on la déplace avec un doigt, on zoome en pinçant (ou avec − / +).
 * Aperçu en direct sur sa carte ; le recadrage vaut pour toutes ses cartes.
 */
export default function Recadrer() {
  const ok = useAdminGuard();
  const { key } = useLocalSearchParams<{ key: string }>();
  const { data } = useLoad(getCareers);
  const c = data?.find((x) => x.profile.id === key);
  if (!ok || !c) return <Loading />;
  return <Cropper c={c} />;
}

type Touch = { pageX: number; pageY: number };
const dist = (t: Touch[]) => Math.hypot(t[0].pageX - t[1].pageX, t[0].pageY - t[1].pageY);
const mid = (t: Touch[]) =>
  t.length > 1 ? { x: (t[0].pageX + t[1].pageX) / 2, y: (t[0].pageY + t[1].pageY) / 2 } : { x: t[0].pageX, y: t[0].pageY };

function Cropper({ c }: { c: Career }) {
  const { width, height } = useWindowDimensions();
  const W = Math.min(width - 2 * S.lg, (height - 260) / 1.344, 380);
  const [crop, setCrop] = useState<PhotoCrop>(c.crop ?? NONE);
  const [busy, setBusy] = useState(false);
  // Début du geste en cours (lu seulement pendant le geste)
  const start = useRef<{ crop: PhotoCrop; n: number; mid: { x: number; y: number }; dist: number } | null>(null);
  const live = useRef<PhotoCrop>(crop);

  const begin = (e: GestureResponderEvent, from: PhotoCrop) => {
    const t = e.nativeEvent.touches as unknown as Touch[];
    if (!t.length) return;
    start.current = { crop: from, n: t.length, mid: mid(t), dist: t.length > 1 ? dist(t) : 0 };
  };
  const move = (e: GestureResponderEvent) => {
    const t = e.nativeEvent.touches as unknown as Touch[];
    const s = start.current;
    if (!s || !t.length) return;
    if (t.length !== s.n) {
      // un doigt de plus ou de moins : on repart de la position actuelle
      begin(e, live.current);
      return;
    }
    const m = mid(t);
    const scale = t.length > 1 && s.dist > 0 ? clampScale((s.crop.scale * dist(t)) / s.dist) : s.crop.scale;
    const next = { scale, dx: clampMove(s.crop.dx + (m.x - s.mid.x) / W), dy: clampMove(s.crop.dy + (m.y - s.mid.y) / W) };
    live.current = next;
    setCrop(next);
  };

  const save = async () => {
    setBusy(true);
    try {
      const same = crop.scale === 1 && crop.dx === 0 && crop.dy === 0;
      await setCardCrop(c.profile.id, same ? null : { scale: +crop.scale.toFixed(3), dx: +crop.dx.toFixed(4), dy: +crop.dy.toFixed(4) });
      toast('Recadrage enregistré ✅', 'Il vaut pour toutes ses cartes.');
      router.back();
    } catch (e) {
      toast('Erreur', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.page}>
      <T variant="small" style={{ color: C.muted, textAlign: 'center' }}>
        Glisse pour déplacer la photo, pince pour zoomer.
      </T>
      <View style={{ width: W, alignSelf: 'center' }}>
        <CareerCard c={{ ...c, crop }} width={W} />
        <View
          style={StyleSheet.absoluteFill}
          onStartShouldSetResponder={() => true}
          onMoveShouldSetResponder={() => true}
          onResponderTerminationRequest={() => false}
          onResponderGrant={(e) => {
            live.current = crop;
            begin(e, crop);
          }}
          onResponderMove={move}
          onResponderRelease={() => {
            start.current = null;
          }}
        />
      </View>
      <Row style={{ gap: S.sm, justifyContent: 'center' }}>
        <Button title="−" variant="ghost" onPress={() => setCrop((x) => ({ ...x, scale: clampScale(x.scale - 0.05) }))} />
        <Button title="+" variant="ghost" onPress={() => setCrop((x) => ({ ...x, scale: clampScale(x.scale + 0.05) }))} />
        <Button title="Réinitialiser" icon="refresh" variant="ghost" onPress={() => setCrop(NONE)} />
      </Row>
      <Button title="Enregistrer" icon="checkmark" onPress={save} loading={busy} />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.bg, padding: S.lg, gap: S.md, justifyContent: 'center' },
});
