-- FIFAC · mise à jour du 18 décembre 2026 (à coller une fois dans Supabase → SQL Editor → Run)

-- 1. Cartes à révéler
-- Cartes spéciales : préparées automatiquement, révélées (ou ignorées) par le Président, avec une photo propre à chaque carte
create table if not exists public.card_reveals (
  id text primary key check (char_length(id) <= 200), -- « clé du joueur|identifiant de la carte »
  status text check (status in ('revealed', 'ignored')), -- vide : en attente
  photo_url text check (photo_url is null or char_length(photo_url) <= 500),
  revealed_at timestamptz
);
alter table public.card_reveals enable row level security;
drop policy if exists "lecture publique" on public.card_reveals;
create policy "lecture publique" on public.card_reveals for select using (true);
drop policy if exists "président écrit" on public.card_reveals;
create policy "président écrit" on public.card_reveals for all using (public.is_admin()) with check (public.is_admin());

-- Carte révélée : le joueur (s'il a un compte) reçoit sa notif, sans dire laquelle
create or replace function public.trg_card_reveal() returns trigger
language plpgsql security definer set search_path = public as $$
declare who text := split_part(new.id, '|', 1);
begin
  if new.status = 'revealed' and (tg_op = 'INSERT' or old.status is distinct from 'revealed')
     and who ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    perform public.send_push_to(array[who::uuid], '🃏 NOUVELLE CARTE DÉBLOQUÉE',
      'Une carte spéciale vient d''arriver dans ton profil. Va l''ouvrir 👀', jsonb_build_object('url', '/profil'));
  end if;
  return new;
end $$;
drop trigger if exists card_revealed on public.card_reveals;
create trigger card_revealed after insert or update on public.card_reveals for each row execute function public.trg_card_reveal();

-- Les anciennes cartes données à la main disparaissent : tout passe par les publications
delete from public.special_cards;

-- 2. Paiements annoncés : valider ou refuser en un geste
-- Paiements annoncés : reliés au five ou au tournoi, validés (ou refusés) en un geste par le Président
alter table public.payment_claims add column if not exists kind text check (kind in ('five', 'tournoi'));
alter table public.payment_claims add column if not exists ref_id uuid;
alter table public.payment_claims add column if not exists status text check (status in ('validated', 'refused'));
drop policy if exists "président gère les paiements annoncés" on public.payment_claims;
create policy "président gère les paiements annoncés" on public.payment_claims for update using (public.is_admin()) with check (public.is_admin());

create or replace function public.claim_payment(what text, how text, kind text default null, ref uuid default null) returns void
language plpgsql security definer set search_path = public as $$
declare pres uuid; who text;
begin
  if auth.uid() is null then raise exception 'Connecte-toi d''abord.'; end if;
  if how not in ('revolut', 'wero', 'virement') then raise exception 'Moyen de paiement inconnu.'; end if;
  if kind is not null and kind not in ('five', 'tournoi') then raise exception 'Paiement inconnu.'; end if;
  if exists (select 1 from public.payment_claims where user_id = auth.uid() and label = left(trim(what), 120)
             and status is null and created_at > now() - interval '15 minutes') then
    return; -- déjà prévenu
  end if;
  insert into public.payment_claims (user_id, label, method, kind, ref_id) values (auth.uid(), left(trim(what), 120), how, kind, ref);
  select profile_id into pres from public.president where id = 1;
  select coalesce(nullif(trim(pseudo), ''), 'Un joueur') into who from public.profiles where id = auth.uid();
  if pres is not null then
    perform public.send_push_to(array[pres],
      '💸 ' || coalesce(who, 'Un joueur') || ' dit avoir payé',
      left(trim(what), 120) || ' · par ' || case how when 'wero' then 'Wero' when 'virement' then 'virement' else 'Revolut' end
        || '. Vérifie et valide ✅',
      jsonb_build_object('url', '/admin/inscriptions'));
  end if;
end $$;
drop function if exists public.claim_payment(text, text);
revoke all on function public.claim_payment(text, text, text, uuid) from public, anon;
grant execute on function public.claim_payment(text, text, text, uuid) to authenticated;

-- 3. Nouvelle photo dans le fil : notif pour tous
-- Nouvelle photo ou vidéo dans le fil : une notif pour tous (sans aperçu), au plus une par heure et par membre
create or replace function public.trg_photo_posted() returns trigger
language plpgsql security definer set search_path = public as $$
declare who text := upper(coalesce(public.first_name_of(new.user_id), 'UN MEMBRE'));
begin
  if exists (select 1 from public.photos where user_id = new.user_id and id <> new.id and created_at > now() - interval '1 hour') then
    return new;
  end if;
  perform public.send_push_to(
    array(select distinct user_id from public.push_tokens where user_id is not null and user_id <> new.user_id),
    '📸 ' || who || ' VIENT DE POSTER',
    'Une nouvelle ' || case when new.media_type = 'video' then 'vidéo' else 'photo' end || ' dans le fil FIFAC. Viens voir 👀',
    jsonb_build_object('url', '/photo/' || new.id));
  return new;
end $$;
drop trigger if exists photo_posted on public.photos;
create trigger photo_posted after insert on public.photos for each row execute function public.trg_photo_posted();

-- 4. Anniversaires
-- Anniversaires : jour et mois seulement (« 07-03 »), sans l'année ni l'âge
alter table public.profiles add column if not exists birthday text check (birthday is null or birthday ~ '^(0[1-9]|[12][0-9]|3[01])-(0[1-9]|1[0-2])$');

create or replace function public.birthday_push() returns void
language plpgsql security definer set search_path = public as $$
declare p record; today text := to_char((now() at time zone 'Europe/Paris')::date, 'DD-MM');
begin
  for p in select id from public.profiles where birthday = today loop
    perform public.send_push('🎂 JOYEUX ANNIVERSAIRE ' || upper(public.first_name_of(p.id)) || ' !',
      'Découvre son palmarès et souhaite-lui sur la FIFAC 🎉', jsonb_build_object('url', '/joueur/' || p.id));
  end loop;
end $$;
revoke all on function public.birthday_push() from public, anon, authenticated;

-- Tous les jours à 8h UTC (9h ou 10h à Paris), avec pg_cron
do $$
begin
  create extension if not exists pg_cron;
  perform cron.schedule('fifac-anniversaires', '0 8 * * *', 'select public.birthday_push()');
exception when others then
  raise notice 'pg_cron indisponible : active-le dans Supabase puis relance ce bloc pour les anniversaires';
end $$;

