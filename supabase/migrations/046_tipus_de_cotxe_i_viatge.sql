-- Tipus de cotxe, consum opcional i què costa el viatge a un event.

alter table user_garatge add column if not exists tipus text;
alter table user_garatge add column if not exists consum numeric(4,1);   -- L (o kWh) cada 100 km
alter table user_garatge add column if not exists electric boolean not null default false;
alter table event_cotxes add column if not exists tipus text;
do $$ begin
  alter table user_garatge add constraint user_garatge_consum_check check (consum > 0 and consum <= 99);
exception when duplicate_object then null; end $$;
do $$ begin
  alter table user_garatge add constraint user_garatge_tipus_check check (char_length(tipus) <= 20);
exception when duplicate_object then null; end $$;
do $$ begin
  alter table event_cotxes add constraint event_cotxes_tipus_check check (char_length(tipus) <= 20);
exception when duplicate_object then null; end $$;

-- Només el veu qui conduïx. S'escriu per guarda_viatge().
create table if not exists viatges (
  cotxe_id   uuid primary key references event_cotxes(id) on delete cascade,
  user_id    uuid not null references profiles(id) on delete cascade,
  km         numeric(6,1) not null check (km > 0),
  consum     numeric(4,1) not null check (consum > 0),
  electric   boolean not null default false,
  preu       numeric(5,3) not null check (preu > 0),
  despesa_id uuid references despeses_compartides(id) on delete set null
);
alter table viatges enable row level security;
drop policy if exists "viatges_select" on viatges;
create policy "viatges_select" on viatges for select to authenticated using (user_id = auth.uid());
revoke insert, update, delete on viatges from anon, authenticated;
grant select on viatges to authenticated;

-- Guarda el viatge i, si es vol, el repartix al Tricount entre qui va al cotxe.
-- Si ja estava repartit, el posa al dia.
create or replace function guarda_viatge(p_cotxe uuid, p_km numeric, p_consum numeric, p_electric boolean, p_preu numeric, p_repartix boolean) returns uuid as $$
declare v_c event_cotxes; v_e events; v_despesa uuid; v_import numeric; v_gent uuid[]; v_fora int;
begin
  select * into v_c from event_cotxes where id = p_cotxe for update;
  if v_c.id is null or v_c.conductor_id is distinct from auth.uid() then raise exception 'Només ho pot fer qui conduïx'; end if;
  if p_km is null or p_km <= 0 or p_km > 9999 or p_consum is null or p_consum <= 0 or p_consum > 99 or p_preu is null or p_preu <= 0 or p_preu > 20 then
    raise exception 'Dades no vàlides'; end if;
  v_import := round(p_km * p_consum / 100 * p_preu, 2);
  select * into v_e from events where id = v_c.event_id;
  select despesa_id into v_despesa from viatges where cotxe_id = p_cotxe;

  if (p_repartix or v_despesa is not null) and v_import > 0 then
    if not is_membre_actiu(v_e.colla_id) then raise exception 'No eres de la colla'; end if;
    select coalesce(array_agg(distinct p.user_id) filter (where m.user_id is not null), '{}'), count(*) filter (where m.user_id is null) into v_gent, v_fora
    from event_cotxe_passatgers p left join colla_membres m on m.user_id = p.user_id and m.colla_id = v_e.colla_id and m.estat = 'actiu'
    where p.cotxe_id = p_cotxe and p.user_id is distinct from auth.uid();
    if v_despesa is null and cardinality(v_gent) = 0 then raise exception 'No hi ha ningú de la colla al cotxe'; end if;
    if v_despesa is null then
      -- Si l'event és una sorpresa, el títol no el pot delatar
      insert into despeses_compartides (colla_id, titol, import, pagador_id, categoria, created_by, data)
      values (v_e.colla_id, case when cardinality(v_e.exclosos) > 0 then 'Viatge en cotxe' else left('Viatge · ' || v_e.titol, 100) end,
              v_import, auth.uid(), 'transport', auth.uid(), (v_e.data_inici at time zone 'Europe/Madrid')::date)
      returning id into v_despesa;
    else
      update despeses_compartides set import = v_import where id = v_despesa;
      delete from despesa_parts where despesa_id = v_despesa;
    end if;
    -- La part dels de fora de la colla se la queda qui conduïx: al Tricount no hi són
    insert into despesa_parts (despesa_id, user_id, pes) values (v_despesa, auth.uid(), 1 + v_fora);
    insert into despesa_parts (despesa_id, user_id) select v_despesa, u from unnest(v_gent) u;
  end if;

  insert into viatges (cotxe_id, user_id, km, consum, electric, preu, despesa_id)
  values (p_cotxe, auth.uid(), p_km, p_consum, coalesce(p_electric, false), p_preu, v_despesa)
  on conflict (cotxe_id) do update set km = excluded.km, consum = excluded.consum, electric = excluded.electric, preu = excluded.preu, despesa_id = excluded.despesa_id;
  return v_despesa;
end;
$$ language plpgsql security definer set search_path = public;
revoke execute on function guarda_viatge(uuid, numeric, numeric, boolean, numeric, boolean) from public, anon;
grant execute on function guarda_viatge(uuid, numeric, numeric, boolean, numeric, boolean) to authenticated;

-- El pla: passos en altres dies i en l'ordre que es vulga
alter table event_passos add column if not exists dia smallint not null default 0;       -- 0: el dia que comença l'event
do $$ begin
  alter table event_passos add constraint event_passos_dia_check check (dia between 0 and 60);
exception when duplicate_object then null; end $$;
do $$ begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'event_passos' and column_name = 'ordre') then
    alter table event_passos add column ordre double precision not null default 0;
    -- Els que ja hi eren, com es veien: per hora, la matinada al final i els que no en tenen darrere
    update event_passos p set ordre = x.n from (
      select id, row_number() over (partition by event_id order by hora is null, hora < '06:00', hora, created_at) n from event_passos) x where x.id = p.id;
  end if;
end $$;
