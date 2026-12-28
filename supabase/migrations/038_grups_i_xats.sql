-- =====================================================
-- LACOLLA · MIGRACIÓ 038 — GRUPS I SUBXATS
--
--   colla ─┬─ grup (Sports, Menjars, Pelis…)   visibilitat: colla | public
--          │    ├─ xat general   (tots els membres del grup)
--          │    ├─ subxat        (només qui s'hi apunta rep avisos)
--          │    └─ xat d'event   (només qui va a l'event)
--          └─ event sense grup → també té el seu xat
--
-- Es pot executar més d'una vegada sense perdre dades.
-- =====================================================

-- =====================
-- 1. TAULES
-- =====================

create table if not exists grups (
  id           uuid primary key default gen_random_uuid(),
  colla_id     uuid not null references colles(id) on delete cascade,
  nom          text not null check (char_length(btrim(nom)) between 1 and 60),
  descripcio   text check (char_length(descripcio) <= 400),
  icona        text not null default 'chats-circle',
  visibilitat  text not null default 'colla' check (visibilitat in ('colla', 'public')),
  creador_id   uuid references profiles(id) on delete set null,
  created_at   timestamptz not null default now()
);

create table if not exists grup_membres (
  grup_id    uuid not null references grups(id) on delete cascade,
  user_id    uuid not null references profiles(id) on delete cascade,
  rol        text not null default 'membre' check (rol in ('admin', 'membre')),
  joined_at  timestamptz not null default now(),
  primary key (grup_id, user_id)
);

alter table events add column if not exists grup_id uuid references grups(id) on delete set null;

create table if not exists xats (
  id            uuid primary key default gen_random_uuid(),
  colla_id      uuid not null references colles(id) on delete cascade,
  grup_id       uuid references grups(id) on delete cascade,
  event_id      uuid unique references events(id) on delete cascade,
  es_general    boolean not null default false,
  titol         text not null check (char_length(btrim(titol)) >= 1),
  creador_id    uuid references profiles(id) on delete set null,
  created_at    timestamptz not null default now(),
  -- Resum de l'últim missatge: evita recórrer missatges per pintar la llista
  ultim_at      timestamptz,
  ultim_text    text,
  ultim_autor   text,
  check (grup_id is not null or event_id is not null)
);

create table if not exists xat_participants (
  xat_id        uuid not null references xats(id) on delete cascade,
  user_id       uuid not null references profiles(id) on delete cascade,
  llegit_at     timestamptz not null default now(),
  silenciat     boolean not null default false,
  primary key (xat_id, user_id)
);

create table if not exists xat_missatges (
  id             uuid primary key default gen_random_uuid(),
  xat_id         uuid not null references xats(id) on delete cascade,
  user_id        uuid references profiles(id) on delete set null,
  -- L'autor es copia al missatge: el temps real arriba complet, i en un grup
  -- públic no cal obrir la fitxa (email, telèfon) de gent d'altres colles.
  autor_nom      text not null default '',
  autor_avatar   text,
  text           text not null default '' check (char_length(text) <= 4000),
  image_url      text,
  resposta_id    uuid references xat_missatges(id) on delete set null,
  resposta_autor text,
  resposta_text  text,
  eliminat       boolean not null default false,
  created_at     timestamptz not null default now()
);

create index if not exists idx_grups_colla            on grups(colla_id);
create index if not exists idx_grups_publics          on grups(created_at desc) where visibilitat = 'public';
create index if not exists idx_grup_membres_user      on grup_membres(user_id);
create index if not exists idx_events_grup            on events(grup_id) where grup_id is not null;
create index if not exists idx_xats_grup              on xats(grup_id);
create index if not exists idx_xats_colla             on xats(colla_id);
create unique index if not exists idx_xats_un_general on xats(grup_id) where es_general;
create index if not exists idx_xat_participants_user  on xat_participants(user_id);
create index if not exists idx_xat_missatges_xat      on xat_missatges(xat_id, created_at desc);

-- =====================
-- 2. PERMISOS (security definer: no recursen sobre la RLS)
-- =====================

-- Qui surt de la colla perd els grups interns; els públics els conserva.
create or replace function es_membre_grup(p_grup uuid)
returns boolean as $$
  select exists (
    select 1 from grup_membres gm join grups g on g.id = gm.grup_id
    where gm.grup_id = p_grup and gm.user_id = auth.uid()
      and (g.visibilitat = 'public' or is_membre_actiu(g.colla_id))
  );
$$ language sql security definer stable set search_path = public;

create or replace function es_admin_grup(p_grup uuid)
returns boolean as $$
  select exists (
    select 1 from grups g where g.id = p_grup and (
      is_comissio(g.colla_id)
      or (es_membre_grup(g.id) and exists (
        select 1 from grup_membres gm
        where gm.grup_id = g.id and gm.user_id = auth.uid() and gm.rol = 'admin'))
    )
  );
$$ language sql security definer stable set search_path = public;

create or replace function pot_veure_grup(p_grup uuid)
returns boolean as $$
  select exists (
    select 1 from grups g where g.id = p_grup and auth.uid() is not null
      and (g.visibilitat = 'public' or is_membre_actiu(g.colla_id))
  );
$$ language sql security definer stable set search_path = public;

-- Llegir i escriure en un xat:
--   · xat de grup     → membre del grup
--   · xat d'event     → qui va a l'event, el seu grup, o (si no en té) la colla
create or replace function pot_entrar_xat(p_xat uuid)
returns boolean as $$
  select exists (
    select 1 from xats x where x.id = p_xat and auth.uid() is not null and (
      (x.grup_id is not null and es_membre_grup(x.grup_id))
      or (x.event_id is not null and x.grup_id is null and is_membre_actiu(x.colla_id))
      or (x.event_id is not null and exists (
            select 1 from event_rsvp r join events e on e.id = r.event_id
            where r.event_id = x.event_id and r.user_id = auth.uid() and r.estat = 'apuntat'
              and (is_membre_actiu(e.colla_id) or e.obert_global or e.visible_extern)))
    )
  );
$$ language sql security definer stable set search_path = public;

create or replace function pot_moderar_xat(p_xat uuid)
returns boolean as $$
  select exists (
    select 1 from xats x where x.id = p_xat
      and (is_comissio(x.colla_id) or (x.grup_id is not null and es_admin_grup(x.grup_id)))
  );
$$ language sql security definer stable set search_path = public;

-- =====================
-- 3. RLS
-- =====================

alter table grups            enable row level security;
alter table grup_membres     enable row level security;
alter table xats             enable row level security;
alter table xat_participants enable row level security;
alter table xat_missatges    enable row level security;

drop policy if exists "grups_select" on grups;
create policy "grups_select" on grups for select to authenticated
  using ((visibilitat = 'public') or is_membre_actiu(colla_id) or is_superadmin());
-- Crear grups: només via crear_grup(), que ho fa tot en una transacció.
drop policy if exists "grups_update" on grups;
create policy "grups_update" on grups for update to authenticated
  using (es_admin_grup(id)) with check (es_admin_grup(id));
drop policy if exists "grups_delete" on grups;
create policy "grups_delete" on grups for delete to authenticated
  using (es_admin_grup(id) or is_superadmin());

drop policy if exists "grup_membres_select" on grup_membres;
create policy "grup_membres_select" on grup_membres for select to authenticated
  using (user_id = auth.uid() or es_membre_grup(grup_id));
drop policy if exists "grup_membres_insert" on grup_membres;
create policy "grup_membres_insert" on grup_membres for insert to authenticated
  with check (user_id = auth.uid() and rol = 'membre' and pot_veure_grup(grup_id));
drop policy if exists "grup_membres_delete" on grup_membres;
create policy "grup_membres_delete" on grup_membres for delete to authenticated
  using (user_id = auth.uid() or es_admin_grup(grup_id));

drop policy if exists "xats_select" on xats;
create policy "xats_select" on xats for select to authenticated
  using (pot_entrar_xat(id) or is_superadmin());
drop policy if exists "xats_update" on xats;
create policy "xats_update" on xats for update to authenticated
  using (event_id is null and not es_general and (creador_id = auth.uid() or pot_moderar_xat(id)))
  with check (event_id is null and not es_general);
drop policy if exists "xats_delete" on xats;
create policy "xats_delete" on xats for delete to authenticated
  using (event_id is null and not es_general and (creador_id = auth.uid() or pot_moderar_xat(id)));

drop policy if exists "xat_participants_select" on xat_participants;
create policy "xat_participants_select" on xat_participants for select to authenticated
  using (user_id = auth.uid());
drop policy if exists "xat_participants_insert" on xat_participants;
create policy "xat_participants_insert" on xat_participants for insert to authenticated
  with check (user_id = auth.uid() and pot_entrar_xat(xat_id));
drop policy if exists "xat_participants_update" on xat_participants;
create policy "xat_participants_update" on xat_participants for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "xat_participants_delete" on xat_participants;
create policy "xat_participants_delete" on xat_participants for delete to authenticated
  using (user_id = auth.uid());

drop policy if exists "xat_missatges_select" on xat_missatges;
create policy "xat_missatges_select" on xat_missatges for select to authenticated
  using (pot_entrar_xat(xat_id) or is_superadmin());
drop policy if exists "xat_missatges_insert" on xat_missatges;
create policy "xat_missatges_insert" on xat_missatges for insert to authenticated
  with check (user_id = auth.uid() and pot_entrar_xat(xat_id)
              and (char_length(btrim(text)) > 0 or image_url is not null));
-- Sense update/delete: esborrar passa per elimina_missatge().

-- Només els camps editables; la resta (colla, comptadors…) no es toca des del client.
revoke update on grups, xats, xat_participants from anon, authenticated;
grant update (nom, descripcio, icona, visibilitat) on grups to authenticated;
grant update (titol) on xats to authenticated;
grant update (llegit_at, silenciat) on xat_participants to authenticated;

-- Els events d'un grup públic els veu tot el grup, encara que no siga de la colla.
drop policy if exists "events_select_grup" on events;
create policy "events_select_grup" on events for select to authenticated
  using (grup_id is not null and es_membre_grup(grup_id));

-- =====================
-- 4. TRIGGERS
-- =====================

create or replace function tg_grup_membre_alta() returns trigger as $$
begin
  insert into xat_participants (xat_id, user_id)
  select id, new.user_id from xats where grup_id = new.grup_id and es_general
  on conflict do nothing;
  return new;
end;
$$ language plpgsql security definer set search_path = public;
drop trigger if exists grup_membre_alta on grup_membres;
create trigger grup_membre_alta after insert on grup_membres
  for each row execute function tg_grup_membre_alta();

create or replace function tg_grup_membre_baixa() returns trigger as $$
begin
  delete from xat_participants p using xats x
  where x.id = p.xat_id and x.grup_id = old.grup_id and p.user_id = old.user_id
    and not exists (select 1 from event_rsvp r
                    where r.event_id = x.event_id and r.user_id = old.user_id and r.estat = 'apuntat');
  return old;
end;
$$ language plpgsql security definer set search_path = public;
drop trigger if exists grup_membre_baixa on grup_membres;
create trigger grup_membre_baixa after delete on grup_membres
  for each row execute function tg_grup_membre_baixa();

-- Un event només pot penjar d'un grup de la seua colla on qui el publica participa.
create or replace function tg_event_grup_valid() returns trigger as $$
begin
  if new.grup_id is null then return new; end if;
  if tg_op = 'UPDATE' and new.grup_id is not distinct from old.grup_id then return new; end if;
  if not exists (select 1 from grups where id = new.grup_id and colla_id = new.colla_id) then
    raise exception 'El grup no és d''aquesta colla';
  end if;
  if auth.uid() is not null and not (es_membre_grup(new.grup_id) or is_comissio(new.colla_id)) then
    raise exception 'No formes part d''aquest grup';
  end if;
  return new;
end;
$$ language plpgsql security definer set search_path = public;
drop trigger if exists event_grup_valid on events;
create trigger event_grup_valid before insert or update of grup_id on events
  for each row execute function tg_event_grup_valid();

-- Cada event té el seu xat, amb el títol i el grup sempre al dia.
create or replace function tg_event_xat() returns trigger as $$
begin
  if tg_op = 'INSERT' then
    insert into xats (colla_id, grup_id, event_id, titol, creador_id)
    values (new.colla_id, new.grup_id, new.id, coalesce(nullif(btrim(new.titol), ''), 'Event'),
            coalesce(new.created_by, auth.uid()))
    on conflict (event_id) do nothing;
  else
    update xats set titol = coalesce(nullif(btrim(new.titol), ''), titol), grup_id = new.grup_id
    where event_id = new.id;
  end if;
  return new;
end;
$$ language plpgsql security definer set search_path = public;
drop trigger if exists event_xat on events;
create trigger event_xat after insert or update of titol, grup_id on events
  for each row execute function tg_event_xat();

-- M'apunte a l'event → entre al seu xat. Em desapunte → deixe de rebre'n avisos.
create or replace function tg_rsvp_xat() returns trigger as $$
declare v_event uuid; v_user uuid; v_va boolean;
begin
  if tg_op = 'DELETE' then
    v_event := old.event_id; v_user := old.user_id; v_va := false;
  else
    v_event := new.event_id; v_user := new.user_id; v_va := new.estat = 'apuntat';
  end if;
  if v_va then
    insert into xat_participants (xat_id, user_id)
    select id, v_user from xats where event_id = v_event
    on conflict do nothing;
  else
    delete from xat_participants p using xats x
    where x.id = p.xat_id and x.event_id = v_event and p.user_id = v_user;
  end if;
  return null;
end;
$$ language plpgsql security definer set search_path = public;
drop trigger if exists rsvp_xat on event_rsvp;
create trigger rsvp_xat after insert or update or delete on event_rsvp
  for each row execute function tg_rsvp_xat();

create or replace function tg_missatge_prepara() returns trigger as $$
declare v_citat xat_missatges;
begin
  select coalesce(nullif(btrim(sobrenom), ''), nom), avatar_url
    into new.autor_nom, new.autor_avatar from profiles where id = new.user_id;
  new.autor_nom := coalesce(new.autor_nom, '');
  new.created_at := now();
  new.eliminat := false;
  new.resposta_autor := null;
  new.resposta_text := null;
  if new.resposta_id is not null then
    select * into v_citat from xat_missatges where id = new.resposta_id and xat_id = new.xat_id;
    if v_citat.id is null or v_citat.eliminat then
      new.resposta_id := null;
    else
      new.resposta_autor := v_citat.autor_nom;
      new.resposta_text := left(v_citat.text, 140);
    end if;
  end if;
  return new;
end;
$$ language plpgsql security definer set search_path = public;
drop trigger if exists missatge_prepara on xat_missatges;
create trigger missatge_prepara before insert on xat_missatges
  for each row execute function tg_missatge_prepara();

create or replace function tg_missatge_resum() returns trigger as $$
begin
  update xats set ultim_at = new.created_at, ultim_text = left(new.text, 140), ultim_autor = new.autor_nom
  where id = new.xat_id;
  -- Qui escriu en un subxat, el segueix; i ho té tot llegit fins ací.
  insert into xat_participants (xat_id, user_id, llegit_at)
  values (new.xat_id, new.user_id, new.created_at)
  on conflict (xat_id, user_id) do update set llegit_at = excluded.llegit_at;
  return null;
end;
$$ language plpgsql security definer set search_path = public;
drop trigger if exists missatge_resum on xat_missatges;
create trigger missatge_resum after insert on xat_missatges
  for each row execute function tg_missatge_resum();

-- =====================
-- 5. FUNCIONS QUE CRIDA L'APP
-- =====================

create or replace function crear_grup(
  p_colla uuid, p_nom text, p_descripcio text default null, p_icona text default 'chats-circle',
  p_visibilitat text default 'colla', p_afegir_tots boolean default false
) returns uuid as $$
declare v_grup uuid;
begin
  if not is_membre_actiu(p_colla) then raise exception 'No formes part d''aquesta colla'; end if;

  insert into grups (colla_id, nom, descripcio, icona, visibilitat, creador_id)
  values (p_colla, btrim(p_nom), nullif(btrim(p_descripcio), ''), p_icona, p_visibilitat, auth.uid())
  returning id into v_grup;

  insert into xats (colla_id, grup_id, es_general, titol, creador_id)
  values (p_colla, v_grup, true, 'General', auth.uid());

  insert into grup_membres (grup_id, user_id, rol) values (v_grup, auth.uid(), 'admin');
  if p_afegir_tots then
    insert into grup_membres (grup_id, user_id)
    select v_grup, user_id from colla_membres where colla_id = p_colla and estat = 'actiu'
    on conflict do nothing;
  end if;
  return v_grup;
end;
$$ language plpgsql security definer set search_path = public;

create or replace function crear_subxat(p_grup uuid, p_titol text) returns uuid as $$
declare v_xat uuid;
begin
  if not es_membre_grup(p_grup) then raise exception 'No formes part d''aquest grup'; end if;
  insert into xats (colla_id, grup_id, titol, creador_id)
  select colla_id, id, left(btrim(p_titol), 80), auth.uid() from grups where id = p_grup
  returning id into v_xat;
  insert into xat_participants (xat_id, user_id) values (v_xat, auth.uid());
  return v_xat;
end;
$$ language plpgsql security definer set search_path = public;

-- Llista de grups: els meus i els que puc descobrir. Una sola consulta.
create or replace function llista_grups(p_colla uuid default null)
returns table (
  id uuid, colla_id uuid, colla_nom text, nom text, descripcio text, icona text, visibilitat text,
  soc_membre boolean, membres bigint, subxats bigint, no_llegits bigint,
  ultim_at timestamptz, ultim_text text, ultim_autor text, ultim_xat text
) as $$
  with visibles as (
    select g.*, c.nom as colla_nom, es_membre_grup(g.id) as soc
    from grups g join colles c on c.id = g.colla_id
    where auth.uid() is not null
      and (g.visibilitat = 'public' or is_membre_actiu(g.colla_id))
  )
  select v.id, v.colla_id, v.colla_nom, v.nom, v.descripcio, v.icona, v.visibilitat, v.soc,
    (select count(*) from grup_membres m where m.grup_id = v.id),
    (select count(*) from xats x where x.grup_id = v.id and not x.es_general),
    case when v.soc then (
      select count(*) from xats x
      join xat_participants p on p.xat_id = x.id and p.user_id = auth.uid() and not p.silenciat
      join xat_missatges m on m.xat_id = x.id and m.created_at > p.llegit_at
        and m.user_id is distinct from auth.uid() and not m.eliminat
      where x.grup_id = v.id) else 0 end,
    u.ultim_at, u.ultim_text, u.ultim_autor, u.titol
  from visibles v
  left join lateral (
    -- Només previsualitza xats que seguisc: la resta no han de distraure
    select x.ultim_at, x.ultim_text, x.ultim_autor, case when x.es_general then null else x.titol end as titol
    from xats x join xat_participants p on p.xat_id = x.id and p.user_id = auth.uid()
    where v.soc and x.grup_id = v.id and x.ultim_at is not null
    order by x.ultim_at desc limit 1
  ) u on true
  -- Els meus sempre; per descobrir, els de la colla activa i els públics
  where v.soc or v.visibilitat = 'public' or v.colla_id = p_colla
  order by v.soc desc, coalesce(u.ultim_at, v.created_at) desc
  limit 200;
$$ language sql security definer stable set search_path = public;

-- Xats: els d'un grup (p_grup), el d'un event (p_event), un de concret (p_xat), o
-- els d'events d'una colla que seguisc sense ser de cap grup (p_solts)
create or replace function llista_xats(
  p_grup uuid default null, p_event uuid default null, p_xat uuid default null, p_solts uuid default null)
returns table (
  id uuid, colla_id uuid, grup_id uuid, grup_nom text, grup_icona text, event_id uuid, event_inici timestamptz,
  es_general boolean, titol text, creador_id uuid, segueix boolean, silenciat boolean,
  participants bigint, no_llegits bigint, puc_moderar boolean,
  ultim_at timestamptz, ultim_text text, ultim_autor text
) as $$
  select x.id, x.colla_id, x.grup_id, g.nom, g.icona, x.event_id, e.data_inici,
    x.es_general, x.titol, x.creador_id, p.user_id is not null, coalesce(p.silenciat, false),
    (select count(*) from xat_participants q where q.xat_id = x.id),
    case when p.user_id is null then 0 else (
      select count(*) from xat_missatges m
      where m.xat_id = x.id and m.created_at > p.llegit_at
        and m.user_id is distinct from auth.uid() and not m.eliminat) end,
    pot_moderar_xat(x.id),
    x.ultim_at, x.ultim_text, x.ultim_autor
  from xats x
  left join grups g on g.id = x.grup_id
  left join events e on e.id = x.event_id
  left join xat_participants p on p.xat_id = x.id and p.user_id = auth.uid()
  where (x.grup_id = p_grup or x.event_id = p_event or x.id = p_xat
         or (x.colla_id = p_solts and x.event_id is not null and p.user_id is not null
             and (x.grup_id is null or not es_membre_grup(x.grup_id))
             and greatest(e.data_inici, coalesce(e.data_fi, e.data_inici), x.ultim_at) > now() - interval '7 days'))
    and pot_entrar_xat(x.id)
  order by x.es_general desc, coalesce(x.ultim_at, x.created_at) desc
  limit 200;
$$ language sql security definer stable set search_path = public;

create or replace function llista_membres_grup(p_grup uuid)
returns table (user_id uuid, nom text, avatar_url text, rol text) as $$
  select p.id, coalesce(nullif(btrim(p.sobrenom), ''), p.nom), p.avatar_url, m.rol
  from grup_membres m join profiles p on p.id = m.user_id
  where m.grup_id = p_grup and es_membre_grup(p_grup)
  order by m.rol, m.joined_at;
$$ language sql security definer stable set search_path = public;

create or replace function marca_llegit(p_xat uuid) returns void as $$
  update xat_participants set llegit_at = now() where xat_id = p_xat and user_id = auth.uid();
$$ language sql security definer set search_path = public;

create or replace function elimina_missatge(p_missatge uuid) returns void as $$
declare v_xat uuid; v_autor uuid; v_quan timestamptz;
begin
  select xat_id, user_id, created_at into v_xat, v_autor, v_quan from xat_missatges where id = p_missatge;
  if v_xat is null or not (pot_moderar_xat(v_xat) or (v_autor = auth.uid() and pot_entrar_xat(v_xat))) then
    raise exception 'No pots eliminar aquest missatge';
  end if;
  update xat_missatges set eliminat = true, text = '', image_url = null,
    resposta_id = null, resposta_autor = null, resposta_text = null
  where id = p_missatge;
  -- Tampoc pot quedar citat ni al resum de la llista
  update xat_missatges set resposta_text = null where resposta_id = p_missatge;
  update xats set ultim_text = null where id = v_xat and ultim_at = v_quan;
end;
$$ language plpgsql security definer set search_path = public;

-- Cap d'estes funcions és per a visitants sense sessió
do $$
declare f text;
begin
  foreach f in array array[
    'crear_grup(uuid,text,text,text,text,boolean)', 'crear_subxat(uuid,text)', 'llista_grups(uuid)',
    'llista_xats(uuid,uuid,uuid,uuid)', 'llista_membres_grup(uuid)', 'marca_llegit(uuid)', 'elimina_missatge(uuid)'
  ] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;

-- =====================
-- 6. EVENTS QUE JA EXISTIEN
-- =====================

insert into xats (colla_id, grup_id, event_id, titol, creador_id)
select colla_id, grup_id, id, coalesce(nullif(btrim(titol), ''), 'Event'), created_by from events
on conflict (event_id) do nothing;

insert into xat_participants (xat_id, user_id)
select x.id, r.user_id from event_rsvp r join xats x on x.event_id = r.event_id
where r.estat = 'apuntat'
on conflict do nothing;

-- =====================
-- 7. IMATGES I TEMPS REAL
-- =====================

insert into storage.buckets (id, name, public)
values ('xat-imatges', 'xat-imatges', true)
on conflict (id) do nothing;

-- Path: {xat_id}/{fitxer}
drop policy if exists "xat_imatges_insert" on storage.objects;
create policy "xat_imatges_insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'xat-imatges' and pot_entrar_xat((storage.foldername(name))[1]::uuid));

-- Sense açò Supabase no emet cap canvi en temps real. El fòrum i l'inici ja s'hi
-- subscrivien, però cap migració havia afegit mai les seues taules.
do $$
declare t text;
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then return; end if;
  foreach t in array array['xat_missatges', 'forum_fils', 'forum_missatges', 'anuncis', 'event_rsvp', 'colla_membres'] loop
    if not exists (select 1 from pg_publication_tables
                   where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
