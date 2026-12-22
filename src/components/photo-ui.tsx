import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useRef } from 'react';
import { ActionSheetIOS, Alert, Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { C, S } from '@/constants/theme';
import type { PhotoView } from '@/lib/photos';
import { timeAgo } from './article-social';
import { Face } from './face';
import { Row } from './ui';
import { VideoPlayer } from './video-player';
import { MemberName } from './member-name';

/** Images d'illustration du mode démo (« demo:photo1 »…). */
export const DEMO_IMAGES: Record<string, number> = {
  'demo:photo1': require('@/assets/demo/photo1.jpg'),
  'demo:photo2': require('@/assets/demo/photo2.jpg'),
  'demo:photo3': require('@/assets/demo/photo3.jpg'),
  'demo:photo4': require('@/assets/demo/photo4.jpg'),
};

/** Double-tap sur la photo = like (comme Instagram). */
export function PhotoImage({ url, onDoublePress }: { url: string; onDoublePress?: () => void }) {
  const source = DEMO_IMAGES[url] ?? { uri: url };
  const last = useRef(0);
  const press = () => {
    const now = Date.now();
    if (onDoublePress && now - last.current < 300) onDoublePress();
    last.current = now;
  };
  return (
    <Pressable onPress={press} style={styles.frame}>
      <Image source={source} style={styles.fill} resizeMode="cover" accessibilityLabel="Photo" />
    </Pressable>
  );
}

export interface MenuOption {
  label: string;
  run: () => void;
  destructive?: boolean;
}

/** Menu d'actions natif (feuille d'actions iOS, alerte Android). */
export function showMenu(title: string, opts: MenuOption[]) {
  if (!opts.length) return;
  if (Platform.OS === 'web') {
    const choice = window.prompt(opts.map((o, i) => `${i + 1}. ${o.label}`).join('\n'), '');
    opts[Number(choice) - 1]?.run();
    return;
  }
  if (Platform.OS === 'ios') {
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title,
        options: [...opts.map((o) => o.label), 'Annuler'],
        cancelButtonIndex: opts.length,
        destructiveButtonIndex: opts.findIndex((o) => o.destructive),
      },
      (i) => opts[i]?.run(),
    );
    return;
  }
  Alert.alert(title, undefined, [...opts.map((o) => ({ text: o.label, onPress: o.run })), { text: 'Annuler', style: 'cancel' as const }]);
}

export const initials = (pseudo: string) => (pseudo.replace(/[^\p{L}\p{N}]/gu, '') || pseudo).slice(0, 2).toUpperCase();

/** Une publication du fil, façon Instagram. */
export function PhotoPost({ p, onLike, onMenu, full }: { p: PhotoView; onLike: () => void; onMenu: () => void; full?: boolean }) {
  const open = () => router.push({ pathname: '/photo/[id]', params: { id: p.id } });
  return (
    <View style={styles.post}>
      <Row style={styles.head}>
        <Pressable onPress={() => router.push({ pathname: '/joueur/[id]', params: { id: p.user_id } })} hitSlop={6}>
          <Face name={p.name} id={p.user_id} size={38} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <MemberName userId={p.user_id} name={p.name} nick={p.pseudo} style={styles.pseudo} nickStyle={styles.nick} numberOfLines={1} />
          {!!p.context && <Text style={styles.context}>{p.context}</Text>}
        </View>
        <Pressable hitSlop={12} onPress={onMenu} accessibilityLabel="Options">
          <Ionicons name="ellipsis-horizontal" size={20} color={C.muted} />
        </Pressable>
      </Row>
      {p.media_type === 'video' ? (
        <VideoPlayer uri={p.image_url} ratio={p.video_ratio} poster={p.poster_url} />
      ) : (
        <PhotoImage url={p.image_url} onDoublePress={p.likedByMe ? undefined : onLike} />
      )}
      <Row style={styles.actions}>
        <Pressable hitSlop={8} onPress={onLike} accessibilityLabel={p.likedByMe ? 'Retirer le like' : 'Liker'}>
          <Ionicons name={p.likedByMe ? 'heart' : 'heart-outline'} size={27} color={p.likedByMe ? C.live : C.text} />
        </Pressable>
        <Pressable hitSlop={8} onPress={open} accessibilityLabel="Commenter">
          <Ionicons name="chatbubble-outline" size={24} color={C.text} />
        </Pressable>
      </Row>
      <View style={styles.body}>
        <Pressable
          disabled={!p.likes}
          hitSlop={6}
          onPress={() => router.push({ pathname: '/photo/likes/[id]', params: { id: p.id } })}
          accessibilityLabel="Voir qui a aimé">
          <Text style={styles.likes}>{p.likes} j&apos;aime</Text>
        </Pressable>
        {!!p.caption && (
          <Text style={styles.caption}>
            <MemberName userId={p.user_id} name={p.name} style={styles.pseudo} suffix=" " />
            {p.caption}
          </Text>
        )}
        {!full && p.comments > 0 && (
          <Pressable onPress={open}>
            <Text style={styles.more}>Voir {p.comments > 1 ? `les ${p.comments} commentaires` : 'le commentaire'}</Text>
          </Pressable>
        )}
        <Text style={styles.time}>{timeAgo(p.created_at)}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  post: { marginHorizontal: -S.lg, gap: 0 },
  head: { paddingHorizontal: S.lg, paddingVertical: S.sm },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: C.wine,
    borderWidth: 1,
    borderColor: C.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: C.gold, fontWeight: '900', fontSize: 12 },
  pseudo: { color: C.text, fontWeight: '800', fontSize: 14 },
  nick: { color: C.faint, fontWeight: '600', fontSize: 12 },
  context: { color: C.gold, fontSize: 12 },
  frame: { width: '100%', aspectRatio: 1, backgroundColor: C.card, overflow: 'hidden' },
  fill: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
  actions: { paddingHorizontal: S.lg, paddingTop: S.md, gap: S.lg },
  body: { paddingHorizontal: S.lg, paddingTop: S.sm, gap: 4 },
  likes: { color: C.text, fontWeight: '800', fontSize: 14 },
  caption: { color: C.text, fontSize: 14, lineHeight: 20 },
  more: { color: C.muted, fontSize: 14 },
  time: { color: C.faint, fontSize: 12 },
});
