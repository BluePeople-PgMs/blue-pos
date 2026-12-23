-- Anaquel por sucursal: cuánto hay de cada insumo/empacado en cada local.

create table if not exists public.existencias_sucursal (
  producto_id uuid not null references public.productos (id) on delete cascade,
  sucursal_id uuid not null references public.sucursales (id) on delete cascade,
  cantidad numeric(12, 3) not null default 0,
  created_at timestamptz not null default now(),
  primary key (producto_id, sucursal_id),
  constraint existencias_sucursal_cantidad_check check (cantidad >= 0)
);

comment on table public.existencias_sucursal is
  'Existencia de cada producto de inventario en cada sucursal Pizza Loka.';

create index if not exists existencias_sucursal_sucursal_id_idx
  on public.existencias_sucursal (sucursal_id);

alter table public.existencias_sucursal enable row level security;

drop policy if exists existencias_sucursal_authenticated_all on public.existencias_sucursal;

create policy existencias_sucursal_authenticated_all
  on public.existencias_sucursal
  for all
  to authenticated
  using (true)
  with check (true);

grant select, insert, update, delete on table public.existencias_sucursal to authenticated;
grant select, insert, update, delete on table public.existencias_sucursal to service_role;
grant select on table public.existencias_sucursal to anon;

notify pgrst, 'reload schema';