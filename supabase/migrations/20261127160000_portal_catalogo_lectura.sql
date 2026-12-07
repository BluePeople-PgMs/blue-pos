-- Portal público: lectura de inventario/recetas para mostrar disponibilidad (solo SELECT).

grant select on public.existencias to anon;
grant select on public.recetas to anon;
grant select on public.receta_insumos to anon;
grant select on public.combo_componentes to anon;

create policy existencias_anon_select
  on public.existencias
  for select
  to anon
  using (true);

create policy recetas_anon_select
  on public.recetas
  for select
  to anon
  using (true);

create policy receta_insumos_anon_select
  on public.receta_insumos
  for select
  to anon
  using (true);

create policy combo_componentes_anon_select
  on public.combo_componentes
  for select
  to anon
  using (true);