-- Prova de les dades d'exemple i la guia (migració 042). Es desfà sola.
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/exemple.sql
begin;
create temp table ids (k text primary key, v uuid) on commit drop;
create temp table abans (t text, n bigint) on commit drop;
grant all on ids, abans to authenticated;
create function pg_temp.id(p text) returns uuid language sql as $$ select v from ids where k = p $$;
create function pg_temp.soc(p text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', pg_temp.id(p), 'role', 'authenticated')::text, true) $$;
create function pg_temp.ok(p_que text, p_val boolean) returns void language plpgsql as $$
begin if p_val is not true then raise exception 'FALLA: %', p_que; end if; raise notice 'ok  %', p_que; end $$;
create function pg_temp.compta() returns table (t text, n bigint) language plpgsql as $$
begin
  foreach t in array array['events','anuncis','votacions','votacio_opcions','grups','grup_membres','xats','xat_missatges','xat_participants','event_rsvp','event_cotxes','caixa_moviments','forum_fils','forum_missatges','colla_llocs','actes','pressupost_partides','quotes','despeses_compartides','exemples'] loop
    execute format('select count(*) from %I', t) into n; return next;
  end loop;
end $$;

insert into ids values ('ana', gen_random_uuid()), ('bru', gen_random_uuid()), ('fora', gen_random_uuid()), ('colla', gen_random_uuid());
insert into auth.users (id, email, raw_user_meta_data) select v, k || '-exemple@exemple.test', json_build_object('nom', k)::jsonb from ids where k <> 'colla';
insert into colles (id, nom, estat, created_by) values (pg_temp.id('colla'), 'Colla exemple', 'activa', pg_temp.id('ana'));
insert into colla_membres (colla_id, user_id, rol, estat) values (pg_temp.id('colla'), pg_temp.id('ana'), 'president', 'actiu'), (pg_temp.id('colla'), pg_temp.id('bru'), 'membre', 'actiu')
  on conflict (colla_id, user_id) do update set rol = excluded.rol, estat = excluded.estat;
-- Un anunci de veres, que ha de sobreviure
insert into anuncis (colla_id, autor_id, titol, cos) values (pg_temp.id('colla'), pg_temp.id('ana'), 'De veres', 'x');
insert into abans select * from pg_temp.compta();

select pg_temp.soc('bru');
set local role authenticated;
do $$ begin
  begin perform posa_exemple(pg_temp.id('colla')); exception when others then raise notice 'ok  un membre no en pot posar'; return; end;
  raise exception 'FALLA: un membre ha posat exemples';
end $$;
select pg_temp.soc('fora');
select pg_temp.ok('qui és de fora no veu la guia', primers_passos(pg_temp.id('colla')) is null);
select pg_temp.soc('ana');
select pg_temp.ok('la guia ignora res d''exemple abans', not (primers_passos(pg_temp.id('colla'))->>'exemple')::boolean);
select posa_exemple(pg_temp.id('colla'));
select posa_exemple(pg_temp.id('colla'));
select pg_temp.ok('posar-ho dues voltes no duplica', (select count(*) = 3 from events where colla_id = pg_temp.id('colla')));
select pg_temp.ok('els exemples no marquen passos', (select (p->>'exemple')::boolean and not (p->>'event')::boolean and not (p->>'grup')::boolean and (p->>'anunci')::boolean and (p->>'gent')::boolean from primers_passos(pg_temp.id('colla')) p));
-- Algú contesta dins d'un grup d'exemple
reset role;
select pg_temp.ok('ningú deu diners', (select count(*) = 0 from quotes where colla_id = pg_temp.id('colla')));
select pg_temp.soc('bru');
set local role authenticated;
do $$ begin
  begin perform lleva_exemple(pg_temp.id('colla')); exception when others then raise notice 'ok  un membre no en pot llevar'; return; end;
  raise exception 'FALLA: un membre ha llevat exemples';
end $$;
select pg_temp.soc('ana');
select lleva_exemple(pg_temp.id('colla'));
reset role;
select pg_temp.ok('en llevar-los tot queda com estava', not exists (select * from pg_temp.compta() except select * from abans));
rollback;
