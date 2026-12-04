-- Pegar y ejecutar en SQL Editor de Supabase

-- Pedidos a domicilio: estados lineales, total en servidor, historial por cambio.

create table public.pedidos_domicilio (
  id uuid primary key default gen_random_uuid(),
  folio text not null,
  cliente text not null,
  telefono text,
  domicilio text not null,
  notas text,
  estado text not null default 'recibido',
  total numeric(12, 2) not null default 0,
  repartidor text,
  creado_por uuid references auth.users (id),
  created_at timestamptz not null default now(),
  constraint pedidos_domicilio_estado check (
    estado in (
      'recibido',
      'en_preparacion',
      'listo_para_recoger',
      'en_camino',
      'entregado'
    )
  )
);

create unique index pedidos_domicilio_folio_idx on public.pedidos_domicilio (folio);

create table public.pedido_domicilio_lineas (
  id uuid primary key default gen_random_uuid(),
  pedido_id uuid not null references public.pedidos_domicilio (id) on delete cascade,
  producto_id uuid not null references public.productos (id),
  cantidad numeric(12, 3) not null,
  precio_unitario numeric(12, 2) not null,
  subtotal numeric(12, 2) not null,
  constraint pedido_linea_cantidad_positiva check (cantidad > 0)
);

create table public.pedido_domicilio_historial (
  id uuid primary key default gen_random_uuid(),
  pedido_id uuid not null references public.pedidos_domicilio (id) on delete cascade,
  estado text not null,
  usuario_id uuid references auth.users (id),
  cuando timestamptz not null default now()
);

create or replace function public.pedido_domicilio_validar_transicion()
returns trigger
language plpgsql
as $$
declare
  ordenes constant text[] := array[
    'recibido',
    'en_preparacion',
    'listo_para_recoger',
    'en_camino',
    'entregado'
  ];
  idx_viejo int;
  idx_nuevo int;
begin
  if tg_op = 'UPDATE' and old.estado is distinct from new.estado then
    idx_viejo := array_position(ordenes, old.estado);
    idx_nuevo := array_position(ordenes, new.estado);
    if idx_viejo is null or idx_nuevo is null or idx_nuevo <> idx_viejo + 1 then
      raise exception 'Transición de estado no permitida: % → %', old.estado, new.estado;
    end if;
  end if;
  return new;
end;
$$;

create trigger trg_pedido_domicilio_estado
  before update of estado
  on public.pedidos_domicilio
  for each row
  execute function public.pedido_domicilio_validar_transicion();

create or replace function public.crear_pedido_domicilio(
  p_cliente text,
  p_domicilio text,
  p_telefono text default null,
  p_notas text default null,
  p_lineas jsonb default '[]'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_pedido_id uuid;
  v_folio text;
  v_total numeric(12, 2) := 0;
  v_linea jsonb;
  v_producto_id uuid;
  v_cantidad numeric(12, 3);
  v_precio numeric(12, 2);
  v_subtotal numeric(12, 2);
  v_user uuid;
begin
  v_user := auth.uid();
  if v_user is null then
    raise exception 'Sin sesión';
  end if;

  if nullif(trim(p_cliente), '') is null then
    raise exception 'El nombre del cliente es obligatorio';
  end if;
  if nullif(trim(p_domicilio), '') is null then
    raise exception 'El domicilio es obligatorio';
  end if;
  if p_lineas is null or jsonb_typeof(p_lineas) <> 'array' or jsonb_array_length(p_lineas) < 1 then
    raise exception 'Agrega al menos un producto';
  end if;

  v_folio :=
    'D-'
    || upper(
      lpad(
        to_hex((floor(extract(epoch from clock_timestamp()) * 1000))::bigint),
        12,
        '0'
      )
    );

  insert into public.pedidos_domicilio (
    folio,
    cliente,
    telefono,
    domicilio,
    notas,
    estado,
    total,
    creado_por
  )
  values (
    v_folio,
    trim(p_cliente),
    nullif(trim(p_telefono), ''),
    trim(p_domicilio),
    nullif(trim(p_notas), ''),
    'recibido',
    0,
    v_user
  )
  returning id into v_pedido_id;

  for v_linea in select value from jsonb_array_elements(p_lineas)
  loop
    v_producto_id := nullif(v_linea ->> 'producto_id', '')::uuid;
    v_cantidad := (v_linea ->> 'cantidad')::numeric(12, 3);
    if v_producto_id is null then
      raise exception 'producto_id inválido';
    end if;
    if v_cantidad is null or v_cantidad <= 0 then
      raise exception 'Cantidad inválida';
    end if;

    select p.precio
    into v_precio
    from public.productos p
    where p.id = v_producto_id and p.activo = true;

    if v_precio is null then
      raise exception 'Producto no encontrado o inactivo';
    end if;

    v_subtotal := round(v_cantidad * v_precio, 2);
    v_total := v_total + v_subtotal;

    insert into public.pedido_domicilio_lineas (
      pedido_id,
      producto_id,
      cantidad,
      precio_unitario,
      subtotal
    )
    values (v_pedido_id, v_producto_id, v_cantidad, v_precio, v_subtotal);
  end loop;

  update public.pedidos_domicilio
  set total = v_total
  where id = v_pedido_id;

  insert into public.pedido_domicilio_historial (pedido_id, estado, usuario_id)
  values (v_pedido_id, 'recibido', v_user);

  return v_pedido_id;
end;
$$;

create or replace function public.avanzar_pedido_domicilio(
  p_pedido_id uuid,
  p_repartidor text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_estado text;
  v_siguiente text;
  v_user uuid;
begin
  v_user := auth.uid();
  if v_user is null then
    raise exception 'Sin sesión';
  end if;

  select estado into v_estado
  from public.pedidos_domicilio
  where id = p_pedido_id
  for update;

  if not found then
    raise exception 'Pedido no encontrado';
  end if;

  v_siguiente := case v_estado
    when 'recibido' then 'en_preparacion'
    when 'en_preparacion' then 'listo_para_recoger'
    when 'listo_para_recoger' then 'en_camino'
    when 'en_camino' then 'entregado'
    else null
  end;

  if v_siguiente is null then
    raise exception 'El pedido ya no puede avanzar de estado';
  end if;

  if v_siguiente = 'en_camino' then
    if nullif(trim(p_repartidor), '') is null then
      raise exception 'Indica quién recoge el pedido';
    end if;
    update public.pedidos_domicilio
    set estado = v_siguiente, repartidor = trim(p_repartidor)
    where id = p_pedido_id and estado = v_estado;
  else
    update public.pedidos_domicilio
    set estado = v_siguiente
    where id = p_pedido_id and estado = v_estado;
  end if;

  if not found then
    raise exception 'No se pudo avanzar: estado desactualizado';
  end if;

  insert into public.pedido_domicilio_historial (pedido_id, estado, usuario_id)
  values (p_pedido_id, v_siguiente, v_user);
end;
$$;

revoke all on function public.crear_pedido_domicilio(text, text, text, text, jsonb) from public;
revoke all on function public.avanzar_pedido_domicilio(uuid, text) from public;

grant execute on function public.crear_pedido_domicilio(text, text, text, text, jsonb) to authenticated;
grant execute on function public.avanzar_pedido_domicilio(uuid, text) to authenticated;

grant select, insert, update, delete on
  public.pedidos_domicilio,
  public.pedido_domicilio_lineas,
  public.pedido_domicilio_historial
to authenticated;

alter table public.pedidos_domicilio enable row level security;
alter table public.pedido_domicilio_lineas enable row level security;
alter table public.pedido_domicilio_historial enable row level security;

create policy pedidos_domicilio_authenticated_all
  on public.pedidos_domicilio
  for all
  to authenticated
  using (true)
  with check (true);

create policy pedido_domicilio_lineas_authenticated_all
  on public.pedido_domicilio_lineas
  for all
  to authenticated
  using (true)
  with check (true);

create policy pedido_domicilio_historial_authenticated_all
  on public.pedido_domicilio_historial
  for all
  to authenticated
  using (true)
  with check (true);

NOTIFY pgrst, 'reload schema';

