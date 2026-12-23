import type { RefObject } from 'react';
import type { ViewInstance } from 'react-native';
import { captureRef } from 'react-native-view-shot';

/** Photo d'un bloc de l'écran (pour la partager). */
export async function captureView(ref: RefObject<ViewInstance | null>): Promise<string | null> {
  return captureRef(ref, { format: 'png', quality: 1, result: 'tmpfile' });
}
