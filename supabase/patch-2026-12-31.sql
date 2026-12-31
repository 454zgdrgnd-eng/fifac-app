-- FIFAC · 31 décembre 2026 : le Président est prévenu des likes et commentaires sur le Journal et les Temps forts
-- Likes : au plus une notification par heure et par article (« Ali et 4 autres ont aimé… »).
-- Commentaires : une notification à chaque commentaire. Rien pour ses propres likes et commentaires.
-- Le fichier peut être relancé sans risque. Rien à changer dans l'appli.

create table if not exists public.article_like_pushes (
  article_id uuid primary key references public.articles (id) on delete cascade,
  last_sent timestamptz not null
);
alter table public.article_like_pushes enable row level security; -- aucune lecture depuis l'appli

create or replace function public.trg_article_like_president() returns trigger
language plpgsql security definer set search_path = public as $$
declare pres uuid; last timestamptz; n int; who text; title text; kind text;
begin
  select profile_id into pres from public.president where id = 1;
  if pres is null or pres = new.user_id then return new; end if;
  select last_sent into last from public.article_like_pushes where article_id = new.article_id;
  if last is not null and last > now() - interval '1 hour' then return new; end if;
  select a.title, a.category into title, kind from public.articles a where a.id = new.article_id;
  select count(*) into n from public.article_likes
  where article_id = new.article_id and user_id <> pres and (last is null or created_at > last);
  n := greatest(n, 1);
  who := public.first_name_of(new.user_id);
  perform public.send_push_to(array[pres],
    '❤️ ' || who || case when n > 1 then ' et ' || (n - 1) || ' autre' || case when n > 2 then 's' else '' end || ' ont' else ' a' end
      || ' aimé ' || case when kind = 'fsf' then 'le temps fort' else 'le Journal' end,
    '« ' || left(coalesce(title, ''), 80) || ' »', jsonb_build_object('url', '/article/' || new.article_id));
  insert into public.article_like_pushes (article_id, last_sent) values (new.article_id, now())
  on conflict (article_id) do update set last_sent = excluded.last_sent;
  return new;
end $$;
drop trigger if exists article_liked_president on public.article_likes;
create trigger article_liked_president after insert on public.article_likes
  for each row execute function public.trg_article_like_president();

create or replace function public.trg_article_comment_president() returns trigger
language plpgsql security definer set search_path = public as $$
declare pres uuid; title text; kind text;
begin
  select profile_id into pres from public.president where id = 1;
  if pres is null or pres = new.user_id then return new; end if;
  select a.title, a.category into title, kind from public.articles a where a.id = new.article_id;
  perform public.send_push_to(array[pres],
    '💬 ' || public.first_name_of(new.user_id) || ' a commenté ' || case when kind = 'fsf' then 'le temps fort' else 'le Journal' end,
    '« ' || left(new.body, 120) || ' »', jsonb_build_object('url', '/article/' || new.article_id));
  return new;
end $$;
drop trigger if exists article_commented_president on public.article_comments;
create trigger article_commented_president after insert on public.article_comments
  for each row execute function public.trg_article_comment_president();
