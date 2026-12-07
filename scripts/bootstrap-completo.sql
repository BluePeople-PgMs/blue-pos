-- Cascarón de Blue POS 2.0.
-- Sin datos de ejemplo.
-- Login: Supabase Auth más la tabla perfiles. La pantalla la construye el equipo.
-- Inventario: entradas capturadas, salidas por venta cobrada y cancelaciones.
-- La existencia no se mueve sola. El SQL solo impide un movimiento mal formado.
-- Categorías, unidades, recetas y combos siguen sin llave foránea.

create table public.categorias (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  orden integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.unidades (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  abreviatura text not null
);

create table public.productos (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  -- Valores previstos: directo, preparado, insumo, combo. Sin check, para que el equipo pueda ajustar el criterio.
  tipo text not null,
  -- Ejemplo de columna que el equipo puede relacionar con categorias(id). La llave foránea no se crea aquí.
  categoria_id uuid,
  unidad_id uuid,
  precio numeric(12, 2),
  codigo text,
  activo boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.cajas (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  activa boolean not null default true
);

create table public.recetas (
  id uuid primary key default gen_random_uuid(),
  producto_id uuid,
  nombre text not null,
  rendimiento numeric(12, 3) not null default 1
);

create table public.receta_insumos (
  id uuid primary key default gen_random_uuid(),
  receta_id uuid,
  insumo_id uuid,
  cantidad numeric(12, 3) not null
);

create table public.combo_componentes (
  id uuid primary key default gen_random_uuid(),
  combo_id uuid,
  producto_id uuid,
  cantidad numeric(12, 3) not null default 1
);

create table public.perfiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nombre text,
  created_at timestamptz not null default now()
);

create table public.ventas (
  id uuid primary key default gen_random_uuid(),
  caja_id uuid,
  folio text,
  estado text not null default 'abierta',
  total numeric(12, 2) not null default 0,
  created_at timestamptz not null default now(),
  constraint ventas_estado check (estado in ('abierta', 'cobrada', 'cancelada'))
);

create table public.venta_lineas (
  id uuid primary key default gen_random_uuid(),
  venta_id uuid not null references public.ventas (id),
  producto_id uuid,
  cantidad numeric(12, 3) not null,
  precio_unitario numeric(12, 2) not null,
  notas text
);

create table public.pagos (
  id uuid primary key default gen_random_uuid(),
  venta_id uuid,
  metodo text not null,
  monto numeric(12, 2) not null,
  created_at timestamptz not null default now()
);

create table public.cancelaciones (
  id uuid primary key default gen_random_uuid(),
  venta_id uuid not null references public.ventas (id),
  motivo text,
  created_at timestamptz not null default now()
);

create table public.existencias (
  id uuid primary key default gen_random_uuid(),
  producto_id uuid not null unique references public.productos (id),
  cantidad numeric(12, 3) not null default 0
);

create table public.movimientos_inventario (
  id uuid primary key default gen_random_uuid(),
  producto_id uuid not null references public.productos (id),
  caja_id uuid,
  venta_id uuid references public.ventas (id),
  tipo text not null,
  cantidad numeric(12, 3) not null,
  nota text,
  created_at timestamptz not null default now(),
  constraint movimientos_tipo check (tipo in ('entrada', 'salida_venta', 'cancelacion')),
  constraint movimientos_cantidad check (cantidad > 0),
  constraint movimientos_origen check (
    (tipo = 'entrada' and venta_id is null)
    or (tipo in ('salida_venta', 'cancelacion') and venta_id is not null)
  )
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.perfiles (id) values (new.id);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

revoke all on function public.handle_new_user() from public, anon, authenticated;

grant usage on schema public to anon, authenticated;

grant select, insert, update, delete on
  public.categorias,
  public.unidades,
  public.productos,
  public.cajas,
  public.recetas,
  public.receta_insumos,
  public.combo_componentes
to anon, authenticated;

grant select, insert, update, delete on
  public.perfiles,
  public.existencias,
  public.movimientos_inventario,
  public.ventas,
  public.venta_lineas,
  public.pagos,
  public.cancelaciones
to authenticated;

alter table public.perfiles enable row level security;
alter table public.existencias enable row level security;
alter table public.movimientos_inventario enable row level security;
alter table public.ventas enable row level security;
alter table public.venta_lineas enable row level security;
alter table public.pagos enable row level security;
alter table public.cancelaciones enable row level security;

create policy perfiles_authenticated_all
  on public.perfiles
  for all
  to authenticated
  using (true)
  with check (true);

create policy existencias_authenticated_all
  on public.existencias
  for all
  to authenticated
  using (true)
  with check (true);

create policy movimientos_authenticated_all
  on public.movimientos_inventario
  for all
  to authenticated
  using (true)
  with check (true);

create policy ventas_authenticated_all
  on public.ventas
  for all
  to authenticated
  using (true)
  with check (true);

create policy venta_lineas_authenticated_all
  on public.venta_lineas
  for all
  to authenticated
  using (true)
  with check (true);

create policy pagos_authenticated_all
  on public.pagos
  for all
  to authenticated
  using (true)
  with check (true);

create policy cancelaciones_authenticated_all
  on public.cancelaciones
  for all
  to authenticated
  using (true)
  with check (true);
-- Datos de prueba: restaurante italiano, Caja salón.
-- Aplica solo en una base vacía después del cascarón (sin catálogo de la trattoria).
-- Si ya corriste npm run sembrar:catalogo, no ejecutes este archivo: duplicaría filas.
-- La base no mueve existencias. Aquí queda el saldo final y el historial
-- que lo explica. Las pantallas de Ventas e Inventario las arma el equipo.
--
-- Entradas: lasagna 12, pizza 20, tiramisù 8, acqua 24, vino 10,
-- spaghetti 5 kg, guanciale 2 kg, farina 10 kg, mozzarella 4 kg, pomodoro 6 kg.
--
-- Folio 1001 cobrada: 2 lasagna + 1 acqua + 1 vino = 735. Pago en efectivo.
--   Salidas ya restadas (lasagna 10, acqua 23, vino 9).
-- Folio 1002 cancelada: 1 pizza a 180, tarjeta, motivo "El cliente se fue".
--   Salida y cancelación se compensan: la pizza sigue en 20.
-- Folio 1003 abierta: 1 tiramisù + 1 acqua = 130. Sin pago y sin movimiento.
--
-- Saldo final: lasagna 10, pizza 20, tiramisù 8, acqua 23, vino 9,
-- insumos iguales a su entrada.

-- Unidades. "g" queda disponible; ningún producto de prueba la usa.
insert into public.unidades (id, nombre, abreviatura) values
  ('11111111-0001-4000-8000-000000000001', 'porción', 'por'),
  ('11111111-0001-4000-8000-000000000002', 'pieza', 'pza'),
  ('11111111-0001-4000-8000-000000000003', 'botella', 'bot'),
  ('11111111-0001-4000-8000-000000000004', 'kg', 'kg'),
  ('11111111-0001-4000-8000-000000000005', 'g', 'g');

-- Antipasti no tiene producto en esta fase.
insert into public.categorias (id, nombre, orden) values
  ('22222222-0002-4000-8000-000000000001', 'Antipasti', 1),
  ('22222222-0002-4000-8000-000000000002', 'Primi', 2),
  ('22222222-0002-4000-8000-000000000003', 'Pizze', 3),
  ('22222222-0002-4000-8000-000000000004', 'Dolci', 4),
  ('22222222-0002-4000-8000-000000000005', 'Bevande', 5),
  ('22222222-0002-4000-8000-000000000006', 'Insumos', 6);

-- tipo previsto por el cascarón: directo, preparado, insumo, combo.
-- Los platillos son preparado, las bebidas directo y los insumos no se venden.
insert into public.productos (
  id,
  nombre,
  tipo,
  categoria_id,
  unidad_id,
  precio,
  activo
) values
  (
    '33333333-0003-4000-8000-000000000001',
    'Lasagna della casa',
    'preparado',
    '22222222-0002-4000-8000-000000000002',
    '11111111-0001-4000-8000-000000000001',
    210.00,
    true
  ),
  (
    '33333333-0003-4000-8000-000000000002',
    'Pizza Margherita',
    'preparado',
    '22222222-0002-4000-8000-000000000003',
    '11111111-0001-4000-8000-000000000002',
    180.00,
    true
  ),
  (
    '33333333-0003-4000-8000-000000000003',
    'Tiramisù',
    'preparado',
    '22222222-0002-4000-8000-000000000004',
    '11111111-0001-4000-8000-000000000001',
    95.00,
    true
  ),
  (
    '33333333-0003-4000-8000-000000000004',
    'Acqua naturale',
    'directo',
    '22222222-0002-4000-8000-000000000005',
    '11111111-0001-4000-8000-000000000002',
    35.00,
    true
  ),
  (
    '33333333-0003-4000-8000-000000000005',
    'Vino della casa',
    'directo',
    '22222222-0002-4000-8000-000000000005',
    '11111111-0001-4000-8000-000000000003',
    280.00,
    true
  ),
  (
    '33333333-0003-4000-8000-000000000006',
    'Spaghetti',
    'insumo',
    '22222222-0002-4000-8000-000000000006',
    '11111111-0001-4000-8000-000000000004',
    null,
    true
  ),
  (
    '33333333-0003-4000-8000-000000000007',
    'Guanciale',
    'insumo',
    '22222222-0002-4000-8000-000000000006',
    '11111111-0001-4000-8000-000000000004',
    null,
    true
  ),
  (
    '33333333-0003-4000-8000-000000000008',
    'Farina 00',
    'insumo',
    '22222222-0002-4000-8000-000000000006',
    '11111111-0001-4000-8000-000000000004',
    null,
    true
  ),
  (
    '33333333-0003-4000-8000-000000000009',
    'Mozzarella fior di latte',
    'insumo',
    '22222222-0002-4000-8000-000000000006',
    '11111111-0001-4000-8000-000000000004',
    null,
    true
  ),
  (
    '33333333-0003-4000-8000-00000000000a',
    'Pomodoro pelato',
    'insumo',
    '22222222-0002-4000-8000-000000000006',
    '11111111-0001-4000-8000-000000000004',
    null,
    true
  );

insert into public.cajas (id, nombre, activa) values
  ('44444444-0004-4000-8000-000000000001', 'Caja salón', true);

-- Saldo final, no la entrada. La pantalla es quien suma y resta; el seed
-- deja el resultado después de cobrar el 1001 y cancelar el 1002.
insert into public.existencias (id, producto_id, cantidad) values
  ('55555555-0005-4000-8000-000000000001', '33333333-0003-4000-8000-000000000001', 10),
  ('55555555-0005-4000-8000-000000000002', '33333333-0003-4000-8000-000000000002', 20),
  ('55555555-0005-4000-8000-000000000003', '33333333-0003-4000-8000-000000000003', 8),
  ('55555555-0005-4000-8000-000000000004', '33333333-0003-4000-8000-000000000004', 23),
  ('55555555-0005-4000-8000-000000000005', '33333333-0003-4000-8000-000000000005', 9),
  ('55555555-0005-4000-8000-000000000006', '33333333-0003-4000-8000-000000000006', 5),
  ('55555555-0005-4000-8000-000000000007', '33333333-0003-4000-8000-000000000007', 2),
  ('55555555-0005-4000-8000-000000000008', '33333333-0003-4000-8000-000000000008', 10),
  ('55555555-0005-4000-8000-000000000009', '33333333-0003-4000-8000-000000000009', 4),
  ('55555555-0005-4000-8000-00000000000a', '33333333-0003-4000-8000-00000000000a', 6);

insert into public.ventas (id, caja_id, folio, estado, total, created_at) values
  (
    '66666666-0006-4000-8000-000000000001',
    '44444444-0004-4000-8000-000000000001',
    '1001',
    'cobrada',
    735.00,
    timestamptz '2026-11-18 12:15:00-06'
  ),
  (
    '66666666-0006-4000-8000-000000000002',
    '44444444-0004-4000-8000-000000000001',
    '1002',
    'cancelada',
    180.00,
    timestamptz '2026-11-18 13:05:00-06'
  ),
  (
    '66666666-0006-4000-8000-000000000003',
    '44444444-0004-4000-8000-000000000001',
    '1003',
    'abierta',
    130.00,
    timestamptz '2026-11-18 14:00:00-06'
  );

-- 1001: 2 * 210 + 35 + 280 = 735
-- 1002: 1 * 180 = 180
-- 1003: 95 + 35 = 130
insert into public.venta_lineas (id, venta_id, producto_id, cantidad, precio_unitario) values
  (
    '77777777-0007-4000-8000-000000000001',
    '66666666-0006-4000-8000-000000000001',
    '33333333-0003-4000-8000-000000000001',
    2,
    210.00
  ),
  (
    '77777777-0007-4000-8000-000000000002',
    '66666666-0006-4000-8000-000000000001',
    '33333333-0003-4000-8000-000000000004',
    1,
    35.00
  ),
  (
    '77777777-0007-4000-8000-000000000003',
    '66666666-0006-4000-8000-000000000001',
    '33333333-0003-4000-8000-000000000005',
    1,
    280.00
  ),
  (
    '77777777-0007-4000-8000-000000000004',
    '66666666-0006-4000-8000-000000000002',
    '33333333-0003-4000-8000-000000000002',
    1,
    180.00
  ),
  (
    '77777777-0007-4000-8000-000000000005',
    '66666666-0006-4000-8000-000000000003',
    '33333333-0003-4000-8000-000000000003',
    1,
    95.00
  ),
  (
    '77777777-0007-4000-8000-000000000006',
    '66666666-0006-4000-8000-000000000003',
    '33333333-0003-4000-8000-000000000004',
    1,
    35.00
  );

-- pagos.venta_id no tiene llave foránea; igual se llena.
-- La venta abierta 1003 no tiene pago.
insert into public.pagos (id, venta_id, metodo, monto, created_at) values
  (
    '88888888-0008-4000-8000-000000000001',
    '66666666-0006-4000-8000-000000000001',
    'efectivo',
    735.00,
    timestamptz '2026-11-18 12:15:00-06'
  ),
  (
    '88888888-0008-4000-8000-000000000002',
    '66666666-0006-4000-8000-000000000002',
    'tarjeta',
    180.00,
    timestamptz '2026-11-18 13:05:00-06'
  );

insert into public.cancelaciones (id, venta_id, motivo, created_at) values
  (
    '99999999-0009-4000-8000-000000000001',
    '66666666-0006-4000-8000-000000000002',
    'El cliente se fue',
    timestamptz '2026-11-18 13:20:00-06'
  );

-- Entradas sin venta_id. Cantidades de apertura, no el saldo.
insert into public.movimientos_inventario (
  id,
  producto_id,
  caja_id,
  venta_id,
  tipo,
  cantidad,
  nota,
  created_at
) values
  (
    'aaaaaaaa-0001-4000-8000-000000000001',
    '33333333-0003-4000-8000-000000000001',
    '44444444-0004-4000-8000-000000000001',
    null,
    'entrada',
    12,
    'Existencia inicial',
    timestamptz '2026-11-18 10:00:00-06'
  ),
  (
    'aaaaaaaa-0001-4000-8000-000000000002',
    '33333333-0003-4000-8000-000000000002',
    '44444444-0004-4000-8000-000000000001',
    null,
    'entrada',
    20,
    'Existencia inicial',
    timestamptz '2026-11-18 10:00:00-06'
  ),
  (
    'aaaaaaaa-0001-4000-8000-000000000003',
    '33333333-0003-4000-8000-000000000003',
    '44444444-0004-4000-8000-000000000001',
    null,
    'entrada',
    8,
    'Existencia inicial',
    timestamptz '2026-11-18 10:00:00-06'
  ),
  (
    'aaaaaaaa-0001-4000-8000-000000000004',
    '33333333-0003-4000-8000-000000000004',
    '44444444-0004-4000-8000-000000000001',
    null,
    'entrada',
    24,
    'Existencia inicial',
    timestamptz '2026-11-18 10:00:00-06'
  ),
  (
    'aaaaaaaa-0001-4000-8000-000000000005',
    '33333333-0003-4000-8000-000000000005',
    '44444444-0004-4000-8000-000000000001',
    null,
    'entrada',
    10,
    'Existencia inicial',
    timestamptz '2026-11-18 10:00:00-06'
  ),
  (
    'aaaaaaaa-0001-4000-8000-000000000006',
    '33333333-0003-4000-8000-000000000006',
    '44444444-0004-4000-8000-000000000001',
    null,
    'entrada',
    5,
    'Existencia inicial',
    timestamptz '2026-11-18 10:00:00-06'
  ),
  (
    'aaaaaaaa-0001-4000-8000-000000000007',
    '33333333-0003-4000-8000-000000000007',
    '44444444-0004-4000-8000-000000000001',
    null,
    'entrada',
    2,
    'Existencia inicial',
    timestamptz '2026-11-18 10:00:00-06'
  ),
  (
    'aaaaaaaa-0001-4000-8000-000000000008',
    '33333333-0003-4000-8000-000000000008',
    '44444444-0004-4000-8000-000000000001',
    null,
    'entrada',
    10,
    'Existencia inicial',
    timestamptz '2026-11-18 10:00:00-06'
  ),
  (
    'aaaaaaaa-0001-4000-8000-000000000009',
    '33333333-0003-4000-8000-000000000009',
    '44444444-0004-4000-8000-000000000001',
    null,
    'entrada',
    4,
    'Existencia inicial',
    timestamptz '2026-11-18 10:00:00-06'
  ),
  (
    'aaaaaaaa-0001-4000-8000-00000000000a',
    '33333333-0003-4000-8000-00000000000a',
    '44444444-0004-4000-8000-000000000001',
    null,
    'entrada',
    6,
    'Existencia inicial',
    timestamptz '2026-11-18 10:00:00-06'
  );

-- Salidas del cobro. La venta abierta 1003 no genera movimiento.
insert into public.movimientos_inventario (
  id,
  producto_id,
  caja_id,
  venta_id,
  tipo,
  cantidad,
  nota,
  created_at
) values
  (
    'aaaaaaaa-0002-4000-8000-000000000001',
    '33333333-0003-4000-8000-000000000001',
    '44444444-0004-4000-8000-000000000001',
    '66666666-0006-4000-8000-000000000001',
    'salida_venta',
    2,
    'Cobro folio 1001',
    timestamptz '2026-11-18 12:15:00-06'
  ),
  (
    'aaaaaaaa-0002-4000-8000-000000000002',
    '33333333-0003-4000-8000-000000000004',
    '44444444-0004-4000-8000-000000000001',
    '66666666-0006-4000-8000-000000000001',
    'salida_venta',
    1,
    'Cobro folio 1001',
    timestamptz '2026-11-18 12:15:00-06'
  ),
  (
    'aaaaaaaa-0002-4000-8000-000000000003',
    '33333333-0003-4000-8000-000000000005',
    '44444444-0004-4000-8000-000000000001',
    '66666666-0006-4000-8000-000000000001',
    'salida_venta',
    1,
    'Cobro folio 1001',
    timestamptz '2026-11-18 12:15:00-06'
  ),
  (
    'aaaaaaaa-0002-4000-8000-000000000004',
    '33333333-0003-4000-8000-000000000002',
    '44444444-0004-4000-8000-000000000001',
    '66666666-0006-4000-8000-000000000002',
    'salida_venta',
    1,
    'Cobro folio 1002',
    timestamptz '2026-11-18 13:05:00-06'
  );

-- Devuelve la pizza del folio 1002. Misma cantidad que su salida_venta.
insert into public.movimientos_inventario (
  id,
  producto_id,
  caja_id,
  venta_id,
  tipo,
  cantidad,
  nota,
  created_at
) values
  (
    'aaaaaaaa-0003-4000-8000-000000000001',
    '33333333-0003-4000-8000-000000000002',
    '44444444-0004-4000-8000-000000000001',
    '66666666-0006-4000-8000-000000000002',
    'cancelacion',
    1,
    'Cancelación folio 1002',
    timestamptz '2026-11-18 13:20:00-06'
  );
-- Relación que el catálogo usa: cada producto pertenece a una categoría.
-- El cascarón deja categoria_id sin llave foránea a propósito.

alter table public.productos
  add constraint productos_categoria_id_fkey
  foreign key (categoria_id) references public.categorias (id);
-- Rol de cada pieza del combo (entrada, bebida, plato fuerte).
alter table public.combo_componentes
  add column if not exists rol text;

comment on column public.combo_componentes.rol is
  'entrada | bebida | plato_fuerte';-- Rol de aplicación: cajero (cobro) o administrador (inventario, consultas y catálogos).

alter table public.perfiles
  add column if not exists rol text not null default 'cajero';

alter table public.perfiles
  drop constraint if exists perfiles_rol_check;

alter table public.perfiles
  add constraint perfiles_rol_check check (rol in ('cajero', 'administrador'));

comment on column public.perfiles.rol is
  'cajero: ventas y consulta de catálogo. administrador: inventario, pagos, cancelaciones y módulos de configuración.';-- Stock inicial de insumos y productos terminados (requiere catálogo sembrado).
insert into public.existencias (producto_id, cantidad)
select p.id, v.cantidad::numeric
from (
  values
    ('INS-001', 48),
    ('INS-002', 6.5),
    ('INS-003', 12),
    ('INS-004', 18),
    ('INS-005', 850),
    ('INS-006', 8.5),
    ('INS-007', 24),
    ('INS-008', 3.2),
    ('INS-009', 5),
    ('INS-010', 9),
    ('INS-011', 6),
    ('INS-012', 15),
    ('INS-013', 180),
    ('INS-014', 4.5),
    ('INS-015', 5.5),
    ('INS-016', 4.8),
    ('INS-017', 22),
    ('INS-018', 14),
    ('INS-019', 5),
    ('INS-020', 12),
    ('INS-021', 8),
    ('INS-022', 18),
    ('INS-023', 4.5),
    ('INS-024', 6.5),
    ('INS-025', 3),
    ('INS-026', 8500),
    ('INS-027', 4.2),
    ('INS-028', 5.8),
    ('INS-029', 4.5),
    ('INS-030', 120),
    ('INS-031', 4.2),
    ('INS-032', 7.5),
    ('INS-033', 6),
    ('INS-034', 5.5),
    ('INS-035', 3.8),
    ('INS-036', 35),
    ('INS-037', 11),
    ('INS-038', 9.5),
    ('INS-039', 7.5),
    ('INS-040', 14),
    ('INS-041', 18),
    ('INS-042', 16),
    ('INS-043', 25),
    ('INS-044', 8),
    ('INS-045', 12),
    ('INS-046', 9),
    ('INS-047', 4.5),
    ('INS-048', 5.5),
    ('INS-049', 6),
    ('INS-050', 7.2),
    ('INS-051', 3.5),
    ('INS-052', 5.5),
    ('INS-053', 4.8),
    ('INS-054', 8.5),
    ('INS-055', 24000),
    ('INS-056', 14000),
    ('INS-057', 6),
    ('INS-058', 90),
    ('INS-059', 7.5),
    ('INS-060', 15),
    ('INS-061', 2200),
    ('INS-062', 8),
    ('FIN-001', 42),
    ('FIN-003', 38),
    ('FIN-004', 36),
    ('FIN-007', 40),
    ('FIN-009', 28),
    ('FIN-011', 24),
    ('FIN-013', 32),
    ('FIN-017', 26),
    ('FIN-019', 48),
    ('FIN-020', 72),
    ('FIN-022', 35),
    ('FIN-023', 40),
    ('FIN-024', 55),
    ('FIN-027', 30),
    ('FIN-030', 22),
    ('FIN-032', 28),
    ('FIN-034', 65),
    ('FIN-035', 40),
    ('FIN-036', 32),
    ('FIN-039', 18),
    ('FIN-042', 24),
    ('FIN-044', 30),
    ('FIN-046', 20),
    ('FIN-047', 26),
    ('FIN-048', 22),
    ('FIN-050', 36),
    ('FIN-051', 34),
    ('FIN-052', 32),
    ('FIN-055', 48),
    ('FIN-056', 28),
    ('FIN-058', 24),
    ('FIN-059', 12),
    ('FIN-061', 18),
    ('FIN-063', 30),
    ('FIN-064', 45),
    ('FIN-065', 38),
    ('FIN-067', 80),
    ('FIN-069', 28),
    ('FIN-071', 14),
    ('FIN-074', 55),
    ('FIN-075', 40),
    ('FIN-078', 96),
    ('FIN-080', 72),
    ('FIN-083', 18),
    ('FIN-085', 22),
    ('FIN-086', 84),
    ('FIN-089', 45),
    ('FIN-090', 60),
    ('FIN-095', 48),
    ('FIN-101', 36)
) as v(codigo, cantidad)
join public.productos p on p.codigo = v.codigo
on conflict (producto_id) do update
set cantidad = excluded.cantidad;-- Categoría para productos tipo combo generados desde la app.
insert into public.categorias (nombre, orden)
select 'Combos', 105
where not exists (
  select 1 from public.categorias c where c.nombre = 'Combos'
);-- Referencias de Stripe en el cobro con tarjeta.
-- Efectivo y transferencia dejan estas columnas vacías.

alter table public.pagos
  add column if not exists stripe_checkout_session_id text,
  add column if not exists stripe_payment_intent_id text,
  add column if not exists stripe_invoice_id text;

create unique index if not exists pagos_stripe_checkout_session_id_key
  on public.pagos (stripe_checkout_session_id)
  where stripe_checkout_session_id is not null;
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
  for each row execute function public.entregas_actualizado_en();-- Números de pedido legibles (D-019) y forma de pago en domicilio.

create sequence if not exists public.pedidos_domicilio_numero_seq start 1;

alter table public.ventas
  add column if not exists pago_domicilio text;

alter table public.ventas
  drop constraint if exists ventas_pago_domicilio_check;

alter table public.ventas
  add constraint ventas_pago_domicilio_check
  check (
    pago_domicilio is null
    or pago_domicilio in ('anticipado', 'contra_entrega')
  );

create or replace function public.siguiente_folio_domicilio()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  n bigint;
begin
  n := nextval('public.pedidos_domicilio_numero_seq');
  return 'D-' || lpad(n::text, 3, '0');
end;
$$;

grant usage, select on sequence public.pedidos_domicilio_numero_seq to service_role;
grant execute on function public.siguiente_folio_domicilio() to service_role;-- Crear pedido a domicilio sin service role (demo): RPC con privilegios acotados.

create or replace function public.crear_pedido_domicilio_publico(p_payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_folio text;
  v_venta_id uuid;
  v_total numeric := 0;
  v_linea jsonb;
  v_prod record;
  v_canal text := coalesce(nullif(trim(p_payload->>'canal'), ''), 'domicilio');
  v_pago text := coalesce(nullif(trim(p_payload->>'pago_domicilio'), ''), 'contra_entrega');
  v_estado text;
  v_nombre text := left(trim(coalesce(p_payload->>'cliente_nombre', '')), 120);
  v_telefono text := left(trim(coalesce(p_payload->>'cliente_telefono', '')), 40);
  v_direccion text := left(trim(coalesce(p_payload->>'direccion', '')), 280);
  v_notas text := left(trim(coalesce(p_payload->>'notas', '')), 400);
  v_lat double precision := (p_payload->>'lat')::double precision;
  v_lng double precision := (p_payload->>'lng')::double precision;
  v_dist numeric := (p_payload->>'distancia_km')::numeric;
begin
  if v_nombre = '' or v_telefono = '' or v_direccion = '' then
    return jsonb_build_object('error', 'Faltan datos del cliente.');
  end if;
  if v_lat is null or v_lng is null then
    return jsonb_build_object('error', 'Ubicación inválida.');
  end if;
  if v_canal not in ('domicilio', 'telefono') then
    return jsonb_build_object('error', 'Canal inválido.');
  end if;
  if v_pago not in ('anticipado', 'contra_entrega') then
    return jsonb_build_object('error', 'Forma de pago inválida.');
  end if;
  if coalesce(jsonb_array_length(p_payload->'lineas'), 0) < 1 then
    return jsonb_build_object('error', 'Agrega al menos un producto.');
  end if;
  if coalesce(jsonb_array_length(p_payload->'lineas'), 0) > 30 then
    return jsonb_build_object('error', 'Demasiadas líneas en el pedido.');
  end if;

  for v_linea in select value from jsonb_array_elements(p_payload->'lineas')
  loop
    select id, precio, tipo, activo
      into v_prod
    from public.productos
    where id = (v_linea->>'producto_id')::uuid;

    if not found or not v_prod.activo then
      return jsonb_build_object('error', 'Hay un producto que ya no está disponible.');
    end if;
    if v_prod.tipo not in ('preparado', 'directo', 'combo') then
      return jsonb_build_object('error', 'Solo comidas, productos o combos.');
    end if;
    if (v_linea->>'cantidad')::int <= 0 or (v_linea->>'cantidad')::int > 25 then
      return jsonb_build_object('error', 'Cantidad inválida.');
    end if;
    v_total := v_total + coalesce(v_prod.precio, 0) * (v_linea->>'cantidad')::int;
  end loop;

  v_estado := case when v_pago = 'anticipado' then 'cobrada' else 'abierta' end;
  v_folio := public.siguiente_folio_domicilio();

  insert into public.ventas (folio, estado, total, canal, caja_id, pago_domicilio)
  values (v_folio, v_estado, v_total, v_canal, null, v_pago)
  returning id into v_venta_id;

  for v_linea in select value from jsonb_array_elements(p_payload->'lineas')
  loop
    select precio into v_prod from public.productos where id = (v_linea->>'producto_id')::uuid;
    insert into public.venta_lineas (venta_id, producto_id, cantidad, precio_unitario, notas)
    values (
      v_venta_id,
      (v_linea->>'producto_id')::uuid,
      (v_linea->>'cantidad')::int,
      coalesce(v_prod.precio, 0),
      null
    );
  end loop;

  insert into public.entregas (
    venta_id,
    estado_entrega,
    cliente_nombre,
    cliente_telefono,
    direccion,
    notas,
    lat,
    lng,
    distancia_km
  )
  values (
    v_venta_id,
    'recibido',
    v_nombre,
    v_telefono,
    v_direccion,
    nullif(v_notas, ''),
    v_lat,
    v_lng,
    v_dist
  );

  return jsonb_build_object('folio', v_folio);
exception
  when others then
    return jsonb_build_object('error', SQLERRM);
end;
$$;

revoke all on function public.crear_pedido_domicilio_publico(jsonb) from public;
grant execute on function public.crear_pedido_domicilio_publico(jsonb) to anon, authenticated, service_role;-- Portal: el cobro con tarjeta (demo) corre en la API con service role (pagos + inventario).
-- La RPC deja la venta abierta si el pago es anticipado.

create or replace function public.crear_pedido_domicilio_publico(p_payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_folio text;
  v_venta_id uuid;
  v_total numeric := 0;
  v_linea jsonb;
  v_prod record;
  v_canal text := coalesce(nullif(trim(p_payload->>'canal'), ''), 'domicilio');
  v_pago text := coalesce(nullif(trim(p_payload->>'pago_domicilio'), ''), 'contra_entrega');
  v_estado text;
  v_nombre text := left(trim(coalesce(p_payload->>'cliente_nombre', '')), 120);
  v_telefono text := left(trim(coalesce(p_payload->>'cliente_telefono', '')), 40);
  v_direccion text := left(trim(coalesce(p_payload->>'direccion', '')), 280);
  v_notas text := left(trim(coalesce(p_payload->>'notas', '')), 400);
  v_lat double precision := (p_payload->>'lat')::double precision;
  v_lng double precision := (p_payload->>'lng')::double precision;
  v_dist numeric := (p_payload->>'distancia_km')::numeric;
begin
  if v_nombre = '' or v_telefono = '' or v_direccion = '' then
    return jsonb_build_object('error', 'Faltan datos del cliente.');
  end if;
  if v_lat is null or v_lng is null then
    return jsonb_build_object('error', 'Ubicación inválida.');
  end if;
  if v_canal not in ('domicilio', 'telefono') then
    return jsonb_build_object('error', 'Canal inválido.');
  end if;
  if v_pago not in ('anticipado', 'contra_entrega') then
    return jsonb_build_object('error', 'Forma de pago inválida.');
  end if;
  if coalesce(jsonb_array_length(p_payload->'lineas'), 0) < 1 then
    return jsonb_build_object('error', 'Agrega al menos un producto.');
  end if;
  if coalesce(jsonb_array_length(p_payload->'lineas'), 0) > 30 then
    return jsonb_build_object('error', 'Demasiadas líneas en el pedido.');
  end if;

  for v_linea in select value from jsonb_array_elements(p_payload->'lineas')
  loop
    select id, precio, tipo, activo
      into v_prod
    from public.productos
    where id = (v_linea->>'producto_id')::uuid;

    if not found or not v_prod.activo then
      return jsonb_build_object('error', 'Hay un producto que ya no está disponible.');
    end if;
    if v_prod.tipo not in ('preparado', 'directo', 'combo') then
      return jsonb_build_object('error', 'Solo comidas, productos o combos.');
    end if;
    if (v_linea->>'cantidad')::int <= 0 or (v_linea->>'cantidad')::int > 25 then
      return jsonb_build_object('error', 'Cantidad inválida.');
    end if;
    v_total := v_total + coalesce(v_prod.precio, 0) * (v_linea->>'cantidad')::int;
  end loop;

  v_estado := 'abierta';
  v_folio := public.siguiente_folio_domicilio();

  insert into public.ventas (folio, estado, total, canal, caja_id, pago_domicilio)
  values (v_folio, v_estado, v_total, v_canal, null, v_pago)
  returning id into v_venta_id;

  for v_linea in select value from jsonb_array_elements(p_payload->'lineas')
  loop
    select precio into v_prod from public.productos where id = (v_linea->>'producto_id')::uuid;
    insert into public.venta_lineas (venta_id, producto_id, cantidad, precio_unitario, notas)
    values (
      v_venta_id,
      (v_linea->>'producto_id')::uuid,
      (v_linea->>'cantidad')::int,
      coalesce(v_prod.precio, 0),
      null
    );
  end loop;

  insert into public.entregas (
    venta_id,
    estado_entrega,
    cliente_nombre,
    cliente_telefono,
    direccion,
    notas,
    lat,
    lng,
    distancia_km
  )
  values (
    v_venta_id,
    'recibido',
    v_nombre,
    v_telefono,
    v_direccion,
    nullif(v_notas, ''),
    v_lat,
    v_lng,
    v_dist
  );

  return jsonb_build_object('folio', v_folio, 'venta_id', v_venta_id);
exception
  when others then
    return jsonb_build_object('error', SQLERRM);
end;
$$;-- Portal público: lectura de inventario/recetas para mostrar disponibilidad (solo SELECT).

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
  using (true);-- Seguimiento público: lectura de ventas (domicilio) y entregas por folio en API.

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
  using (true);-- Vincula pedidos del portal con la cuenta Supabase Auth del cliente.
alter table public.ventas
  add column if not exists cliente_usuario_id uuid references auth.users (id) on delete set null;

create index if not exists ventas_cliente_usuario_id_idx
  on public.ventas (cliente_usuario_id)
  where cliente_usuario_id is not null;

create or replace function public.crear_pedido_domicilio_publico(p_payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_folio text;
  v_venta_id uuid;
  v_total numeric := 0;
  v_linea jsonb;
  v_prod record;
  v_canal text := coalesce(nullif(trim(p_payload->>'canal'), ''), 'domicilio');
  v_pago text := coalesce(nullif(trim(p_payload->>'pago_domicilio'), ''), 'contra_entrega');
  v_estado text;
  v_nombre text := left(trim(coalesce(p_payload->>'cliente_nombre', '')), 120);
  v_telefono text := left(trim(coalesce(p_payload->>'cliente_telefono', '')), 40);
  v_direccion text := left(trim(coalesce(p_payload->>'direccion', '')), 280);
  v_notas text := left(trim(coalesce(p_payload->>'notas', '')), 400);
  v_lat double precision := (p_payload->>'lat')::double precision;
  v_lng double precision := (p_payload->>'lng')::double precision;
  v_dist numeric := (p_payload->>'distancia_km')::numeric;
  v_cliente uuid := nullif(trim(coalesce(p_payload->>'cliente_usuario_id', '')), '')::uuid;
begin
  if v_nombre = '' or v_telefono = '' or v_direccion = '' then
    return jsonb_build_object('error', 'Faltan datos del cliente.');
  end if;
  if v_lat is null or v_lng is null then
    return jsonb_build_object('error', 'Ubicación inválida.');
  end if;
  if v_canal not in ('domicilio', 'telefono') then
    return jsonb_build_object('error', 'Canal inválido.');
  end if;
  if v_pago not in ('anticipado', 'contra_entrega') then
    return jsonb_build_object('error', 'Forma de pago inválida.');
  end if;
  if coalesce(jsonb_array_length(p_payload->'lineas'), 0) < 1 then
    return jsonb_build_object('error', 'Agrega al menos un producto.');
  end if;
  if coalesce(jsonb_array_length(p_payload->'lineas'), 0) > 30 then
    return jsonb_build_object('error', 'Demasiadas líneas en el pedido.');
  end if;

  for v_linea in select value from jsonb_array_elements(p_payload->'lineas')
  loop
    select id, precio, tipo, activo
      into v_prod
    from public.productos
    where id = (v_linea->>'producto_id')::uuid;

    if not found or not v_prod.activo then
      return jsonb_build_object('error', 'Hay un producto que ya no está disponible.');
    end if;
    if v_prod.tipo not in ('preparado', 'directo', 'combo') then
      return jsonb_build_object('error', 'Solo comidas, productos o combos.');
    end if;
    if (v_linea->>'cantidad')::int <= 0 or (v_linea->>'cantidad')::int > 25 then
      return jsonb_build_object('error', 'Cantidad inválida.');
    end if;
    v_total := v_total + coalesce(v_prod.precio, 0) * (v_linea->>'cantidad')::int;
  end loop;

  v_estado := 'abierta';
  v_folio := public.siguiente_folio_domicilio();

  insert into public.ventas (
    folio,
    estado,
    total,
    canal,
    caja_id,
    pago_domicilio,
    cliente_usuario_id
  )
  values (v_folio, v_estado, v_total, v_canal, null, v_pago, v_cliente)
  returning id into v_venta_id;

  for v_linea in select value from jsonb_array_elements(p_payload->'lineas')
  loop
    select precio into v_prod from public.productos where id = (v_linea->>'producto_id')::uuid;
    insert into public.venta_lineas (venta_id, producto_id, cantidad, precio_unitario, notas)
    values (
      v_venta_id,
      (v_linea->>'producto_id')::uuid,
      (v_linea->>'cantidad')::int,
      coalesce(v_prod.precio, 0),
      null
    );
  end loop;

  insert into public.entregas (
    venta_id,
    estado_entrega,
    cliente_nombre,
    cliente_telefono,
    direccion,
    notas,
    lat,
    lng,
    distancia_km
  )
  values (
    v_venta_id,
    'recibido',
    v_nombre,
    v_telefono,
    v_direccion,
    nullif(v_notas, ''),
    v_lat,
    v_lng,
    v_dist
  );

  return jsonb_build_object('folio', v_folio, 'venta_id', v_venta_id);
exception
  when others then
    return jsonb_build_object('error', SQLERRM);
end;
$$;-- Notificaciones en vivo en el POS cuando entra un pago del portal.
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'pagos'
  ) then
    alter publication supabase_realtime add table public.pagos;
  end if;
end;
$$;