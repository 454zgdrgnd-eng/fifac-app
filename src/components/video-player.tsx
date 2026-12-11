import { useVideoPlayer, VideoView } from 'expo-video';
import { View } from 'react-native';

import { C, R } from '@/constants/theme';

/** Lecteur vidéo (meilleurs moments Foot Sans Filtre). */
export function VideoPlayer({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = false;
  });
  return (
    <View style={{ borderRadius: R.md, overflow: 'hidden', backgroundColor: '#000', borderWidth: 1, borderColor: C.border }}>
      <VideoView player={player} style={{ width: '100%', aspectRatio: 16 / 9 }} nativeControls contentFit="contain" />
    </View>
  );
}
