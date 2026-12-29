-- =====================================================
-- LACOLLA · MIGRACIÓ 039 — FORATS DE SEGURETAT I COLUMNES QUE FALTAVEN
-- Es pot executar més d'una vegada.
-- =====================================================

-- 1. Columnes que l'app ja llegia però cap migració creava.
--    Sense elles, Configuració de la colla eixia buida i mai mostrava sol·licituds.
alter table colles        add column if not exists latitud  double precision;
alter table colles        add column if not exists longitud double precision;
alter table colla_membres add column if not exists created_at timestamptz default now();

-- 2. Els events no guardaven qui els creava: un membre no podia editar els seus.
alter table events alter column created_by set default auth.uid();

-- 3. Qualsevol usuari podia inserir-se com a president d'una colla, o canviar-se
--    el rol i l'estat ell mateix (colla_membres_insert i _update només miraven user_id).
create or replace function tg_protegeix_membres() returns trigger as $$
declare v_manual boolean;
begin
  -- Consola de Supabase, service role, comissió i superadmin: sense restriccions
  if auth.uid() is null or is_comissio(new.colla_id) or is_superadmin() then return new; end if;

  if tg_op = 'UPDATE' then
    if new.rol is distinct from old.rol or new.colla_id <> old.colla_id or new.user_id <> old.user_id
       or (new.estat is distinct from old.estat and new.estat <> 'inactiu') then
      raise exception 'Només la comissió pot canviar rols i aprovar membres';
    end if;
    return new;
  end if;

  -- Qui funda la colla n'és president
  if not exists (select 1 from colla_membres where colla_id = new.colla_id) then return new; end if;

  select aprovacio_manual into v_manual from colla_config where colla_id = new.colla_id;
  new.rol := 'membre';
  new.estat := case when v_manual is false then 'actiu' else 'pendent' end;
  return new;
end;
$$ language plpgsql security definer set search_path = public;
drop trigger if exists protegeix_membres on colla_membres;
create trigger protegeix_membres before insert or update on colla_membres
  for each row execute function tg_protegeix_membres();

-- 4. Qualsevol usuari podia fer-se superadmin editant el seu perfil.
create or replace function tg_protegeix_perfil() returns trigger as $$
begin
  if auth.uid() is null or is_superadmin() then return new; end if;
  if tg_op = 'INSERT' then
    new.is_superadmin := false; new.beta_user := false; new.max_colles := 2;
  else
    new.is_superadmin := old.is_superadmin; new.beta_user := old.beta_user; new.max_colles := old.max_colles;
  end if;
  return new;
end;
$$ language plpgsql security definer set search_path = public;
drop trigger if exists protegeix_perfil on profiles;
create trigger protegeix_perfil before insert or update on profiles
  for each row execute function tg_protegeix_perfil();

-- 5. Fotos de perfil: el bucket no estava a cap migració (i si es va crear privat, no es veurien)
insert into storage.buckets (id, name, public) values ('avatars', 'avatars', true)
on conflict (id) do update set public = true;
drop policy if exists "avatars_insert_propi" on storage.objects;
create policy "avatars_insert_propi" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- 6. L'adreça de la colla perdia les majúscules: «Els Tramussos» donava «ls-ramussos».
--    Les adreces que ja existixen no es toquen, per no trencar enllaços compartits.
create or replace function generate_colla_slug() returns trigger as $$
declare
  base_slug text;
  final_slug text;
  counter int := 0;
begin
  base_slug := regexp_replace(
    translate(lower(new.nom), 'àáâãäåèéêëìíîïòóôõöùúûüçñ', 'aaaaaaeeeeiiiiooooouuuucn'),
    '[^a-z0-9\s-]', '', 'g');
  base_slug := coalesce(nullif(regexp_replace(btrim(base_slug), '[\s-]+', '-', 'g'), ''), 'colla');
  final_slug := base_slug;
  while exists (select 1 from colles where slug = final_slug and id <> new.id) loop
    counter := counter + 1;
    final_slug := base_slug || '-' || counter;
  end loop;
  new.slug := final_slug;
  return new;
end;
$$ language plpgsql set search_path = public;

-- 7. La pàgina pública de cada colla llig colla_config, però només els membres
--    en tenien permís: sense sessió, tota colla pública donava «no trobada».
drop policy if exists "colla_config_select_publica" on colla_config;
create policy "colla_config_select_publica" on colla_config for select
  using (perfil_public = true);
