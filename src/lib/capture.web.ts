import type { RefObject } from 'react';
import type { ViewInstance } from 'react-native';

/** Sur le web (aperçus), pas de photo : on partage le texte. */
export async function captureView(_ref: RefObject<ViewInstance | null>): Promise<string | null> {
  return null;
}
