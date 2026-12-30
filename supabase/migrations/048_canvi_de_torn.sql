-- Demanar un canvi de torn de neteja: qui té un torn proposa canviar-lo pel d'un altre grup,
-- i qualsevol d'eixe grup ho accepta o no. Es canvien els torns sencers.
create table if not exists torn_canvis (
  id          uuid primary key default gen_random_uuid(),
  colla_id    uuid not null references colles(id) on delete cascade,
  torn_id     uuid not null unique references torns_neteja(id) on delete cascade,  -- el de qui ho demana
  amb_id      uuid not null references torns_neteja(id) on delete cascade,
  demanat_per uuid not null references profiles(id) on delete cascade,
  created_at  timestamptz not null default now(),
  check (torn_id <> amb_id)
);
create index if not exists torn_canvis_colla on torn_canvis(colla_id);
create index if not exists torn_canvis_amb on torn_canvis(amb_id);
alter table torn_canvis enable row level security;
revoke insert, update, delete on torn_canvis from anon, authenticated;
revoke select on torn_canvis from anon;
grant select on torn_canvis to authenticated;
drop policy if exists "torn_canvis_select" on torn_canvis;
create policy "torn_canvis_select" on torn_canvis for select to authenticated using (is_membre_actiu(colla_id));

create or replace function demana_canvi_torn(p_torn uuid, p_amb uuid) returns uuid as $$
declare v_a torns_neteja; v_b torns_neteja; v_id uuid;
begin
  select * into v_a from torns_neteja where id = p_torn;
  select * into v_b from torns_neteja where id = p_amb;
  if v_a.id is null or v_b.id is null or v_a.colla_id <> v_b.colla_id or not is_membre_actiu(v_a.colla_id)
    or not exists (select 1 from torn_membres where torn_id = p_torn and user_id = auth.uid()) then raise exception 'Este torn no és teu'; end if;
  if exists (select 1 from torn_membres a join torn_membres b using (user_id) where a.torn_id = p_torn and b.torn_id = p_amb) then
    raise exception 'Hi ha algú que està en els dos torns'; end if;
  if v_a.estat = 'fet' or v_b.estat = 'fet' or least(v_a.data_fi, v_b.data_fi) < (now() at time zone 'Europe/Madrid')::date then raise exception 'Este torn ja ha passat'; end if;
  insert into torn_canvis (colla_id, torn_id, amb_id, demanat_per) values (v_a.colla_id, p_torn, p_amb, auth.uid())
  on conflict (torn_id) do update set amb_id = excluded.amb_id, demanat_per = excluded.demanat_per, created_at = now()
  returning id into v_id;
  return v_id;
end;
$$ language plpgsql security definer set search_path = public;

-- p_si: acceptar. Amb false, qui ho rep diu que no, i qui ho ha demanat ho retira.
create or replace function respon_canvi_torn(p_canvi uuid, p_si boolean) returns void as $$
declare v torn_canvis;
begin
  select * into v from torn_canvis where id = p_canvi for update;
  if v.id is null then raise exception 'Esta petició ja no hi és'; end if;
  if not is_membre_actiu(v.colla_id) or not exists (select 1 from torn_membres where user_id = auth.uid() and (torn_id = v.amb_id or (torn_id = v.torn_id and not p_si))) then
    raise exception 'Esta petició no és per a tu'; end if;
  if p_si then
    perform 1 from torns_neteja where id in (v.torn_id, v.amb_id) order by id for update;
    if exists (select 1 from torns_neteja where id in (v.torn_id, v.amb_id) and (estat = 'fet' or data_fi < (now() at time zone 'Europe/Madrid')::date)) then raise exception 'Este torn ja ha passat'; end if;
    if exists (select 1 from torn_membres a join torn_membres b using (user_id) where a.torn_id = v.torn_id and b.torn_id = v.amb_id) then raise exception 'Hi ha algú que està en els dos torns'; end if;
    update torn_membres set torn_id = case when torn_id = v.torn_id then v.amb_id else v.torn_id end where torn_id in (v.torn_id, v.amb_id);
    -- Les altres peticions sobre estos torns ja no tenen sentit
    delete from torn_canvis where torn_id in (v.torn_id, v.amb_id) or amb_id in (v.torn_id, v.amb_id);
  else
    delete from torn_canvis where id = p_canvi;
  end if;
end;
$$ language plpgsql security definer set search_path = public;
revoke execute on function demana_canvi_torn(uuid, uuid), respon_canvi_torn(uuid, boolean) from public, anon;
grant execute on function demana_canvi_torn(uuid, uuid), respon_canvi_torn(uuid, boolean) to authenticated;
