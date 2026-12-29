-- Prova d'enquestes, participants i quotes periòdiques (migració 043). Es desfà sola.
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
insert into ids values ('ana', gen_random_uuid()), ('bru', gen_random_uuid()), ('fora', gen_random_uuid()), ('colla', gen_random_uuid()), ('m', gen_random_uuid());
insert into auth.users (id, email, raw_user_meta_data) select v, k || '-043@exemple.test', json_build_object('nom', k)::jsonb from ids where k not in ('colla', 'm');
insert into colles (id, nom, estat, created_by) values (pg_temp.id('colla'), 'Colla 043', 'activa', pg_temp.id('ana'));
insert into colla_membres (colla_id, user_id, rol, estat) values (pg_temp.id('colla'), pg_temp.id('ana'), 'president', 'actiu'), (pg_temp.id('colla'), pg_temp.id('bru'), 'membre', 'actiu')
  on conflict (colla_id, user_id) do update set rol = excluded.rol, estat = excluded.estat;

select pg_temp.soc('ana');
set local role authenticated;
insert into ids select 'grup', crear_grup(pg_temp.id('colla'), 'G', null, 'heart', 'colla', true);
insert into ids select 'xat', id from xats where grup_id = pg_temp.id('grup');
insert into xat_missatges (id, xat_id, user_id, text, enquesta) values (pg_temp.id('m'), pg_temp.id('xat'), pg_temp.id('ana'), 'Quan?', '{"opcions":["Dv"," ","Ds"],"multi":false,"vots":{"x":{"o":[0]}}}');
select pg_temp.ok('es descarten opcions buides i vots colats', (select enquesta = '{"opcions":["Dv","Ds"],"multi":false,"vots":{}}' from xat_missatges where id = pg_temp.id('m')));
select pg_temp.falla('una sola opció', $q$insert into xat_missatges (xat_id, user_id, text, enquesta) values (pg_temp.id('xat'), pg_temp.id('ana'), 'Q', '{"opcions":["A"]}')$q$);
select vota_enquesta(pg_temp.id('m'), '{0}');
select pg_temp.soc('bru');
select vota_enquesta(pg_temp.id('m'), '{0}'); select vota_enquesta(pg_temp.id('m'), '{1}');
select pg_temp.ok('cadascú un vot, i es pot canviar', (select enquesta->'vots'->pg_temp.id('bru')::text->'o' = '[1]' and (select count(*) = 2 from jsonb_object_keys(enquesta->'vots')) from xat_missatges where id = pg_temp.id('m')));
select pg_temp.falla('dos opcions en una de resposta única', $q$select vota_enquesta(pg_temp.id('m'), '{0,1}')$q$);
select vota_enquesta(pg_temp.id('m'), '{}');
select pg_temp.ok('es pot llevar el vot', (select not enquesta->'vots' ? pg_temp.id('bru')::text from xat_missatges where id = pg_temp.id('m')));
select pg_temp.ok('participants visibles', (select count(*) = 2 from llista_participants(pg_temp.id('xat'))));
select pg_temp.falla('un membre no crea quotes periòdiques', $q$insert into quotes_periodiques (colla_id, concepte, import, periodicitat, inici, propera) values (pg_temp.id('colla'), 'x', 1, 'mensual', current_date, current_date)$q$);
select pg_temp.soc('fora');
select pg_temp.falla('qui és de fora no vota', $q$select vota_enquesta(pg_temp.id('m'), '{0}')$q$);
select pg_temp.ok('ni veu els participants', (select count(*) = 0 from llista_participants(pg_temp.id('xat'))));
select pg_temp.soc('ana');
select elimina_missatge(pg_temp.id('m'));
select pg_temp.ok('en eliminar desapareix l''enquesta', (select enquesta is null from xat_missatges where id = pg_temp.id('m')));

insert into quotes_periodiques (colla_id, concepte, import, periodicitat, inici, propera, dies_termini) values (pg_temp.id('colla'), 'Mensual', 10, 'mensual', '2026-08-31', '2026-08-31', 15);
insert into quotes_periodiques (colla_id, user_ids, concepte, import, periodicitat, inici, propera) values (pg_temp.id('colla'), array[pg_temp.id('bru')], 'Anual', 50, 'anual', current_date + 40, current_date + 40);
select pg_temp.soc('fora');
select pg_temp.ok('qui és de fora no en genera', genera_quotes(pg_temp.id('colla')) = 0);
select pg_temp.soc('bru');
select pg_temp.ok('genera les que toquen', genera_quotes(pg_temp.id('colla')) >= 8);
select pg_temp.ok('i no les repetix', genera_quotes(pg_temp.id('colla')) = 0);
select pg_temp.ok('el 31 torna al 31', (select array_agg(distinct periode order by periode) @> array['2026-08-31','2026-09-30','2026-10-31']::date[] from quotes where colla_id = pg_temp.id('colla')));
select pg_temp.ok('amb el seu venciment', (select bool_and(data_limit = periode + 15) from quotes where colla_id = pg_temp.id('colla')));
select pg_temp.ok('la futura encara no', not exists (select 1 from quotes where colla_id = pg_temp.id('colla') and concepte = 'Anual'));
select pg_temp.soc('ana');
delete from quotes_periodiques where colla_id = pg_temp.id('colla');
select pg_temp.ok('en parar-la es conserven les fetes', (select count(*) >= 8 from quotes where colla_id = pg_temp.id('colla')));
rollback;
