import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActionSheetIOS, Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { C, R, S } from '@/constants/theme';
import { toast } from '@/hooks/use-admin';
import { useLoad } from '@/hooks/use-load';
import { useNames } from '@/hooks/use-names';
import { getMe } from '@/lib/api';
import { backend } from '@/lib/backend';
import { addComment, getArticleSocial, hideUser, reportComment, toggleLike, unhideAll, type CommentView } from '@/lib/social';
import { Face } from './face';
import { ReactionBar, useReactions } from './reactions';
import { MentionInput, MentionText } from './mention';
import { Button, Row } from './ui';
import { MemberName } from './member-name';

export function timeAgo(iso: string) {
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (min < 1) return "à l'instant";
  if (min < 60) return `il y a ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `il y a ${h} h`;
  return new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}

/** Likes + commentaires sous un article du Journal. */
export function ArticleSocialBlock({ articleId, collapsible = false }: { articleId: string; collapsible?: boolean }) {
  // Dans le fil des vidéos : les commentaires s'ouvrent sur place, en touchant la bulle
  const [open, setOpen] = useState(!collapsible);
  const social = useLoad(() => getArticleSocial(articleId), [articleId]);
  const reactions = useReactions('article', social.data?.comments.map((c) => c.id) ?? []); // ❤️ 😂 sur les commentaires
  const me = useLoad(getMe);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const s = social.data;
  const nameOf = useNames();
  const canPost = !!me.data?.profile;

  const like = async () => {
    if (!me.data?.userId) return router.push('/profil');
    try {
      await toggleLike(articleId);
      social.reload();
    } catch (e) {
      toast('Oups', e instanceof Error ? e.message : String(e));
    }
  };

  const send = async () => {
    setBusy(true);
    try {
      await addComment(articleId, text);
      setText('');
      social.reload();
    } catch (e) {
      toast('Commentaire refusé', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const actions = (c: CommentView) => {
    const mine = c.user_id === me.data?.userId;
    const canDelete = mine || !!me.data?.isStaff;
    const del = async () => {
      await backend.remove('article_comments', c.id);
      social.reload();
    };
    const report = async () => {
      try {
        await reportComment(c.id);
        toast('Merci', 'Le commentaire a été signalé à la FIFAC.');
      } catch (e) {
        toast('Oups', e instanceof Error ? e.message : String(e));
      }
    };
    const hide = async () => {
      await hideUser(c.user_id);
      social.reload();
    };
    const opts: { label: string; run: () => void; destructive?: boolean }[] = [];
    if (canDelete) opts.push({ label: 'Supprimer', run: del, destructive: true });
    if (!mine) {
      opts.push({ label: 'Signaler', run: report, destructive: true });
      opts.push({ label: `Masquer les commentaires de ${c.pseudo}`, run: hide });
    }
    if (Platform.OS === 'web') {
      const choice = window.prompt(opts.map((o, i) => `${i + 1}. ${o.label}`).join('\n'), '');
      const o = opts[Number(choice) - 1];
      if (o) o.run();
      return;
    }
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          options: [...opts.map((o) => o.label), 'Annuler'],
          cancelButtonIndex: opts.length,
          destructiveButtonIndex: opts.findIndex((o) => o.destructive),
        },
        (i) => opts[i]?.run(),
      );
      return;
    }
    Alert.alert(c.pseudo, undefined, [
      ...opts.map((o) => ({ text: o.label, onPress: o.run })),
      { text: 'Annuler', style: 'cancel' as const },
    ]);
  };

  return (
    <View style={{ gap: S.md }}>
      <View style={styles.bar}>
        <View style={styles.action}>
          <Pressable onPress={like} hitSlop={8} accessibilityLabel={s?.likedByMe ? "Retirer mon j'aime" : "J'aime"}>
            <Ionicons name={s?.likedByMe ? 'heart' : 'heart-outline'} size={24} color={s?.likedByMe ? C.live : C.text} />
          </Pressable>
          {/* Toucher le nombre : voir qui a aimé */}
          <Pressable
            hitSlop={8}
            disabled={!s?.likes}
            accessibilityLabel="Voir qui a aimé"
            onPress={() => router.push({ pathname: '/article/likes/[id]', params: { id: articleId } })}>
            <Text style={styles.count}>{s?.likes ?? 0}</Text>
          </Pressable>
        </View>
        <Pressable onPress={() => collapsible && setOpen(!open)} hitSlop={8} style={styles.action} disabled={!collapsible}>
          <Ionicons
            name={open && collapsible ? 'chatbubble' : 'chatbubble-outline'}
            size={22}
            color={open && collapsible ? C.gold : C.text}
          />
          <Text style={styles.count}>{(s?.comments.length ?? 0) + (s?.hiddenComments ?? 0)}</Text>
        </Pressable>
        {collapsible && !open && (s?.comments.length ?? 0) > 0 && (
          <Pressable onPress={() => setOpen(true)} hitSlop={8}>
            <Text style={styles.time}>Voir les commentaires</Text>
          </Pressable>
        )}
      </View>
      {!open ? null : (
        <>
          {s?.comments.map((c) => (
            <View key={c.id} style={styles.comment}>
              <Face name={nameOf(c.pseudo, c.user_id)} id={c.user_id} size={32} />
              <View style={{ flex: 1, gap: 2 }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <MemberName
                    userId={c.user_id}
                    name={nameOf(c.pseudo, c.user_id)}
                    style={styles.pseudo}
                    suffix={<Text style={styles.time}> · {timeAgo(c.created_at)}</Text>}
                  />
                  <Pressable hitSlop={12} onPress={() => actions(c)}>
                    <Ionicons name="ellipsis-horizontal" size={16} color={C.faint} />
                  </Pressable>
                </Row>
                <MentionText body={c.body} />
                <ReactionBar commentId={c.id} r={reactions} disabled={!canPost} />
              </View>
            </View>
          ))}

          {!!s?.hiddenComments && (
            <Pressable
              hitSlop={8}
              onPress={async () => {
                await unhideAll();
                social.reload();
              }}>
              <Text style={styles.time}>
                {s.hiddenComments === 1 ? '1 commentaire masqué' : `${s.hiddenComments} commentaires masqués`} (membres que tu as masqués) ·{' '}
                <Text style={{ color: C.gold, fontWeight: '700' }}>Réafficher</Text>
              </Text>
            </Pressable>
          )}

          {canPost ? (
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
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', gap: S.xl, paddingVertical: S.sm, borderTopWidth: 1, borderBottomWidth: 1, borderColor: C.border },
  action: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  count: { color: C.text, fontSize: 15, fontWeight: '700' },
  comment: { flexDirection: 'row', gap: S.md },
  avatar: { width: 34, height: 34, borderRadius: 17, backgroundColor: C.wine, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: C.gold, fontWeight: '900', fontSize: 12 },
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
    fontSize: 16,
    maxHeight: 120,
  },
  send: { width: 42, height: 42, borderRadius: 21, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center' },
});
