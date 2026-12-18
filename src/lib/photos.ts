import { backend, FriendlyError } from './backend';
import { findCareer, getCareersCached } from './career';
import { containsBannedWord, hiddenUsers } from './social';
import type { Five, Photo, PhotoComment, PhotoLike, PhotoReport, Profile, Tournament } from './types';
import { makePoster } from './media';

export interface PhotoView extends Photo {
  pseudo: string;
  /** Prénom et nom (comme sur sa carte), sinon le pseudo. */
  name: string;
  likes: number;
  likedByMe: boolean;
  comments: number;
  context: string | null; // « Coupe du Monde · 6e édition », « Five du 10 déc. »
}

export interface PhotoCommentView extends PhotoComment {
  pseudo: string;
  name: string;
}

/** Prénom et nom d'un compte : celui de sa carte, sinon son pseudo. */
async function namer() {
  const careers = await getCareersCached().catch(() => []);
  return (pseudo: string, userId: string) => findCareer(careers, { name: pseudo, profile_id: userId })?.cardName ?? pseudo;
}

const fiveLabel = (iso: string) => `Five du ${new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}`;

export async function getFeed(): Promise<PhotoView[]> {
  const [photos, likes, comments, profiles, tournaments, fives, me, hidden] = await Promise.all([
    backend.list<Photo>('photos', { order: { column: 'created_at', ascending: false }, limit: 60 }),
    backend.list<PhotoLike>('photo_likes', { columns: 'photo_id,user_id' }),
    backend.list<PhotoComment>('photo_comments', { columns: 'photo_id' }),
    backend.list<Profile>('profiles'),
    backend.list<Tournament>('tournaments'),
    backend.list<Five>('fives'),
    backend.userId(),
    hiddenUsers(),
  ]);
  const nameOf = await namer();
  return photos
    .filter((p) => !hidden.includes(p.user_id))
    .map((p) => {
      const t = p.tournament_id ? tournaments.find((x) => x.id === p.tournament_id) : null;
      const f = p.five_id ? fives.find((x) => x.id === p.five_id) : null;
      const pseudo = profiles.find((x) => x.id === p.user_id)?.pseudo ?? 'Joueur';
      return {
        ...p,
        pseudo,
        name: nameOf(pseudo, p.user_id),
        likes: likes.filter((l) => l.photo_id === p.id).length,
        likedByMe: !!me && likes.some((l) => l.photo_id === p.id && l.user_id === me),
        comments: comments.filter((c) => c.photo_id === p.id).length,
        context: t ? [t.name, t.edition].filter(Boolean).join(' · ') : f ? fiveLabel(f.date) : null,
      };
    });
}

export async function getPhoto(id: string) {
  const feed = await getFeed();
  const photo = feed.find((p) => p.id === id) ?? null;
  const [comments, profiles, hidden] = await Promise.all([
    backend.list<PhotoComment>('photo_comments', { eq: { photo_id: id }, order: { column: 'created_at' } }),
    backend.list<Profile>('profiles'),
    hiddenUsers(),
  ]);
  const nameOf = await namer();
  return {
    photo,
    comments: comments
      .filter((c) => !hidden.includes(c.user_id))
      .map((c) => {
        const pseudo = profiles.find((p) => p.id === c.user_id)?.pseudo ?? 'Joueur';
        return { ...c, pseudo, name: nameOf(pseudo, c.user_id) };
      }) as PhotoCommentView[],
  };
}

/** Événements récents à rattacher à une photo. */
export async function getPhotoContexts() {
  const [tournaments, fives] = await Promise.all([backend.list<Tournament>('tournaments'), backend.list<Five>('fives')]);
  const past = (iso: string | null) => !!iso && new Date(iso).getTime() < Date.now() + 86_400_000;
  return [
    ...fives.filter((f) => past(f.date)).map((f) => ({ kind: 'five' as const, id: f.id, label: fiveLabel(f.date), date: f.date })),
    ...tournaments
      .filter((t) => past(t.date) && !t.test)
      .map((t) => ({ kind: 'tournament' as const, id: t.id, label: [t.name, t.edition].filter(Boolean).join(' · '), date: t.date! })),
  ]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 6);
}

export interface PickedMedia {
  uri: string;
  mime: string;
  video: boolean;
  ratio: number | null;
}

export async function publishPhoto(media: PickedMedia, caption: string, ctx: { kind: 'five' | 'tournament'; id: string } | null) {
  const me = await backend.userId();
  if (!me) throw new FriendlyError('Connecte-toi pour publier une photo.');
  const text = caption.trim();
  if (text.length > 300) throw new FriendlyError('300 caractères maximum pour la légende.');
  if (containsBannedWord(text)) throw new FriendlyError('Ta légende contient un mot interdit.');
  const { uri, mime, video } = media;
  const ext = video ? (mime.includes('quicktime') ? 'mov' : 'mp4') : mime.includes('png') ? 'png' : mime.includes('heic') ? 'heic' : 'jpg';
  const stamp = Date.now();
  // Aperçu de la vidéo, pris sur le fichier d'origine avant l'envoi
  const poster = video ? await makePoster(uri) : null;
  const url = await backend.upload('photos', `${me}/${stamp}.${ext}`, uri, mime);
  const poster_url = poster ? await backend.upload('photos', `${me}/${stamp}-poster.jpg`, poster, 'image/jpeg').catch(() => null) : null;
  await backend.insert('photos', {
    user_id: me,
    image_url: url,
    poster_url,
    media_type: video ? 'video' : 'image',
    video_ratio: video ? media.ratio : null,
    caption: text || null,
    tournament_id: ctx?.kind === 'tournament' ? ctx.id : null,
    five_id: ctx?.kind === 'five' ? ctx.id : null,
    created_at: new Date().toISOString(),
  });
}

export async function togglePhotoLike(photoId: string) {
  const me = await backend.userId();
  if (!me) throw new FriendlyError('Connecte-toi pour liker.');
  const mine = await backend.list<PhotoLike>('photo_likes', { eq: { photo_id: photoId, user_id: me } });
  if (mine.length) await backend.remove('photo_likes', mine[0].id);
  else await backend.insert('photo_likes', { photo_id: photoId, user_id: me, created_at: new Date().toISOString() });
}

export async function addPhotoComment(photoId: string, body: string) {
  const me = await backend.userId();
  if (!me) throw new FriendlyError('Connecte-toi pour commenter.');
  const text = body.trim();
  if (!text) return;
  if (text.length > 500) throw new FriendlyError('500 caractères maximum.');
  if (containsBannedWord(text)) throw new FriendlyError('Ton commentaire contient un mot interdit.');
  await backend.insert('photo_comments', { photo_id: photoId, user_id: me, body: text, created_at: new Date().toISOString() });
}

export async function deletePhotoComment(id: string) {
  await backend.remove('photo_comments', id);
}

export async function reportPhoto(photoId: string) {
  const me = await backend.userId();
  if (!me) throw new FriendlyError('Connecte-toi pour signaler.');
  await backend.insert('photo_reports', { photo_id: photoId, reporter_id: me });
}

export async function deletePhoto(id: string) {
  await backend.remove('photos', id);
}

/** Modération : photos signalées (admins). */
export async function getPhotoReports() {
  const [reports, feed] = await Promise.all([backend.list<PhotoReport>('photo_reports'), getFeed()]);
  const n = new Map<string, number>();
  reports.forEach((r) => n.set(r.photo_id, (n.get(r.photo_id) ?? 0) + 1));
  return feed.filter((p) => n.has(p.id)).map((p) => ({ photo: p, reports: n.get(p.id)! }));
}

export async function dismissPhotoReports(photoId: string) {
  const reports = await backend.list<PhotoReport>('photo_reports', { eq: { photo_id: photoId } });
  await Promise.all(reports.map((r) => backend.remove('photo_reports', r.id)));
}

/** Qui a liké une publication : pseudo et nom, le plus récent d'abord. */
export async function getLikers(photoId: string) {
  const [likes, profiles, hidden] = await Promise.all([
    backend.list<PhotoLike>('photo_likes', { eq: { photo_id: photoId } }),
    backend.list<Profile>('profiles'),
    hiddenUsers(),
  ]);
  const nameOf = await namer();
  return likes
    .filter((l) => !hidden.includes(l.user_id))
    .sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? ''))
    .map((l) => {
      const pseudo = profiles.find((x) => x.id === l.user_id)?.pseudo ?? 'Joueur';
      return { id: l.user_id, pseudo, name: nameOf(pseudo, l.user_id) };
    });
}
