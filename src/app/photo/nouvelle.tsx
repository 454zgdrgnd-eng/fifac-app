import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';

import { Button, Field, Screen, T } from '@/components/ui';
import { C, R, S } from '@/constants/theme';
import { toast } from '@/hooks/use-admin';
import { VideoPlayer } from '@/components/video-player';
import { setBusy as setOverlay } from '@/lib/busy';
import { isFrontCamera, mirrorSelfie } from '@/lib/media';
import { publishPhoto, type PickedMedia } from '@/lib/photos';
import { canCompressVideo } from '@/lib/subject-lift';

export default function NewPhoto() {
  const [asset, setAsset] = useState<PickedMedia | null>(null);
  const [caption, setCaption] = useState('');
  const [busy, setBusy] = useState(false);
  // Un seul sélecteur à la fois (pas de double appui pendant que la galerie s'ouvre)
  const picking = useRef(false);

  const pick = async (camera: boolean) => {
    if (picking.current) return;
    picking.current = true;
    try {
      await pickMedia(camera);
    } finally {
      picking.current = false;
      setOverlay(null);
    }
  };

  const pickMedia = async (camera: boolean) => {
    if (camera) {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) return toast('Appareil photo', "Autorise l'appareil photo dans les réglages pour prendre une photo ou une vidéo.");
    }
    setOverlay(camera ? "Ouverture de l'appareil photo…" : 'Ouverture de la galerie…');
    // Photo recadrée en carré ; vidéo : on peut couper le passage (1 min maximum)
    const opts: ImagePicker.ImagePickerOptions = {
      mediaTypes: ['images', 'videos'],
      quality: 0.8,
      allowsEditing: true,
      aspect: [1, 1],
      videoMaxDuration: 60,
      // Vidéos réduites en 720p sur iPhone : plus légères à envoyer, à stocker et à regarder
      videoExportPreset: ImagePicker.VideoExportPreset.H264_1280x720,
      // Pas de conversion avant de rendre la main : la galerie répond plus vite
      preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Current,
      // Infos de la photo : pour savoir si c'est un selfie (caméra avant)
      exif: camera,
    };
    const r = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (r.canceled || !r.assets[0]) return;
    setOverlay('Chargement…');
    const a = r.assets[0];
    const video = a.type === 'video';
    // Vidéo compressée avant l'envoi (iPhone) : on accepte des fichiers plus lourds au départ
    if (video && a.fileSize && a.fileSize > (canCompressVideo() ? 1024 : 50) * 1024 * 1024)
      return toast('Vidéo trop lourde', 'Coupe le passage avant de la publier.');
    if (!video && a.fileSize && a.fileSize > 40 * 1024 * 1024) return toast('Photo trop lourde', 'Maximum 40 Mo.');
    // Selfie : l'iPhone enregistre la photo inversée par rapport à ce qu'on voyait à l'écran, on la remet à l'endroit
    const uri = camera && !video && isFrontCamera(a.exif) ? await mirrorSelfie(a.uri) : a.uri;
    setAsset({
      uri,
      mime: a.mimeType ?? (video ? 'video/mp4' : 'image/jpeg'),
      video,
      // Format réel (une vidéo filmée en vertical donne bien 9:16)
      ratio: video && a.width && a.height ? Math.abs(a.width) / Math.abs(a.height) : null,
    });
  };

  const publish = async () => {
    if (!asset || busy) return;
    setBusy(true);
    // Même voile « en cours » que pour la photo de profil, jusqu'à la fin de l'envoi
    setOverlay(asset.video ? 'Envoi de la vidéo…' : 'Envoi de la photo…');
    try {
      await publishPhoto(asset, caption, null);
      toast('Publiée', asset.video ? 'Ta vidéo est dans le fil.' : 'Ta photo est dans le fil.');
      router.back();
    } catch (e) {
      toast('Publication impossible', e instanceof Error ? e.message : String(e));
    } finally {
      setOverlay(null);
      setBusy(false);
    }
  };

  return (
    <Screen>
      {asset?.video ? (
        <View style={{ gap: S.sm }}>
          <VideoPlayer uri={asset.uri} ratio={asset.ratio} maxHeight={420} lazy={false} />
          <Button title="Changer de vidéo" icon="swap-horizontal" variant="ghost" onPress={() => pick(false)} />
        </View>
      ) : asset ? (
        <Pressable onPress={() => pick(false)}>
          <Image source={{ uri: asset.uri }} style={styles.preview} />
        </Pressable>
      ) : (
        <View style={styles.empty}>
          <T style={{ color: C.muted, textAlign: 'center' }}>Une photo ou une vidéo de five, de tournoi ou de vestiaire</T>
          <Button title="Prendre une photo ou une vidéo" icon="camera" onPress={() => pick(true)} />
          <Button title="Choisir dans la galerie" icon="images-outline" variant="ghost" onPress={() => pick(false)} />
        </View>
      )}
      <Field label="Légende" value={caption} onChangeText={setCaption} placeholder="Raconte le moment…" multiline maxLength={300} />
      <T variant="small" style={{ color: C.muted }}>
        Publie seulement des photos et vidéos où tout le monde est d&apos;accord pour apparaître. Les publications signalées sont vérifiées
        par la FIFAC.
      </T>
      <Button title={busy ? 'Publication…' : 'Publier'} icon="send" disabled={!asset || busy} onPress={publish} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  preview: { width: '100%', aspectRatio: 1, borderRadius: R.md, backgroundColor: C.card },
  empty: {
    aspectRatio: 1,
    borderRadius: R.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: C.border,
    backgroundColor: C.card,
    alignItems: 'stretch',
    justifyContent: 'center',
    padding: S.xl,
    gap: S.md,
  },
});
