-- =====================================================================
--  FIFAC · mise à jour du 1er janvier 2027 (2) : notifications fiables
--  · Envoi téléphone par téléphone : un jeton invalide ou d'une autre appli ne bloque plus tout le monde
--  · Seuls les membres reçoivent (plus aucun téléphone sans compte)
--  · Chacun choisit ses notifications par type (fives, compétitions, jeux…)
--  · Le Président écrit ses propres notifications
--  · Rappel 2 h avant la fin d'un prono, à ceux qui n'ont pas joué
--  · Ménage automatique des téléphones désinstallés
--  À coller dans Supabase → SQL Editor → Run. Sans risque si lancé deux fois.
-- =====================================================================

-- 1) Enregistrer son téléphone : seulement connecté (plus de jeton anonyme)
create or replace function public.register_push_token(t text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or t is null or length(t) > 200 then return; end if;
  insert into public.push_tokens (token, user_id) values (t, auth.uid())
  on conflict (token) do update set user_id = excluded.user_id, updated_at = now();
end $$;
revoke all on function public.register_push_token(text) from public, anon;
grant execute on function public.register_push_token(text) to authenticated;
delete from public.push_tokens where user_id is null;

-- 2) Mes choix de notifications (types coupés)
create table if not exists public.notification_prefs (
  id uuid primary key references auth.users(id) on delete cascade, -- le compte
  muted text[] not null default '{}',
  updated_at timestamptz not null default now()
);
alter table public.notification_prefs enable row level security;
drop policy if exists "chacun ses choix" on public.notification_prefs;
create policy "chacun ses choix" on public.notification_prefs for all
  using (id = auth.uid()) with check (id = auth.uid());

-- Type d'une notification, d'après l'écran qu'elle ouvre (« president » et « autres » : jamais coupés)
create or replace function public.notif_cat(data jsonb) returns text
language sql immutable as $$
  select case
    when data ? 'cat' then data ->> 'cat'
    when coalesce(data ->> 'url', '') ~ '^/(five|ligue)/' then 'fives'
    when coalesce(data ->> 'url', '') ~ '^/(tournoi|inscription|convocations|match|arbitre)' then 'competitions'
    when coalesce(data ->> 'url', '') ~ '^/jeux' then 'jeux'
    when coalesce(data ->> 'url', '') ~ '^/(article|journal)' then 'journal'
    when coalesce(data ->> 'url', '') ~ '^/photo' then 'social'
    when coalesce(data ->> 'url', '') ~ '^/(collection|joueur|equipe-semaine|joueurs-du-mois|toty|classements)' then 'recompenses'
    else 'autres'
  end
$$;

-- Les téléphones qui doivent recevoir : membres (ou Président/admins), type pas coupé
create or replace function public.push_targets(users uuid[], cat text) returns setof text
language sql stable security definer set search_path = public as $$
  select t.token
  from public.push_tokens t
  where t.user_id is not null
    and (users is null or t.user_id = any(users))
    and (exists (select 1 from public.members m where m.id = t.user_id) or exists (select 1 from public.admins a where a.id = t.user_id))
    and not exists (
      select 1 from public.notification_prefs p
      where p.id = t.user_id and cat = any(p.muted) and cat not in ('president', 'autres')
    )
$$;
revoke all on function public.push_targets(uuid[], text) from public, anon, authenticated;

-- 3) Envoi : un message par téléphone (Expo refuse tout un paquet si un seul jeton vient d'une autre appli)
create or replace function public.push_each(users uuid[], title text, body text, data jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare tok text; n int := 0;
begin
  for tok in select public.push_targets(users, public.notif_cat(data)) loop
    perform net.http_post(
      url := 'https://exp.host/--/api/v2/push/send',
      body := jsonb_build_array(jsonb_build_object('to', tok, 'title', title, 'body', body, 'sound', 'default', 'data', data)),
      headers := '{"Content-Type":"application/json","Accept":"application/json"}'::jsonb
    );
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.push_each(uuid[], text, text, jsonb) from public, anon, authenticated;

create or replace function public.send_push(title text, body text, data jsonb default '{}') returns void
language plpgsql security definer set search_path = public as $$
begin
  insert into public.notifications (user_id, title, body, url) values (null, title, coalesce(body, ''), data ->> 'url');
  delete from public.notifications where created_at < now() - interval '30 days';
  perform public.push_each(null, title, body, coalesce(data, '{}'::jsonb));
end $$;
revoke all on function public.send_push(text, text, jsonb) from public, anon, authenticated;

create or replace function public.send_push_to(users uuid[], title text, body text, data jsonb default '{}') returns void
language plpgsql security definer set search_path = public as $$
begin
  if users is null or coalesce(array_length(users, 1), 0) = 0 then return; end if;
  insert into public.notifications (user_id, title, body, url)
    select distinct u, title, coalesce(body, ''), data ->> 'url'
    from unnest(users) u join auth.users a on a.id = u;
  perform public.push_each(users, title, body, coalesce(data, '{}'::jsonb));
end $$;
revoke all on function public.send_push_to(uuid[], text, text, jsonb) from public, anon, authenticated;

-- 4) Le Président écrit une notification à tous les membres : renvoie le nombre de téléphones touchés
create or replace function public.president_broadcast(title text, body text, url text default null) returns int
language plpgsql security definer set search_path = public as $$
declare d jsonb;
begin
  if not public.is_admin() then raise exception 'Réservé au Président.'; end if;
  if coalesce(trim(title), '') = '' or length(title) > 80 or length(coalesce(body, '')) > 240 then
    raise exception 'Titre (80 caractères max) et message (240 max).';
  end if;
  if url is not null and url !~ '^/[a-z0-9/_-]*$' then raise exception 'Lien invalide.'; end if;
  d := jsonb_build_object('url', url, 'cat', 'president');
  insert into public.notifications (user_id, title, body, url) values (null, title, coalesce(body, ''), url);
  return public.push_each(null, title, coalesce(body, ''), d);
end $$;
revoke all on function public.president_broadcast(text, text, text) from public, anon;
grant execute on function public.president_broadcast(text, text, text) to authenticated;

-- 5) Rappel 2 h avant la fin : pronos spéciaux et scores des matchs, à ceux qui n'ont pas joué
alter table public.bets add column if not exists reminded_at timestamptz;
alter table public.matches add column if not exists prono_reminded_at timestamptz;

create or replace function public.remind_pronos() returns void
language plpgsql security definer set search_path = public as $$
declare b record; t record; users uuid[];
begin
  -- Pronos spéciaux qui ferment dans moins de 2 h (pas ceux créés il y a moins d'une heure : déjà notifiés)
  for b in
    select * from public.bets
    where status = 'ouvert' and reminded_at is null and closes_at between now() and now() + interval '2 hours'
      and created_at < now() - interval '1 hour'
  loop
    select array_agg(m.id) into users from public.members m
      where not exists (select 1 from public.bet_entries e where e.bet_id = b.id and e.user_id = m.id);
    perform public.send_push_to(users, '⏳ PLUS QUE 2 H POUR TON PRONO',
      b.title || ' : fais ton choix avant la fermeture.', jsonb_build_object('url', '/jeux/pari/' || b.id));
    update public.bets set reminded_at = now() where id = b.id;
  end loop;

  -- Scores des matchs : les matchs d'une compétition qui commencent dans moins de 2 h
  for t in
    select m.tournament_id, tr.name, array_agg(m.id) as ids
    from public.matches m join public.tournaments tr on tr.id = m.tournament_id
    where m.status = 'a_venir' and m.prono_reminded_at is null and m.kickoff between now() and now() + interval '2 hours'
      and not coalesce(tr.test, false)
    group by m.tournament_id, tr.name
  loop
    select array_agg(mb.id) into users from public.members mb
      where exists (
        select 1 from unnest(t.ids) mid
        where not exists (select 1 from public.predictions p where p.match_id = mid and p.user_id = mb.id)
      );
    perform public.send_push_to(users, '⏳ LES MATCHS COMMENCENT BIENTÔT',
      'Tes pronos pour la ' || t.name || ' ferment au coup d''envoi. À toi de jouer !', jsonb_build_object('url', '/jeux/pronos'));
    update public.matches set prono_reminded_at = now() where id = any(t.ids);
  end loop;
end $$;
revoke all on function public.remind_pronos() from public, anon, authenticated;

-- 6) Ménage : les téléphones qu'Expo déclare désinstallés ne reçoivent plus rien
create or replace function public.purge_dead_push_tokens() returns void
language plpgsql security definer set search_path = public as $$
begin
  if to_regclass('net._http_response') is null then return; end if;
  delete from public.push_tokens where token in (
    select x -> 'details' ->> 'expoPushToken'
    from net._http_response r, jsonb_array_elements(case when r.content ~ '^\s*\{' then r.content::jsonb -> 'data' else '[]'::jsonb end) x
    where r.created > now() - interval '2 days' and x ->> 'status' = 'error' and x -> 'details' ->> 'error' = 'DeviceNotRegistered'
  );
exception when others then
  raise notice 'Ménage des jetons ignoré : %', sqlerrm;
end $$;
revoke all on function public.purge_dead_push_tokens() from public, anon, authenticated;

do $$
begin
  create extension if not exists pg_cron;
  if exists (select 1 from cron.job where jobname = 'fifac-rappels-pronos') then perform cron.unschedule('fifac-rappels-pronos'); end if;
  perform cron.schedule('fifac-rappels-pronos', '*/15 * * * *', 'select public.remind_pronos()');
  if exists (select 1 from cron.job where jobname = 'fifac-menage-notifs') then perform cron.unschedule('fifac-menage-notifs'); end if;
  perform cron.schedule('fifac-menage-notifs', '7 * * * *', 'select public.purge_dead_push_tokens()');
exception when others then
  raise notice 'pg_cron indisponible : active-le dans Database → Extensions, puis relance ce fichier. (%)', sqlerrm;
end $$;
