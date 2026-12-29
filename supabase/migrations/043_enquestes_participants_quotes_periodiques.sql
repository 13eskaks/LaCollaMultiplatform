-- Enquestes dins dels xats, llista de participants i quotes que es repetixen.

-- =====================
-- 1. ENQUESTES AL XAT
-- =====================
-- Va dins del missatge: { "opcions": ["…"], "multi": bool, "vots": { "<user>": { "n": nom, "o": [0, 2] } } }
-- i la pregunta és el text. Així hereta permisos, temps real, cites i esborrat dels missatges.
alter table xat_missatges add column if not exists enquesta jsonb;

create or replace function tg_missatge_enquesta() returns trigger as $$
declare v_opcions jsonb;
begin
  if jsonb_typeof(new.enquesta->'opcions') is distinct from 'array' then raise exception 'Enquesta mal formada'; end if;
  select jsonb_agg(left(btrim(o), 100) order by n) into v_opcions
  from jsonb_array_elements_text(new.enquesta->'opcions') with ordinality x(o, n) where btrim(o) <> '';
  if coalesce(jsonb_array_length(v_opcions), 0) not between 2 and 12 then raise exception 'Una enquesta necessita entre 2 i 12 opcions'; end if;
  if btrim(coalesce(new.text, '')) = '' then raise exception 'Falta la pregunta'; end if;
  -- Els vots només entren per vota_enquesta()
  new.enquesta := jsonb_build_object('opcions', v_opcions, 'multi', coalesce(new.enquesta->'multi' = 'true'::jsonb, false), 'vots', '{}'::jsonb);
  return new;
end;
$$ language plpgsql set search_path = public;
drop trigger if exists missatge_enquesta on xat_missatges;
create trigger missatge_enquesta before insert on xat_missatges
  for each row when (new.enquesta is not null) execute function tg_missatge_enquesta();

-- Substituïx el meu vot; amb una llista buida, el lleva
create or replace function vota_enquesta(p_missatge uuid, p_opcions int[]) returns void as $$
declare m xat_missatges; v_opcions int[]; v_nom text;
begin
  select * into m from xat_missatges where id = p_missatge for update;
  if m.id is null or m.enquesta is null or m.eliminat or not pot_entrar_xat(m.xat_id) then raise exception 'No pots votar ací'; end if;
  select coalesce(array_agg(distinct o order by o), '{}') into v_opcions from unnest(p_opcions) o
  where o >= 0 and o < jsonb_array_length(m.enquesta->'opcions');
  if cardinality(v_opcions) > 1 and not (m.enquesta->>'multi')::boolean then raise exception 'Només es pot triar una opció'; end if;
  if cardinality(v_opcions) = 0 then
    update xat_missatges set enquesta = enquesta #- array['vots', auth.uid()::text] where id = p_missatge;
  else
    select coalesce(nullif(btrim(sobrenom), ''), nom) into v_nom from profiles where id = auth.uid();
    update xat_missatges set enquesta = jsonb_set(enquesta, array['vots', auth.uid()::text], jsonb_build_object('n', coalesce(v_nom, ''), 'o', v_opcions))
    where id = p_missatge;
  end if;
end;
$$ language plpgsql security definer set search_path = public;

create or replace function elimina_missatge(p_missatge uuid) returns void as $$
declare v_xat uuid; v_autor uuid; v_quan timestamptz;
begin
  select xat_id, user_id, created_at into v_xat, v_autor, v_quan from xat_missatges where id = p_missatge;
  if v_xat is null or not (pot_moderar_xat(v_xat) or (v_autor = auth.uid() and pot_entrar_xat(v_xat))) then
    raise exception 'No pots eliminar aquest missatge';
  end if;
  update xat_missatges set eliminat = true, text = '', image_url = null, enquesta = null,
    resposta_id = null, resposta_autor = null, resposta_text = null
  where id = p_missatge;
  -- Tampoc pot quedar citat ni al resum de la llista
  update xat_missatges set resposta_text = null where resposta_id = p_missatge;
  update xats set ultim_text = null where id = v_xat and ultim_at = v_quan;
end;
$$ language plpgsql security definer set search_path = public;

-- =====================
-- 2. QUI HI HA A CADA XAT
-- =====================
create or replace function llista_participants(p_xat uuid)
returns table (user_id uuid, nom text, avatar_url text, rol text) as $$
  select p.id, coalesce(nullif(btrim(p.sobrenom), ''), p.nom), p.avatar_url, coalesce(m.rol, 'membre')
  from xat_participants x
  join profiles p on p.id = x.user_id
  join xats c on c.id = x.xat_id
  left join grup_membres m on m.grup_id = c.grup_id and m.user_id = x.user_id
  where x.xat_id = p_xat and pot_entrar_xat(p_xat)
  order by coalesce(m.rol, 'membre'), 2;
$$ language sql security definer stable set search_path = public;

-- =====================
-- 3. QUOTES PERIÒDIQUES
-- =====================
create table if not exists quotes_periodiques (
  id            uuid primary key default gen_random_uuid(),
  colla_id      uuid not null references colles(id) on delete cascade,
  user_ids      uuid[],                -- null: tota la colla, també qui entre després
  concepte      text not null,
  import        numeric not null check (import > 0),
  periodicitat  text not null check (periodicitat in ('mensual', 'trimestral', 'semestral', 'anual')),
  inici         date not null,
  dies_termini  int check (dies_termini between 0 and 366),  -- dies per a pagar cada quota; null: sense venciment
  fetes         int not null default 0,
  propera       date not null,
  created_by    uuid default auth.uid() references profiles(id) on delete set null,
  created_at    timestamptz not null default now()
);
create index if not exists quotes_periodiques_colla on quotes_periodiques(colla_id, propera);
alter table quotes_periodiques enable row level security;
drop policy if exists "quotes_periodiques_select" on quotes_periodiques;
create policy "quotes_periodiques_select" on quotes_periodiques for select to authenticated using (is_membre_actiu(colla_id) or is_superadmin());
drop policy if exists "quotes_periodiques_insert" on quotes_periodiques;
create policy "quotes_periodiques_insert" on quotes_periodiques for insert to authenticated with check (is_comissio(colla_id) and fetes = 0 and propera = inici);
drop policy if exists "quotes_periodiques_delete" on quotes_periodiques;
create policy "quotes_periodiques_delete" on quotes_periodiques for delete to authenticated using (is_comissio(colla_id) or is_superadmin());

alter table quotes add column if not exists periodica_id uuid references quotes_periodiques(id) on delete set null;
alter table quotes add column if not exists periode date;
create unique index if not exists quotes_una_per_periode on quotes(periodica_id, user_id, periode) where periodica_id is not null;

-- Crea les quotes que ja toquen. La crida l'app en entrar; si no en toca cap, no fa res.
create or replace function genera_quotes(p_colla uuid) returns int as $$
declare
  q quotes_periodiques; v_pas interval; v_n int; v_total int := 0; v_voltes int;
  v_avui date := (now() at time zone 'Europe/Madrid')::date;
begin
  if not is_membre_actiu(p_colla) then return 0; end if;
  for q in select * from quotes_periodiques where colla_id = p_colla and propera <= v_avui for update skip locked loop
    v_pas := case q.periodicitat when 'mensual' then interval '1 month' when 'trimestral' then interval '3 months'
                                 when 'semestral' then interval '6 months' else interval '1 year' end;
    v_voltes := 0;
    while q.propera <= v_avui and v_voltes < 24 loop
      insert into quotes (colla_id, user_id, concepte, import, estat, data_limit, periodica_id, periode)
      select p_colla, m.user_id, q.concepte, q.import, 'pendent', q.propera + q.dies_termini, q.id, q.propera
      from colla_membres m where m.colla_id = p_colla and m.estat = 'actiu' and (q.user_ids is null or m.user_id = any(q.user_ids))
      on conflict do nothing;
      get diagnostics v_n = row_count;
      v_total := v_total + v_n; v_voltes := v_voltes + 1;
      q.fetes := q.fetes + 1;
      q.propera := (q.inici + q.fetes * v_pas)::date; -- des de l'inici: el 31 no es queda en 28
    end loop;
    update quotes_periodiques set fetes = q.fetes, propera = q.propera where id = q.id;
  end loop;
  return v_total;
end;
$$ language plpgsql security definer set search_path = public;

do $$
declare f text;
begin
  foreach f in array array['vota_enquesta(uuid,int[])', 'llista_participants(uuid)', 'genera_quotes(uuid)'] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
