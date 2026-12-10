-- Campos de catálogo admin, RLS y lectura pública solo de activos.

alter table public.productos
  add column if not exists descripcion text,
  add column if not exists imagen_url text;

comment on column public.productos.imagen_url is
  'URL HTTPS de imagen (v1). Si es null, la app usa miniatura heurística.';

create or replace function public.es_administrador()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.perfiles
    where id = auth.uid()
      and rol = 'administrador'
  );
$$;

revoke all on function public.es_administrador() from public;
grant execute on function public.es_administrador() to anon, authenticated;

alter table public.productos enable row level security;
alter table public.categorias enable row level security;
alter table public.unidades enable row level security;

drop policy if exists productos_anon_select_activos on public.productos;
create policy productos_anon_select_activos
  on public.productos
  for select
  to anon
  using (activo = true);

drop policy if exists productos_authenticated_select on public.productos;
create policy productos_authenticated_select
  on public.productos
  for select
  to authenticated
  using (activo = true or public.es_administrador());

drop policy if exists productos_admin_write on public.productos;
create policy productos_admin_insert
  on public.productos
  for insert
  to authenticated
  with check (public.es_administrador());

create policy productos_admin_update
  on public.productos
  for update
  to authenticated
  using (public.es_administrador())
  with check (public.es_administrador());

drop policy if exists categorias_select_all on public.categorias;
create policy categorias_select_all
  on public.categorias
  for select
  to anon, authenticated
  using (true);

drop policy if exists categorias_admin_write on public.categorias;
create policy categorias_admin_insert
  on public.categorias
  for insert
  to authenticated
  with check (public.es_administrador());

create policy categorias_admin_update
  on public.categorias
  for update
  to authenticated
  using (public.es_administrador())
  with check (public.es_administrador());

drop policy if exists unidades_select_all on public.unidades;
create policy unidades_select_all
  on public.unidades
  for select
  to anon, authenticated
  using (true);

drop policy if exists unidades_admin_write on public.unidades;
create policy unidades_admin_insert
  on public.unidades
  for insert
  to authenticated
  with check (public.es_administrador());

create policy unidades_admin_update
  on public.unidades
  for update
  to authenticated
  using (public.es_administrador())
  with check (public.es_administrador());

revoke insert, update, delete on public.productos from anon;
revoke insert, update, delete on public.categorias from anon;
revoke insert, update, delete on public.unidades from anon;