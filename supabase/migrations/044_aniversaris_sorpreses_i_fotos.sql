-- Aniversaris, events per a tots menys algú i enquestes amb fotos.

-- =====================
-- 1. ANIVERSARIS
-- =====================
-- Només dia i mes ('MM-DD'): l'edat no la sap ningú.
alter table profiles add column if not exists aniversari text;
do $$ begin
  alter table profiles add constraint profiles_aniversari_check check (aniversari ~ '^(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$');
exception when duplicate_object then null; end $$;

-- Xat per a preparar l'aniversari: hi pot entrar tota la colla menys qui fa anys
alter table xats add column if not exists aniversari_de uuid references profiles(id) on delete cascade;
alter table xats add column if not exists aniversari_dia date;
alter table xats drop constraint if exists xats_check;
alter table xats add constraint xats_check check (grup_id is not null or event_id is not null or (aniversari_de is not null and aniversari_dia is not null));
create unique index if not exists xats_un_per_aniversari on xats(colla_id, aniversari_de, aniversari_dia) where aniversari_de is not null;

-- =====================
-- 2. EVENTS PER A TOTS MENYS…
-- =====================
-- Dins de l'event, i no en una taula a banda: no hi ha cap moment en què l'exclòs el puga veure
alter table events add column if not exists exclosos uuid[] not null default '{}';

create or replace function exclos_event(p_event uuid) returns boolean as $$
  select coalesce((select auth.uid() = any(exclosos) from events where id = p_event), false);
$$ language sql security definer stable set search_path = public;

drop policy if exists "events_no_exclosos" on events;
create policy "events_no_exclosos" on events as restrictive for select using (not coalesce(auth.uid() = any(exclosos), false));
drop policy if exists "event_rsvp_no_exclosos" on event_rsvp;
create policy "event_rsvp_no_exclosos" on event_rsvp as restrictive for all using (not exclos_event(event_id)) with check (not exclos_event(event_id));

create or replace function tg_event_exclosos() returns trigger as $$
begin
  -- Qui l'organitza no es pot excloure
  select coalesce(array_agg(distinct u), '{}') into new.exclosos from unnest(coalesce(new.exclosos, '{}')) u
  where u is distinct from new.created_by and u is distinct from auth.uid();
  -- Una sorpresa no pot eixir a la pàgina pública
  if cardinality(new.exclosos) > 0 then new.visible_extern := false; new.obert_global := false; end if;
  return new;
end;
$$ language plpgsql security definer set search_path = public;
drop trigger if exists event_exclosos on events;
create trigger event_exclosos before insert or update on events
  for each row when (cardinality(new.exclosos) > 0) execute function tg_event_exclosos();

create or replace function tg_event_exclosos_fora() returns trigger as $$
begin
  delete from event_rsvp where event_id = new.id and user_id = any(new.exclosos);
  delete from xat_participants p using xats x where x.id = p.xat_id and x.event_id = new.id and p.user_id = any(new.exclosos);
  return null;
end;
$$ language plpgsql security definer set search_path = public;
drop trigger if exists event_exclosos_fora on events;
create trigger event_exclosos_fora after update of exclosos on events
  for each row when (cardinality(new.exclosos) > 0) execute function tg_event_exclosos_fora();

create or replace function pot_entrar_xat(p_xat uuid)
returns boolean as $$
  select exists (
    select 1 from xats x where x.id = p_xat and auth.uid() is not null
      and not (x.event_id is not null and exclos_event(x.event_id)) and (
      (x.grup_id is not null and es_membre_grup(x.grup_id))
      or (x.event_id is not null and x.grup_id is null and is_membre_actiu(x.colla_id))
      or (x.aniversari_de is not null and x.aniversari_de <> auth.uid() and is_membre_actiu(x.colla_id))
      or (x.event_id is not null and exists (
            select 1 from event_rsvp r join events e on e.id = r.event_id
            where r.event_id = x.event_id and r.user_id = auth.uid() and r.estat = 'apuntat'
              and (is_membre_actiu(e.colla_id) or e.obert_global or e.visible_extern)))
    )
  );
$$ language sql security definer stable set search_path = public;

create or replace function obri_xat_aniversari(p_colla uuid, p_user uuid) returns uuid as $$
declare v_xat uuid; v_md text; v_nom text; v_dia date; v_avui date := (now() at time zone 'Europe/Madrid')::date;
begin
  if p_user = auth.uid() or not is_membre_actiu(p_colla) then raise exception 'No pots entrar en este xat'; end if;
  select p.aniversari, coalesce(nullif(btrim(p.sobrenom), ''), p.nom) into v_md, v_nom
  from profiles p join colla_membres m on m.user_id = p.id
  where p.id = p_user and m.colla_id = p_colla and m.estat = 'actiu';
  if v_md is null then raise exception 'Esta persona no ha posat el seu aniversari'; end if;
  -- El més pròxim; si va ser fa poc, encara és el mateix xat
  select d into v_dia from (
    select make_date(extract(year from v_avui)::int + n, left(v_md, 2)::int, least(right(v_md, 2)::int, case when left(v_md, 2) = '02' then 28 else 31 end)) d
    from generate_series(-1, 1) n) x where d >= v_avui - 30 order by d limit 1;
  insert into xats (colla_id, titol, creador_id, aniversari_de, aniversari_dia)
  values (p_colla, left('Aniversari de ' || v_nom, 80), auth.uid(), p_user, v_dia) on conflict do nothing returning id into v_xat;
  if v_xat is not null then -- acabat de crear: hi entra tota la colla menys qui fa anys
    insert into xat_participants (xat_id, user_id)
    select v_xat, user_id from colla_membres where colla_id = p_colla and estat = 'actiu' and user_id <> p_user on conflict do nothing;
  end if;
  select id into v_xat from xats where colla_id = p_colla and aniversari_de = p_user and aniversari_dia = v_dia;
  insert into xat_participants (xat_id, user_id) values (v_xat, auth.uid()) on conflict do nothing;
  return v_xat;
end;
$$ language plpgsql security definer set search_path = public;

drop function if exists llista_xats(uuid, uuid, uuid, uuid);
create function llista_xats(
  p_grup uuid default null, p_event uuid default null, p_xat uuid default null, p_solts uuid default null)
returns table (
  id uuid, colla_id uuid, grup_id uuid, grup_nom text, grup_icona text, event_id uuid, event_inici timestamptz,
  es_general boolean, titol text, creador_id uuid, segueix boolean, silenciat boolean,
  participants bigint, no_llegits bigint, puc_moderar boolean,
  ultim_at timestamptz, ultim_text text, ultim_autor text, aniversari_de uuid
) as $$
  select x.id, x.colla_id, x.grup_id, g.nom, g.icona, x.event_id, e.data_inici,
    x.es_general, x.titol, x.creador_id, p.user_id is not null, coalesce(p.silenciat, false),
    (select count(*) from xat_participants q where q.xat_id = x.id),
    case when p.user_id is null then 0 else (
      select count(*) from xat_missatges m
      where m.xat_id = x.id and m.created_at > p.llegit_at
        and m.user_id is distinct from auth.uid() and not m.eliminat) end,
    pot_moderar_xat(x.id),
    x.ultim_at, x.ultim_text, x.ultim_autor, x.aniversari_de
  from xats x
  left join grups g on g.id = x.grup_id
  left join events e on e.id = x.event_id
  left join xat_participants p on p.xat_id = x.id and p.user_id = auth.uid()
  where (x.grup_id = p_grup or x.event_id = p_event or x.id = p_xat
         or (x.colla_id = p_solts and x.event_id is not null and p.user_id is not null
             and (x.grup_id is null or not es_membre_grup(x.grup_id))
             and greatest(e.data_inici, coalesce(e.data_fi, e.data_inici), x.ultim_at) > now() - interval '7 days')
         or (x.colla_id = p_solts and x.aniversari_de is not null and p.user_id is not null
             and (x.ultim_at is not null or x.creador_id = auth.uid()) -- als altres els ix quan algú hi escriu
             and greatest(x.aniversari_dia::timestamptz, x.ultim_at) > now() - interval '30 days'))
    and pot_entrar_xat(x.id)
  order by x.es_general desc, coalesce(x.ultim_at, x.created_at) desc
  limit 200;
$$ language sql security definer stable set search_path = public;

create or replace function primers_passos(p_colla uuid) returns jsonb as $$
  select case when not is_membre_actiu(p_colla) then null else jsonb_build_object(
    'gent',     (select count(*) > 1 from colla_membres where colla_id = p_colla and estat = 'actiu'),
    'rols',     (select count(*) > 1 from colla_membres where colla_id = p_colla and estat = 'actiu' and rol not in ('membre', 'convidat')),
    'portada',  (select portada_url is not null or coalesce(jsonb_array_length(case when jsonb_typeof(landing_blocks) = 'array' then landing_blocks end), 0) > 0 from colles where id = p_colla),
    'grup',     exists (select 1 from grups g where colla_id = p_colla and not exists (select 1 from exemples where taula = 'grups' and fila_id = g.id)),
    'anunci',   exists (select 1 from anuncis a where colla_id = p_colla and not exists (select 1 from exemples where taula = 'anuncis' and fila_id = a.id)),
    'event',    exists (select 1 from events a where colla_id = p_colla and not exists (select 1 from exemples where taula = 'events' and fila_id = a.id)),
    'connexio', exists (select 1 from colla_connexions where p_colla in (colla_origen_id, colla_desti_id)),
    'foto',     (select avatar_url is not null from profiles where id = auth.uid()),
    'aniversari', (select aniversari is not null from profiles where id = auth.uid()),
    'meugrup',  exists (select 1 from grup_membres m join grups g on g.id = m.grup_id where g.colla_id = p_colla and m.user_id = auth.uid()),
    'assistix', exists (select 1 from event_rsvp r join events a on a.id = r.event_id where a.colla_id = p_colla and r.user_id = auth.uid() and r.estat = 'apuntat'),
    'cotxe',    exists (select 1 from user_garatge where user_id = auth.uid()),
    'exemple',  exists (select 1 from exemples where colla_id = p_colla)
  ) end;
$$ language sql security definer stable set search_path = public;

-- =====================
-- 3. ENQUESTES AMB FOTOS
-- =====================
-- enquesta.fotos: una per opció (o null), en el mateix ordre
create or replace function tg_missatge_enquesta() returns trigger as $$
declare v_opcions jsonb; v_fotos jsonb;
begin
  if jsonb_typeof(new.enquesta->'opcions') is distinct from 'array' then raise exception 'Enquesta mal formada'; end if;
  select jsonb_agg(left(btrim(o), 100) order by n),
         jsonb_agg(case when new.enquesta->'fotos'->>(n - 1)::int ~ '^https://' then left(new.enquesta->'fotos'->>(n - 1)::int, 500) end order by n)
    into v_opcions, v_fotos
  from jsonb_array_elements_text(new.enquesta->'opcions') with ordinality x(o, n) where btrim(o) <> '';
  if coalesce(jsonb_array_length(v_opcions), 0) not between 2 and 12 then raise exception 'Una enquesta necessita entre 2 i 12 opcions'; end if;
  if btrim(coalesce(new.text, '')) = '' then raise exception 'Falta la pregunta'; end if;
  -- Els vots només entren per vota_enquesta()
  new.enquesta := jsonb_build_object('opcions', v_opcions, 'multi', coalesce(new.enquesta->'multi' = 'true'::jsonb, false), 'vots', '{}'::jsonb)
    || case when v_fotos @? '$[*] ? (@ != null)' then jsonb_build_object('fotos', v_fotos) else '{}'::jsonb end;
  return new;
end;
$$ language plpgsql set search_path = public;

do $$
declare f text;
begin
  foreach f in array array['obri_xat_aniversari(uuid,uuid)', 'llista_xats(uuid,uuid,uuid,uuid)'] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
