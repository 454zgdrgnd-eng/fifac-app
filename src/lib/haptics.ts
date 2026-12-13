import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

const native = Platform.OS === 'ios' || Platform.OS === 'android';

/** Petite vibration quand on touche un bouton ou une carte. */
export const tap = () => {
  if (native) Haptics.selectionAsync().catch(() => {});
};

/** Vibration un peu plus marquée (j'aime, actualiser, vote). */
export const bump = () => {
  if (native) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
};

/** Vibration de réussite (inscription, enregistrement). */
export const success = () => {
  if (native) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
};
