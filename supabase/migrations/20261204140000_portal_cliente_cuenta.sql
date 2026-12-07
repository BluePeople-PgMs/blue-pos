-- Portal: cuentas de cliente (auth.users) con historial propio; POS sigue con cajero/administrador.

alter table public.perfiles
  drop constraint if exists perfiles_rol_check;

alter table public.perfiles
  add constraint perfiles_rol_check
  check (rol in ('cajero', 'administrador', 'cliente_portal'));

comment on column public.perfiles.rol is
  'cajero/administrador: POS. cliente_portal: orden en línea con historial propio.';

create table if not exists public.clientes_portal (
  id uuid primary key references auth.users (id) on delete cascade,
  nombre text not null default '',
  telefono text not null default '',
  actualizado_en timestamptz not null default now()
);

alter table public.clientes_portal enable row level security;

grant select, insert, update on public.clientes_portal to authenticated;

create policy clientes_portal_self_select
  on public.clientes_portal
  for select
  to authenticated
  using ((select auth.uid()) = id);

create policy clientes_portal_self_insert
  on public.clientes_portal
  for insert
  to authenticated
  with check ((select auth.uid()) = id);

create policy clientes_portal_self_update
  on public.clientes_portal
  for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_rol text;
  v_es_portal boolean;
begin
  v_es_portal := coalesce(new.raw_user_meta_data->>'es_portal_cliente', '') in ('true', '1');
  v_rol := case when v_es_portal then 'cliente_portal' else 'cajero' end;

  insert into public.perfiles (id, rol) values (new.id, v_rol);

  if v_es_portal then
    insert into public.clientes_portal (id, nombre, telefono)
    values (
      new.id,
      left(coalesce(new.raw_user_meta_data->>'nombre', ''), 120),
      left(coalesce(new.raw_user_meta_data->>'telefono', ''), 40)
    )
    on conflict (id) do nothing;
  end if;

  return new;
end;
$$;

create or replace function public.es_personal_pos()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.perfiles p
    where p.id = (select auth.uid())
      and p.rol in ('cajero', 'administrador')
  );
$$;

revoke all on function public.es_personal_pos() from public;
grant execute on function public.es_personal_pos() to authenticated;

drop policy if exists ventas_authenticated_all on public.ventas;
drop policy if exists venta_lineas_authenticated_all on public.venta_lineas;
drop policy if exists pagos_authenticated_all on public.pagos;
drop policy if exists cancelaciones_authenticated_all on public.cancelaciones;
drop policy if exists existencias_authenticated_all on public.existencias;
drop policy if exists movimientos_authenticated_all on public.movimientos_inventario;

create policy ventas_personal_all
  on public.ventas
  for all
  to authenticated
  using (public.es_personal_pos())
  with check (public.es_personal_pos());

create policy ventas_portal_cliente_select
  on public.ventas
  for select
  to authenticated
  using ((select auth.uid()) = cliente_usuario_id);

create policy venta_lineas_personal_all
  on public.venta_lineas
  for all
  to authenticated
  using (public.es_personal_pos())
  with check (public.es_personal_pos());

create policy venta_lineas_portal_cliente_select
  on public.venta_lineas
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.ventas v
      where v.id = venta_id
        and v.cliente_usuario_id = (select auth.uid())
    )
  );

create policy pagos_personal_all
  on public.pagos
  for all
  to authenticated
  using (public.es_personal_pos())
  with check (public.es_personal_pos());

create policy pagos_portal_cliente_select
  on public.pagos
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.ventas v
      where v.id = venta_id
        and v.cliente_usuario_id = (select auth.uid())
    )
  );

create policy cancelaciones_personal_all
  on public.cancelaciones
  for all
  to authenticated
  using (public.es_personal_pos())
  with check (public.es_personal_pos());

create policy existencias_personal_all
  on public.existencias
  for all
  to authenticated
  using (public.es_personal_pos())
  with check (public.es_personal_pos());

create policy movimientos_personal_all
  on public.movimientos_inventario
  for all
  to authenticated
  using (public.es_personal_pos())
  with check (public.es_personal_pos());

create policy entregas_portal_cliente_select
  on public.entregas
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.ventas v
      where v.id = venta_id
        and v.cliente_usuario_id = (select auth.uid())
    )
  );