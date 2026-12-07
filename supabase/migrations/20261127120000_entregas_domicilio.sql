-- Entregas a domicilio: logística separada del estado de cobro (ventas.estado).

alter table public.ventas
  add column if not exists canal text not null default 'mostrador';

alter table public.ventas
  drop constraint if exists ventas_canal_check;

alter table public.ventas
  add constraint ventas_canal_check
  check (canal in ('mostrador', 'domicilio', 'telefono'));

update public.ventas set canal = 'mostrador' where canal is null;

create table if not exists public.entregas (
  id uuid primary key default gen_random_uuid(),
  venta_id uuid not null unique references public.ventas (id) on delete cascade,
  estado_entrega text not null default 'recibido',
  cliente_nombre text not null,
  cliente_telefono text not null,
  direccion text not null,
  notas text,
  lat double precision not null,
  lng double precision not null,
  distancia_km numeric(8, 3),
  repartidor_id uuid references auth.users (id),
  progreso_ruta numeric(4, 3) not null default 0,
  created_at timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  constraint entregas_estado_check check (
    estado_entrega in (
      'recibido',
      'preparando',
      'listo',
      'en_ruta',
      'entregado',
      'cancelado'
    )
  ),
  constraint entregas_progreso_check check (
    progreso_ruta >= 0 and progreso_ruta <= 1
  )
);

create index if not exists entregas_estado_idx on public.entregas (estado_entrega);
create index if not exists ventas_canal_idx on public.ventas (canal);

grant select, insert, update, delete on public.entregas to authenticated;

alter table public.entregas enable row level security;

create policy entregas_authenticated_all
  on public.entregas
  for all
  to authenticated
  using (true)
  with check (true);

create or replace function public.entregas_actualizado_en()
returns trigger
language plpgsql
as $$
begin
  new.actualizado_en = now();
  return new;
end;
$$;

drop trigger if exists entregas_set_actualizado on public.entregas;
create trigger entregas_set_actualizado
  before update on public.entregas
  for each row execute function public.entregas_actualizado_en();