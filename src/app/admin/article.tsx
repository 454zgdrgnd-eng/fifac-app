import * as ImagePicker from 'expo-image-picker';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';

import { ArticleCard } from '@/components/cards';
import { Button, Chips, Field, Loading, Screen, SectionTitle, T } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { toast, useAdminGuard } from '@/hooks/use-admin';
import { backend } from '@/lib/backend';
import { pagesOf } from '@/lib/journal-pages';
import { CATEGORY_LABELS, type Article, type ArticleCategory } from '@/lib/types';
import { canCompressVideo } from '@/lib/subject-lift';
import { makePoster } from '@/lib/media';

export default function AdminArticle() {
  const ok = useAdminGuard();
  // Modifier un article existant (Journal) : /admin/article?id=…
  const { id: editId } = useLocalSearchParams<{ id?: string }>();
  const [original, setOriginal] = useState<Article | null>(null);
  const [category, setCategory] = useState<ArticleCategory>('une');
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [video, setVideo] = useState<{ uri: string; mime: string; size?: number } | null>(null);
  const [link, setLink] = useState('');
  const fsf = category === 'fsf';
  // Pages : déjà en ligne (http…) ou choisies sur le téléphone (envoyées à la publication)
  const [pages, setPages] = useState<{ uri: string; mime: string }[]>([]);
  // Une dont les pages sont intégrées à l'appli (anciennes unes) : on garde ses pages et son titre
  const bundled = !!original && pagesOf(original).length > 0 && !original.pages?.length;

  useEffect(() => {
    if (!editId) return;
    backend
      .get<Article>('articles', editId)
      .then((a) => {
        if (!a) return;
        setOriginal(a);
        setCategory(a.category);
        setTitle(a.title);
        setSubtitle(a.subtitle ?? '');
        setBody(a.body ?? '');
        setLink(a.link_url ?? '');
        setPages((a.pages ?? []).map((uri) => ({ uri, mime: uri.endsWith('.png') ? 'image/png' : 'image/jpeg' })));
      })
      .catch(() => {});
  }, [editId]);

  const movePage = (i: number) =>
    setPages((ps) => {
      if (i <= 0) return ps;
      const x = [...ps];
      [x[i - 1], x[i]] = [x[i], x[i - 1]];
      return x;
    });
  const removePage = (i: number) => setPages((ps) => ps.filter((_, j) => j !== i));

  const pickPages = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.85,
      allowsMultipleSelection: true,
      selectionLimit: 12,
      orderedSelection: true,
    });
    if (r.canceled || !r.assets.length) return;
    // Ajoutées après les pages déjà là (on peut ensuite les réordonner)
    setPages((ps) => [...ps, ...r.assets.map((a) => ({ uri: a.uri, mime: a.mimeType ?? 'image/jpeg' }))]);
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
      // Pages de la une (images), dans l'ordre choisi : seules les nouvelles sont envoyées
      const pageUrls: string[] = [];
      for (const [i, pg] of (fsf ? [] : pages).entries()) {
        if (/^https?:/.test(pg.uri)) {
          pageUrls.push(pg.uri);
          continue;
        }
        const ext = pg.mime.includes('png') ? 'png' : 'jpg';
        pageUrls.push(await backend.upload('photos', `journal/${Date.now()}-${i + 1}.${ext}`, pg.uri, pg.mime));
      }
      if (original) {
        // Modification : la date de publication ne change pas (pas de nouvelle notification)
        await backend.update('articles', original.id, {
          pages: bundled ? (original.pages ?? null) : pageUrls.length ? pageUrls : null,
          title: bundled ? original.title : title.trim(),
          subtitle: subtitle.trim() || null,
          body: body.trim(),
          ...(fsf ? { link_url: link.trim() || null } : {}),
        });
        toast('Article modifié ✅');
        router.back();
        return;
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
        <Stack.Screen options={{ title: original ? 'Modifier l’article' : 'Publier' }} />
        <View style={{ gap: S.sm, display: original ? 'none' : 'flex' }}>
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
        {!fsf && bundled && (
          <T variant="small" style={{ color: C.muted }}>
            Cette une a ses pages intégrées à l&apos;appli : tu peux changer le chapeau, pas les pages ni le titre.
          </T>
        )}
        {!fsf && !bundled && (
          <View style={{ gap: S.sm }}>
            <Button
              title={pages.length ? 'Ajouter des pages' : 'Choisir les pages de la une (images)'}
              icon="images-outline"
              variant={pages.length ? 'ghost' : 'gold'}
              onPress={pickPages}
            />
            {pages.length > 0 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: S.sm }}>
                {pages.map((p, i) => (
                  <View key={p.uri + i} style={{ alignItems: 'center', gap: 4 }}>
                    <Image source={{ uri: p.uri }} style={{ width: 72, height: 128, borderRadius: 6 }} />
                    <Pressable
                      hitSlop={6}
                      onPress={() => removePage(i)}
                      style={{ position: 'absolute', top: 4, right: 4, backgroundColor: '#000a', borderRadius: 10 }}
                      accessibilityLabel={`Retirer la page ${i + 1}`}>
                      <Ionicons name="close" size={16} color="#fff" />
                    </Pressable>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      {i > 0 && (
                        <Pressable hitSlop={6} onPress={() => movePage(i)} accessibilityLabel="Avancer la page">
                          <Ionicons name="arrow-back" size={16} color={C.gold} />
                        </Pressable>
                      )}
                      <T variant="small" style={{ color: C.muted }}>
                        {i + 1}
                      </T>
                    </View>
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
        <Field label="Titre" value={title} onChangeText={setTitle} placeholder="Le titre qui claque" editable={!bundled} />
        {!fsf && <Field label="Chapeau (optionnel)" value={subtitle} onChangeText={setSubtitle} placeholder="Une phrase de résumé" />}
        {/* Une en pages (PDF ou images) : pas de texte, le chapeau suffit */}
        {!(pages.length || bundled || original?.pdf_url) && (
          <Field
            label={fsf ? 'Description (optionnel)' : 'Texte (saute une ligne entre les paragraphes)'}
            value={body}
            onChangeText={setBody}
            multiline
            style={{ minHeight: fsf ? 110 : 220 }}
          />
        )}
        {/* Aperçu : la carte telle qu'elle apparaîtra dans l'Actu */}
        {!fsf && title.trim().length >= 3 && (
          <>
            <SectionTitle>Aperçu dans l&apos;Actu</SectionTitle>
            <ArticleCard
              preview
              a={
                {
                  id: original?.id ?? 'apercu',
                  category,
                  title: title.trim(),
                  subtitle: subtitle.trim() || null,
                  body,
                  published_at: original?.published_at ?? new Date().toISOString(),
                  pages: bundled ? null : pages.map((p) => p.uri),
                } as Article
              }
            />
          </>
        )}
        <Button
          title={busy && video ? 'Envoi de la vidéo…' : busy && pages.length ? 'Envoi des pages…' : original ? 'Enregistrer' : 'Publier'}
          icon={original ? 'checkmark' : 'send'}
          onPress={publish}
          loading={busy}
          disabled={title.trim().length < 3 || (original ? false : fsf ? !video && !link.trim() : !pages.length && body.trim().length < 10)}
        />
      </Screen>
    </KeyboardAvoidingView>
  );
}
