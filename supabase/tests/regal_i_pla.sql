-- Prova del regal, el seu bote al Tricount i el pla dels events (migració 045). Es desfà sola.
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
insert into ids values ('ana', gen_random_uuid()), ('bru', gen_random_uuid()), ('clara', gen_random_uuid()), ('fora', gen_random_uuid()), ('colla', gen_random_uuid()), ('e', gen_random_uuid()), ('r', gen_random_uuid());
insert into auth.users (id, email, raw_user_meta_data) select v, k || '-045@exemple.test', json_build_object('nom', k)::jsonb from ids where k in ('ana', 'bru', 'clara', 'fora');
insert into colles (id, nom, estat, created_by) values (pg_temp.id('colla'), 'Colla 045', 'activa', pg_temp.id('ana'));
insert into colla_membres (colla_id, user_id, rol, estat) select pg_temp.id('colla'), v, (case k when 'ana' then 'president' else 'membre' end)::membre_rol, 'actiu' from ids where k in ('ana', 'bru', 'clara')
  on conflict (colla_id, user_id) do update set rol = excluded.rol, estat = excluded.estat;
update profiles set aniversari = '05-10' where id = pg_temp.id('ana');

-- Ana, la presidenta, fa anys. Bru i Clara li preparen el regal.
select pg_temp.soc('bru');
set local role authenticated;
insert into ids select 'xa', obri_xat_aniversari(pg_temp.id('colla'), pg_temp.id('ana'));
insert into regals (id, xat_id, titol, preu) values (pg_temp.id('r'), pg_temp.id('xa'), 'Sabates', 30);
insert into regal_vots (regal_id) values (pg_temp.id('r'));
select pg_temp.falla('no es vota per un altre', $q$insert into regal_vots values (pg_temp.id('r'), pg_temp.id('clara'))$q$);
select pg_temp.falla('ni es canvia qui l''ha proposat', $q$update regals set user_id = pg_temp.id('clara')$q$);
select pg_temp.soc('clara');
update regals set triat = true where id = pg_temp.id('r');
select pg_temp.ok('qualsevol pot triar-lo', (select triat from regals where id = pg_temp.id('r')));
insert into ids select 'd', reparteix_regal(pg_temp.id('xa'), pg_temp.id('bru'), 31, array[pg_temp.id('bru'), pg_temp.id('clara'), pg_temp.id('ana'), pg_temp.id('fora')]);
select pg_temp.ok('ni qui fa anys ni gent de fora posen diners', (select array_agg(user_id order by user_id) from despesa_parts where despesa_id = pg_temp.id('d')) = (select array_agg(v order by v) from ids where k in ('bru', 'clara')));
select pg_temp.ok('ho diu al xat', exists (select 1 from xat_missatges where xat_id = pg_temp.id('xa') and text = '🎁 Regal: 31,00 € entre 2. Toquen 15,50 € per cap, a bru.'));
insert into liquidacions_tricount (colla_id, pagador_id, receptor_id, import, despesa_id) values (pg_temp.id('colla'), auth.uid(), pg_temp.id('bru'), 15.5, pg_temp.id('d'));
select pg_temp.falla('no es paga a qui no toca', $q$insert into liquidacions_tricount (colla_id, pagador_id, receptor_id, import, despesa_id) values (pg_temp.id('colla'), auth.uid(), pg_temp.id('ana'), 5, pg_temp.id('d'))$q$);
select pg_temp.soc('bru');
select pg_temp.falla('amb pagaments fets no es lleva qui ha pagat', $q$select reparteix_regal(pg_temp.id('xa'), pg_temp.id('bru'), 31, array[pg_temp.id('bru')])$q$);
select pg_temp.falla('ni es canvia qui cobra', $q$select reparteix_regal(pg_temp.id('xa'), pg_temp.id('clara'), 31, array[pg_temp.id('bru'), pg_temp.id('clara')])$q$);
select pg_temp.ok('canviar el preu no duplica', reparteix_regal(pg_temp.id('xa'), pg_temp.id('bru'), 40, array[pg_temp.id('bru'), pg_temp.id('clara')]) = pg_temp.id('d') and (select count(*) from despeses_compartides where xat_id = pg_temp.id('xa')) = 1);
delete from liquidacions_tricount where despesa_id = pg_temp.id('d');
insert into liquidacions_tricount (colla_id, pagador_id, receptor_id, import, despesa_id) values (pg_temp.id('colla'), pg_temp.id('clara'), auth.uid(), 20, pg_temp.id('d'));
select pg_temp.ok('qui cobra pot marcar-ho i desfer-ho', (select count(*) from liquidacions_tricount where despesa_id = pg_temp.id('d')) = 1);

select pg_temp.soc('ana');
select pg_temp.ok('Ana no veu cap rastre: regal, vots, despesa, parts ni pagaments',
  not exists (select 1 from regals) and not exists (select 1 from regal_vots) and not exists (select 1 from despeses_compartides where colla_id = pg_temp.id('colla'))
  and not exists (select 1 from despesa_parts where despesa_id = pg_temp.id('d')) and not exists (select 1 from liquidacions_tricount where colla_id = pg_temp.id('colla')));
select pg_temp.falla('ni pot repartir-lo', $q$select reparteix_regal(pg_temp.id('xa'), pg_temp.id('bru'), 1, array[pg_temp.id('clara')])$q$);

-- El pla
select pg_temp.soc('bru');
insert into events (id, colla_id, titol, data_inici, visible_extern, aniversari_de, created_by) values (pg_temp.id('e'), pg_temp.id('colla'), 'Festa', now() + interval '1 day', true, pg_temp.id('ana'), auth.uid());
insert into event_passos (event_id, hora, titol) values (pg_temp.id('e'), '21:00', 'Sopar');
insert into event_passos (event_id, hora, titol, amagat_a) values (pg_temp.id('e'), '23:00', 'Mariachis', array[pg_temp.id('ana')]);
select pg_temp.falla('hora impossible', $q$insert into event_passos (event_id, hora, titol) values (pg_temp.id('e'), '25:00', 'x')$q$);
select pg_temp.soc('clara');
select pg_temp.ok('Clara veu tot el pla', (select count(*) from event_passos) = 2);
select pg_temp.falla('però no el canvia', $q$insert into event_passos (event_id, titol) values (pg_temp.id('e'), 'x')$q$);
select pg_temp.soc('ana');
select pg_temp.ok('Ana no veu el pas secret', (select array_agg(titol) from event_passos) = array['Sopar']);
delete from event_passos where titol = 'Mariachis';
select pg_temp.soc('fora');
select pg_temp.ok('algú d''una altra colla tampoc', (select array_agg(titol) from event_passos) = array['Sopar']);
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select pg_temp.ok('ni sense sessió', (select array_agg(titol) from event_passos) = array['Sopar']);
rollback;
