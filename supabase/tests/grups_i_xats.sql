-- Prova dels permisos de grups i subxats (migracions 038 i 039).
-- Tot va dins d'una transacció que es desfà: no deixa res a la base de dades.
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/grups_i_xats.sql
begin;

create temp table ids (k text primary key, v uuid) on commit drop;
grant all on ids to authenticated;

create function pg_temp.id(p text) returns uuid language sql as $$ select v from ids where k = p $$;
create function pg_temp.soc(p text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', pg_temp.id(p), 'role', 'authenticated')::text, true);
end $$;
create function pg_temp.ok(p_que text, p_val boolean) returns void language plpgsql as $$
begin
  if p_val is not true then raise exception 'FALLA: %', p_que; end if;
  raise notice 'ok  %', p_que;
end $$;
create function pg_temp.falla(p_que text, p_sql text) returns void language plpgsql as $$
begin
  begin execute p_sql;
  exception when others then raise notice 'ok  % (%)', p_que, sqlerrm; return; end;
  raise exception 'FALLA: % — hauria d''haver estat rebutjat', p_que;
end $$;

insert into ids values ('ana', gen_random_uuid()), ('bru', gen_random_uuid()), ('cla', gen_random_uuid()), ('fora', gen_random_uuid());
insert into auth.users (id, email, raw_user_meta_data)
select v, k || '-prova@exemple.test', json_build_object('nom', k)::jsonb from ids;
insert into ids values ('colla', gen_random_uuid());
insert into colles (id, nom, estat, created_by) values (pg_temp.id('colla'), 'Colla de prova', 'activa', pg_temp.id('ana'));
insert into colla_membres (colla_id, user_id, rol, estat) values
  (pg_temp.id('colla'), pg_temp.id('ana'), 'president', 'actiu'),
  (pg_temp.id('colla'), pg_temp.id('bru'), 'membre', 'actiu'),
  (pg_temp.id('colla'), pg_temp.id('cla'), 'membre', 'actiu');

set local role authenticated;

-- Crear grup
select pg_temp.soc('bru');
insert into ids values ('sports', crear_grup(pg_temp.id('colla'), 'Sports'));
select pg_temp.ok('qui crea el grup n''és admin', (select rol = 'admin' from grup_membres where grup_id = pg_temp.id('sports')));
insert into ids select 'general', id from llista_xats(pg_temp.id('sports')) where es_general;
select pg_temp.ok('el grup naix amb el xat general', pg_temp.id('general') is not null);

-- Visibilitat: colla
select pg_temp.soc('cla');
select pg_temp.ok('la colla veu el grup per descobrir-lo', exists (select 1 from llista_grups(pg_temp.id('colla')) where id = pg_temp.id('sports') and not soc_membre));
select pg_temp.ok('sense entrar no veu els xats', not exists (select 1 from llista_xats(pg_temp.id('sports'))));
select pg_temp.falla('sense entrar no pot escriure', format('insert into xat_missatges (xat_id, user_id, text) values (%L, %L, ''hola'')', pg_temp.id('general'), pg_temp.id('cla')));
select pg_temp.falla('ningú es fa admin sol', format('insert into grup_membres (grup_id, user_id, rol) values (%L, %L, ''admin'')', pg_temp.id('sports'), pg_temp.id('cla')));
select pg_temp.soc('fora');
select pg_temp.ok('de fora no es veu un grup intern', not exists (select 1 from llista_grups() where id = pg_temp.id('sports')));
select pg_temp.falla('de fora no s''hi pot entrar', format('insert into grup_membres (grup_id, user_id) values (%L, %L)', pg_temp.id('sports'), pg_temp.id('fora')));

-- Event dins del grup → subxat propi
select pg_temp.soc('cla');
insert into grup_membres (grup_id, user_id) values (pg_temp.id('sports'), pg_temp.id('cla'));
select pg_temp.soc('bru');
insert into ids values ('partit', gen_random_uuid());
insert into events (id, colla_id, titol, data_inici, grup_id) values (pg_temp.id('partit'), pg_temp.id('colla'), 'Partit', now() + interval '1 day', pg_temp.id('sports'));
insert into event_rsvp (event_id, user_id, estat) values (pg_temp.id('partit'), pg_temp.id('bru'), 'apuntat');
insert into ids select 'xpartit', id from llista_xats(null, pg_temp.id('partit'));
select pg_temp.ok('l''event té el seu xat dins del grup', (select grup_id = pg_temp.id('sports') and segueix from llista_xats(null, pg_temp.id('partit'))));
insert into xat_missatges (xat_id, user_id, text) values (pg_temp.id('xpartit'), pg_temp.id('bru'), 'Qui porta el baló?');

select pg_temp.soc('cla');
select pg_temp.ok('el xat de l''event NO molesta a qui no hi va', (select no_llegits = 0 from llista_grups(pg_temp.id('colla')) where id = pg_temp.id('sports')));
select pg_temp.ok('però el grup el pot llegir', exists (select 1 from xat_missatges where xat_id = pg_temp.id('xpartit')));
insert into event_rsvp (event_id, user_id, estat) values (pg_temp.id('partit'), pg_temp.id('cla'), 'apuntat');
select pg_temp.ok('en apuntar-me el seguisc', (select segueix from llista_xats(null, pg_temp.id('partit'))));
select pg_temp.soc('bru');
insert into xat_missatges (xat_id, user_id, text) values (pg_temp.id('xpartit'), pg_temp.id('bru'), 'A les 9');
reset role;
-- dins d'una transacció now() no avança: simulem que Cla va llegir abans
update xat_participants set llegit_at = now() - interval '1 hour' where user_id = pg_temp.id('cla');
set local role authenticated;
select pg_temp.soc('cla');
select pg_temp.ok('ara sí que tinc avisos', (select no_llegits = 2 from llista_grups(pg_temp.id('colla')) where id = pg_temp.id('sports')));
select marca_llegit(pg_temp.id('xpartit'));
select pg_temp.ok('en llegir desapareixen', (select no_llegits = 0 from llista_grups(pg_temp.id('colla')) where id = pg_temp.id('sports')));

-- Suplantació i moderació
select pg_temp.falla('no puc escriure en nom d''altri', format('insert into xat_missatges (xat_id, user_id, text) values (%L, %L, ''x'')', pg_temp.id('general'), pg_temp.id('bru')));
insert into xat_missatges (xat_id, user_id, text, autor_nom) values (pg_temp.id('general'), pg_temp.id('cla'), 'Bon dia', 'Presidència');
select pg_temp.ok('el nom de l''autor no es pot falsejar', (select autor_nom = 'cla' from xat_missatges where user_id = pg_temp.id('cla')));
select pg_temp.falla('no puc eliminar missatges d''altri', format('select elimina_missatge(%L)', (select id from xat_missatges where text = 'A les 9')));
select elimina_missatge((select id from xat_missatges where text = 'Bon dia'));
select pg_temp.ok('els meus sí, i desapareix el text', not exists (select 1 from xat_missatges where text = 'Bon dia'));
select pg_temp.falla('no puc editar el grup sense ser admin', format('do $x$ begin update grups set nom = ''x'' where id = %L; if not found then raise exception ''cap fila''; end if; end $x$', pg_temp.id('sports')));

-- Grup públic
select pg_temp.soc('bru');
insert into ids values ('pelis', crear_grup(pg_temp.id('colla'), 'Pelis', null, 'film-slate', 'public', true));
select pg_temp.ok('«afegir tota la colla» els afig', (select membres = 3 from llista_grups(pg_temp.id('colla')) where id = pg_temp.id('pelis')));
insert into events (colla_id, titol, data_inici, grup_id) values (pg_temp.id('colla'), 'Cineforum', now() + interval '2 day', pg_temp.id('pelis'));
select pg_temp.soc('fora');
select pg_temp.ok('de fora sí que veu el grup públic', exists (select 1 from llista_grups() where id = pg_temp.id('pelis')));
insert into grup_membres (grup_id, user_id) values (pg_temp.id('pelis'), pg_temp.id('fora'));
select pg_temp.ok('i en entrar veu els seus events', exists (select 1 from events where titol = 'Cineforum'));
select pg_temp.ok('però no els altres de la colla', not exists (select 1 from events where titol = 'Partit'));
select pg_temp.ok('veu noms dels membres', (select count(*) = 4 from llista_membres_grup(pg_temp.id('pelis'))));
select pg_temp.ok('però no la seua fitxa (email, telèfon)', not exists (select 1 from profiles where id = pg_temp.id('bru')));

-- Eixir de la colla
reset role;
delete from colla_membres where user_id = pg_temp.id('cla');
set local role authenticated;
select pg_temp.soc('cla');
select pg_temp.ok('qui ix de la colla perd els grups interns', not exists (select 1 from xat_missatges where xat_id = pg_temp.id('general')));

-- Desapuntar-se
select pg_temp.soc('bru');
delete from event_rsvp where user_id = pg_temp.id('bru');
select pg_temp.ok('en desapuntar-me deixe de seguir el xat', (select not segueix from llista_xats(null, pg_temp.id('partit'))));

-- Xats d'events solts (fora de qualsevol grup)
insert into events (id, colla_id, titol, data_inici) values ('00000000-0000-4000-8000-0000000000e1', pg_temp.id('colla'), 'Paella', now() + interval '3 day');
select pg_temp.ok('qui crea l''event en queda com a autor', (select created_by = pg_temp.id('bru') from events where titol = 'Paella'));
select pg_temp.ok('un event al qual no vaig no m''ompli la llista', not exists (select 1 from llista_xats(p_solts => pg_temp.id('colla')) where titol = 'Paella'));
insert into event_rsvp (event_id, user_id, estat) values ('00000000-0000-4000-8000-0000000000e1', pg_temp.id('bru'), 'apuntat');
select pg_temp.ok('en apuntar-me, sí', exists (select 1 from llista_xats(p_solts => pg_temp.id('colla')) where titol = 'Paella'));

-- Migració 039: ningú es puja de rang sol
select pg_temp.falla('un membre no es fa president', format('update colla_membres set rol = ''president'' where user_id = %L', pg_temp.id('bru')));
update profiles set is_superadmin = true, max_colles = 99 where id = pg_temp.id('bru');
select pg_temp.ok('ni superadmin, ni amplia el seu límit', (select not coalesce(is_superadmin, false) and max_colles < 99 from profiles where id = pg_temp.id('bru')));
select pg_temp.soc('fora');
insert into colla_membres (colla_id, user_id, rol, estat) values (pg_temp.id('colla'), pg_temp.id('fora'), 'president', 'actiu');
select pg_temp.ok('qui demana entrar queda pendent i de membre', (select rol = 'membre' and estat = 'pendent' from colla_membres where user_id = pg_temp.id('fora')));
select pg_temp.falla('i no s''aprova sol', format('update colla_membres set estat = ''actiu'' where user_id = %L', pg_temp.id('fora')));
select pg_temp.soc('ana');
update colla_membres set estat = 'actiu' where user_id = pg_temp.id('fora');
select pg_temp.ok('la comissió sí que aprova', (select estat = 'actiu' from colla_membres where user_id = pg_temp.id('fora')));
insert into colles (id, nom) values ('00000000-0000-4000-8000-0000000000c1', 'Colla Nòva · Òrgans');
insert into colla_membres (colla_id, user_id, rol, estat) values ('00000000-0000-4000-8000-0000000000c1', pg_temp.id('ana'), 'president', 'actiu');
select pg_temp.ok('qui funda una colla n''és president', (select rol = 'president' and estat = 'actiu' from colla_membres where colla_id = '00000000-0000-4000-8000-0000000000c1'));
select pg_temp.ok('l''adreça conserva totes les lletres', (select slug = 'colla-nova-organs' from colles where id = '00000000-0000-4000-8000-0000000000c1'));

-- La pàgina pública es veu sense sessió; la privada, no
update colla_config set perfil_public = (colla_id = '00000000-0000-4000-8000-0000000000c1')
  where colla_id in (pg_temp.id('colla'), '00000000-0000-4000-8000-0000000000c1');
reset role;
update colles set estat = 'activa' where id = '00000000-0000-4000-8000-0000000000c1';
create temp table vist as select null::uuid id where false;
grant all on vist to anon;
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
insert into vist select c.id from colles c join colla_config f on f.colla_id = c.id;
reset role;
select pg_temp.ok('sense sessió es veu la colla pública', exists (select 1 from vist where id = '00000000-0000-4000-8000-0000000000c1'));
select pg_temp.ok('i no la privada', not exists (select 1 from vist where id = pg_temp.id('colla')));
rollback;
