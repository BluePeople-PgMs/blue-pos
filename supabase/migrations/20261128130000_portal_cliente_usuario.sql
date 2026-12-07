-- Vincula pedidos del portal con la cuenta Supabase Auth del cliente.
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
$$;