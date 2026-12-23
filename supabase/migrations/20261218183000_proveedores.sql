-- Proveedores del catálogo y su relación muchos a muchos con productos.

create table if not exists public.proveedores (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  contacto_nombre text not null default '',
  telefono text not null default '',
  correo text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.proveedores is
  'Quién vende mercancía a Pizza Loka: nombre y datos de contacto.';

create table if not exists public.producto_proveedores (
  producto_id uuid not null references public.productos (id) on delete cascade,
  proveedor_id uuid not null references public.proveedores (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (producto_id, proveedor_id)
);

comment on table public.producto_proveedores is
  'Un producto puede tener varios proveedores; un proveedor varios productos.';

create index if not exists producto_proveedores_proveedor_id_idx
  on public.producto_proveedores (proveedor_id);

alter table public.proveedores enable row level security;
alter table public.producto_proveedores enable row level security;

drop policy if exists proveedores_authenticated_all on public.proveedores;
create policy proveedores_authenticated_all
  on public.proveedores
  for all
  to authenticated
  using (true)
  with check (true);

drop policy if exists producto_proveedores_authenticated_all on public.producto_proveedores;
create policy producto_proveedores_authenticated_all
  on public.producto_proveedores
  for all
  to authenticated
  using (true)
  with check (true);

grant select, insert, update, delete on table public.proveedores to authenticated;
grant select, insert, update, delete on table public.proveedores to service_role;
grant select on table public.proveedores to anon;

grant select, insert, update, delete on table public.producto_proveedores to authenticated;
grant select, insert, update, delete on table public.producto_proveedores to service_role;
grant select on table public.producto_proveedores to anon;

notify pgrst, 'reload schema';