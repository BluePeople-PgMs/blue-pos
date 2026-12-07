-- Seguimiento público: lectura de ventas (domicilio) y entregas por folio en API.

grant select on public.ventas to anon;
grant select on public.entregas to anon;

create policy ventas_anon_select_domicilio
  on public.ventas
  for select
  to anon
  using (canal in ('domicilio', 'telefono'));

create policy entregas_anon_select
  on public.entregas
  for select
  to anon
  using (true);