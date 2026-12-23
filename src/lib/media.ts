import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { File } from 'expo-file-system';
import { getThumbnailAsync } from 'expo-video-thumbnails';
import { Platform } from 'react-native';

import { getBusy, setBusy } from './busy';
import { compressVideo } from './subject-lift';

/** Taille maximale d'un fichier envoyé (limite du serveur), avec un peu de marge. */
const MAX_BYTES = 48 * 1024 * 1024;

type Prepared = { path: string; uri: string; contentType: string; busy?: boolean };

const withExt = (path: string, ext: string) => path.replace(/\.[a-z0-9]+$/i, '') + '.' + ext;

/** Réglages selon le type de fichier : le fil, les photos de profil/carte, les pages du journal. */
function imagePreset(bucket: string, path: string) {
  if (bucket === 'photos' && path.startsWith('journal/')) return { max: 2000, quality: 0.82 };
  if (/\/[a-z]+-\d+/.test(path)) return { max: 1200, quality: 0.8 }; // photo de profil ou de carte
  return { max: 1600, quality: 0.72 }; // photo du fil
}

async function sizeOf(uri: string) {
  try {
    return new File(uri).size ?? 0;
  } catch {
    return 0;
  }
}

/**
 * Compresse une photo ou une vidéo juste avant l'envoi, pour qu'elle prenne le moins de place possible sur le serveur.
 * - Photos : plus grand côté limité (1600 px dans le fil), JPEG compressé. Les PNG détourés gardent leur transparence.
 * - Vidéos (iPhone) : 720p, environ 2 Mb/s (2,5 Mb/s pour les Temps forts), et moins si la vidéo est longue.
 * En cas de souci, on envoie le fichier d'origine plutôt que de bloquer.
 */
export async function prepareUpload(bucket: string, path: string, uri: string, contentType: string): Promise<Prepared> {
  const original = { path, uri, contentType };
  if (Platform.OS === 'web') return original;

  if (contentType.startsWith('video/')) {
    const official = bucket === 'videos';
    // Message « en cours » : celui de l'écran qui publie est remis après la compression
    const prev = getBusy();
    setBusy('Compression de la vidéo…');
    const out = await compressVideo(uri, { maxSize: 1280, bitrate: official ? 2_500_000 : 1_800_000, maxBytes: MAX_BYTES });
    const result = out && out !== uri ? { path: withExt(path, 'mp4'), uri: out, contentType: 'video/mp4' } : original;
    if ((await sizeOf(result.uri)) > MAX_BYTES) {
      setBusy(prev);
      throw new Error('Vidéo trop lourde, même compressée. Coupe le passage avant de la publier.');
    }
    setBusy(prev ?? 'Envoi de la vidéo…');
    return { ...result, busy: prev === null };
  }

  if (!contentType.startsWith('image/') || bucket === 'journal') return original;
  try {
    const loaded = await ImageManipulator.manipulate(uri).renderAsync();
    const longest = Math.max(loaded.width, loaded.height);
    const png = contentType === 'image/png';
    if (png) {
      // Photo détourée : on garde la transparence, on réduit seulement si elle est très grande
      if (longest <= 1000) return original;
      const ctx = ImageManipulator.manipulate(uri);
      ctx.resize(loaded.width >= loaded.height ? { width: 1000 } : { height: 1000 });
      const saved = await (await ctx.renderAsync()).saveAsync({ format: SaveFormat.PNG });
      return { path, uri: saved.uri, contentType: 'image/png' };
    }
    const { max, quality } = imagePreset(bucket, path);
    const ctx = ImageManipulator.manipulate(uri);
    if (longest > max) ctx.resize(loaded.width >= loaded.height ? { width: max } : { height: max });
    const saved = await (await ctx.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: quality });
    // On garde la version la plus légère
    if ((await sizeOf(saved.uri)) >= (await sizeOf(uri)) && contentType === 'image/jpeg' && longest <= max) return original;
    return { path: withExt(path, 'jpg'), uri: saved.uri, contentType: 'image/jpeg' };
  } catch {
    return original;
  }
}

/**
 * Image d'aperçu d'une vidéo (prise à 1 seconde), petite et compressée. Affichée dans le fil à la place de la vidéo
 * tant qu'on n'appuie pas sur ▶. Null si ce n'est pas possible (sur le web, par exemple).
 */
export async function makePoster(videoUri: string): Promise<string | null> {
  if (Platform.OS === 'web') return null;
  try {
    const shot = await getThumbnailAsync(videoUri, { time: 1000, quality: 0.8 }).catch(() =>
      getThumbnailAsync(videoUri, { time: 0, quality: 0.8 }),
    );
    const loaded = await ImageManipulator.manipulate(shot.uri).renderAsync();
    const ctx = ImageManipulator.manipulate(shot.uri);
    if (Math.max(loaded.width, loaded.height) > 960) ctx.resize(loaded.width >= loaded.height ? { width: 960 } : { height: 960 });
    const saved = await (await ctx.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.7 });
    return saved.uri;
  } catch {
    return null;
  }
}

/** Selfie pris avec la caméra avant ? (l'iPhone l'écrit dans les infos de la photo) */
export function isFrontCamera(exif: Record<string, unknown> | null | undefined) {
  if (!exif) return false;
  try {
    return /front|avant|frontale/i.test(JSON.stringify(exif));
  } catch {
    return false;
  }
}

/** Remet un selfie dans le même sens que ce qu'on voyait à l'écran en le prenant (effet miroir). */
export async function mirrorSelfie(uri: string): Promise<string> {
  try {
    const img = await ImageManipulator.manipulate(uri).flip('horizontal').renderAsync();
    const out = await img.saveAsync({ format: SaveFormat.JPEG, compress: 0.92 });
    return out.uri;
  } catch {
    return uri;
  }
}
