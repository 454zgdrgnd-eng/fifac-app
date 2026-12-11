import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, Card, Field, Loading, Screen, T } from '@/components/ui';
import { C, R, S } from '@/constants/theme';
import { toast } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { getPhotoContexts, publishPhoto } from '@/lib/photos';

type Ctx = { kind: 'five' | 'tournament'; id: string } | null;

export default function NewPhoto() {
  const contexts = useLoad(getPhotoContexts);
  const [asset, setAsset] = useState<{ uri: string; mime: string } | null>(null);
  const [caption, setCaption] = useState('');
  const [ctx, setCtx] = useState<Ctx>(null);
  const [busy, setBusy] = useState(false);

  const pick = async (camera: boolean) => {
    if (camera) {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) return toast('Appareil photo', "Autorise l'appareil photo dans les réglages pour prendre une photo.");
    }
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.8, allowsEditing: true, aspect: [1, 1] };
    const r = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (r.canceled || !r.assets[0]) return;
    const a = r.assets[0];
    if (a.fileSize && a.fileSize > 10 * 1024 * 1024) return toast('Photo trop lourde', 'Maximum 10 Mo.');
    setAsset({ uri: a.uri, mime: a.mimeType ?? 'image/jpeg' });
  };

  const publish = async () => {
    if (!asset) return;
    setBusy(true);
    try {
      await publishPhoto(asset.uri, asset.mime, caption, ctx);
      toast('Publiée', 'Ta photo est dans le fil.');
      router.back();
    } catch (e) {
      toast('Publication impossible', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      {asset ? (
        <Pressable onPress={() => pick(false)}>
          <Image source={{ uri: asset.uri }} style={styles.preview} />
        </Pressable>
      ) : (
        <View style={styles.empty}>
          <T style={{ color: C.muted, textAlign: 'center' }}>Une photo de five, de tournoi ou de vestiaire</T>
          <Button title="Prendre une photo" icon="camera" onPress={() => pick(true)} />
          <Button title="Choisir dans la galerie" icon="images-outline" variant="ghost" onPress={() => pick(false)} />
        </View>
      )}
      <Field label="Légende" value={caption} onChangeText={setCaption} placeholder="Raconte le moment…" multiline maxLength={300} />
      <T variant="label">C&apos;était pendant…</T>
      {!contexts.data ? (
        <Loading />
      ) : (
        <Card style={{ gap: S.sm }}>
          {[{ kind: null, id: '', label: 'Rien de précis' }, ...contexts.data].map((c) => {
            const on = (c.kind === null && !ctx) || (ctx?.id === c.id && ctx.kind === c.kind);
            return (
              <Pressable key={`${c.kind}-${c.id}`} onPress={() => setCtx(c.kind ? { kind: c.kind, id: c.id } : null)} style={[styles.opt, on && styles.optOn]}>
                <Text style={[styles.optText, on && { color: C.gold, fontWeight: '800' }]}>{c.label}</Text>
              </Pressable>
            );
          })}
        </Card>
      )}
      <T variant="small" style={{ color: C.muted }}>
        Publie seulement des photos où tout le monde est d&apos;accord pour apparaître. Les photos signalées sont vérifiées par la FIFAC.
      </T>
      <Button title={busy ? 'Publication…' : 'Publier'} icon="send" disabled={!asset || busy} onPress={publish} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  preview: { width: '100%', aspectRatio: 1, borderRadius: R.md, backgroundColor: C.card },
  empty: { aspectRatio: 1, borderRadius: R.md, borderWidth: 1, borderStyle: 'dashed', borderColor: C.border, backgroundColor: C.card, alignItems: 'stretch', justifyContent: 'center', padding: S.xl, gap: S.md },
  opt: { borderWidth: 1, borderColor: C.border, borderRadius: R.sm, padding: S.md, backgroundColor: C.cardAlt },
  optOn: { borderColor: C.gold, backgroundColor: C.goldSoft },
  optText: { color: C.text },
});
