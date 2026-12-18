import { requireOptionalNativeModule } from 'expo';

type SubjectLiftModule = {
  isAvailable(): boolean;
  liftAsync(uri: string): Promise<string>;
  trimAsync?: (uri: string) => Promise<string>;
  compressVideoAsync?: (uri: string, maxSize: number, bitrate: number, maxBytes: number) => Promise<string>;
};

/** Module natif local (modules/subject-lift) : absent sur le web et dans Expo Go. */
const native = requireOptionalNativeModule<SubjectLiftModule>('SubjectLift');

/**
 * Détoure le joueur d'une photo (iPhone, iOS 17 ou plus), comme sur les cartes FUT.
 * Renvoie l'adresse d'un PNG à fond transparent, ou null si ce n'est pas possible (on garde alors la photo telle quelle).
 */
export async function liftSubject(uri: string): Promise<string | null> {
  try {
    if (!native?.isAvailable()) return null;
    return await native.liftAsync(uri);
  } catch {
    return null;
  }
}

/** Le détourage est possible sur ce téléphone (iPhone récent, appli installée avec le module natif). */
export function canLift() {
  try {
    return !!native?.isAvailable();
  } catch {
    return false;
  }
}

/** Retire les marges transparentes d'une photo déjà détourée. Null si ce n'est pas possible. */
export async function trimCutout(uri: string): Promise<string | null> {
  try {
    if (!native?.trimAsync) return null;
    return await native.trimAsync(uri);
  } catch {
    return null;
  }
}

/** On sait réduire une vidéo sur ce téléphone (iPhone, appli installée avec le module natif). */
export const canCompressVideo = () => !!native?.compressVideoAsync;

/**
 * Réduit une vidéo avant l'envoi : 720p au plus, débit limité (et abaissé si la vidéo est longue pour tenir sous maxBytes).
 * Renvoie l'adresse du nouveau MP4, celle d'origine si elle est déjà légère, ou null si ce n'est pas possible.
 */
export async function compressVideo(uri: string, opts: { maxSize: number; bitrate: number; maxBytes: number }): Promise<string | null> {
  try {
    if (!native?.compressVideoAsync) return null;
    return await native.compressVideoAsync(uri, opts.maxSize, opts.bitrate, opts.maxBytes);
  } catch {
    return null;
  }
}
