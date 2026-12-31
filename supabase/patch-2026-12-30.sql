-- FIFAC · 30 décembre 2026 : dernière activité des membres
-- À chaque ouverture de l'appli, l'heure est notée (au plus une fois toutes les 10 minutes).
-- Seul le Président la lit (Espace président > Membres). Le membre ne peut que mettre à jour la sienne,
-- via la fonction touch_activity(). La ligne disparaît avec le compte.
-- Le fichier peut être relancé sans risque.

create table if not exists public.member_activity (
  id uuid primary key references auth.users (id) on delete cascade,
  last_seen_at timestamptz not null default now()
);

alter table public.member_activity enable row level security;

drop policy if exists "activite lue par le president" on public.member_activity;
create policy "activite lue par le president" on public.member_activity
  for select using (public.is_admin());

-- Aucune écriture directe : seulement par la fonction ci-dessous, pour soi-même
revoke insert, update, delete on public.member_activity from anon, authenticated;

create or replace function public.touch_activity() returns void
language sql security definer set search_path = public as $$
  insert into public.member_activity (id, last_seen_at)
  select auth.uid(), now()
  where auth.uid() is not null
  on conflict (id) do update set last_seen_at = excluded.last_seen_at
  where public.member_activity.last_seen_at < now() - interval '5 minutes';
$$;

revoke all on function public.touch_activity() from public, anon;
grant execute on function public.touch_activity() to authenticated;

-- Inscription ajoutée à la main par le Président : le téléphone devient facultatif
-- (il est repris tout seul du compte du joueur quand il en a un)
alter table public.registrations alter column phone drop not null;
alter table public.registrations drop constraint if exists registrations_phone_check;
alter table public.registrations add constraint registrations_phone_check
  check (phone is null or char_length(phone) between 8 and 25);

-- Le Président supprime définitivement le compte d'un membre (faux numéro, fausses infos…).
-- Même effet que « Supprimer mon compte » : profil, publications, commentaires, likes et inscriptions liées
-- disparaissent ; le palmarès (matchs, buts, titres) reste au nom du joueur. S'il revient, il doit recréer
-- un compte et entrer à nouveau un code d'invitation. Impossible sur soi-même ou sur un admin.
create or replace function public.admin_delete_account(target uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Réservé au Président.'; end if;
  if target is null or target = auth.uid() then raise exception 'Tu ne peux pas supprimer ton propre compte ici.'; end if;
  if exists (select 1 from public.admins where id = target) then
    raise exception 'C''est un admin : retire-lui d''abord ses droits.';
  end if;
  delete from auth.users where id = target;
  if not found then raise exception 'Compte introuvable (déjà supprimé ?).'; end if;
end $$;
revoke all on function public.admin_delete_account(uuid) from public, anon;
grant execute on function public.admin_delete_account(uuid) to authenticated;

-- Supporters : membres de la communauté qui ne jouent pas. Pas de carte, pas dans les classements,
-- la Collection ni le Ballon d'Or ; ils gardent tout le reste (fil, Journal, matchs, Jeux).
-- Seul le Président change le statut.
create table if not exists public.supporters (
  id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.supporters enable row level security;
drop policy if exists "supporters lus par les membres" on public.supporters;
create policy "supporters lus par les membres" on public.supporters for select using (public.is_member() or public.is_admin());
drop policy if exists "supporters geres par le president" on public.supporters;
create policy "supporters geres par le president" on public.supporters for all using (public.is_admin()) with check (public.is_admin());
drop trigger if exists bump_careers on public.supporters;
create trigger bump_careers after insert or update or delete on public.supporters
  for each statement execute function public.bump_careers_version();

-- Joueurs archivés : les membres peuvent lire la liste (seulement des identifiants), pour que leurs
-- cartes disparaissent de la Collection FIFAC chez tout le monde. Seul le Président archive.
drop policy if exists "membres lisent les archives" on public.archived_players;
create policy "membres lisent les archives" on public.archived_players for select using (public.is_member());

-- Le téléphone reste obligatoire quand un membre s'inscrit lui-même (seul le Président peut l'omettre)
drop policy if exists "s'inscrire" on public.registrations;
create policy "s'inscrire" on public.registrations for insert with check (
  (user_id = auth.uid() and public.is_member() and phone is not null
    and exists (select 1 from public.tournaments t where t.id = tournament_id and t.registrations_open))
  or public.is_admin()
);

-- Activité : chaque notification envoyée est aussi gardée 30 jours dans l'appli (cloche 🔔 + écran Activité),
-- pour rattraper ce qu'on a effacé du téléphone. user_id vide = envoyée à tout le monde.
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete cascade,
  title text not null,
  body text not null default '',
  url text,
  created_at timestamptz not null default now()
);
create index if not exists notifications_recentes on public.notifications (created_at desc);
create index if not exists notifications_par_membre on public.notifications (user_id, created_at desc);
alter table public.notifications enable row level security;
drop policy if exists "lire ses notifications" on public.notifications;
create policy "lire ses notifications" on public.notifications for select
  using (user_id = auth.uid() or (user_id is null and public.is_member()));
revoke insert, update, delete on public.notifications from anon, authenticated;

create or replace function public.send_push(title text, body text, data jsonb default '{}') returns void
language plpgsql security definer set search_path = public as $$
declare batch jsonb;
begin
  insert into public.notifications (user_id, title, body, url) values (null, title, coalesce(body, ''), data ->> 'url');
  delete from public.notifications where created_at < now() - interval '30 days';
  for batch in
    select jsonb_agg(jsonb_build_object('to', token, 'title', title, 'body', body, 'sound', 'default', 'data', data))
    from (select token, (row_number() over () - 1) / 100 as g from public.push_tokens) t group by g
  loop
    perform net.http_post(
      url := 'https://exp.host/--/api/v2/push/send',
      body := batch,
      headers := '{"Content-Type":"application/json"}'::jsonb
    );
  end loop;
end $$;
revoke all on function public.send_push(text, text, jsonb) from public, anon, authenticated;

create or replace function public.send_push_to(users uuid[], title text, body text, data jsonb default '{}') returns void
language plpgsql security definer set search_path = public as $$
declare batch jsonb;
begin
  if users is null or coalesce(array_length(users, 1), 0) = 0 then return; end if;
  insert into public.notifications (user_id, title, body, url)
    select distinct u, title, coalesce(body, ''), data ->> 'url'
    from unnest(users) u join auth.users a on a.id = u;
  for batch in
    select jsonb_agg(jsonb_build_object('to', token, 'title', title, 'body', body, 'sound', 'default', 'data', data))
    from (select token, (row_number() over () - 1) / 100 as g from public.push_tokens where user_id = any(users)) t group by g
  loop
    perform net.http_post(
      url := 'https://exp.host/--/api/v2/push/send',
      body := batch,
      headers := '{"Content-Type":"application/json"}'::jsonb
    );
  end loop;
end $$;
revoke all on function public.send_push_to(uuid[], text, text, jsonb) from public, anon, authenticated;

-- Réactions sur les commentaires (photos et Journal) : ❤️ et 😂. Un membre réagit en son nom, retire la sienne.
create table if not exists public.comment_reactions (
  id uuid primary key default gen_random_uuid(),
  photo_comment_id uuid references public.photo_comments (id) on delete cascade,
  article_comment_id uuid references public.article_comments (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  emoji text not null check (emoji in ('❤️', '😂')),
  created_at timestamptz not null default now(),
  check ((photo_comment_id is null) <> (article_comment_id is null))
);
create unique index if not exists comment_reactions_unique_photo on public.comment_reactions (photo_comment_id, user_id, emoji) where photo_comment_id is not null;
create unique index if not exists comment_reactions_unique_article on public.comment_reactions (article_comment_id, user_id, emoji) where article_comment_id is not null;
alter table public.comment_reactions enable row level security;
drop policy if exists "membres voient les reactions" on public.comment_reactions;
create policy "membres voient les reactions" on public.comment_reactions for select using (public.is_member());
drop policy if exists "reagir" on public.comment_reactions;
create policy "reagir" on public.comment_reactions for insert with check (user_id = auth.uid() and public.is_member());
drop policy if exists "retirer sa reaction" on public.comment_reactions;
create policy "retirer sa reaction" on public.comment_reactions for delete using (user_id = auth.uid() or public.is_admin());

-- Statut des non-joueurs : « supporter » (pas de carte) ou « arbitre » (carte Arbitre au lieu de la carte or)
alter table public.supporters add column if not exists role text not null default 'supporter';
alter table public.supporters drop constraint if exists supporters_role_check;
alter table public.supporters add constraint supporters_role_check check (role in ('supporter', 'arbitre'));

-- Trêve FIFAC : décidée par le Président (dates + message facultatif). Bandeau à l'accueil pendant la période,
-- et une notification à tout le monde quand il l'annonce.
create table if not exists public.treve (
  id int primary key default 1 check (id = 1),
  active boolean not null default false,
  starts_on date,
  ends_on date, -- dernier jour de trêve (reprise le lendemain)
  message text check (message is null or char_length(message) <= 200),
  updated_at timestamptz not null default now()
);
insert into public.treve (id) values (1) on conflict do nothing;
alter table public.treve enable row level security;
drop policy if exists "membres voient la treve" on public.treve;
create policy "membres voient la treve" on public.treve for select using (public.is_member());
drop policy if exists "president gere la treve" on public.treve;
create policy "president gere la treve" on public.treve for all using (public.is_admin()) with check (public.is_admin());

create or replace function public.treve_notify() returns trigger
language plpgsql security definer set search_path = public as $$
declare days int; reprise date;
begin
  if new.active and new.starts_on is not null and new.ends_on is not null
     and (not old.active or new.starts_on is distinct from old.starts_on or new.ends_on is distinct from old.ends_on) then
    days := new.ends_on - new.starts_on + 1;
    reprise := new.ends_on + 1;
    perform public.send_push(
      '⏸️ Trêve FIFAC',
      'La FIFAC t''annonce une trêve de ' || days || ' jour' || case when days > 1 then 's' else '' end
        || ' : reprise le ' || extract(day from reprise)::int || ' '
        || lower(public.fr_month(to_char(reprise, 'YYYY-MM'))) || ' 💪',
      jsonb_build_object('url', '/')
    );
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists treve_notify on public.treve;
create trigger treve_notify before update on public.treve for each row execute function public.treve_notify();
