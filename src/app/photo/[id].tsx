import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { timeAgo } from '@/components/article-social';
import { Face } from '@/components/face';
import { ReactionBar, useReactions } from '@/components/reactions';
import { PhotoPost, showMenu, type MenuOption } from '@/components/photo-ui';
import { Button, Empty, Loading, Row, Screen, T } from '@/components/ui';
import { MentionInput, MentionText } from '@/components/mention';
import { C, R, S } from '@/constants/theme';
import { toast } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { getMe } from '@/lib/api';
import {
  addPhotoComment,
  deletePhoto,
  deletePhotoComment,
  getPhoto,
  reportPhoto,
  togglePhotoLike,
  type PhotoCommentView,
} from '@/lib/photos';
import { hideUser } from '@/lib/social';
import { MemberName } from '@/components/member-name';

export default function PhotoScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, loading, reload } = useLoad(() => getPhoto(id), [id]);
  const me = useLoad(getMe);
  const reactions = useReactions('photo', data?.comments.map((c) => c.id) ?? []); // ❤️ 😂 sur les commentaires
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  if (loading && !data) return <Loading />;
  const p = data?.photo;
  if (!p) return <Empty icon="image-outline" title="Publication introuvable" text="Elle a peut-être été supprimée." />;

  const err = (e: unknown) => toast('Oups', e instanceof Error ? e.message : String(e));
  const like = () => (me.data?.profile ? togglePhotoLike(p.id).then(reload).catch(err) : router.push('/profil'));
  const mine = p.user_id === me.data?.userId;
  const menu = () => {
    const opts: MenuOption[] = [];
    if (mine || me.data?.isStaff)
      opts.push({
        label: p.media_type === 'video' ? 'Supprimer la vidéo' : 'Supprimer la photo',
        destructive: true,
        run: () =>
          deletePhoto(p.id)
            .then(() => router.back())
            .catch(err),
      });
    if (!mine) {
      opts.push({
        label: 'Signaler',
        destructive: true,
        run: () =>
          reportPhoto(p.id)
            .then(() => toast('Merci', 'La publication a été signalée à la FIFAC.'))
            .catch(err),
      });
      opts.push({ label: `Masquer les publications de ${p.pseudo}`, run: () => hideUser(p.user_id).then(() => router.back()) });
    }
    showMenu(p.pseudo, opts);
  };
  const commentMenu = (c: PhotoCommentView) => {
    const own = c.user_id === me.data?.userId;
    const opts: MenuOption[] = [];
    if (own || me.data?.isStaff)
      opts.push({ label: 'Supprimer', destructive: true, run: () => deletePhotoComment(c.id).then(reload).catch(err) });
    if (!own) opts.push({ label: `Masquer les commentaires de ${c.pseudo}`, run: () => hideUser(c.user_id).then(reload) });
    showMenu(c.pseudo, opts);
  };
  const send = async () => {
    setBusy(true);
    try {
      await addPhotoComment(p.id, text);
      setText('');
      reload();
    } catch (e) {
      err(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: C.bg }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={90}>
      <Screen>
        <PhotoPost p={p} full onLike={like} onMenu={menu} />
        <View style={{ gap: S.md, marginTop: S.sm }}>
          {data.comments.map((c) => (
            <View key={c.id} style={styles.comment}>
              <Face name={c.name} id={c.user_id} size={32} />
              <View style={{ flex: 1, gap: 2 }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <MemberName
                    userId={c.user_id}
                    name={c.name}
                    style={styles.pseudo}
                    suffix={<Text style={styles.time}> · {timeAgo(c.created_at)}</Text>}
                  />
                  <Pressable hitSlop={12} onPress={() => commentMenu(c)}>
                    <Ionicons name="ellipsis-horizontal" size={16} color={C.faint} />
                  </Pressable>
                </Row>
                <MentionText body={c.body} />
                <ReactionBar commentId={c.id} r={reactions} disabled={!me.data?.profile} />
              </View>
            </View>
          ))}
          {!data.comments.length && (
            <T variant="small" style={{ color: C.muted }}>
              Pas encore de commentaire.
            </T>
          )}
          {me.data?.profile ? (
            <View style={styles.inputRow}>
              <MentionInput
                value={text}
                onChangeText={setText}
                placeholder="Commenter… @ pour identifier"
                placeholderTextColor={C.faint}
                style={styles.input}
                multiline
                maxLength={500}
              />
              <Pressable
                accessibilityLabel="Envoyer"
                onPress={send}
                disabled={!text.trim() || busy}
                style={[styles.send, (!text.trim() || busy) && { opacity: 0.4 }]}>
                <Ionicons name="arrow-up" size={20} color={C.bg} />
              </Pressable>
            </View>
          ) : (
            <Button
              title="Connecte-toi pour commenter"
              variant="ghost"
              icon="person-circle-outline"
              onPress={() => router.push('/profil')}
            />
          )}
        </View>
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  comment: { flexDirection: 'row', gap: S.md },
  avatar: { width: 32, height: 32, borderRadius: 16, backgroundColor: C.wine, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: C.gold, fontWeight: '900', fontSize: 11 },
  pseudo: { color: C.text, fontWeight: '800', fontSize: 14 },
  time: { color: C.faint, fontWeight: '400' },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: S.sm },
  input: {
    flex: 1,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: R.md,
    color: C.text,
    paddingHorizontal: S.md,
    paddingVertical: 10,
    fontSize: 15,
    maxHeight: 120,
  },
  send: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center' },
});
