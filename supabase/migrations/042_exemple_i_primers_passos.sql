-- Dades d'exemple per a provar l'app, que es poden llevar senceres, i la guia
-- de primers passos (marcada segons el que la colla ja ha fet de veres).

create table if not exists exemples (
  colla_id  uuid not null references colles(id) on delete cascade,
  taula     text not null check (taula in ('anuncis','events','votacions','grups','caixa_moviments','forum_fils','colla_llocs','actes','torns_neteja','pressupost_partides')),
  fila_id   uuid not null,
  primary key (taula, fila_id)
);
create index if not exists exemples_colla on exemples(colla_id);
-- Només s'hi arriba per les funcions d'ací baix
alter table exemples enable row level security;
revoke all on exemples from anon, authenticated;

create or replace function posa_exemple(p_colla uuid) returns void as $$
declare
  jo uuid := auth.uid(); v_sports uuid; v_paelles uuid; v_event uuid; v_vot uuid; v_fil uuid; v_xat uuid;
  dia timestamptz := date_trunc('day', now() at time zone 'Europe/Madrid') at time zone 'Europe/Madrid';
begin
  if not is_comissio(p_colla) then raise exception 'Només la comissió pot posar dades d''exemple'; end if;
  perform pg_advisory_xact_lock(hashtext('exemple' || p_colla));
  if exists (select 1 from exemples where colla_id = p_colla) then return; end if;

  -- Grups amb xats
  v_sports := crear_grup(p_colla, 'Esports (exemple)', 'Partidets, pilota i eixides en bici', ':pilota:', 'colla', false);
  v_paelles := crear_grup(p_colla, 'Paelles (exemple)', 'Qui cuina, qui compra i qui escura', ':paella:', 'colla', false);
  insert into exemples values (p_colla, 'grups', v_sports), (p_colla, 'grups', v_paelles);

  select id into v_xat from xats where grup_id = v_sports and es_general;
  insert into xat_missatges (xat_id, user_id, text) values (v_xat, jo, 'Benvinguts al grup d''esports :pilota:');
  v_xat := crear_subxat(v_sports, 'Equipacions noves');
  insert into xat_missatges (xat_id, user_id, text) values (v_xat, jo, 'Ací parlem només de les samarretes, així no molestem la resta.');
  select id into v_xat from xats where grup_id = v_paelles and es_general;
  insert into xat_missatges (xat_id, user_id, text) values (v_xat, jo, ':paella:');

  -- Llocs i events
  insert into colla_llocs (colla_id, nom, adreca, created_by) values (p_colla, 'El casal (exemple)', 'Plaça Major, 1', jo) returning id into v_event;
  insert into exemples values (p_colla, 'colla_llocs', v_event);

  insert into events (colla_id, created_by, titol, descripcio, data_inici, data_fi, lloc, permet_rsvp, limit_places, color, grup_id, notificar_membres, visible_extern)
  values (p_colla, jo, 'Paella de germanor (exemple)', 'Porteu taula, cadira i gana. L''arròs el posem nosaltres.', dia + interval '4 days 14 hours', dia + interval '4 days 19 hours', 'El casal', true, 40, '#A84720', v_paelles, false, false)
  returning id into v_event;
  insert into exemples values (p_colla, 'events', v_event);
  insert into event_rsvp (event_id, user_id, estat) values (v_event, jo, 'apuntat') on conflict do nothing;
  insert into event_cotxes (event_id, conductor_id, model, color, places_totals, punt_trobada, hora_sortida, afegit_per)
  values (v_event, jo, 'Furgoneta', '#22c55e', 6, 'Porta del casal', '13:15', jo);
  select id into v_xat from xats where event_id = v_event;
  insert into xat_missatges (xat_id, user_id, text) values (v_xat, jo, 'Cada event té el seu xat: ací organitzem la paella :cullera:');

  insert into events (colla_id, created_by, titol, data_inici, lloc, permet_rsvp, color, grup_id, notificar_membres, visible_extern)
  values (p_colla, jo, 'Partidet de pilota (exemple)', dia + interval '7 days 19 hours', 'Poliesportiu', true, '#2A7553', v_sports, false, false) returning id into v_event;
  insert into exemples values (p_colla, 'events', v_event);
  insert into events (colla_id, created_by, titol, data_inici, lloc, permet_rsvp, color, notificar_membres, visible_extern)
  values (p_colla, jo, 'Sopar de sobaquillo (exemple)', dia + interval '12 days 21 hours 30 minutes', 'El casal', true, '#6D3B62', false, false) returning id into v_event;
  insert into exemples values (p_colla, 'events', v_event);

  -- Anuncis, votació i fòrum
  with nou as (insert into anuncis (colla_id, autor_id, titol, cos, fixat, public) values
      (p_colla, jo, 'Açò són dades d''exemple', 'Servixen per a provar l''app. La comissió les pot llevar totes de colp des de l''Inici.', true, false),
      (p_colla, jo, 'Loteria de la colla (exemple)', 'Ja podeu passar pel casal a arreplegar els vostres dècims.', false, false) returning id)
  insert into exemples select p_colla, 'anuncis', id from nou;

  insert into votacions (colla_id, creador_id, pregunta, tipus, vots_anonims, permet_comentaris, mostrar_resultats_temps_real, qui_pot_votar, data_limit)
  values (p_colla, jo, 'Quin color de samarreta triem? (exemple)', 'opcions', false, true, true, 'tots', dia + interval '9 days') returning id into v_vot;
  insert into exemples values (p_colla, 'votacions', v_vot);
  insert into votacio_opcions (votacio_id, text, ordre) values (v_vot, 'Blau', 0), (v_vot, 'Roig', 1), (v_vot, 'Groc', 2);

  insert into forum_fils (colla_id, creador_id, titol) values (p_colla, jo, 'Idees per a la pròxima festa (exemple)') returning id into v_fil;
  insert into exemples values (p_colla, 'forum_fils', v_fil);
  insert into forum_missatges (fil_id, user_id, text) values (v_fil, jo, 'Jo propose tabal i dolçaina, i després revetla.');

  -- Diners i organització. Cap quota ni despesa a repartir: serien deutes de persones de veres.
  with nou as (insert into caixa_moviments (colla_id, autor_id, tipus, concepte, import, data) values
      (p_colla, jo, 'ingrés', 'Rifa (exemple)', 180, current_date - 9),
      (p_colla, jo, 'despesa', 'Begudes (exemple)', 64.5, current_date - 3) returning id)
  insert into exemples select p_colla, 'caixa_moviments', id from nou;
  with nou as (insert into pressupost_partides (colla_id, "any", categoria, concepte, import_pressupostat, import_executat) values
      (p_colla, extract(year from now())::int, 'Festes', 'Orquestra (exemple)', 1200, 400) returning id)
  insert into exemples select p_colla, 'pressupost_partides', id from nou;
  with nou as (insert into actes (colla_id, autor_id, titol, contingut, data_acta) values
      (p_colla, jo, 'Reunió de colla (exemple)', 'S''aprova fer paella el pròxim dissabte i comprar samarretes.', current_date - 5) returning id)
  insert into exemples select p_colla, 'actes', id from nou;
end;
$$ language plpgsql security definer set search_path = public;

-- Lleva només el que va posar posa_exemple (i el que en penja: xats, respostes, assistències)
create or replace function lleva_exemple(p_colla uuid) returns void as $$
declare v text;
begin
  if not is_comissio(p_colla) then raise exception 'Només la comissió pot llevar les dades d''exemple'; end if;
  -- Els events abans que els grups: en esborrar un grup, els seus events quedarien solts
  foreach v in array array['events','votacions','anuncis','forum_fils','caixa_moviments','pressupost_partides','actes','torns_neteja','colla_llocs','grups'] loop
    execute format('delete from %I t using exemples e where e.colla_id = $1 and e.taula = $2 and t.id = e.fila_id and t.colla_id = $1', v) using p_colla, v;
  end loop;
  delete from exemples where colla_id = p_colla;
end;
$$ language plpgsql security definer set search_path = public;

-- Què ha fet ja la colla (sense comptar els exemples)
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
    'meugrup',  exists (select 1 from grup_membres m join grups g on g.id = m.grup_id where g.colla_id = p_colla and m.user_id = auth.uid()),
    'assistix', exists (select 1 from event_rsvp r join events a on a.id = r.event_id where a.colla_id = p_colla and r.user_id = auth.uid() and r.estat = 'apuntat'),
    'cotxe',    exists (select 1 from user_garatge where user_id = auth.uid()),
    'exemple',  exists (select 1 from exemples where colla_id = p_colla)
  ) end;
$$ language sql security definer stable set search_path = public;

do $$
declare f text;
begin
  foreach f in array array['posa_exemple(uuid)', 'lleva_exemple(uuid)', 'primers_passos(uuid)'] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
