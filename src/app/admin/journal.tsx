import Ionicons from '@expo/vector-icons/Ionicons';
import * as DocumentPicker from 'expo-document-picker';
import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { ArticleCard } from '@/components/cards';
import { Button, Card, Field, Loading, Row, Screen, SectionTitle, T } from '@/components/ui';
import { C, S } from '@/constants/theme';
import { confirm, toast, useAdminGuard } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { fmtDate, getArticles } from '@/lib/api';
import { backend } from '@/lib/backend';
import type { Article } from '@/lib/types';
import { pdfToPages } from '@/lib/pdf-pages';
import { success } from '@/lib/haptics';

/** Espace président : importer la une en PDF. Elle passe tout de suite « À la une » ; les précédentes restent dans le Journal. */
export default function AdminJournal() {
  const ok = useAdminGuard();
  const list = useLoad(() => getArticles(30));
  const [file, setFile] = useState<{ uri: string; name: string; size?: number } | null>(null);
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [busy, setBusy] = useState(false);
  const [picking, setPicking] = useState(false);
  const [step, setStep] = useState('');
  if (!ok) return <Loading />;

  const pick = async () => {
    // Un PDF rangé dans iCloud est d'abord téléchargé par l'iPhone : on montre que ça avance
    setPicking(true);
    let r: DocumentPicker.DocumentPickerResult;
    try {
      r = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true, multiple: false });
    } catch (e) {
      setPicking(false);
      return toast('PDF', e instanceof Error ? e.message : "Impossible d'ouvrir ce fichier.");
    }
    setPicking(false);
    if (r.canceled || !r.assets[0]) return;
    const a = r.assets[0];
    if (a.size && a.size > 50 * 1024 * 1024) return toast('Fichier trop lourd', 'Le PDF doit faire moins de 50 Mo.');
    if (a.size && a.size > 20 * 1024 * 1024)
      toast(
        'PDF lourd',
        `${Math.round(a.size / 1024 / 1024)} Mo : l'envoi peut prendre un moment. Si possible, exporte-le en qualité réduite.`,
      );
    setFile({ uri: a.uri, name: a.name, size: a.size });
    if (!title.trim())
      setTitle(
        a.name
          .replace(/\.pdf$/i, '')
          .replace(/[_-]+/g, ' ')
          .replace(/\s+/g, ' ')
          .trim(),
      );
  };

  const publish = async () => {
    if (!file || title.trim().length < 2) return;
    setBusy(true);
    try {
      setStep('Envoi du PDF…');
      const url = await backend.upload('journal', `une-${Date.now()}.pdf`, file.uri, 'application/pdf');
      setStep('Préparation des pages…');
      // Les pages en images : la une s'ouvre directement, page après page, comme les autres
      const pages = await pdfToPages(file.uri);
      await backend.insert('articles', {
        title: title.trim(),
        subtitle: subtitle.trim() || null,
        body: '',
        category: 'une',
        pdf_url: url,
        pages,
        published_at: new Date().toISOString(),
      });
      success();
      toast('Une publiée', 'Elle est maintenant à la une.');
      setFile(null);
      setTitle('');
      setSubtitle('');
      list.reload();
    } catch (e) {
      toast('Erreur', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
      setStep('');
    }
  };

  return (
    <Screen>
      <Card style={{ gap: S.md }}>
        <Button
          title={picking ? 'Ouverture du PDF…' : file ? file.name : 'Importer le PDF de la une'}
          icon={file ? 'document-text' : 'cloud-upload-outline'}
          variant={file ? 'ghost' : 'gold'}
          onPress={pick}
          loading={picking}
          disabled={busy}
        />
        {picking && (
          <T variant="small" style={{ color: C.muted }}>
            Si le PDF est dans iCloud, l&apos;iPhone le télécharge d&apos;abord : ça peut prendre quelques secondes.
          </T>
        )}
        {file && (
          <>
            <Field label="Titre" value={title} onChangeText={setTitle} placeholder="Le titre de la une" />
            <Field label="Chapeau (optionnel)" value={subtitle} onChangeText={setSubtitle} placeholder="Une phrase de résumé" multiline />
            {title.trim().length >= 2 && (
              <>
                <SectionTitle>Aperçu dans l&apos;Actu</SectionTitle>
                <ArticleCard
                  preview
                  a={
                    {
                      id: 'apercu',
                      category: 'une',
                      title: title.trim(),
                      subtitle: subtitle.trim() || null,
                      body: '',
                      published_at: new Date().toISOString(),
                      pages: null,
                    } as unknown as Article
                  }
                />
              </>
            )}
            <Button
              title={busy ? step || 'Envoi…' : 'Publier à la une'}
              icon="send"
              onPress={publish}
              loading={busy}
              disabled={title.trim().length < 2}
            />
          </>
        )}
        <T variant="small" style={{ color: C.faint }}>
          La nouvelle une remplace la précédente sur l&apos;accueil. Les anciennes restent dans le Journal.
        </T>
      </Card>

      <T variant="label">Dernières unes</T>
      {!list.data && <Loading />}
      {list.data?.map((a) => (
        <Row key={a.id} style={{ justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}>
            <Text
              style={{ color: C.text, fontWeight: '700', fontSize: 15 }}
              numberOfLines={1}
              onPress={() => router.push(`/article/${a.id}`)}>
              {a.title}
            </Text>
            <T variant="small" style={{ color: C.muted }}>
              {fmtDate(a.published_at)}
              {a.pdf_url ? ' · PDF' : ''}
            </T>
          </View>
          <Text
            style={{ color: C.live, fontSize: 13 }}
            onPress={() =>
              confirm('Supprimer cette une ?', a.title, async () => {
                await backend.remove('articles', a.id);
                list.reload();
              })
            }>
            <Ionicons name="trash-outline" size={16} color={C.live} />
          </Text>
        </Row>
      ))}

      <Button title="Publier un temps fort" icon="videocam-outline" variant="ghost" onPress={() => router.push('/admin/video')} />
    </Screen>
  );
}
