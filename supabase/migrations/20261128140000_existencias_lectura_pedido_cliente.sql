-- Permite al menú público /pedir comprobar stock sin iniciar sesión (solo lectura).
create policy existencias_anon_select
  on public.existencias
  for select
  to anon
  using (true);