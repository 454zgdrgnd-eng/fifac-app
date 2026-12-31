import Ionicons from '@expo/vector-icons/Ionicons';
import { useEventListener } from 'expo';
import { Image } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useState } from 'react';
import { Pressable, Text, useWindowDimensions, View } from 'react-native';

import { C, R, S } from '@/constants/theme';

type Props = {
  uri: string;
  ratio?: number | null;
  maxHeight?: number;
  /** Image d'aperçu (créée à l'envoi). */
  poster?: string | null;
  /**
   * Vrai par défaut : rien n'est téléchargé tant qu'on n'appuie pas sur ▶ (le fil ne charge pas toutes les vidéos en défilant,
   * ce qui économise le transfert du serveur). Faux pour une vidéo déjà sur le téléphone (aperçu avant publication).
   */
  lazy?: boolean;
};

/**
 * Lecteur vidéo à la taille réelle de la vidéo (horizontale ou verticale), sans grand cadre noir autour.
 * Une vidéo verticale est limitée en hauteur pour rester lisible dans le fil.
 */
export function VideoPlayer({ uri, ratio: known, maxHeight = 560, poster, lazy = true }: Props) {
  const [found, setRatio] = useState(16 / 9);
  const [started, setStarted] = useState(!lazy);
  // Format enregistré à l'envoi (fiable même pour une vidéo filmée en vertical), sinon celui lu dans le fichier ou l'aperçu
  const ratio = known && known > 0 ? known : found;
  const { width } = useWindowDimensions();
  // Largeur réellement disponible (dans une carte, un fil…) : la vidéo ne déborde jamais de son cadre
  const [box, setBox] = useState(0);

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
        {started ? (
          <ActiveVideo uri={uri} autoPlay={lazy} onRatio={setRatio} />
        ) : (
          <Pressable
            onPress={() => setStarted(true)}
            accessibilityRole="button"
            accessibilityLabel="Lire la vidéo"
            style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            {!!poster && (
              <Image
                source={{ uri: poster }}
                style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}
                contentFit="cover"
                onLoad={(e) => {
                  if (!(known && known > 0) && e.source.width && e.source.height) setRatio(e.source.width / e.source.height);
                }}
              />
            )}
            <View
              style={{
                width: 64,
                height: 64,
                borderRadius: 32,
                backgroundColor: 'rgba(0,0,0,0.55)',
                borderWidth: 2,
                borderColor: 'rgba(255,255,255,0.9)',
                alignItems: 'center',
                justifyContent: 'center',
              }}>
              <Ionicons name="play" size={30} color="#fff" style={{ marginLeft: 4 }} />
            </View>
            {!poster && <Text style={{ color: C.muted, fontSize: 12, marginTop: S.sm }}>Appuie pour lire la vidéo</Text>}
          </Pressable>
        )}
      </View>
    </View>
  );
}

/** Le vrai lecteur : créé seulement quand on veut voir la vidéo. */
function ActiveVideo({ uri, autoPlay, onRatio }: { uri: string; autoPlay: boolean; onRatio: (r: number) => void }) {
  // Vidéo gardée sur le téléphone après le premier visionnage : on ne la retélécharge pas à chaque lecture
  const player = useVideoPlayer(uri.startsWith('http') ? { uri, useCaching: true } : uri, (p) => {
    p.loop = false;
    if (autoPlay) p.play();
  });
  // Format réel de la vidéo (verticale 9:16, horizontale 16:9…), dès qu'il est connu
  const fit = (size?: { width: number; height: number } | null) => {
    if (size?.width && size?.height) onRatio(size.width / size.height);
  };
  useEventListener(player, 'sourceLoad', ({ availableVideoTracks }) => fit(availableVideoTracks?.[0]?.size));
  useEventListener(player, 'videoTrackChange', ({ videoTrack }) => fit(videoTrack?.size));
  return <VideoView player={player} style={{ width: '100%', height: '100%' }} nativeControls contentFit="contain" />;
}
