import { useEventListener } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';

import { C, R, S } from '@/constants/theme';

/**
 * Lecteur vidéo à la taille réelle de la vidéo (horizontale ou verticale), sans grand cadre noir autour.
 * Une vidéo verticale est limitée en hauteur pour rester lisible dans le fil.
 */
export function VideoPlayer({ uri, ratio: known, maxHeight = 560 }: { uri: string; ratio?: number | null; maxHeight?: number }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = false;
  });
  const [found, setRatio] = useState(16 / 9);
  // Format enregistré à l'envoi (fiable même pour une vidéo filmée en vertical), sinon celui lu dans le fichier
  const ratio = known && known > 0 ? known : found;
  const { width } = useWindowDimensions();
  // Largeur réellement disponible (dans une carte, un fil…) : la vidéo ne déborde jamais de son cadre
  const [box, setBox] = useState(0);
  // Format réel de la vidéo (verticale 9:16, horizontale 16:9…), dès qu'il est connu
  const fit = (size?: { width: number; height: number } | null) => {
    if (size?.width && size?.height) setRatio(size.width / size.height);
  };
  useEventListener(player, 'sourceLoad', ({ availableVideoTracks }) => fit(availableVideoTracks?.[0]?.size));
  useEventListener(player, 'videoTrackChange', ({ videoTrack }) => fit(videoTrack?.size));

  const avail = box > 0 ? Math.min(box, 560) : Math.min(width, 560) - 2 * S.lg;
  let w = avail;
  let h = avail / ratio;
  if (h > maxHeight) {
    h = maxHeight;
    w = h * ratio;
  }

  return (
    <View style={{ alignItems: 'center', alignSelf: 'stretch' }} onLayout={(e) => setBox(Math.floor(e.nativeEvent.layout.width))}>
      <View
        style={{
          width: w,
          height: h,
          borderRadius: R.md,
          overflow: 'hidden',
          backgroundColor: '#000',
          borderWidth: 1,
          borderColor: C.border,
        }}>
        <VideoView player={player} style={{ width: '100%', height: '100%' }} nativeControls contentFit="contain" />
      </View>
    </View>
  );
}
