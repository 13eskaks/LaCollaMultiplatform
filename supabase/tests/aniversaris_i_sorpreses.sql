-- Prova d'aniversaris, events amb exclosos i fotos a les enquestes (migració 044). Es desfà sola.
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
insert into ids values ('ana', gen_random_uuid()), ('bru', gen_random_uuid()), ('fora', gen_random_uuid()), ('colla', gen_random_uuid()), ('m', gen_random_uuid()), ('e', gen_random_uuid()), ('eg', gen_random_uuid());
insert into auth.users (id, email, raw_user_meta_data) select v, k || '-044@exemple.test', json_build_object('nom', k)::jsonb from ids where k in ('ana', 'bru', 'fora');
insert into colles (id, nom, estat, created_by) values (pg_temp.id('colla'), 'Colla 044', 'activa', pg_temp.id('ana'));
insert into colla_membres (colla_id, user_id, rol, estat) values (pg_temp.id('colla'), pg_temp.id('ana'), 'president', 'actiu'), (pg_temp.id('colla'), pg_temp.id('bru'), 'membre', 'actiu')
  on conflict (colla_id, user_id) do update set rol = excluded.rol, estat = excluded.estat;

select pg_temp.soc('ana');
set local role authenticated;
insert into ids select 'grup', crear_grup(pg_temp.id('colla'), 'G', null, 'heart', 'colla', true);
insert into ids select 'xat', id from xats where grup_id = pg_temp.id('grup');

update profiles set aniversari = '02-29' where id = pg_temp.id('ana');
select pg_temp.falla('data impossible', $q$update profiles set aniversari = '13-01' where id = auth.uid()$q$);
select pg_temp.falla('el meu propi xat', $q$select obri_xat_aniversari(pg_temp.id('colla'), auth.uid())$q$);
select pg_temp.falla('qui no ha posat aniversari', $q$select obri_xat_aniversari(pg_temp.id('colla'), pg_temp.id('bru'))$q$);
select pg_temp.soc('bru');
insert into ids select 'xa', obri_xat_aniversari(pg_temp.id('colla'), pg_temp.id('ana'));
select pg_temp.ok('obrir-lo dues voltes és el mateix', obri_xat_aniversari(pg_temp.id('colla'), pg_temp.id('ana')) = pg_temp.id('xa'));
insert into xat_missatges (xat_id, user_id, text) values (pg_temp.id('xa'), auth.uid(), 'Li comprem un pastís?');
select pg_temp.ok('ix a la llista de xats', exists (select 1 from llista_xats(p_solts => pg_temp.id('colla')) where id = pg_temp.id('xa') and aniversari_de = pg_temp.id('ana')));
select pg_temp.ok('hi és tota la colla menys qui fa anys', not exists (select 1 from llista_participants(pg_temp.id('xa')) where user_id = pg_temp.id('ana')) and exists (select 1 from llista_participants(pg_temp.id('xa')) where user_id = auth.uid()));
select pg_temp.soc('ana');
select pg_temp.ok('la presidenta, que fa anys, no el veu', not exists (select 1 from xats where id = pg_temp.id('xa')) and not exists (select 1 from xat_missatges where xat_id = pg_temp.id('xa')) and not exists (select 1 from llista_xats(p_xat => pg_temp.id('xa'))));
select pg_temp.falla('ni hi pot escriure', $q$insert into xat_missatges (xat_id, user_id, text) values (pg_temp.id('xa'), auth.uid(), 'eh')$q$);
select pg_temp.soc('fora');
select pg_temp.falla('qui és de fora no hi entra', $q$select obri_xat_aniversari(pg_temp.id('colla'), pg_temp.id('ana'))$q$);

select pg_temp.soc('ana');
insert into events (id, colla_id, titol, data_inici, visible_extern, exclosos) values (pg_temp.id('e'), pg_temp.id('colla'), 'Sorpresa', now() + interval '1 day', true, array[pg_temp.id('bru'), pg_temp.id('ana')]);
insert into events (id, colla_id, titol, data_inici, grup_id) values (pg_temp.id('eg'), pg_temp.id('colla'), 'Del grup', now() + interval '1 day', pg_temp.id('grup'));
select pg_temp.ok('qui l''organitza no s''exclou i no és públic', (select exclosos = array[pg_temp.id('bru')] and not visible_extern from events where id = pg_temp.id('e')));
select pg_temp.soc('bru');
select pg_temp.ok('l''exclòs no veu ni event ni xat', not exists (select 1 from events where id = pg_temp.id('e')) and not exists (select 1 from xats where event_id = pg_temp.id('e')));
select pg_temp.falla('ni s''hi pot apuntar', $q$insert into event_rsvp (event_id, user_id, estat) values (pg_temp.id('e'), auth.uid(), 'apuntat')$q$);
insert into event_rsvp (event_id, user_id, estat) values (pg_temp.id('eg'), auth.uid(), 'apuntat');
select pg_temp.soc('ana');
update events set exclosos = array[pg_temp.id('bru')] where id = pg_temp.id('eg');
select pg_temp.ok('en excloure''l després, es desapunta', not exists (select 1 from event_rsvp where event_id = pg_temp.id('eg') and user_id = pg_temp.id('bru')));
select pg_temp.soc('bru');
select pg_temp.ok('i ja no el veu, encara que siga del grup', not exists (select 1 from events where id = pg_temp.id('eg')) and not exists (select 1 from xats where event_id = pg_temp.id('eg')) and exists (select 1 from xats where id = pg_temp.id('xat')));

insert into xat_missatges (id, xat_id, user_id, text, enquesta) values (pg_temp.id('m'), pg_temp.id('xat'), auth.uid(), 'Quines?', '{"opcions":["A"," ","B"],"fotos":["https://x/a.jpg","https://x/no.jpg","javascript:1"]}');
select pg_temp.ok('les fotos seguixen la seua opció', (select enquesta->'fotos' = '["https://x/a.jpg", null]' and enquesta->'opcions' = '["A","B"]' from xat_missatges where id = pg_temp.id('m')));
select pg_temp.ok('primers passos: aniversari', (primers_passos(pg_temp.id('colla'))->>'aniversari')::boolean = false);
rollback;
