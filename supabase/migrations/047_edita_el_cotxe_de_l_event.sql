-- Qui conduïx, o qui l'ha afegit, pot canviar el cotxe d'un event sense llevar-lo.
-- Ni l'event ni qui conduïx es toquen: només les dades del cotxe.
revoke update on event_cotxes from anon, authenticated;
grant update (model, color, tipus, places_totals, punt_trobada, punt_trobada_lat, punt_trobada_lng, hora_sortida) on event_cotxes to authenticated;
drop policy if exists "cotxe update" on event_cotxes;
create policy "cotxe update" on event_cotxes for update to authenticated
  using (afegit_per = auth.uid() or conductor_id = auth.uid())
  with check (afegit_per = auth.uid() or conductor_id = auth.uid());
