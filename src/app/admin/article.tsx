import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';

import { Button, Chips, Field, Loading, Screen, T } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { toast, useAdminGuard } from '@/hooks/use-admin';
import { backend } from '@/lib/backend';
import { CATEGORY_LABELS, type ArticleCategory } from '@/lib/types';

export default function AdminArticle() {
  const ok = useAdminGuard();
  const [category, setCategory] = useState<ArticleCategory>('une');
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);

  if (!ok) return <Loading />;

  const publish = async () => {
    setBusy(true);
    try {
      await backend.insert('articles', {
        category,
        title: title.trim(),
        subtitle: subtitle.trim() || null,
        body: body.trim(),
        published_at: new Date().toISOString(),
      });
      toast('Publié 📰', 'La une est en ligne dans le Journal.');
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
        <Field label="Titre" value={title} onChangeText={setTitle} placeholder="Le titre qui claque" />
        <Field label="Chapeau (optionnel)" value={subtitle} onChangeText={setSubtitle} placeholder="Une phrase de résumé" />
        <Field label="Texte (saute une ligne entre les paragraphes)" value={body} onChangeText={setBody} multiline style={{ minHeight: 220 }} />
        <Button title="Publier" icon="send" onPress={publish} loading={busy} disabled={title.trim().length < 3 || body.trim().length < 10} />
      </Screen>
    </KeyboardAvoidingView>
  );
}
