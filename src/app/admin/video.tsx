import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, View } from 'react-native';

import { Button, Card, Field, Loading, Screen, T } from '@/components/ui';
import { C, Fonts, S } from '@/constants/theme';
import { toast, useAdminGuard } from '@/hooks/use-admin';
import { backend } from '@/lib/backend';
import { success } from '@/lib/haptics';
import { canCompressVideo } from '@/lib/subject-lift';
import { makePoster } from '@/lib/media';

/** Président : publier un temps fort officiel dans Actu > Temps forts, avec la phrase affichée en grand au-dessus. */
export default function AdminVideo() {
  const ok = useAdminGuard('staff');
  const [phrase, setPhrase] = useState('');
  const [video, setVideo] = useState<{ uri: string; mime: string; size?: number; ratio: number | null } | null>(null);
  const [busy, setBusy] = useState(false);

  const pick = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['videos'], quality: 1 });
    if (r.canceled || !r.assets[0]) return;
    const a = r.assets[0];
    // Vidéo compressée avant l'envoi (iPhone) : on accepte des fichiers plus lourds au départ
    if (a.fileSize && a.fileSize > (canCompressVideo() ? 2048 : 50) * 1024 * 1024) {
      toast('Vidéo trop lourde', 'Coupe le passage avant de la publier.');
      return;
    }
    // Format réel (le sélecteur tient compte de la rotation : une vidéo filmée en vertical donne bien 9:16)
    const ratio = a.width && a.height ? Math.abs(a.width) / Math.abs(a.height) : null;
    setVideo({ uri: a.uri, mime: a.mimeType ?? 'video/mp4', size: a.fileSize ?? undefined, ratio });
  };

  if (!ok) return <Loading />;

  const publish = async () => {
    if (!video || !phrase.trim()) return;
    setBusy(true);
    try {
      const ext = video.mime.includes('quicktime') ? 'mov' : 'mp4';
      const stamp = Date.now();
      const poster = await makePoster(video.uri);
      const video_url = await backend.upload('videos', `fsf/${stamp}.${ext}`, video.uri, video.mime);
      const poster_url = poster ? await backend.upload('videos', `fsf/${stamp}-poster.jpg`, poster, 'image/jpeg').catch(() => null) : null;
      await backend.insert('articles', {
        category: 'fsf',
        title: phrase.trim(),
        subtitle: null,
        body: '',
        video_url,
        poster_url,
        video_ratio: video.ratio,
        link_url: null,
        pages: null,
        published_at: new Date().toISOString(),
      });
      success();
      toast('Temps fort publié 🎬', 'Il est en ligne dans Actu > Temps forts.');
      router.back();
    } catch (e) {
      toast('Erreur', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        <Field
          label="La phrase au-dessus de la vidéo"
          value={phrase}
          onChangeText={setPhrase}
          placeholder="L'entrée de Coach Rami sur le live du 7 février"
          multiline
        />
        <Button
          title={video ? 'Vidéo choisie ✓ (changer)' : 'Choisir la vidéo'}
          icon="videocam-outline"
          variant={video ? 'gold' : 'ghost'}
          onPress={pick}
        />
        {!!video?.size && (
          <T variant="small" style={{ color: C.muted, textAlign: 'center' }}>
            {(video.size / 1024 / 1024).toFixed(1)} Mo
          </T>
        )}

        {!!phrase.trim() && (
          <Card style={{ gap: S.sm }}>
            <T variant="label" style={{ color: C.gold }}>
              Aperçu
            </T>
            <Text style={styles.phrase}>{phrase.trim()}</Text>
            <View style={styles.thumb} />
          </Card>
        )}

        <Button title="Publier le temps fort" icon="send" onPress={publish} disabled={!video || !phrase.trim()} loading={busy} />
        <T variant="small" style={{ color: C.faint, textAlign: 'center' }}>
          Tout le monde peut la regarder, la liker et la commenter. Les captures d&apos;écran donnent un écran noir.
        </T>
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  phrase: { color: C.text, fontFamily: Fonts.serif, fontSize: 22, lineHeight: 27, fontWeight: '700' },
  thumb: { aspectRatio: 16 / 9, borderRadius: 10, backgroundColor: '#000', borderWidth: 1, borderColor: C.border },
});
