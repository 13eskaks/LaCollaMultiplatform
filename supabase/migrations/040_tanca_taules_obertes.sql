-- =====================================================
-- LACOLLA · MIGRACIÓ 040 — TAULES SENSE PROTECCIÓ
-- Estes tres es podien llegir i modificar sense iniciar sessió.
-- L'app no les usa; ara només hi arriba el superadministrador.
-- Es pot executar més d'una vegada.
-- =====================================================

do $$
declare t text;
begin
  foreach t in array array['event_acompanyants', 'despesa_participants', 'beta_comunicats'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "nomes_superadmin" on public.%I', t);
    execute format('create policy "nomes_superadmin" on public.%I for all to authenticated using (is_superadmin()) with check (is_superadmin())', t);
  end loop;
end $$;
