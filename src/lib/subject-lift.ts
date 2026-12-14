import { requireOptionalNativeModule } from 'expo';

type SubjectLiftModule = { isAvailable(): boolean; liftAsync(uri: string): Promise<string>; trimAsync?: (uri: string) => Promise<string> };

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

/** Retire les marges transparentes d'une photo déjà détourée. Null si ce n'est pas possible. */
export async function trimCutout(uri: string): Promise<string | null> {
  try {
    if (!native?.trimAsync) return null;
    return await native.trimAsync(uri);
  } catch {
    return null;
  }
}
