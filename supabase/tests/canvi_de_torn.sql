-- Prova de demanar un canvi de torn (migració 048). Es desfà sola.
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
insert into ids values ('ana', gen_random_uuid()), ('bru', gen_random_uuid()), ('clara', gen_random_uuid()), ('fora', gen_random_uuid()), ('colla', gen_random_uuid()), ('t1', gen_random_uuid()), ('t2', gen_random_uuid()), ('t3', gen_random_uuid()), ('vell', gen_random_uuid());
insert into auth.users (id, email, raw_user_meta_data) select v, k || '-048@exemple.test', json_build_object('nom', k)::jsonb from ids where k in ('ana', 'bru', 'clara', 'fora');
insert into colles (id, nom, estat, created_by) values (pg_temp.id('colla'), 'Colla 048', 'activa', pg_temp.id('ana'));
insert into colla_membres (colla_id, user_id, rol, estat) select pg_temp.id('colla'), v, (case k when 'ana' then 'president' else 'membre' end)::membre_rol, 'actiu' from ids where k in ('ana', 'bru', 'clara')
  on conflict (colla_id, user_id) do update set rol = excluded.rol, estat = excluded.estat;
insert into torns_neteja (id, colla_id, data_inici, data_fi) select pg_temp.id('t' || n), pg_temp.id('colla'), current_date + 7 * n, current_date + 7 * n + 6 from generate_series(1, 3) n;
insert into torns_neteja (id, colla_id, data_inici, data_fi) values (pg_temp.id('vell'), pg_temp.id('colla'), current_date - 20, current_date - 14);
insert into torn_membres (torn_id, user_id) values (pg_temp.id('t1'), pg_temp.id('ana')), (pg_temp.id('t2'), pg_temp.id('bru')), (pg_temp.id('t3'), pg_temp.id('clara')), (pg_temp.id('vell'), pg_temp.id('bru'));
create function pg_temp.de(p text) returns uuid language sql as $$ select user_id from torn_membres where torn_id = pg_temp.id(p) $$;

select pg_temp.soc('ana');
set local role authenticated;
select pg_temp.falla('no es demana per un altre', $q$select demana_canvi_torn(pg_temp.id('t2'), pg_temp.id('t1'))$q$);
select pg_temp.falla('ni per un torn passat', $q$select demana_canvi_torn(pg_temp.id('t1'), pg_temp.id('vell'))$q$);
insert into ids select 'c', demana_canvi_torn(pg_temp.id('t1'), pg_temp.id('t3'));
select pg_temp.ok('demanar-ne un altre canvia la petició', demana_canvi_torn(pg_temp.id('t1'), pg_temp.id('t2')) = pg_temp.id('c'));
select pg_temp.ok('només n''hi ha una', (select count(*) from torn_canvis) = 1);
select pg_temp.falla('no se l''accepta qui la demana', $q$select respon_canvi_torn(pg_temp.id('c'), true)$q$);
select pg_temp.falla('no s''escriu a mà', $q$update torn_canvis set amb_id = pg_temp.id('t3')$q$);
select pg_temp.soc('clara');
select pg_temp.falla('ni qui no hi té res a veure', $q$select respon_canvi_torn(pg_temp.id('c'), true)$q$);
select demana_canvi_torn(pg_temp.id('t3'), pg_temp.id('t1'));
select pg_temp.soc('fora');
select pg_temp.ok('els de fora no ho veuen', not exists (select 1 from torn_canvis));
select pg_temp.soc('bru');
select respon_canvi_torn(pg_temp.id('c'), true);
select pg_temp.ok('en acceptar, es canvien', pg_temp.de('t1') = pg_temp.id('bru') and pg_temp.de('t2') = pg_temp.id('ana') and pg_temp.de('t3') = pg_temp.id('clara'));
select pg_temp.ok('les altres peticions cauen', not exists (select 1 from torn_canvis));
insert into ids select 'c2', demana_canvi_torn(pg_temp.id('t1'), pg_temp.id('t2'));
select respon_canvi_torn(pg_temp.id('c2'), false);
select pg_temp.ok('qui ho demana ho pot retirar', not exists (select 1 from torn_canvis) and pg_temp.de('t1') = pg_temp.id('bru'));
rollback;
