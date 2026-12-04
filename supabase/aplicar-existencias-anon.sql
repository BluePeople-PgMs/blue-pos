-- Copia y ejecuta en Supabase Dashboard → SQL Editor (proyecto en la nube).
-- Permite a /pedir y al checkout de Stripe consultar stock con la publishable key.

grant select on table public.existencias to anon;

drop policy if exists existencias_anon_select on public.existencias;

create policy existencias_anon_select
  on public.existencias
  for select
  to anon
  using (true);