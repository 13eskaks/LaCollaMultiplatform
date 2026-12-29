-- El que afig una persona ha d'aparéixer a les altres sense recarregar.
-- Només s'emet; cadascú rep únicament les files que el seu RLS li deixa llegir.
do $$
declare t text;
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then return; end if;
  foreach t in array array['events', 'votacions', 'grups', 'grup_membres', 'xats', 'quotes', 'despeses_compartides'] loop
    if not exists (select 1 from pg_publication_tables
                   where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
