-- Prova del cost del viatge, els tipus de cotxe i l'ordre del pla (migració 046). Es desfà sola.
begin;
create temp table ids (k text primary key, v uuid) on commit drop;
grant all on ids to authenticated;
create function pg_temp.id(p text) returns uuid language sql as $$ select v from ids where k = p $$;
create function pg_temp.soc(p text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', pg_temp.id(p), 'role', 'authenticated')::text, true) $$;
create function pg_temp.ok(p_que text, p_val boolean) returns void language plpgsql as $$
begin if p_val is not true then raise exception 'FALLA: %', p_que; end if; raise notice 'ok  %', p_que; end $$;

create function pg_temp.falla(p_que text, p_sql text) returns void language plpgsql as $$
begin
  begin execute p_sql; exception when others then raise notice 'ok  % (%)', p_que, sqlerrm; return; end;
  raise exception 'FALLA: % — hauria d''haver estat rebutjat', p_que;
end $$;
insert into ids values ('ana', gen_random_uuid()), ('bru', gen_random_uuid()), ('clara', gen_random_uuid()), ('fora', gen_random_uuid()), ('colla', gen_random_uuid()), ('e', gen_random_uuid()), ('c', gen_random_uuid());
insert into auth.users (id, email, raw_user_meta_data) select v, k || '-046@exemple.test', json_build_object('nom', k)::jsonb from ids where k in ('ana', 'bru', 'clara', 'fora');
insert into colles (id, nom, estat, created_by) values (pg_temp.id('colla'), 'Colla 046', 'activa', pg_temp.id('ana'));
insert into colla_membres (colla_id, user_id, rol, estat) select pg_temp.id('colla'), v, (case k when 'ana' then 'president' else 'membre' end)::membre_rol, 'actiu' from ids where k in ('ana', 'bru', 'clara')
  on conflict (colla_id, user_id) do update set rol = excluded.rol, estat = excluded.estat;

insert into events (id, colla_id, titol, data_inici, created_by, exclosos) values (pg_temp.id('e'), pg_temp.id('colla'), 'Sorpresa de Clara', '2027-03-01 23:30+01', pg_temp.id('ana'), array[pg_temp.id('clara')]);
insert into event_cotxes (id, event_id, conductor_id, afegit_per, places_totals, tipus) values (pg_temp.id('c'), pg_temp.id('e'), pg_temp.id('bru'), pg_temp.id('bru'), 4, 'suv');

select pg_temp.soc('bru');
set local role authenticated;
insert into user_garatge (user_id, color, tipus, consum, electric) values (auth.uid(), '#fff', 'moto', 3.5, false);
-- Editar el cotxe de l'event (047)
update event_cotxes set places_totals = 3, color = '#000' where id = pg_temp.id('c');
select pg_temp.ok('qui conduïx canvia les places', (select places_totals from event_cotxes where id = pg_temp.id('c')) = 3);
select pg_temp.falla('però no passa el cotxe a un altre', $q$update event_cotxes set conductor_id = pg_temp.id('ana')$q$);
select pg_temp.soc('ana');
update event_cotxes set places_totals = 1;
select pg_temp.ok('qui no conduïx no el canvia', (select places_totals from event_cotxes where id = pg_temp.id('c')) = 3);
select pg_temp.soc('bru');
select pg_temp.falla('un consum impossible', $q$update user_garatge set consum = 0$q$);
select pg_temp.falla('no es repartix si va sol', $q$select guarda_viatge(pg_temp.id('c'), 100, 6, false, 1.5, true)$q$);
select pg_temp.ok('es pot guardar sense repartir', guarda_viatge(pg_temp.id('c'), 100, 6, false, 1.5, false) is null);
select pg_temp.ok('i queda desat', (select km from viatges) = 100);
insert into event_cotxe_passatgers (cotxe_id, user_id) values (pg_temp.id('c'), pg_temp.id('ana'));
insert into event_cotxe_passatgers (cotxe_id, nom_extern) values (pg_temp.id('c'), 'Cosí');
insert into ids select 'd', guarda_viatge(pg_temp.id('c'), 100, 6, false, 1.5, true);
select pg_temp.ok('9 € al Tricount, a nom de qui conduïx', (select import = 9 and pagador_id = auth.uid() and categoria = 'transport' from despeses_compartides where id = pg_temp.id('d')));
select pg_temp.ok('la data és la d''ací', (select data = '2027-03-01' from despeses_compartides where id = pg_temp.id('d')));
select pg_temp.ok('el títol no delata la sorpresa', (select titol = 'Viatge en cotxe' from despeses_compartides where id = pg_temp.id('d')));
select pg_temp.ok('la part del de fora és de qui conduïx', (select pes = 2 from despesa_parts where despesa_id = pg_temp.id('d') and user_id = auth.uid()) and (select count(*) from despesa_parts where despesa_id = pg_temp.id('d')) = 2);
select pg_temp.ok('canviar els km actualitza la mateixa', guarda_viatge(pg_temp.id('c'), 200, 6, false, 1.5, false) = pg_temp.id('d'));
select pg_temp.ok('amb el preu nou', (select import from despeses_compartides where id = pg_temp.id('d')) = 18);
select pg_temp.falla('no s''escriu a mà', $q$update viatges set km = 1$q$);
delete from despeses_compartides where id = pg_temp.id('d');
select pg_temp.ok('si s''esborra del Tricount, es pot tornar a repartir', (select despesa_id is null from viatges));
select pg_temp.soc('ana');
select pg_temp.ok('els altres no veuen el viatge', not exists (select 1 from viatges));
select pg_temp.falla('ni el canvien', $q$select guarda_viatge(pg_temp.id('c'), 5, 6, false, 1.5, false)$q$);
insert into event_passos (event_id, titol, dia, ordre) values (pg_temp.id('e'), 'Esmorzar', 1, 1);
select pg_temp.ok('un pas l''endemà', exists (select 1 from event_passos where dia = 1));
select pg_temp.falla('no fa mesos després', $q$insert into event_passos (event_id, titol, dia) values (pg_temp.id('e'), 'x', 90)$q$);
rollback;
