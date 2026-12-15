import * as SecureStore from 'expo-secure-store';

/**
 * Session de connexion gardée dans le trousseau chiffré de l'iPhone (Keychain), et non en clair.
 * Le trousseau limite la taille d'une valeur : la session est découpée en morceaux.
 */
const CHUNK = 1800;
const opts: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };
const safe = (key: string) => key.replace(/[^A-Za-z0-9._-]/g, '_');

export const secureSessionStorage = {
  async getItem(key: string): Promise<string | null> {
    const k = safe(key);
    const count = Number(await SecureStore.getItemAsync(`${k}.n`, opts));
    if (!count) return null;
    const parts: string[] = [];
    for (let i = 0; i < count; i++) {
      const part = await SecureStore.getItemAsync(`${k}.${i}`, opts);
      if (part == null) return null;
      parts.push(part);
    }
    return parts.join('');
  },
  async setItem(key: string, value: string): Promise<void> {
    const k = safe(key);
    const old = Number(await SecureStore.getItemAsync(`${k}.n`, opts)) || 0;
    const count = Math.ceil(value.length / CHUNK);
    for (let i = 0; i < count; i++) await SecureStore.setItemAsync(`${k}.${i}`, value.slice(i * CHUNK, (i + 1) * CHUNK), opts);
    for (let i = count; i < old; i++) await SecureStore.deleteItemAsync(`${k}.${i}`, opts);
    await SecureStore.setItemAsync(`${k}.n`, String(count), opts);
  },
  async removeItem(key: string): Promise<void> {
    const k = safe(key);
    const old = Number(await SecureStore.getItemAsync(`${k}.n`, opts)) || 0;
    for (let i = 0; i < old; i++) await SecureStore.deleteItemAsync(`${k}.${i}`, opts);
    await SecureStore.deleteItemAsync(`${k}.n`, opts);
  },
};
