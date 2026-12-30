-- El regal d'aniversari (idees, vots i qui posa diners) i el pla dels events.
-- Els diners del regal són una despesa més del Tricount, que qui fa anys no veu mai.

-- =====================
-- 1. IDEES DE REGAL
-- =====================
create table if not exists regals (
  id          uuid primary key default gen_random_uuid(),
  xat_id      uuid not null references xats(id) on delete cascade,
  user_id     uuid default auth.uid() references profiles(id) on delete set null,
  titol       text not null check (char_length(btrim(titol)) between 1 and 140),
  url         text check (url ~ '^https?://' and char_length(url) <= 1000),
  imatge_url  text check (imatge_url ~ '^https://' and char_length(imatge_url) <= 500),
  preu        numeric(10,2) check (preu > 0),
  triat       boolean not null default false,
  created_at  timestamptz not null default now()
);
create index if not exists regals_xat on regals(xat_id);
create table if not exists regal_vots (
  regal_id uuid not null references regals(id) on delete cascade,
  user_id  uuid not null default auth.uid() references profiles(id) on delete cascade,
  primary key (regal_id, user_id)
);

create or replace function pot_veure_regals(p_xat uuid) returns boolean as $$
  select exists (select 1 from xats where id = p_xat and aniversari_de is not null) and pot_entrar_xat(p_xat);
$$ language sql security definer stable set search_path = public;

alter table regals enable row level security;
alter table regal_vots enable row level security;
drop policy if exists "regals_select" on regals;
create policy "regals_select" on regals for select to authenticated using (pot_veure_regals(xat_id));
drop policy if exists "regals_insert" on regals;
create policy "regals_insert" on regals for insert to authenticated with check (user_id = auth.uid() and pot_veure_regals(xat_id));
-- Triar-lo o posar-li preu és cosa de tots
drop policy if exists "regals_update" on regals;
create policy "regals_update" on regals for update to authenticated using (pot_veure_regals(xat_id)) with check (pot_veure_regals(xat_id));
drop policy if exists "regals_delete" on regals;
create policy "regals_delete" on regals for delete to authenticated using (pot_veure_regals(xat_id) and (user_id = auth.uid() or pot_moderar_xat(xat_id)));
revoke update on regals from authenticated, anon;
grant select, insert, delete on regals to authenticated;
grant update (titol, url, imatge_url, preu, triat) on regals to authenticated;

-- El RLS de regals ja decidix quins es veuen
drop policy if exists "regal_vots_select" on regal_vots;
create policy "regal_vots_select" on regal_vots for select to authenticated using (exists (select 1 from regals r where r.id = regal_id));
drop policy if exists "regal_vots_insert" on regal_vots;
create policy "regal_vots_insert" on regal_vots for insert to authenticated with check (user_id = auth.uid() and exists (select 1 from regals r where r.id = regal_id));
drop policy if exists "regal_vots_delete" on regal_vots;
create policy "regal_vots_delete" on regal_vots for delete to authenticated using (user_id = auth.uid());
grant select, insert, delete on regal_vots to authenticated;

-- =====================
-- 2. ELS DINERS, AL TRICOUNT
-- =====================
-- Cada regal es liquida a banda: si es barrejara amb la resta de deutes, els números delatarien el secret
alter table despeses_compartides add column if not exists xat_id uuid references xats(id) on delete cascade;
create unique index if not exists despeses_un_regal_per_xat on despeses_compartides(xat_id) where xat_id is not null;
alter table liquidacions_tricount add column if not exists despesa_id uuid references despeses_compartides(id) on delete cascade;
create index if not exists liquidacions_despesa on liquidacions_tricount(despesa_id) where despesa_id is not null;

drop policy if exists "despeses_secret_regal" on despeses_compartides;
create policy "despeses_secret_regal" on despeses_compartides as restrictive for all to authenticated
  using (xat_id is null or pot_veure_regals(xat_id)) with check (xat_id is null or pot_veure_regals(xat_id));
drop policy if exists "liquidacions_secret_regal" on liquidacions_tricount;
create policy "liquidacions_secret_regal" on liquidacions_tricount as restrictive for all to authenticated
  using (despesa_id is null or exists (select 1 from despeses_compartides d where d.id = despesa_id))
  with check (despesa_id is null or exists (select 1 from despeses_compartides d where d.id = despesa_id and d.pagador_id = receptor_id and d.colla_id = liquidacions_tricount.colla_id));
-- Qui rep els diners també pot dir que ja els té
drop policy if exists "insert_liquidacions_receptor" on liquidacions_tricount;
create policy "insert_liquidacions_receptor" on liquidacions_tricount for insert to authenticated
  with check (is_membre_actiu(colla_id) and receptor_id = auth.uid());
-- Desfer un «pagat» per error (només en regals)
drop policy if exists "delete_liquidacions_regal" on liquidacions_tricount;
create policy "delete_liquidacions_regal" on liquidacions_tricount for delete to authenticated
  using (despesa_id is not null and auth.uid() in (pagador_id, receptor_id));

-- Repartix el preu del regal: crea la despesa (o la canvia) i ho diu al xat
create or replace function reparteix_regal(p_xat uuid, p_pagador uuid, p_import numeric, p_gent uuid[]) returns uuid as $$
declare v_x xats; v_d despeses_compartides; v_id uuid; v_gent uuid[]; v_nom text; v_import numeric := round(p_import, 2);
begin
  if not pot_veure_regals(p_xat) then raise exception 'No pots entrar en este xat'; end if;
  select * into v_x from xats where id = p_xat for update;
  if v_import is null or v_import <= 0 or v_import > 99999 then raise exception 'Import no vàlid'; end if;
  select coalesce(array_agg(user_id), '{}') into v_gent from colla_membres
  where colla_id = v_x.colla_id and estat = 'actiu' and user_id = any(p_gent) and user_id <> v_x.aniversari_de;
  if not exists (select 1 from unnest(v_gent) u where u <> p_pagador) then raise exception 'Falta qui posa diners'; end if;
  if p_pagador = v_x.aniversari_de or not exists (select 1 from colla_membres where colla_id = v_x.colla_id and estat = 'actiu' and user_id = p_pagador) then
    raise exception 'Qui paga ha de ser de la colla'; end if;

  select * into v_d from despeses_compartides where xat_id = p_xat;
  if v_d.id is not null then
    if auth.uid() not in (v_d.pagador_id, v_d.created_by) then raise exception 'Només ho pot canviar qui ho ha pagat'; end if;
    if exists (select 1 from liquidacions_tricount l where l.despesa_id = v_d.id
               and (v_d.pagador_id <> p_pagador or not l.pagador_id = any(v_gent))) then
      raise exception 'Ja hi ha gent que ha pagat: desfés abans eixos pagaments'; end if;
    update despeses_compartides set import = v_import, pagador_id = p_pagador where id = v_d.id;
    delete from despesa_parts where despesa_id = v_d.id;
    v_id := v_d.id;
  else
    insert into despeses_compartides (colla_id, titol, import, pagador_id, categoria, created_by, xat_id)
    values (v_x.colla_id, 'Regal · ' || v_x.titol, v_import, p_pagador, 'regal', auth.uid(), p_xat) returning id into v_id;
  end if;
  insert into despesa_parts (despesa_id, user_id) select v_id, u from unnest(v_gent) u;

  if v_d.id is null or v_d.import <> v_import or v_d.pagador_id <> p_pagador then
    select coalesce(nullif(btrim(sobrenom), ''), nom) into v_nom from profiles where id = p_pagador;
    insert into xat_missatges (xat_id, user_id, text) values (p_xat, auth.uid(),
      format('🎁 Regal: %s € entre %s. Toquen %s € per cap, a %s.', replace(v_import::text, '.', ','), cardinality(v_gent), replace(round(v_import / cardinality(v_gent), 2)::text, '.', ','), v_nom));
  end if;
  return v_id;
end;
$$ language plpgsql security definer set search_path = public;

-- =====================
-- 3. EL PLA DE L'EVENT
-- =====================
-- La festa d'aniversari de qui: així l'event, el xat secret i el regal es troben
alter table events add column if not exists aniversari_de uuid references profiles(id) on delete set null;

create or replace function pot_editar_event(p_event uuid) returns boolean as $$
  select exists (select 1 from events where id = p_event and (created_by = auth.uid() or is_comissio(colla_id)) and not coalesce(auth.uid() = any(exclosos), false));
$$ language sql security definer stable set search_path = public;
create or replace function membre_de_event(p_event uuid) returns boolean as $$
  select exists (select 1 from events where id = p_event and is_membre_actiu(colla_id));
$$ language sql security definer stable set search_path = public;

create table if not exists event_passos (
  id         uuid primary key default gen_random_uuid(),
  event_id   uuid not null references events(id) on delete cascade,
  hora       text check (hora ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  emoji      text not null default '📍' check (char_length(emoji) <= 40),
  titol      text not null check (char_length(btrim(titol)) between 1 and 60),
  lloc       text check (char_length(lloc) <= 200),
  lloc_lat   double precision,
  lloc_lng   double precision,
  nota       text check (char_length(nota) <= 200),
  amagat_a   uuid[] not null default '{}',
  created_at timestamptz not null default now()
);
create index if not exists event_passos_event on event_passos(event_id);
alter table event_passos enable row level security;
-- Un pas secret només el veu gent de la colla: sense sessió, qui fa anys també el podria llegir
drop policy if exists "event_passos_select" on event_passos;
create policy "event_passos_select" on event_passos for select using (
  exists (select 1 from events e where e.id = event_id)
  and (cardinality(amagat_a) = 0 or (auth.uid() is not null and not auth.uid() = any(amagat_a) and membre_de_event(event_id))));
drop policy if exists "event_passos_insert" on event_passos;
create policy "event_passos_insert" on event_passos for insert to authenticated with check (pot_editar_event(event_id) and not auth.uid() = any(amagat_a));
drop policy if exists "event_passos_update" on event_passos;
create policy "event_passos_update" on event_passos for update to authenticated
  using (pot_editar_event(event_id) and not auth.uid() = any(amagat_a)) with check (pot_editar_event(event_id) and not auth.uid() = any(amagat_a));
drop policy if exists "event_passos_delete" on event_passos;
create policy "event_passos_delete" on event_passos for delete to authenticated using (pot_editar_event(event_id) and not auth.uid() = any(amagat_a));
grant select on event_passos to anon, authenticated;
grant insert, update, delete on event_passos to authenticated;

revoke execute on function reparteix_regal(uuid, uuid, numeric, uuid[]) from public, anon;
grant execute on function reparteix_regal(uuid, uuid, numeric, uuid[]) to authenticated;

do $$
declare t text;
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then return; end if;
  foreach t in array array['regals', 'event_passos', 'liquidacions_tricount'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
