-- =====================================================================
--  Données de départ FIFAC : palmarès réel (site FIFAC) + événements à venir
--  À coller dans Supabase > SQL Editor APRÈS schema.sql
-- =====================================================================

do $$
declare t uuid; w uuid; f uuid; o uuid; p uuid; m uuid;
begin
  -- Coupe du Monde FIFAC 1re édition
  insert into public.tournaments (name, edition, date, location, referees, description, status, registrations_open, price)
  values ('Coupe du Monde FIFAC', '1re édition', '2023-02-12 00:00:00+01', 'La Courneuve', null, null, 'termine', false, null) returning id into t;
  insert into public.teams (tournament_id, name, group_name, color) values (t, 'FC Habibi Khayé', '🏆 Vainqueur', '#D6A65E') returning id into w;
  update public.tournaments set winner_team_id = w where id = t;
  insert into public.players (team_id, name) values (w, 'Ali Mada');
  insert into public.players (team_id, name) values (w, 'Momo El Motaleb');
  insert into public.players (team_id, name) values (w, 'Abdelghani Sbai');
  insert into public.players (team_id, name) values (w, 'Yous Ismael');
  insert into public.players (team_id, name) values (w, 'Hussein Taleb');
  insert into public.players (team_id, name) values (w, 'Jad Fahda');
  insert into public.players (team_id, name) values (w, 'Ali Fahda');
  o := null;
  if o is null then insert into public.teams (tournament_id, name, color) values (t, 'Autres joueurs récompensés', '#6B645A') returning id into o; end if;
  select id into p from public.players where team_id = o and name = 'Rayan Wehbi' limit 1;
  if p is null then insert into public.players (team_id, name) values (o, 'Rayan Wehbi') returning id into p; end if;
  insert into public.awards (tournament_id, category, player_id) values (t, 'soulier_or', p) on conflict do nothing;
  p := null;
  if o is null then insert into public.teams (tournament_id, name, color) values (t, 'Autres joueurs récompensés', '#6B645A') returning id into o; end if;
  select id into p from public.players where team_id = o and name = 'Ahmad Sbeyti' limit 1;
  if p is null then insert into public.players (team_id, name) values (o, 'Ahmad Sbeyti') returning id into p; end if;
  insert into public.awards (tournament_id, category, player_id) values (t, 'mvp_finale', p) on conflict do nothing;
  p := null;
  if o is null then insert into public.teams (tournament_id, name, color) values (t, 'Autres joueurs récompensés', '#6B645A') returning id into o; end if;
  select id into p from public.players where team_id = o and name = 'Ahmad Sbeyti' limit 1;
  if p is null then insert into public.players (team_id, name) values (o, 'Ahmad Sbeyti') returning id into p; end if;
  insert into public.awards (tournament_id, category, player_id) values (t, 'meilleur_passeur', p) on conflict do nothing;
  p := null;
  if o is null then insert into public.teams (tournament_id, name, color) values (t, 'Autres joueurs récompensés', '#6B645A') returning id into o; end if;
  select id into p from public.players where team_id = o and name = 'Brayan Mortada' limit 1;
  if p is null then insert into public.players (team_id, name) values (o, 'Brayan Mortada') returning id into p; end if;
  insert into public.awards (tournament_id, category, player_id) values (t, 'meilleur_gardien', p) on conflict do nothing;
  p := null;
  -- Coupe du Monde FIFAC 2e édition
  insert into public.tournaments (name, edition, date, location, referees, description, status, registrations_open, price)
  values ('Coupe du Monde FIFAC', '2e édition', '2023-06-11 00:00:00+01', null, null, null, 'termine', false, null) returning id into t;
  insert into public.teams (tournament_id, name, group_name, color) values (t, 'FC Abattoir', '🏆 Vainqueur', '#D6A65E') returning id into w;
  update public.tournaments set winner_team_id = w where id = t;
  insert into public.players (team_id, name) values (w, 'Mohamed Farhat');
  insert into public.players (team_id, name) values (w, 'Jad Kataya');
  insert into public.players (team_id, name) values (w, 'Hady Halaoui');
  insert into public.players (team_id, name) values (w, 'Mehdi Neffati');
  insert into public.players (team_id, name) values (w, 'Momo Hmede');
  o := null;
  if o is null then insert into public.teams (tournament_id, name, color) values (t, 'Autres joueurs récompensés', '#6B645A') returning id into o; end if;
  select id into p from public.players where team_id = o and name = 'Rayan Wehbi' limit 1;
  if p is null then insert into public.players (team_id, name) values (o, 'Rayan Wehbi') returning id into p; end if;
  insert into public.awards (tournament_id, category, player_id) values (t, 'soulier_or', p) on conflict do nothing;
  p := null;
  select id into p from public.players where team_id = w and name = 'Hady Halaoui' limit 1;
  insert into public.awards (tournament_id, category, player_id) values (t, 'meilleur_gardien', p) on conflict do nothing;
  p := null;
  select id into p from public.players where team_id = w and name = 'Mehdi Neffati' limit 1;
  insert into public.awards (tournament_id, category, player_id) values (t, 'mvp_finale', p) on conflict do nothing;
  p := null;
  -- Coupe du Monde FIFAC 3e édition
  insert into public.tournaments (name, edition, date, location, referees, description, status, registrations_open, price)
  values ('Coupe du Monde FIFAC', '3e édition', '2024-06-02 00:00:00+01', null, null, null, 'termine', false, null) returning id into t;
  insert into public.teams (tournament_id, name, group_name, color) values (t, 'Les Invincibles', '🏆 Vainqueur', '#D6A65E') returning id into w;
  update public.tournaments set winner_team_id = w where id = t;
  insert into public.players (team_id, name) values (w, 'Hady Halaoui');
  insert into public.players (team_id, name) values (w, 'Ali Lajoie');
  insert into public.players (team_id, name) values (w, 'Mohamed Baiz');
  insert into public.players (team_id, name) values (w, 'Mohamed Ali Zreik');
  insert into public.players (team_id, name) values (w, 'Ahmad Sbeyti');
  o := null;
  select id into p from public.players where team_id = w and name = 'Hady Halaoui' limit 1;
  insert into public.awards (tournament_id, category, player_id) values (t, 'meilleur_gardien', p) on conflict do nothing;
  p := null;
  select id into p from public.players where team_id = w and name = 'Hady Halaoui' limit 1;
  insert into public.awards (tournament_id, category, player_id) values (t, 'mvp_finale', p) on conflict do nothing;
  p := null;
  if o is null then insert into public.teams (tournament_id, name, color) values (t, 'Autres joueurs récompensés', '#6B645A') returning id into o; end if;
  select id into p from public.players where team_id = o and name = 'Rayan Wehbi' limit 1;
  if p is null then insert into public.players (team_id, name) values (o, 'Rayan Wehbi') returning id into p; end if;
  insert into public.awards (tournament_id, category, player_id) values (t, 'soulier_or', p) on conflict do nothing;
  p := null;
  if o is null then insert into public.teams (tournament_id, name, color) values (t, 'Autres joueurs récompensés', '#6B645A') returning id into o; end if;
  select id into p from public.players where team_id = o and name = 'Jad Kataya' limit 1;
  if p is null then insert into public.players (team_id, name) values (o, 'Jad Kataya') returning id into p; end if;
  insert into public.awards (tournament_id, category, player_id) values (t, 'meilleur_passeur', p) on conflict do nothing;
  p := null;
  -- Coupe du Monde FIFAC 4e édition
  insert into public.tournaments (name, edition, date, location, referees, description, status, registrations_open, price)
  values ('Coupe du Monde FIFAC', '4e édition', '2025-03-15 00:00:00+01', null, null, null, 'termine', false, null) returning id into t;
  insert into public.teams (tournament_id, name, group_name, color) values (t, 'FC Assal', '🏆 Vainqueur', '#D6A65E') returning id into w;
  update public.tournaments set winner_team_id = w where id = t;
  insert into public.players (team_id, name) values (w, 'Rayan Wehbi');
  insert into public.players (team_id, name) values (w, 'Hady Halaoui');
  insert into public.players (team_id, name) values (w, 'Mehdi Halaoui');
  insert into public.players (team_id, name) values (w, 'Maxime Boutari');
  insert into public.players (team_id, name) values (w, 'Jawad Kataya');
  insert into public.players (team_id, name) values (w, 'Rami Hamdan');
  o := null;
  if o is null then insert into public.teams (tournament_id, name, color) values (t, 'Autres joueurs récompensés', '#6B645A') returning id into o; end if;
  select id into p from public.players where team_id = o and name = 'Ali Fahda' limit 1;
  if p is null then insert into public.players (team_id, name) values (o, 'Ali Fahda') returning id into p; end if;
  insert into public.awards (tournament_id, category, player_id) values (t, 'soulier_or', p) on conflict do nothing;
  p := null;
  select id into p from public.players where team_id = w and name = 'Hady Halaoui' limit 1;
  insert into public.awards (tournament_id, category, player_id) values (t, 'meilleur_gardien', p) on conflict do nothing;
  p := null;
  select id into p from public.players where team_id = w and name = 'Maxime Boutari' limit 1;
  insert into public.awards (tournament_id, category, player_id) values (t, 'mvp_finale', p) on conflict do nothing;
  p := null;
  -- Ligue des Champions FIFAC 1re édition
  insert into public.tournaments (name, edition, date, location, referees, description, status, registrations_open, price)
  values ('Ligue des Champions FIFAC', '1re édition', '2025-05-01 00:00:00+01', null, null, null, 'termine', false, null) returning id into t;
  insert into public.teams (tournament_id, name, group_name, color) values (t, 'Mash''Allahstars', '🏆 Vainqueur', '#D6A65E') returning id into w;
  update public.tournaments set winner_team_id = w where id = t;
  insert into public.players (team_id, name) values (w, 'Ramazan');
  insert into public.players (team_id, name) values (w, 'Rayan Wehbi');
  insert into public.players (team_id, name) values (w, 'Mohamed Farhat');
  insert into public.players (team_id, name) values (w, 'Imad Koaik');
  insert into public.players (team_id, name) values (w, 'Jad Fahda');
  insert into public.players (team_id, name) values (w, 'Rida Nassar');
  o := null;
  select id into p from public.players where team_id = w and name = 'Mohamed Farhat' limit 1;
  insert into public.awards (tournament_id, category, player_id) values (t, 'mvp_finale', p) on conflict do nothing;
  p := null;
  -- Coupe du Monde FIFAC 5e édition
  insert into public.tournaments (name, edition, date, location, referees, description, status, registrations_open, price)
  values ('Coupe du Monde FIFAC', '5e édition', '2026-02-28 00:00:00+01', null, null, null, 'termine', false, null) returning id into t;
  insert into public.teams (tournament_id, name, group_name, color) values (t, 'L''arbalète', '🏆 Vainqueur', '#D6A65E') returning id into w;
  update public.tournaments set winner_team_id = w where id = t;
  insert into public.players (team_id, name) values (w, 'Rayan Wehbi');
  insert into public.players (team_id, name) values (w, 'Imad Koaik');
  insert into public.players (team_id, name) values (w, 'Mohamed Farhat');
  insert into public.players (team_id, name) values (w, 'Jad Fahda');
  insert into public.players (team_id, name) values (w, 'Hossein Koaik');
  o := null;
  select id into p from public.players where team_id = w and name = 'Hossein Koaik' limit 1;
  insert into public.awards (tournament_id, category, player_id) values (t, 'soulier_or', p) on conflict do nothing;
  p := null;
  if o is null then insert into public.teams (tournament_id, name, color) values (t, 'Autres joueurs récompensés', '#6B645A') returning id into o; end if;
  select id into p from public.players where team_id = o and name = 'Brayan Mortada' limit 1;
  if p is null then insert into public.players (team_id, name) values (o, 'Brayan Mortada') returning id into p; end if;
  insert into public.awards (tournament_id, category, player_id) values (t, 'meilleur_gardien', p) on conflict do nothing;
  p := null;
  select id into p from public.players where team_id = w and name = 'Rayan Wehbi' limit 1;
  insert into public.awards (tournament_id, category, player_id) values (t, 'mvp_finale', p) on conflict do nothing;
  p := null;
  if o is null then insert into public.teams (tournament_id, name, color) values (t, 'Autres joueurs récompensés', '#6B645A') returning id into o; end if;
  select id into p from public.players where team_id = o and name = 'Ahmad Sbeyti' limit 1;
  if p is null then insert into public.players (team_id, name) values (o, 'Ahmad Sbeyti') returning id into p; end if;
  insert into public.awards (tournament_id, category, player_id) values (t, 'meilleur_defenseur', p) on conflict do nothing;
  p := null;
  -- 8 contre 8 1re édition
  insert into public.tournaments (name, edition, date, location, referees, description, status, registrations_open, price)
  values ('8 contre 8', '1re édition', '2026-06-06 00:00:00+01', null, null, null, 'termine', false, null) returning id into t;
  insert into public.teams (tournament_id, name, group_name, color) values (t, 'L''équipe de coach Rayan', '🏆 Vainqueur', '#D6A65E') returning id into w;
  update public.tournaments set winner_team_id = w where id = t;
  insert into public.players (team_id, name) values (w, 'Hady Halaoui');
  insert into public.players (team_id, name) values (w, 'Sajed Wehbi');
  insert into public.players (team_id, name) values (w, 'Jawad Kataya');
  insert into public.players (team_id, name) values (w, 'Dany Assaf');
  insert into public.players (team_id, name) values (w, 'Bilal Reda');
  insert into public.players (team_id, name) values (w, 'Roda Mohsen');
  insert into public.players (team_id, name) values (w, 'Maxime Boutari');
  insert into public.players (team_id, name) values (w, 'Mohamed Farhat');
  insert into public.players (team_id, name) values (w, 'Ali Fahda');
  insert into public.players (team_id, name) values (w, 'Rami Chiri');
  insert into public.players (team_id, name) values (w, 'Hady Jaber');
  insert into public.players (team_id, name) values (w, 'Daniel Abass');
  insert into public.players (team_id, name) values (w, 'Nadir Lajoie');
  insert into public.players (team_id, name) values (w, 'Ibrahim Vert');
  insert into public.players (team_id, name) values (w, 'Ramazan');
  o := null;
  if o is null then insert into public.teams (tournament_id, name, color) values (t, 'Autres joueurs récompensés', '#6B645A') returning id into o; end if;
  select id into p from public.players where team_id = o and name = 'Rayan Wehbi' limit 1;
  if p is null then insert into public.players (team_id, name) values (o, 'Rayan Wehbi') returning id into p; end if;
  insert into public.awards (tournament_id, category, player_id) values (t, 'meilleur_coach', p) on conflict do nothing;
  p := null;
  -- Coupe du Monde FIFAC 6e édition (feuille de match complète)
  insert into public.tournaments (id, name, edition, date, location, referees, description, status, registrations_open, price)
  values ('b2dd9e1c-9125-4125-985c-b105ac61944e', 'Coupe du Monde FIFAC', '6e édition', '2026-12-05 21:00:00+01', 'Paris 18e', 'Bilal Reda, Alexandre Wehbi', null, 'termine', false, '20 €');
  insert into public.teams (id, tournament_id, name, group_name, color) values ('e29d079f-1960-4042-8695-2b7027801e6e', 'b2dd9e1c-9125-4125-985c-b105ac61944e', 'Les Gladiateurs', 'Poule B', '#D0202E');
  insert into public.teams (id, tournament_id, name, group_name, color) values ('473848df-2def-420c-b4cc-800fce7c794c', 'b2dd9e1c-9125-4125-985c-b105ac61944e', 'FIFAC Corrompue FC', 'Poule B', '#2447A8');
  insert into public.teams (id, tournament_id, name, group_name, color) values ('d948fdfe-30a7-4fa0-8394-3965cc38fc90', 'b2dd9e1c-9125-4125-985c-b105ac61944e', 'La Garde Présidentielle FC', 'Poule A', '#7A2232');
  insert into public.teams (id, tournament_id, name, group_name, color) values ('881b1eae-c458-4342-abfb-108ca22a7127', 'b2dd9e1c-9125-4125-985c-b105ac61944e', 'Triple H', 'Poule A', '#1F7A44');
  insert into public.teams (id, tournament_id, name, group_name, color) values ('532b13a3-70f3-451b-81b7-d8d2ba70b242', 'b2dd9e1c-9125-4125-985c-b105ac61944e', 'La DDT', 'Poule B', '#C9A24B');
  insert into public.teams (id, tournament_id, name, group_name, color) values ('07fb8d3f-6cc3-4366-ac3a-7925934dfac5', 'b2dd9e1c-9125-4125-985c-b105ac61944e', 'Sans Pitié FC', 'Poule A', '#E9E6DF');
  update public.tournaments set winner_team_id = '532b13a3-70f3-451b-81b7-d8d2ba70b242' where id = 'b2dd9e1c-9125-4125-985c-b105ac61944e';
  insert into public.players (id, team_id, name, position) values ('097aa989-2663-4a0b-80c2-853e5e0344b7', '532b13a3-70f3-451b-81b7-d8d2ba70b242', 'Ahmad Sbeyti', null);
  insert into public.players (id, team_id, name, position) values ('78e491cf-e1bd-46ed-8a19-6f45d3c4c08a', 'd948fdfe-30a7-4fa0-8394-3965cc38fc90', 'Ali Fahda', null);
  insert into public.players (id, team_id, name, position) values ('359d8a74-0dca-4d15-aa73-30997faabd6f', '07fb8d3f-6cc3-4366-ac3a-7925934dfac5', 'Ali Lajoie', null);
  insert into public.players (id, team_id, name, position) values ('26ca1949-ea7d-4211-b8f5-be1168860da4', 'e29d079f-1960-4042-8695-2b7027801e6e', 'Ali Mohamadou', null);
  insert into public.players (id, team_id, name, position) values ('1dc52058-d6f5-4900-9ac3-351296774804', '532b13a3-70f3-451b-81b7-d8d2ba70b242', 'Ali Sbeyti', null);
  insert into public.players (id, team_id, name, position) values ('b99541e7-9047-4f11-82a8-b8490b0e32ef', '532b13a3-70f3-451b-81b7-d8d2ba70b242', 'Ali Zaiter', null);
  insert into public.players (id, team_id, name, position) values ('4345a643-66c7-444b-9d42-bcbb04af05b0', 'd948fdfe-30a7-4fa0-8394-3965cc38fc90', 'Amer Zbib', null);
  insert into public.players (id, team_id, name, position) values ('19268aed-69fb-476a-bc31-66fe9a9ce2b8', '473848df-2def-420c-b4cc-800fce7c794c', 'Atef', null);
  insert into public.players (id, team_id, name, position) values ('00a69f82-c638-43f9-8db0-5b7385415f93', 'e29d079f-1960-4042-8695-2b7027801e6e', 'Brayan Mortada', 'Gardien');
  insert into public.players (id, team_id, name, position) values ('8d4be41c-9975-49ea-b9ff-7548d71949bc', '473848df-2def-420c-b4cc-800fce7c794c', 'Daniel Bou Hamdan', 'Gardien');
  insert into public.players (id, team_id, name, position) values ('9f1d7d42-1c3c-4229-a808-4887cba318fc', '881b1eae-c458-4342-abfb-108ca22a7127', 'Dany Assaf', null);
  insert into public.players (id, team_id, name, position) values ('a80bd933-32e7-4cd9-87ca-e4d8a67deac1', '881b1eae-c458-4342-abfb-108ca22a7127', 'Hady Charif', null);
  insert into public.players (id, team_id, name, position) values ('8d95e017-7e50-45ea-8164-58a3d0bed389', '881b1eae-c458-4342-abfb-108ca22a7127', 'Hady Darwish', null);
  insert into public.players (id, team_id, name, position) values ('53064c7d-1b96-4dd7-be0f-49878f79fb57', '881b1eae-c458-4342-abfb-108ca22a7127', 'Hady Halaoui', 'Gardien');
  insert into public.players (id, team_id, name, position) values ('44a754d6-d51a-40d1-bfab-d5ed6e675e85', 'e29d079f-1960-4042-8695-2b7027801e6e', 'Hady Jaber', null);
  insert into public.players (id, team_id, name, position) values ('41e1777b-0016-4c2b-8561-ecc8560f4cb2', '473848df-2def-420c-b4cc-800fce7c794c', 'Haidar Charif', null);
  insert into public.players (id, team_id, name, position) values ('163303e6-4ded-4a34-8b47-9dd7f6d0fbaa', 'e29d079f-1960-4042-8695-2b7027801e6e', 'Hassan Hobollah', null);
  insert into public.players (id, team_id, name, position) values ('c608ea5a-5d2c-4f2f-b805-80cfe2caf724', '473848df-2def-420c-b4cc-800fce7c794c', 'Hossein Koaik', null);
  insert into public.players (id, team_id, name, position) values ('8788adf6-b509-4642-9808-1c749236e9fd', '473848df-2def-420c-b4cc-800fce7c794c', 'Imad Koaik', null);
  insert into public.players (id, team_id, name, position) values ('356a1580-b3b1-4b98-b721-a2b1f5179ae4', '473848df-2def-420c-b4cc-800fce7c794c', 'Jad Fahda', null);
  insert into public.players (id, team_id, name, position) values ('b2005f4c-4e77-4d69-8736-ca31c4a04778', 'd948fdfe-30a7-4fa0-8394-3965cc38fc90', 'Jawad Kataya', null);
  insert into public.players (id, team_id, name, position) values ('e26468eb-2f51-479d-b4d2-01519ad02a12', '07fb8d3f-6cc3-4366-ac3a-7925934dfac5', 'Mehdi Neffati', null);
  insert into public.players (id, team_id, name, position) values ('e2bd9196-8bca-4077-a260-865b9f66f591', '07fb8d3f-6cc3-4366-ac3a-7925934dfac5', 'Mohamad Ali Zreik', null);
  insert into public.players (id, team_id, name, position) values ('4ff3b391-7e9d-4991-9460-d2971732ae5a', 'e29d079f-1960-4042-8695-2b7027801e6e', 'Mohamed Baiz', null);
  insert into public.players (id, team_id, name, position) values ('84a3b151-ad4c-4fd6-a1c9-4acb4019811b', '07fb8d3f-6cc3-4366-ac3a-7925934dfac5', 'Mohamed Farhat', null);
  insert into public.players (id, team_id, name, position) values ('6bd26d24-3c7c-45a7-a398-de23649f69a9', '881b1eae-c458-4342-abfb-108ca22a7127', 'Mohamed Hamade', null);
  insert into public.players (id, team_id, name, position) values ('f3adf3c6-3811-48c0-8d4a-b2c968d76073', '532b13a3-70f3-451b-81b7-d8d2ba70b242', 'Nadir Lajoie', null);
  insert into public.players (id, team_id, name, position) values ('f7b78ad7-ed19-4571-b748-cac108081bdd', '07fb8d3f-6cc3-4366-ac3a-7925934dfac5', 'Rami Chiri', null);
  insert into public.players (id, team_id, name, position) values ('32186765-f4ae-40ca-96d2-accaa27144e2', 'd948fdfe-30a7-4fa0-8394-3965cc38fc90', 'Rami Hamdan', null);
  insert into public.players (id, team_id, name, position) values ('3b9b9547-6d4f-4010-86f3-c386c8be2c3e', 'd948fdfe-30a7-4fa0-8394-3965cc38fc90', 'Rayan Wehbi', 'Gardien');
  insert into public.players (id, team_id, name, position) values ('56fced01-1050-4213-8f9f-acb50ba4c35d', '532b13a3-70f3-451b-81b7-d8d2ba70b242', 'Rayan Zaiter', null);
  insert into public.players (id, team_id, name, position) values ('3a525a2a-e860-48fe-b1bb-cba25bd00671', 'd948fdfe-30a7-4fa0-8394-3965cc38fc90', 'Rida Nassar', null);
  insert into public.players (id, team_id, name, position) values ('496e1d16-8912-4eaa-bd51-c7d836c77fd8', '881b1eae-c458-4342-abfb-108ca22a7127', 'Roda Mehsen', null);
  insert into public.players (id, team_id, name, position) values ('ce24de5f-4fe3-4a64-b726-348bde6efdd3', 'e29d079f-1960-4042-8695-2b7027801e6e', 'Yacine Fer', null);
  insert into public.players (id, team_id, name, position) values ('89fed287-8db6-4c8e-bb1a-7c361c4494ef', '532b13a3-70f3-451b-81b7-d8d2ba70b242', 'Zein Monheim', 'Gardien');
  insert into public.players (id, team_id, name, position) values ('21dde1c0-52cd-4bcf-9640-24e63cb8e60e', '07fb8d3f-6cc3-4366-ac3a-7925934dfac5', 'Sajed Wehbi', null);
  insert into public.matches (id, tournament_id, home_team_id, away_team_id, stage, kickoff, home_score, away_score, status, motm_player_id, penalties) values ('2bdbe108-e895-4b65-a2ad-b1947e9ba174', 'b2dd9e1c-9125-4125-985c-b105ac61944e', 'd948fdfe-30a7-4fa0-8394-3965cc38fc90', '881b1eae-c458-4342-abfb-108ca22a7127', 'Poule A', '2026-12-05T20:38:40.836Z', 3, 0, 'termine', '78e491cf-e1bd-46ed-8a19-6f45d3c4c08a', null);
  insert into public.matches (id, tournament_id, home_team_id, away_team_id, stage, kickoff, home_score, away_score, status, motm_player_id, penalties) values ('30f63242-ad13-4a7c-8464-9d3b3b5878d9', 'b2dd9e1c-9125-4125-985c-b105ac61944e', 'e29d079f-1960-4042-8695-2b7027801e6e', '473848df-2def-420c-b4cc-800fce7c794c', 'Poule B', '2026-12-05T20:23:20.238Z', 0, 0, 'termine', '00a69f82-c638-43f9-8db0-5b7385415f93', null);
  insert into public.matches (id, tournament_id, home_team_id, away_team_id, stage, kickoff, home_score, away_score, status, motm_player_id, penalties) values ('e68880ac-deb1-41ca-825c-6fe0689c9910', 'b2dd9e1c-9125-4125-985c-b105ac61944e', '07fb8d3f-6cc3-4366-ac3a-7925934dfac5', 'd948fdfe-30a7-4fa0-8394-3965cc38fc90', 'Poule A', '2026-12-05T20:40:14.515Z', 1, 1, 'termine', '84a3b151-ad4c-4fd6-a1c9-4acb4019811b', null);
  insert into public.matches (id, tournament_id, home_team_id, away_team_id, stage, kickoff, home_score, away_score, status, motm_player_id, penalties) values ('c270ca46-82a4-4404-9444-b4d2849412de', 'b2dd9e1c-9125-4125-985c-b105ac61944e', '532b13a3-70f3-451b-81b7-d8d2ba70b242', 'e29d079f-1960-4042-8695-2b7027801e6e', 'Poule B', '2026-12-05T20:40:06.097Z', 1, 2, 'termine', 'ce24de5f-4fe3-4a64-b726-348bde6efdd3', null);
  insert into public.matches (id, tournament_id, home_team_id, away_team_id, stage, kickoff, home_score, away_score, status, motm_player_id, penalties) values ('1001deaf-261d-4e78-bb89-ee24561b4322', 'b2dd9e1c-9125-4125-985c-b105ac61944e', '881b1eae-c458-4342-abfb-108ca22a7127', '07fb8d3f-6cc3-4366-ac3a-7925934dfac5', 'Poule A', '2026-12-05T20:51:22.924Z', 3, 1, 'termine', '496e1d16-8912-4eaa-bd51-c7d836c77fd8', null);
  insert into public.matches (id, tournament_id, home_team_id, away_team_id, stage, kickoff, home_score, away_score, status, motm_player_id, penalties) values ('5a30b8ed-9e0b-46da-8270-053ac0b631d8', 'b2dd9e1c-9125-4125-985c-b105ac61944e', '473848df-2def-420c-b4cc-800fce7c794c', '532b13a3-70f3-451b-81b7-d8d2ba70b242', 'Poule B', '2026-12-05T20:51:42.293Z', 1, 2, 'termine', '89fed287-8db6-4c8e-bb1a-7c361c4494ef', null);
  insert into public.matches (id, tournament_id, home_team_id, away_team_id, stage, kickoff, home_score, away_score, status, motm_player_id, penalties) values ('e1fd409a-e04a-4363-a809-227011c5e074', 'b2dd9e1c-9125-4125-985c-b105ac61944e', '881b1eae-c458-4342-abfb-108ca22a7127', 'd948fdfe-30a7-4fa0-8394-3965cc38fc90', 'Poule A', '2026-12-05T21:03:37.235Z', 0, 0, 'termine', '53064c7d-1b96-4dd7-be0f-49878f79fb57', null);
  insert into public.matches (id, tournament_id, home_team_id, away_team_id, stage, kickoff, home_score, away_score, status, motm_player_id, penalties) values ('c741128f-2eb8-4b6e-8269-12d061289174', 'b2dd9e1c-9125-4125-985c-b105ac61944e', '473848df-2def-420c-b4cc-800fce7c794c', 'e29d079f-1960-4042-8695-2b7027801e6e', 'Poule B', '2026-12-05T21:04:27.770Z', 1, 0, 'termine', 'ce24de5f-4fe3-4a64-b726-348bde6efdd3', null);
  insert into public.matches (id, tournament_id, home_team_id, away_team_id, stage, kickoff, home_score, away_score, status, motm_player_id, penalties) values ('ca744e14-cbff-4fa1-8760-73e0295b54bb', 'b2dd9e1c-9125-4125-985c-b105ac61944e', 'd948fdfe-30a7-4fa0-8394-3965cc38fc90', '07fb8d3f-6cc3-4366-ac3a-7925934dfac5', 'Poule A', '2026-12-05T21:16:35.689Z', 3, 0, 'termine', '78e491cf-e1bd-46ed-8a19-6f45d3c4c08a', null);
  insert into public.matches (id, tournament_id, home_team_id, away_team_id, stage, kickoff, home_score, away_score, status, motm_player_id, penalties) values ('cec00a6a-49e2-40d9-9bc9-d1a28faaba38', 'b2dd9e1c-9125-4125-985c-b105ac61944e', 'e29d079f-1960-4042-8695-2b7027801e6e', '532b13a3-70f3-451b-81b7-d8d2ba70b242', 'Poule B', '2026-12-05T21:15:03.557Z', 0, 2, 'termine', '097aa989-2663-4a0b-80c2-853e5e0344b7', null);
  insert into public.matches (id, tournament_id, home_team_id, away_team_id, stage, kickoff, home_score, away_score, status, motm_player_id, penalties) values ('910bcf0d-4c9e-4c26-a7a0-6477d26e570e', 'b2dd9e1c-9125-4125-985c-b105ac61944e', '07fb8d3f-6cc3-4366-ac3a-7925934dfac5', '881b1eae-c458-4342-abfb-108ca22a7127', 'Poule A', '2026-12-05T21:28:54.926Z', 2, 1, 'termine', '359d8a74-0dca-4d15-aa73-30997faabd6f', null);
  insert into public.matches (id, tournament_id, home_team_id, away_team_id, stage, kickoff, home_score, away_score, status, motm_player_id, penalties) values ('192a0771-c000-44c2-869c-e1ce5b6366e0', 'b2dd9e1c-9125-4125-985c-b105ac61944e', '532b13a3-70f3-451b-81b7-d8d2ba70b242', '473848df-2def-420c-b4cc-800fce7c794c', 'Poule B', '2026-12-05T21:26:04.732Z', 0, 3, 'termine', '41e1777b-0016-4c2b-8561-ecc8560f4cb2', null);
  insert into public.matches (id, tournament_id, home_team_id, away_team_id, stage, kickoff, home_score, away_score, status, motm_player_id, penalties) values ('25cefae7-f6a2-46bb-96a7-996178c73e5f', 'b2dd9e1c-9125-4125-985c-b105ac61944e', '881b1eae-c458-4342-abfb-108ca22a7127', 'e29d079f-1960-4042-8695-2b7027801e6e', 'Barrage 1', '2026-12-05T21:44:15.894Z', 4, 1, 'termine', '9f1d7d42-1c3c-4229-a808-4887cba318fc', null);
  insert into public.matches (id, tournament_id, home_team_id, away_team_id, stage, kickoff, home_score, away_score, status, motm_player_id, penalties) values ('a75c2421-856d-4f40-82bb-a18606341a1c', 'b2dd9e1c-9125-4125-985c-b105ac61944e', '532b13a3-70f3-451b-81b7-d8d2ba70b242', '07fb8d3f-6cc3-4366-ac3a-7925934dfac5', 'Barrage 2', '2026-12-05T21:44:44.231Z', 3, 1, 'termine', '359d8a74-0dca-4d15-aa73-30997faabd6f', null);
  insert into public.matches (id, tournament_id, home_team_id, away_team_id, stage, kickoff, home_score, away_score, status, motm_player_id, penalties) values ('a4902a14-3e3c-4308-82af-fdc59170902d', 'b2dd9e1c-9125-4125-985c-b105ac61944e', 'd948fdfe-30a7-4fa0-8394-3965cc38fc90', '532b13a3-70f3-451b-81b7-d8d2ba70b242', 'Demi-finale 1', '2026-12-05T21:58:56.454Z', 0, 1, 'termine', '097aa989-2663-4a0b-80c2-853e5e0344b7', null);
  insert into public.matches (id, tournament_id, home_team_id, away_team_id, stage, kickoff, home_score, away_score, status, motm_player_id, penalties) values ('4ca272cc-196e-449a-af8a-e9227122661b', 'b2dd9e1c-9125-4125-985c-b105ac61944e', '473848df-2def-420c-b4cc-800fce7c794c', '881b1eae-c458-4342-abfb-108ca22a7127', 'Demi-finale 2', '2026-12-05T21:58:55.344Z', 3, 2, 'termine', '53064c7d-1b96-4dd7-be0f-49878f79fb57', null);
  insert into public.matches (id, tournament_id, home_team_id, away_team_id, stage, kickoff, home_score, away_score, status, motm_player_id, penalties) values ('ea1bff43-0042-4e3d-8a26-bc2b89b8bb4b', 'b2dd9e1c-9125-4125-985c-b105ac61944e', '532b13a3-70f3-451b-81b7-d8d2ba70b242', '473848df-2def-420c-b4cc-800fce7c794c', 'Finale', '2026-12-05T22:20:08.591Z', 2, 2, 'termine', '89fed287-8db6-4c8e-bb1a-7c361c4494ef', '3–1 aux tirs au but');
  insert into public.goals (match_id, player_id, team_id, minute) values ('2bdbe108-e895-4b65-a2ad-b1947e9ba174', '78e491cf-e1bd-46ed-8a19-6f45d3c4c08a', 'd948fdfe-30a7-4fa0-8394-3965cc38fc90', 1);
  insert into public.goals (match_id, player_id, team_id, minute) values ('2bdbe108-e895-4b65-a2ad-b1947e9ba174', '78e491cf-e1bd-46ed-8a19-6f45d3c4c08a', 'd948fdfe-30a7-4fa0-8394-3965cc38fc90', 1);
  insert into public.goals (match_id, player_id, team_id, minute) values ('2bdbe108-e895-4b65-a2ad-b1947e9ba174', '3a525a2a-e860-48fe-b1bb-cba25bd00671', 'd948fdfe-30a7-4fa0-8394-3965cc38fc90', 1);
  insert into public.goals (match_id, player_id, team_id, minute) values ('e68880ac-deb1-41ca-825c-6fe0689c9910', '78e491cf-e1bd-46ed-8a19-6f45d3c4c08a', 'd948fdfe-30a7-4fa0-8394-3965cc38fc90', 5);
  insert into public.goals (match_id, player_id, team_id, minute) values ('e68880ac-deb1-41ca-825c-6fe0689c9910', '84a3b151-ad4c-4fd6-a1c9-4acb4019811b', '07fb8d3f-6cc3-4366-ac3a-7925934dfac5', 6);
  insert into public.goals (match_id, player_id, team_id, minute) values ('c270ca46-82a4-4404-9444-b4d2849412de', '44a754d6-d51a-40d1-bfab-d5ed6e675e85', 'e29d079f-1960-4042-8695-2b7027801e6e', 2);
  insert into public.goals (match_id, player_id, team_id, minute) values ('c270ca46-82a4-4404-9444-b4d2849412de', '097aa989-2663-4a0b-80c2-853e5e0344b7', '532b13a3-70f3-451b-81b7-d8d2ba70b242', 5);
  insert into public.goals (match_id, player_id, team_id, minute) values ('c270ca46-82a4-4404-9444-b4d2849412de', 'ce24de5f-4fe3-4a64-b726-348bde6efdd3', 'e29d079f-1960-4042-8695-2b7027801e6e', 7);
  insert into public.goals (match_id, player_id, team_id, minute) values ('1001deaf-261d-4e78-bb89-ee24561b4322', '8d95e017-7e50-45ea-8164-58a3d0bed389', '881b1eae-c458-4342-abfb-108ca22a7127', 1);
  insert into public.goals (match_id, player_id, team_id, minute) values ('1001deaf-261d-4e78-bb89-ee24561b4322', '9f1d7d42-1c3c-4229-a808-4887cba318fc', '881b1eae-c458-4342-abfb-108ca22a7127', 2);
  insert into public.goals (match_id, player_id, team_id, minute) values ('1001deaf-261d-4e78-bb89-ee24561b4322', '84a3b151-ad4c-4fd6-a1c9-4acb4019811b', '07fb8d3f-6cc3-4366-ac3a-7925934dfac5', 3);
  insert into public.goals (match_id, player_id, team_id, minute) values ('1001deaf-261d-4e78-bb89-ee24561b4322', '496e1d16-8912-4eaa-bd51-c7d836c77fd8', '881b1eae-c458-4342-abfb-108ca22a7127', 6);
  insert into public.goals (match_id, player_id, team_id, minute) values ('5a30b8ed-9e0b-46da-8270-053ac0b631d8', '097aa989-2663-4a0b-80c2-853e5e0344b7', '532b13a3-70f3-451b-81b7-d8d2ba70b242', 2);
  insert into public.goals (match_id, player_id, team_id, minute) values ('5a30b8ed-9e0b-46da-8270-053ac0b631d8', '89fed287-8db6-4c8e-bb1a-7c361c4494ef', '532b13a3-70f3-451b-81b7-d8d2ba70b242', 4);
  insert into public.goals (match_id, player_id, team_id, minute) values ('5a30b8ed-9e0b-46da-8270-053ac0b631d8', 'c608ea5a-5d2c-4f2f-b805-80cfe2caf724', '473848df-2def-420c-b4cc-800fce7c794c', 5);
  insert into public.goals (match_id, player_id, team_id, minute) values ('c741128f-2eb8-4b6e-8269-12d061289174', '19268aed-69fb-476a-bc31-66fe9a9ce2b8', '473848df-2def-420c-b4cc-800fce7c794c', 9);
  insert into public.goals (match_id, player_id, team_id, minute) values ('ca744e14-cbff-4fa1-8760-73e0295b54bb', '78e491cf-e1bd-46ed-8a19-6f45d3c4c08a', 'd948fdfe-30a7-4fa0-8394-3965cc38fc90', 2);
  insert into public.goals (match_id, player_id, team_id, minute) values ('ca744e14-cbff-4fa1-8760-73e0295b54bb', '78e491cf-e1bd-46ed-8a19-6f45d3c4c08a', 'd948fdfe-30a7-4fa0-8394-3965cc38fc90', 7);
  insert into public.goals (match_id, player_id, team_id, minute) values ('ca744e14-cbff-4fa1-8760-73e0295b54bb', '3a525a2a-e860-48fe-b1bb-cba25bd00671', 'd948fdfe-30a7-4fa0-8394-3965cc38fc90', 9);
  insert into public.goals (match_id, player_id, team_id, minute) values ('cec00a6a-49e2-40d9-9bc9-d1a28faaba38', '097aa989-2663-4a0b-80c2-853e5e0344b7', '532b13a3-70f3-451b-81b7-d8d2ba70b242', 4);
  insert into public.goals (match_id, player_id, team_id, minute) values ('cec00a6a-49e2-40d9-9bc9-d1a28faaba38', '56fced01-1050-4213-8f9f-acb50ba4c35d', '532b13a3-70f3-451b-81b7-d8d2ba70b242', 8);
  insert into public.goals (match_id, player_id, team_id, minute) values ('910bcf0d-4c9e-4c26-a7a0-6477d26e570e', 'e2bd9196-8bca-4077-a260-865b9f66f591', '07fb8d3f-6cc3-4366-ac3a-7925934dfac5', 2);
  insert into public.goals (match_id, player_id, team_id, minute) values ('910bcf0d-4c9e-4c26-a7a0-6477d26e570e', '9f1d7d42-1c3c-4229-a808-4887cba318fc', '881b1eae-c458-4342-abfb-108ca22a7127', 5);
  insert into public.goals (match_id, player_id, team_id, minute) values ('910bcf0d-4c9e-4c26-a7a0-6477d26e570e', '359d8a74-0dca-4d15-aa73-30997faabd6f', '07fb8d3f-6cc3-4366-ac3a-7925934dfac5', 8);
  insert into public.goals (match_id, player_id, team_id, minute) values ('192a0771-c000-44c2-869c-e1ce5b6366e0', '8788adf6-b509-4642-9808-1c749236e9fd', '473848df-2def-420c-b4cc-800fce7c794c', 3);
  insert into public.goals (match_id, player_id, team_id, minute) values ('192a0771-c000-44c2-869c-e1ce5b6366e0', '19268aed-69fb-476a-bc31-66fe9a9ce2b8', '473848df-2def-420c-b4cc-800fce7c794c', 6);
  insert into public.goals (match_id, player_id, team_id, minute) values ('192a0771-c000-44c2-869c-e1ce5b6366e0', '41e1777b-0016-4c2b-8561-ecc8560f4cb2', '473848df-2def-420c-b4cc-800fce7c794c', 6);
  insert into public.goals (match_id, player_id, team_id, minute) values ('25cefae7-f6a2-46bb-96a7-996178c73e5f', '496e1d16-8912-4eaa-bd51-c7d836c77fd8', '881b1eae-c458-4342-abfb-108ca22a7127', 1);
  insert into public.goals (match_id, player_id, team_id, minute) values ('25cefae7-f6a2-46bb-96a7-996178c73e5f', '9f1d7d42-1c3c-4229-a808-4887cba318fc', '881b1eae-c458-4342-abfb-108ca22a7127', 5);
  insert into public.goals (match_id, player_id, team_id, minute) values ('25cefae7-f6a2-46bb-96a7-996178c73e5f', 'ce24de5f-4fe3-4a64-b726-348bde6efdd3', 'e29d079f-1960-4042-8695-2b7027801e6e', 6);
  insert into public.goals (match_id, player_id, team_id, minute) values ('25cefae7-f6a2-46bb-96a7-996178c73e5f', '9f1d7d42-1c3c-4229-a808-4887cba318fc', '881b1eae-c458-4342-abfb-108ca22a7127', 7);
  insert into public.goals (match_id, player_id, team_id, minute) values ('25cefae7-f6a2-46bb-96a7-996178c73e5f', '9f1d7d42-1c3c-4229-a808-4887cba318fc', '881b1eae-c458-4342-abfb-108ca22a7127', 7);
  insert into public.goals (match_id, player_id, team_id, minute) values ('a75c2421-856d-4f40-82bb-a18606341a1c', '097aa989-2663-4a0b-80c2-853e5e0344b7', '532b13a3-70f3-451b-81b7-d8d2ba70b242', 1);
  insert into public.goals (match_id, player_id, team_id, minute) values ('a75c2421-856d-4f40-82bb-a18606341a1c', '097aa989-2663-4a0b-80c2-853e5e0344b7', '532b13a3-70f3-451b-81b7-d8d2ba70b242', 3);
  insert into public.goals (match_id, player_id, team_id, minute) values ('a75c2421-856d-4f40-82bb-a18606341a1c', '56fced01-1050-4213-8f9f-acb50ba4c35d', '532b13a3-70f3-451b-81b7-d8d2ba70b242', 6);
  insert into public.goals (match_id, player_id, team_id, minute) values ('a75c2421-856d-4f40-82bb-a18606341a1c', '84a3b151-ad4c-4fd6-a1c9-4acb4019811b', '07fb8d3f-6cc3-4366-ac3a-7925934dfac5', 7);
  insert into public.goals (match_id, player_id, team_id, minute) values ('a4902a14-3e3c-4308-82af-fdc59170902d', 'f3adf3c6-3811-48c0-8d4a-b2c968d76073', '532b13a3-70f3-451b-81b7-d8d2ba70b242', 8);
  insert into public.goals (match_id, player_id, team_id, minute) values ('4ca272cc-196e-449a-af8a-e9227122661b', '8d95e017-7e50-45ea-8164-58a3d0bed389', '881b1eae-c458-4342-abfb-108ca22a7127', 5);
  insert into public.goals (match_id, player_id, team_id, minute) values ('4ca272cc-196e-449a-af8a-e9227122661b', '356a1580-b3b1-4b98-b721-a2b1f5179ae4', '473848df-2def-420c-b4cc-800fce7c794c', 7);
  insert into public.goals (match_id, player_id, team_id, minute) values ('4ca272cc-196e-449a-af8a-e9227122661b', '19268aed-69fb-476a-bc31-66fe9a9ce2b8', '473848df-2def-420c-b4cc-800fce7c794c', 8);
  insert into public.goals (match_id, player_id, team_id, minute) values ('4ca272cc-196e-449a-af8a-e9227122661b', '496e1d16-8912-4eaa-bd51-c7d836c77fd8', '881b1eae-c458-4342-abfb-108ca22a7127', 9);
  insert into public.goals (match_id, player_id, team_id, minute) values ('4ca272cc-196e-449a-af8a-e9227122661b', '41e1777b-0016-4c2b-8561-ecc8560f4cb2', '473848df-2def-420c-b4cc-800fce7c794c', 12);
  insert into public.goals (match_id, player_id, team_id, minute) values ('ea1bff43-0042-4e3d-8a26-bc2b89b8bb4b', '56fced01-1050-4213-8f9f-acb50ba4c35d', '532b13a3-70f3-451b-81b7-d8d2ba70b242', 3);
  insert into public.goals (match_id, player_id, team_id, minute) values ('ea1bff43-0042-4e3d-8a26-bc2b89b8bb4b', '19268aed-69fb-476a-bc31-66fe9a9ce2b8', '473848df-2def-420c-b4cc-800fce7c794c', 9);
  insert into public.goals (match_id, player_id, team_id, minute) values ('ea1bff43-0042-4e3d-8a26-bc2b89b8bb4b', '097aa989-2663-4a0b-80c2-853e5e0344b7', '532b13a3-70f3-451b-81b7-d8d2ba70b242', 11);
  insert into public.goals (match_id, player_id, team_id, minute) values ('ea1bff43-0042-4e3d-8a26-bc2b89b8bb4b', 'c608ea5a-5d2c-4f2f-b805-80cfe2caf724', '473848df-2def-420c-b4cc-800fce7c794c', 14);
  insert into public.awards (tournament_id, category, player_id) values ('b2dd9e1c-9125-4125-985c-b105ac61944e', 'soulier_or', '097aa989-2663-4a0b-80c2-853e5e0344b7');
  insert into public.awards (tournament_id, category, player_id) values ('b2dd9e1c-9125-4125-985c-b105ac61944e', 'meilleur_defenseur', 'b2005f4c-4e77-4d69-8736-ca31c4a04778');
  insert into public.awards (tournament_id, category, player_id) values ('b2dd9e1c-9125-4125-985c-b105ac61944e', 'meilleur_gardien', '53064c7d-1b96-4dd7-be0f-49878f79fb57');
  insert into public.awards (tournament_id, category, player_id) values ('b2dd9e1c-9125-4125-985c-b105ac61944e', 'mvp_finale', '89fed287-8db6-4c8e-bb1a-7c361c4494ef');
  insert into public.player_stats (tournament_id, player_id, goals, defender_motm, keeper_motm, keeper_clean_sheets) values ('b2dd9e1c-9125-4125-985c-b105ac61944e', '3a525a2a-e860-48fe-b1bb-cba25bd00671', 2, 1, 0, 0);
  insert into public.player_stats (tournament_id, player_id, goals, defender_motm, keeper_motm, keeper_clean_sheets) values ('b2dd9e1c-9125-4125-985c-b105ac61944e', '3b9b9547-6d4f-4010-86f3-c386c8be2c3e', 0, 0, 4, 3);
  insert into public.player_stats (tournament_id, player_id, goals, defender_motm, keeper_motm, keeper_clean_sheets) values ('b2dd9e1c-9125-4125-985c-b105ac61944e', '8788adf6-b509-4642-9808-1c749236e9fd', 1, 4, 0, 0);
  insert into public.player_stats (tournament_id, player_id, goals, defender_motm, keeper_motm, keeper_clean_sheets) values ('b2dd9e1c-9125-4125-985c-b105ac61944e', '00a69f82-c638-43f9-8db0-5b7385415f93', 0, 0, 4, 1);
  insert into public.player_stats (tournament_id, player_id, goals, defender_motm, keeper_motm, keeper_clean_sheets) values ('b2dd9e1c-9125-4125-985c-b105ac61944e', 'b2005f4c-4e77-4d69-8736-ca31c4a04778', 0, 4, 0, 0);
  insert into public.player_stats (tournament_id, player_id, goals, defender_motm, keeper_motm, keeper_clean_sheets) values ('b2dd9e1c-9125-4125-985c-b105ac61944e', '44a754d6-d51a-40d1-bfab-d5ed6e675e85', 1, 1, 0, 0);
  insert into public.player_stats (tournament_id, player_id, goals, defender_motm, keeper_motm, keeper_clean_sheets) values ('b2dd9e1c-9125-4125-985c-b105ac61944e', '496e1d16-8912-4eaa-bd51-c7d836c77fd8', 3, 2, 0, 0);
  insert into public.player_stats (tournament_id, player_id, goals, defender_motm, keeper_motm, keeper_clean_sheets) values ('b2dd9e1c-9125-4125-985c-b105ac61944e', '53064c7d-1b96-4dd7-be0f-49878f79fb57', 0, 0, 5, 1);
  insert into public.player_stats (tournament_id, player_id, goals, defender_motm, keeper_motm, keeper_clean_sheets) values ('b2dd9e1c-9125-4125-985c-b105ac61944e', 'f3adf3c6-3811-48c0-8d4a-b2c968d76073', 1, 0, 1, 0);
  insert into public.player_stats (tournament_id, player_id, goals, defender_motm, keeper_motm, keeper_clean_sheets) values ('b2dd9e1c-9125-4125-985c-b105ac61944e', '89fed287-8db6-4c8e-bb1a-7c361c4494ef', 1, 1, 2, 2);
  insert into public.player_stats (tournament_id, player_id, goals, defender_motm, keeper_motm, keeper_clean_sheets) values ('b2dd9e1c-9125-4125-985c-b105ac61944e', '84a3b151-ad4c-4fd6-a1c9-4acb4019811b', 3, 1, 0, 0);
  insert into public.player_stats (tournament_id, player_id, goals, defender_motm, keeper_motm, keeper_clean_sheets) values ('b2dd9e1c-9125-4125-985c-b105ac61944e', '8d4be41c-9975-49ea-b9ff-7548d71949bc', 0, 0, 1, 1);
  insert into public.player_stats (tournament_id, player_id, goals, defender_motm, keeper_motm, keeper_clean_sheets) values ('b2dd9e1c-9125-4125-985c-b105ac61944e', '56fced01-1050-4213-8f9f-acb50ba4c35d', 3, 1, 0, 0);
  insert into public.player_stats (tournament_id, player_id, goals, defender_motm, keeper_motm, keeper_clean_sheets) values ('b2dd9e1c-9125-4125-985c-b105ac61944e', '356a1580-b3b1-4b98-b721-a2b1f5179ae4', 1, 2, 0, 0);
  insert into public.player_stats (tournament_id, player_id, goals, defender_motm, keeper_motm, keeper_clean_sheets) values ('b2dd9e1c-9125-4125-985c-b105ac61944e', '78e491cf-e1bd-46ed-8a19-6f45d3c4c08a', 5, 0, 0, 0);
  insert into public.player_stats (tournament_id, player_id, goals, defender_motm, keeper_motm, keeper_clean_sheets) values ('b2dd9e1c-9125-4125-985c-b105ac61944e', '097aa989-2663-4a0b-80c2-853e5e0344b7', 6, 0, 0, 0);
  insert into public.player_stats (tournament_id, player_id, goals, defender_motm, keeper_motm, keeper_clean_sheets) values ('b2dd9e1c-9125-4125-985c-b105ac61944e', 'ce24de5f-4fe3-4a64-b726-348bde6efdd3', 2, 0, 0, 0);
  insert into public.player_stats (tournament_id, player_id, goals, defender_motm, keeper_motm, keeper_clean_sheets) values ('b2dd9e1c-9125-4125-985c-b105ac61944e', '8d95e017-7e50-45ea-8164-58a3d0bed389', 2, 0, 0, 0);
  insert into public.player_stats (tournament_id, player_id, goals, defender_motm, keeper_motm, keeper_clean_sheets) values ('b2dd9e1c-9125-4125-985c-b105ac61944e', '9f1d7d42-1c3c-4229-a808-4887cba318fc', 5, 0, 0, 0);
  insert into public.player_stats (tournament_id, player_id, goals, defender_motm, keeper_motm, keeper_clean_sheets) values ('b2dd9e1c-9125-4125-985c-b105ac61944e', 'c608ea5a-5d2c-4f2f-b805-80cfe2caf724', 2, 0, 0, 0);
  insert into public.player_stats (tournament_id, player_id, goals, defender_motm, keeper_motm, keeper_clean_sheets) values ('b2dd9e1c-9125-4125-985c-b105ac61944e', '19268aed-69fb-476a-bc31-66fe9a9ce2b8', 4, 0, 0, 0);
  insert into public.player_stats (tournament_id, player_id, goals, defender_motm, keeper_motm, keeper_clean_sheets) values ('b2dd9e1c-9125-4125-985c-b105ac61944e', 'e2bd9196-8bca-4077-a260-865b9f66f591', 1, 0, 0, 0);
  insert into public.player_stats (tournament_id, player_id, goals, defender_motm, keeper_motm, keeper_clean_sheets) values ('b2dd9e1c-9125-4125-985c-b105ac61944e', '359d8a74-0dca-4d15-aa73-30997faabd6f', 1, 0, 0, 0);
  insert into public.player_stats (tournament_id, player_id, goals, defender_motm, keeper_motm, keeper_clean_sheets) values ('b2dd9e1c-9125-4125-985c-b105ac61944e', '41e1777b-0016-4c2b-8561-ecc8560f4cb2', 2, 0, 0, 0);
end $$;

insert into public.season_awards (season, title, rank, player_name) values
('2025', 'Ballon d''Or', 1, 'Ali Fahda'),
('2025', 'Ballon d''Or', 2, 'Rayan Wehbi'),
('2025', 'Ballon d''Or', 3, 'Mohamed Farhat'),
('2025', 'Soulier d''or de la saison', null, 'Rayan Wehbi'),
('2025', 'Meilleur gardien de la saison', null, 'Sajed Wehbi');

-- ---------- Événements à venir ----------
insert into public.tournaments (name, edition, date, location, description, status, registrations_open, price) values
('8 vs 8 : La tactique du Coach', '2e édition', '2027-02-07 16:00:00+01', 'À définir', '2e édition, format draft : les deux entraîneurs ont composé leur équipe.', 'a_venir', false, '15 €'),
('Copa Karim', '1re édition', '2027-02-20 00:00:00+01', 'À confirmer',
 'Le tournoi du Ramadan. Iftar tous ensemble à la mosquée, puis le tournoi, puis le suhour ensemble. 6 équipes de 6 joueurs (8 s''il y a plus d''inscrits), avec un ancien par équipe. Barrages et demi-finales en aller-retour.',
 'a_venir', true, null),
('Euro 2027 — Sélection FIFAC', 'Équipe de la communauté', null, null,
 'Repérages depuis la Coupe du Monde pour former l''équipe A et l''équipe B (6 joueurs chacune) qui représenteront la communauté à l''Euro 2027 et au tournoi intercentre.',
 'a_venir', true, null);
update public.tournaments set referees = 'Bilal Reda, Alexandre Wehbi',
  description = '6 équipes, sans coachs, révélées en live sur Foot Sans Filtre. Récompenses : homme du match à chaque rencontre, Soulier d''or, meilleur gardien, meilleur défenseur et MVP de la finale.'
  where name = 'Coupe du Monde FIFAC' and edition = '6e édition';

insert into public.teams (tournament_id, name, color)
select t.id, x.name, x.color from public.tournaments t,
(values ('Les Partisans d''Al-Moustafa', '#30A46C'), ('Les Lions d''Al-Mourtada', '#E5484D'), ('Les Lumières d''Al-Zahra', '#F5D90A'),
        ('Les Chevaliers d''Al-Moujtaba', '#3E63DD'), ('Les Héros d''Al-Hussein', '#8E4EC6'), ('Les Soldats d''Al-Montazar', '#F1F1F1')) as x(name, color)
where t.name = 'Copa Karim';

-- ---------- Journal ----------
insert into public.articles (title, subtitle, body, category, published_at) values
('Le calme avant la tempête', 'Spécial 8v8 : le compte à rebours est lancé. Coach Rami et Coach Imad se livrent.', 'Spécial 8v8 : le compte à rebours est lancé. Coach Rami et Coach Imad se livrent.', 'une', '2026-12-07T09:00:00+01:00'),
('Merci à vous tous', 'La chaîne Twitch de la FIFAC débloque la monétisation. Et la Copa Karim est née : les inscriptions sont ouvertes.', 'La chaîne Twitch de la FIFAC débloque la monétisation. Et la Copa Karim est née : les inscriptions sont ouvertes.', 'une', '2026-12-06T21:00:00+01:00'),
('La DDT championne du monde', 'Le bilan de la 6e Coupe du Monde FIFAC : la finale aux tirs au but, les récompenses et les chiffres.', 'Le bilan de la 6e Coupe du Monde FIFAC : la finale aux tirs au but, les récompenses et les chiffres.', 'une', '2026-12-06T12:00:00+01:00'),
('Le président tire sa révérence', 'Communiqué officiel : la lettre du président à la famille FIFAC.', 'Communiqué officiel : la lettre du président à la famille FIFAC.', 'une', '2026-12-06T10:00:00+01:00'),
('Jour J', 'Ce soir, une équipe sera sacrée championne du monde. Le tirage des poules et les capitaines.', 'Ce soir, une équipe sera sacrée championne du monde. Le tirage des poules et les capitaines.', 'une', '2026-12-05T09:00:00+01:00'),
('Pris en otage, le président cède', 'Édition exceptionnelle : menacé et ligoté chez lui, le président de la FIFAC a fini par plier.', 'Édition exceptionnelle : menacé et ligoté chez lui, le président de la FIFAC a fini par plier.', 'une', '2026-12-02T09:00:00+01:00'),
('Les 6 équipes sont connues', 'Révélées en live : trente-six joueurs, six couleurs, une seule coupe. Et le mot du président.', 'Révélées en live : trente-six joueurs, six couleurs, une seule coupe. Et le mot du président.', 'une', '2026-12-01T22:00:00+01:00'),
('Ils ne passeront pas', 'Édition spéciale défenseurs : Jawad Kataya, Haidar Charif et Jad Fahda prennent la parole.', 'Édition spéciale défenseurs : Jawad Kataya, Haidar Charif et Jad Fahda prennent la parole.', 'une', '2026-11-30T09:00:00+01:00'),
('Six équipes, une seule coupe', 'La Coupe du Monde FIFAC s''annonce comme la plus folle. Les arbitres Bilal Reda et Alexandre Wehbi se présentent.', 'La Coupe du Monde FIFAC s''annonce comme la plus folle. Les arbitres Bilal Reda et Alexandre Wehbi se présentent.', 'une', '2026-11-27T12:00:00+01:00'),
('C’est lui la loi', 'Interview : Bilal Reda, premier arbitre officiellement dévoilé de la Coupe du Monde.', 'Interview : Bilal Reda, premier arbitre officiellement dévoilé de la Coupe du Monde.', 'une', '2026-11-27T09:00:00+01:00'),
('Objectif Euro 2027', 'Le président de la FIFAC s''est confié en conférence de presse. Et les annonces sont lourdes.', 'Le président de la FIFAC s''est confié en conférence de presse. Et les annonces sont lourdes.', 'une', '2026-11-25T21:00:00+01:00'),
('Halaoui raccroche les gants', 'Élu meilleur gardien en 2024, il veut désormais jouer… numéro 9.', 'Élu meilleur gardien en 2024, il veut désormais jouer… numéro 9.', 'une', '2026-11-22T12:00:00+01:00'),
('Neffati chez Rami, Halaoui chez Imad', 'Coup de tonnerre : le président a tranché, les deux joueurs changent d''équipe.', 'Coup de tonnerre : le président a tranché, les deux joueurs changent d''équipe.', 'une', '2026-11-22T09:00:00+01:00');

-- ---------- 8 vs 8 : les équipes du draft ----------
do $$
declare t uuid; e uuid;
begin
  select id into t from public.tournaments where name = '8 vs 8 : La tactique du Coach';
  insert into public.teams (tournament_id, name, color) values (t, 'Équipe Coach Rami', '#E5484D') returning id into e;
  insert into public.players (team_id, name, position) values (e, 'Zein Monheim', 'Gardien'), (e, 'Dany Assaf', 'Défenseur'), (e, 'Jawad Kataya', 'Défenseur'), (e, 'Mohamed Farhat', 'Défenseur'), (e, 'Ali Mohamadou', 'Milieu'), (e, 'Yacine Fer', 'Milieu'), (e, 'Haidar Charif', 'Milieu'), (e, 'Maxime Boutari', 'Attaquant'), (e, 'Ali Sbeyti', null), (e, 'Hady Darwish', null), (e, 'Rami Hamdan', null);
  insert into public.teams (tournament_id, name, color) values (t, 'Équipe Coach Imad', '#3E63DD') returning id into e;
  insert into public.players (team_id, name, position) values (e, 'Brayan Mortada', 'Gardien'), (e, 'Jad Fahda', 'Défenseur'), (e, 'Atef', 'Défenseur'), (e, 'Ali Fahda', 'Défenseur'), (e, 'Mido Brahim', 'Milieu'), (e, 'Mehdi Neffati', 'Milieu'), (e, 'Ahmad Sbeyti', 'Milieu'), (e, 'Hady Halaoui', 'Attaquant'), (e, 'Nadir Lajoie', null), (e, 'Rida Nassar', null), (e, 'Mohamed Baiz', null);
end $$;

-- ---------- Copa Karim : inscrits (sans téléphone ; le président les complète dans l'appli) ----------
insert into public.registrations (tournament_id, full_name, phone, position, paid)
select t.id, x.n, 'à compléter', x.pos, false from public.tournaments t,
(values ('Zein Monheim', 'Défenseur'),
        ('Hassan Hobollah', null),
        ('Rami Hamdan', 'Défenseur'),
        ('Atef', 'Défenseur'),
        ('Ali Zaiter', null),
        ('Daniel Bou Hamdan', 'Défenseur'),
        ('Rayan Wehbi', 'Attaquant'),
        ('Amer Zbib', null),
        ('Mohamed Baiz', 'Défenseur'),
        ('Hady Halaoui', 'Gardien'),
        ('Hussein Hobollah', null),
        ('Imad Koaik', 'Milieu'),
        ('Mohamed Farhat', null),
        ('Mohamed Hamade', 'Milieu'),
        ('Nadir Lajoie', null),
        ('Ahmad Bou Hamdan', null),
        ('Hossein Koaik', 'Attaquant'),
        ('Roda Mehsen', null),
        ('Rami Chiri', 'Milieu'),
        ('Jad Fahda', 'Défenseur'),
        ('Dany Assaf', null),
        ('Mahdi Charif', null),
        ('Ali Fahda', 'Attaquant'),
        ('Rayan Zaiter', 'Attaquant'),
        ('Ahmad Sbeyti', null),
        ('Yacine Fer', 'Attaquant')) as x(n, pos)
where t.name = 'Copa Karim';

-- La sélection pour l'Euro 2027 est faite par le président : pas d'inscription
update public.tournaments set registrations_open = false where name like 'Euro 2027%';
update public.tournaments set price = '20 €' where name = 'Copa Karim';

-- L'Euro 2027 est une sélection FIFAC (convocations, pas d'inscriptions)
update public.tournaments set selection = true where name ~* '(^|\s)euro(\s|$)|s[ée]lection';
