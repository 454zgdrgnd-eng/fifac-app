import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';

import { Button, Chips, Field, Loading, Screen, T } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { toast, useAdminGuard } from '@/hooks/use-admin';
import { backend } from '@/lib/backend';
import { CATEGORY_LABELS, type ArticleCategory } from '@/lib/types';
import { canCompressVideo } from '@/lib/subject-lift';
import { makePoster } from '@/lib/media';

export default function AdminArticle() {
  const ok = useAdminGuard();
  const [category, setCategory] = useState<ArticleCategory>('une');
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [video, setVideo] = useState<{ uri: string; mime: string; size?: number } | null>(null);
  const [link, setLink] = useState('');
  const fsf = category === 'fsf';
  const [pages, setPages] = useState<{ uri: string; mime: string }[]>([]);

  const pickPages = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.85,
      allowsMultipleSelection: true,
      selectionLimit: 12,
      orderedSelection: true,
    });
    if (r.canceled || !r.assets.length) return;
    setPages(r.assets.map((a) => ({ uri: a.uri, mime: a.mimeType ?? 'image/jpeg' })));
  };

  const pickVideo = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['videos'], quality: 1 });
    if (r.canceled || !r.assets[0]) return;
    const a = r.assets[0];
    // Vidéo compressée avant l'envoi (iPhone) : on accepte des fichiers plus lourds au départ
    if (a.fileSize && a.fileSize > (canCompressVideo() ? 2048 : 50) * 1024 * 1024) {
      toast('Vidéo trop lourde', 'Coupe le passage ou mets plutôt le lien du clip Twitch.');
      return;
    }
    setVideo({ uri: a.uri, mime: a.mimeType ?? 'video/mp4', size: a.fileSize ?? undefined });
  };

  if (!ok) return <Loading />;

  const publish = async () => {
    setBusy(true);
    try {
      let video_url: string | null = null;
      let poster_url: string | null = null;
      if (fsf && video) {
        const ext = video.mime.includes('quicktime') ? 'mov' : 'mp4';
        const stamp = Date.now();
        const poster = await makePoster(video.uri);
        video_url = await backend.upload('videos', `fsf/${stamp}.${ext}`, video.uri, video.mime);
        poster_url = poster ? await backend.upload('videos', `fsf/${stamp}-poster.jpg`, poster, 'image/jpeg').catch(() => null) : null;
      }
      // Pages de la une (images), envoyées dans l'ordre choisi
      const pageUrls: string[] = [];
      for (const [i, pg] of (fsf ? [] : pages).entries()) {
        const ext = pg.mime.includes('png') ? 'png' : 'jpg';
        pageUrls.push(await backend.upload('photos', `journal/${Date.now()}-${i + 1}.${ext}`, pg.uri, pg.mime));
      }
      await backend.insert('articles', {
        pages: pageUrls.length ? pageUrls : null,
        video_url,
        poster_url,
        link_url: fsf && link.trim() ? link.trim() : null,
        category,
        title: title.trim(),
        subtitle: subtitle.trim() || null,
        body: body.trim(),
        published_at: new Date().toISOString(),
      });
      toast('Publié 📰', fsf ? 'La vidéo est en ligne dans Foot Sans Filtre.' : 'La une est en ligne dans le Journal.');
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
        <View style={{ gap: S.sm }}>
          <T variant="small" style={{ color: C.muted }}>
            Rubrique
          </T>
          <Chips<ArticleCategory>
            value={category}
            onChange={setCategory}
            options={(Object.keys(CATEGORY_LABELS) as ArticleCategory[]).map((c) => ({ value: c, label: CATEGORY_LABELS[c] }))}
          />
        </View>
        {fsf && (
          <View style={{ gap: S.sm }}>
            <Button
              title={video ? 'Vidéo choisie ✓ (changer)' : 'Choisir une vidéo'}
              icon="videocam-outline"
              variant={video ? 'gold' : 'ghost'}
              onPress={pickVideo}
            />
            {!!video?.size && (
              <T variant="small" style={{ color: C.muted }}>
                {(video.size / 1024 / 1024).toFixed(1)} Mo
              </T>
            )}
            <Field
              label="ou lien du clip (Twitch, YouTube…)"
              value={link}
              onChangeText={setLink}
              autoCapitalize="none"
              placeholder="https://clips.twitch.tv/…"
            />
          </View>
        )}
        {!fsf && (
          <View style={{ gap: S.sm }}>
            <Button
              title={
                pages.length
                  ? `${pages.length} page${pages.length > 1 ? 's' : ''} choisie${pages.length > 1 ? 's' : ''} ✓ (changer)`
                  : 'Choisir les pages de la une (images)'
              }
              icon="images-outline"
              variant={pages.length ? 'gold' : 'ghost'}
              onPress={pickPages}
            />
            {pages.length > 0 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: S.sm }}>
                {pages.map((p, i) => (
                  <View key={p.uri}>
                    <Image source={{ uri: p.uri }} style={{ width: 72, height: 128, borderRadius: 6 }} />
                    <T variant="small" style={{ color: C.muted, textAlign: 'center' }}>
                      {i + 1}
                    </T>
                  </View>
                ))}
              </ScrollView>
            )}
            <T variant="small" style={{ color: C.faint }}>
              Choisis les pages dans l&apos;ordre (1, 2, 3…). La nouvelle une passe tout de suite « À la une » ; les précédentes restent
              dans le Journal.
            </T>
          </View>
        )}
        <Field label="Titre" value={title} onChangeText={setTitle} placeholder="Le titre qui claque" />
        {!fsf && <Field label="Chapeau (optionnel)" value={subtitle} onChangeText={setSubtitle} placeholder="Une phrase de résumé" />}
        <Field
          label={fsf ? 'Description (optionnel)' : pages.length ? 'Texte (optionnel)' : 'Texte (saute une ligne entre les paragraphes)'}
          value={body}
          onChangeText={setBody}
          multiline
          style={{ minHeight: fsf ? 110 : 220 }}
        />
        <Button
          title={busy && video ? 'Envoi de la vidéo…' : busy && pages.length ? 'Envoi des pages…' : 'Publier'}
          icon="send"
          onPress={publish}
          loading={busy}
          disabled={title.trim().length < 3 || (fsf ? !video && !link.trim() : !pages.length && body.trim().length < 10)}
        />
      </Screen>
    </KeyboardAvoidingView>
  );
}
