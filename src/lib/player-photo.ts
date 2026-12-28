import * as ImagePicker from 'expo-image-picker';

import { backend, FriendlyError } from './backend';
import { dataVersion } from './data-version';
import { setBusy } from './busy';
import { normName } from './names';
import { getNameResolver } from './official-names';
import { canLift, liftSubject, trimCutout } from './subject-lift';
import type { CardType, MonthlyAward, PlayerCardData, Profile, SpecialCard, WeeklyTeam } from './types';

let picking = false;

/**
 * Choisit une photo dans la galerie (carrée) et l'envoie. Renvoie son adresse, ou null si annulé.
 * Un voile « en cours » s'affiche dès l'appui : un deuxième appui est ignoré tant que ce n'est pas fini.
 */
export async function pickPlayerCardData(kind: 'avatar' | 'joueur'): Promise<string | null> {
  if (picking) return null;
  picking = true;
  setBusy('Ouverture de la galerie…');
  try {
    const r = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
      allowsEditing: true,
      aspect: [1, 1],
      // Pas de conversion HEIC → JPEG avant de rendre la main : la galerie répond plus vite
      preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Current,
    });
    if (r.canceled || !r.assets[0]) return null;
    const me = await backend.userId();
    if (!me) throw new FriendlyError('Connecte-toi pour ajouter une photo.');
    const a = r.assets[0];
    if (a.fileSize && a.fileSize > 40 * 1024 * 1024) throw new FriendlyError('Photo trop lourde (40 Mo maximum).');
    // Photo de carte : le joueur est détouré (fond transparent), comme sur les cartes FUT.
    setBusy(kind === 'joueur' ? 'Détourage du joueur…' : 'Envoi de la photo…');
    const lifted = kind === 'joueur' ? await liftSubject(a.uri) : null;
    if (lifted) return await backend.upload('photos', `${me}/${kind}-${Date.now()}-trim.png`, lifted, 'image/png');
    // Sur iPhone, une carte ne prend que des photos détourées : on le dit au lieu d'enregistrer une photo qui ne s'afficherait pas
    if (kind === 'joueur' && canLift())
      throw new FriendlyError(
        'Détourage impossible. Choisis une photo où le joueur est seul, bien visible, en entier ou jusqu’à la taille.',
      );
    const mime = a.mimeType ?? 'image/jpeg';
    const ext = mime.includes('png') ? 'png' : mime.includes('heic') ? 'heic' : 'jpg';
    return await backend.upload('photos', `${me}/${kind}-${Date.now()}.${ext}`, a.uri, mime);
  } finally {
    picking = false;
    setBusy(null);
  }
}

/** Photos des cartes joueurs, posées par le président seul : par id de compte ou par nom (« n:nom-normalisé »). */
export async function cardDataMap() {
  const [profiles, cards] = await Promise.all([
    backend.list<Profile>('profiles').catch(() => [] as Profile[]),
    backend.list<PlayerCardData>('player_cards').catch(() => [] as PlayerCardData[]),
  ]);
  const map = new Map<string, PlayerCardData>();
  cards.forEach((c) => map.set(c.id, c));
  // Un compte relié à son nom de l'historique retrouve la carte réglée sous ce nom, et inversement
  profiles.forEach((p) => {
    if (!p.player_key) return;
    const byName = map.get(`n:${p.player_key}`);
    const byId = map.get(p.id);
    if (byId) map.set(`n:${p.player_key}`, byId);
    else if (byName) map.set(p.id, byName);
  });
  // Nom corrigé par le Président (nom de la carte) : la carte se retrouve aussi par ce nom
  cards.forEach((c) => {
    const alias = c.name?.trim() ? `n:${normName(c.name)}` : null;
    if (alias && !map.has(alias)) map.set(alias, map.get(c.id) ?? c);
  });
  return map;
}

/** Photo de profil : retrouvable aussi par le nom corrigé de la carte. */
async function profileAliases(map: Map<string, string>, profiles: Profile[]) {
  const cards = await backend.list<PlayerCardData>('player_cards').catch(() => [] as PlayerCardData[]);
  profiles.forEach((p) => {
    if (!p.avatar_url) return;
    const name = cards.find((c) => c.id === p.id || (!!p.player_key && c.id === `n:${p.player_key}`))?.name?.trim();
    if (name && !map.has(`n:${normName(name)}`)) map.set(`n:${normName(name)}`, p.avatar_url);
  });
  return map;
}

export async function cardPhotoMap() {
  const data = await cardDataMap();
  const map = new Map<string, string>();
  data.forEach((c, key) => c.url && map.set(key, c.url));
  return map;
}

/**
 * Têtes des joueurs, pour les petites photos rondes à côté des noms (classements, listes) :
 * la photo de profil du joueur d'abord, sinon la photo de sa carte.
 */
export async function getFaces() {
  const [profiles, cards] = await Promise.all([backend.list<Profile>('profiles').catch(() => [] as Profile[]), cardPhotoMap()]);
  const map = new Map<string, string>(cards);
  profiles.forEach((p) => {
    if (!p.avatar_url) return;
    map.set(p.id, p.avatar_url);
    if (p.player_key) map.set(`n:${p.player_key}`, p.avatar_url);
  });
  return profileAliases(map, profiles);
}

let facesCache: { at: number; v: number; p: Promise<Map<string, string>> } | null = null;
/** getFaces partagé entre toutes les petites photos d'un écran (rechargé toutes les 20 s). */
export function getFacesCached() {
  if (!facesCache || facesCache.v !== dataVersion() || Date.now() - facesCache.at > 20_000)
    facesCache = { at: Date.now(), v: dataVersion(), p: getFaces() };
  return facesCache.p;
}

/** Prénom et nom affichés sur la carte d'un joueur (président seulement). Vide : nom de l'historique ou pseudo. */
export const setCardName = (key: string, name: string) => backend.upsert('player_cards', { id: key, name: name.trim() || null });

/** Règle la note et les stats de la carte ordinaire d'un joueur (président seulement). */
export const setCardStats = (key: string, rating: number | null, stats: number[] | null) =>
  backend.upsert('player_cards', { id: key, rating, stats });

/**
 * Photos des petites bulles rondes (équipe de la semaine, joueurs du mois) : la photo de profil du joueur,
 * sinon sa photo de carte. Les cartes FUT, elles, n'affichent que les photos détourées.
 */
export async function avatarMap() {
  const [profiles, cards] = await Promise.all([backend.list<Profile>('profiles').catch(() => [] as Profile[]), cardPhotoMap()]);
  const map = new Map<string, string>(cards);
  profiles.forEach((p) => {
    if (!p.avatar_url) return;
    map.set(p.id, p.avatar_url);
    if (p.player_key) map.set(`n:${p.player_key}`, p.avatar_url);
  });
  return profileAliases(map, profiles);
}

/** Photo d'un joueur : son compte d'abord, sinon son nom. */
export const photoFor = (avatars: Map<string, string>, name: string, profileId?: string | null) =>
  (profileId ? avatars.get(profileId) : undefined) ?? avatars.get(`n:${normName(name)}`) ?? null;

/** Ajoute la photo de carte aux joueurs qui n'ont pas de photo propre à cette sélection. */
export function withAvatars(teams: WeeklyTeam[], avatars: Map<string, string>): WeeklyTeam[] {
  return teams.map((w) => ({
    ...w,
    players: w.players.map((p) => ({ ...p, photo_url: p.photo_url ?? photoFor(avatars, p.name, p.profile_id) })),
  }));
}

/**
 * Équipe de la semaine : retrouve, pour chaque joueur, la carte spéciale « Équipe de la semaine »
 * que le président lui a donnée (la première donnée après la date du five, sinon la plus récente).
 */
export async function withTotw(teams: WeeklyTeam[]): Promise<WeeklyTeam[]> {
  const [cards, types, profiles] = await Promise.all([
    backend.list<SpecialCard>('special_cards').catch(() => [] as SpecialCard[]),
    backend.list<CardType>('card_types').catch(() => [] as CardType[]),
    backend.list<Profile>('profiles').catch(() => [] as Profile[]),
  ]);
  const totw = cards.filter((c) => c.type_id === 'semaine').sort((a, b) => a.created_at.localeCompare(b.created_at));
  if (!totw.length) return teams;
  const color = types.find((t) => t.id === 'semaine')?.color ?? '#1A1A1A';
  const keysOf = (p: { name: string; profile_id?: string | null }) => {
    const keys = [`n:${normName(p.name)}`];
    if (p.profile_id) {
      keys.push(p.profile_id);
      const pk = profiles.find((x) => x.id === p.profile_id)?.player_key;
      if (pk) keys.push(`n:${pk}`);
    }
    return keys;
  };
  return teams.map((w) => ({
    ...w,
    players: w.players.map((p) => {
      const mine = totw.filter((c) => keysOf(p).includes(c.player_key));
      const card = mine.find((c) => c.created_at >= w.date) ?? mine[mine.length - 1];
      return card ? { ...p, totw: { rating: card.rating, color }, photo_url: card.photo_url ?? p.photo_url } : p;
    }),
  }));
}

/** Change la photo de la carte d'un joueur (président seulement). Renvoie l'adresse, ou null si annulé. */
export async function setCardPhoto(key: string): Promise<string | null> {
  const url = await pickPlayerCardData('joueur');
  if (!url) return null;
  await backend.upsert('player_cards', { id: key, url });
  return url;
}

/** Retire la photo de la carte d'un joueur (président seulement). */
export const removeCardPhoto = (key: string) => backend.upsert('player_cards', { id: key, url: null });

/** Joueurs et gardiens du mois, du plus récent au plus ancien, avec leur photo. */
export async function getMonthlyAwards(): Promise<MonthlyAward[]> {
  const [rows, avatars] = await Promise.all([
    backend.list<MonthlyAward>('monthly_awards', { order: { column: 'month', ascending: false } }),
    avatarMap(),
  ]);
  const names = await getNameResolver();
  return rows.map((m) => ({ ...m, photo_url: m.photo_url ?? photoFor(avatars, m.name, m.profile_id), name: names(m.profile_id, m.name) }));
}

export const monthLabel = (month: string) => {
  const [y, m] = month.split('-').map(Number);
  const s = new Date(y, m - 1, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  return s.charAt(0).toUpperCase() + s.slice(1);
};

const isOldCutout = (url?: string | null) => !!url && /\.png($|\?)/i.test(url) && !/-trim\.png/i.test(url);

let trimmedOnce = false;
/**
 * Photos détourées avant la mise à jour : on retire leurs marges transparentes, une fois,
 * pour que le joueur remplisse la carte et le petit rond (sur le téléphone du président).
 */
export async function trimOldCutouts() {
  if (trimmedOnce) return;
  trimmedOnce = true;
  const me = await backend.userId();
  if (!me) return;
  const [cards, specials] = await Promise.all([
    backend.list<PlayerCardData>('player_cards').catch(() => [] as PlayerCardData[]),
    backend.list<SpecialCard>('special_cards').catch(() => [] as SpecialCard[]),
  ]);
  const redo = async (url: string) => {
    const file = await trimCutout(url);
    return file ? backend.upload('photos', `${me}/joueur-${Date.now()}-trim.png`, file, 'image/png') : null;
  };
  for (const c of cards) {
    if (!isOldCutout(c.url)) continue;
    const next = await redo(c.url!);
    if (next) await backend.upsert('player_cards', { id: c.id, url: next });
  }
  for (const s of specials) {
    if (!isOldCutout(s.photo_url)) continue;
    const next = await redo(s.photo_url!);
    if (next) await backend.update('special_cards', s.id, { photo_url: next });
  }
}
