-- Merma, salidas de domicilio, idempotencia y RPC atómico de inventario.

create table if not exists public.inventario_consumos (
  idempotency_key text primary key,
  created_at timestamptz not null default now(),
  nota text
);

alter table public.movimientos_inventario
  drop constraint if exists movimientos_tipo;

alter table public.movimientos_inventario
  drop constraint if exists movimientos_origen;

alter table public.movimientos_inventario
  add constraint movimientos_tipo check (
    tipo in ('entrada', 'salida_venta', 'cancelacion', 'merma', 'salida_domicilio')
  );

alter table public.movimientos_inventario
  add constraint movimientos_origen check (
  (
    tipo in ('entrada', 'merma', 'salida_domicilio')
    and venta_id is null
  )
  or (
    tipo in ('salida_venta', 'cancelacion')
    and venta_id is not null
  )
  );

create or replace function public._linea_producto_activo(p_producto_id uuid)
returns boolean
language sql
stable
set search_path = public
as $$
  select exists (
    select 1 from public.productos p
    where p.id = p_producto_id and p.activo = true
  );
$$;

-- Acumula salidas de insumos/directos en tablas temp por sesión.
create or replace function public.calcular_salidas_desde_lineas(p_lineas jsonb)
returns table (producto_id uuid, cantidad numeric)
language plpgsql
set search_path = public
as $$
declare
  v_linea jsonb;
  v_producto_id uuid;
  v_cantidad numeric;
  v_tipo text;
  v_nombre text;
  v_rendimiento numeric;
  v_receta_id uuid;
  rec record;
  comp record;
  ins record;
begin
  if p_lineas is null or jsonb_typeof(p_lineas) <> 'array' then
    raise exception 'Líneas inválidas';
  end if;

  create temp table if not exists tmp_salidas (
    producto_id uuid primary key,
    cantidad numeric not null default 0
  ) on commit drop;
  truncate tmp_salidas;

  for v_linea in select * from jsonb_array_elements(p_lineas)
  loop
    v_producto_id := (v_linea ->> 'producto_id')::uuid;
    v_cantidad := (v_linea ->> 'cantidad')::numeric;

    if v_cantidad is null or v_cantidad <= 0 then
      raise exception 'Cantidad inválida';
    end if;

    select p.tipo, p.nombre into v_tipo, v_nombre
    from public.productos p
    where p.id = v_producto_id;

    if v_tipo is null then
      raise exception 'Producto no encontrado';
    end if;
    if not public._linea_producto_activo(v_producto_id) then
      raise exception 'Producto inactivo o no disponible: %', v_nombre;
    end if;

    if v_tipo = 'directo' then
      insert into tmp_salidas (producto_id, cantidad)
      values (v_producto_id, v_cantidad)
      on conflict (producto_id) do update
        set cantidad = tmp_salidas.cantidad + excluded.cantidad;
      continue;
    end if;

    if v_tipo = 'preparado' then
      select r.id, r.rendimiento into v_receta_id, v_rendimiento
      from public.recetas r
      where r.producto_id = v_producto_id
      limit 1;

      if v_receta_id is null or v_rendimiento is null or v_rendimiento <= 0 then
        raise exception 'No hay receta para %', v_nombre;
      end if;

      for ins in
        select ri.insumo_id, ri.cantidad as qty
        from public.receta_insumos ri
        where ri.receta_id = v_receta_id
      loop
        if not public._linea_producto_activo(ins.insumo_id) then
          raise exception 'Insumo inactivo en receta de %', v_nombre;
        end if;
        insert into tmp_salidas (producto_id, cantidad)
        values (
          ins.insumo_id,
          ins.qty * (v_cantidad / v_rendimiento)
        )
        on conflict (producto_id) do update
          set cantidad = tmp_salidas.cantidad + excluded.cantidad;
      end loop;
      continue;
    end if;

    if v_tipo = 'combo' then
      for comp in
        select cc.producto_id, cc.cantidad as qty_pieza
        from public.combo_componentes cc
        where cc.combo_id = v_producto_id
      loop
        if not public._linea_producto_activo(comp.producto_id) then
          raise exception 'Componente inactivo en combo %', v_nombre;
        end if;

        select p.tipo, p.nombre into v_tipo, v_nombre
        from public.productos p where p.id = comp.producto_id;

        if v_tipo = 'directo' then
          insert into tmp_salidas (producto_id, cantidad)
          values (comp.producto_id, v_cantidad * comp.qty_pieza)
          on conflict (producto_id) do update
            set cantidad = tmp_salidas.cantidad + excluded.cantidad;
        elsif v_tipo = 'preparado' then
          select r.id, r.rendimiento into v_receta_id, v_rendimiento
          from public.recetas r where r.producto_id = comp.producto_id limit 1;
          if v_receta_id is null then
            raise exception 'Sin receta en componente del combo %', v_nombre;
          end if;
          for ins in
            select ri.insumo_id, ri.cantidad as qty
            from public.receta_insumos ri
            where ri.receta_id = v_receta_id
          loop
            if not public._linea_producto_activo(ins.insumo_id) then
              raise exception 'Insumo inactivo en combo %', v_nombre;
            end if;
            insert into tmp_salidas (producto_id, cantidad)
            values (
              ins.insumo_id,
              ins.qty * (v_cantidad * comp.qty_pieza / v_rendimiento)
            )
            on conflict (producto_id) do update
              set cantidad = tmp_salidas.cantidad + excluded.cantidad;
          end loop;
        else
          raise exception 'Combo % con componente no vendible', v_nombre;
        end if;
      end loop;
      continue;
    end if;

    raise exception 'Tipo de producto no vendible: %', v_nombre;
  end loop;

  return query select t.producto_id, t.cantidad from tmp_salidas t;
end;
$$;

create or replace function public._aplicar_salidas_inventario(
  p_idempotency_key text,
  p_tipo_mov text,
  p_venta_id uuid,
  p_nota text,
  p_lineas jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  sal record;
  v_existencia_id uuid;
  v_stock numeric;
  v_nombre text;
begin
  if p_idempotency_key is not null
     and exists (
       select 1 from public.inventario_consumos c
       where c.idempotency_key = p_idempotency_key
     ) then
    return;
  end if;

  for sal in
    select s.producto_id, s.cantidad
    from public.calcular_salidas_desde_lineas(p_lineas) s
  loop
    select e.id, e.cantidad, p.nombre
    into v_existencia_id, v_stock, v_nombre
    from public.existencias e
    join public.productos p on p.id = e.producto_id
    where e.producto_id = sal.producto_id
    for update;

    if v_existencia_id is null then
      v_stock := 0;
      select nombre into v_nombre from public.productos where id = sal.producto_id;
    end if;

    if coalesce(v_stock, 0) < sal.cantidad then
      raise exception 'Inventario insuficiente: %. Hay %, se necesitan %',
        coalesce(v_nombre, 'producto'),
        coalesce(v_stock, 0),
        sal.cantidad;
    end if;

    if v_existencia_id is null then
      raise exception 'Sin fila de existencia para %', coalesce(v_nombre, 'producto');
    end if;

    update public.existencias
    set cantidad = v_stock - sal.cantidad
    where id = v_existencia_id;

    insert into public.movimientos_inventario (
      producto_id, venta_id, tipo, cantidad, nota
    ) values (
      sal.producto_id,
      p_venta_id,
      p_tipo_mov,
      sal.cantidad,
      p_nota
    );
  end loop;

  if p_idempotency_key is not null then
    insert into public.inventario_consumos (idempotency_key, nota)
    values (p_idempotency_key, p_nota);
  end if;
end;
$$;

create or replace function public.registrar_entrada_inventario(
  p_producto_id uuid,
  p_cantidad numeric,
  p_nota text default null,
  p_caja_id uuid default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_cant numeric;
begin
  if not public.es_administrador() then
    raise exception 'Solo administradores';
  end if;
  if p_cantidad is null or p_cantidad <= 0 then
    raise exception 'La cantidad debe ser mayor a cero';
  end if;

  select id, cantidad into v_id, v_cant
  from public.existencias
  where producto_id = p_producto_id
  for update;

  if v_id is null then
    insert into public.existencias (producto_id, cantidad)
    values (p_producto_id, p_cantidad);
  else
    update public.existencias
    set cantidad = v_cant + p_cantidad
    where id = v_id;
  end if;

  insert into public.movimientos_inventario (
    producto_id, caja_id, venta_id, tipo, cantidad, nota
  ) values (
    p_producto_id, p_caja_id, null, 'entrada', p_cantidad, p_nota
  );
end;
$$;

create or replace function public.registrar_merma(
  p_producto_id uuid,
  p_cantidad numeric,
  p_nota text default null,
  p_caja_id uuid default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_cant numeric;
begin
  if not public.es_administrador() then
    raise exception 'Solo administradores';
  end if;
  if p_cantidad is null or p_cantidad <= 0 then
    raise exception 'La cantidad debe ser mayor a cero';
  end if;

  select id, cantidad into v_id, v_cant
  from public.existencias
  where producto_id = p_producto_id
  for update;

  if v_id is null or coalesce(v_cant, 0) < p_cantidad then
    raise exception 'Stock insuficiente para la merma';
  end if;

  update public.existencias set cantidad = v_cant - p_cantidad where id = v_id;

  insert into public.movimientos_inventario (
    producto_id, caja_id, venta_id, tipo, cantidad, nota
  ) values (
    p_producto_id, p_caja_id, null, 'merma', p_cantidad, coalesce(p_nota, 'Merma')
  );
end;
$$;

create or replace function public.confirmar_cobro_venta(
  p_venta_id uuid,
  p_metodo text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_estado text;
  v_total numeric;
  v_folio text;
  v_lineas jsonb;
begin
  if auth.uid() is null then
    raise exception 'Sin sesión';
  end if;

  select v.estado, v.total, v.folio
  into v_estado, v_total, v_folio
  from public.ventas v
  where v.id = p_venta_id
  for update;

  if v_estado is null then
    raise exception 'Venta no encontrada';
  end if;
  if v_estado = 'cobrada' then
    return;
  end if;
  if v_estado <> 'abierta' then
    raise exception 'Solo ventas abiertas';
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'producto_id', vl.producto_id,
        'cantidad', vl.cantidad
      )
    ),
    '[]'::jsonb
  )
  into v_lineas
  from public.venta_lineas vl
  where vl.venta_id = p_venta_id;

  if jsonb_array_length(v_lineas) < 1 then
    raise exception 'Sin líneas';
  end if;

  perform public._aplicar_salidas_inventario(
    'venta:' || p_venta_id::text,
    'salida_venta',
    p_venta_id,
    'Cobro folio ' || coalesce(v_folio, p_venta_id::text),
    v_lineas
  );

  insert into public.pagos (venta_id, metodo, monto)
  values (p_venta_id, p_metodo, v_total);

  update public.ventas set estado = 'cobrada' where id = p_venta_id;
end;
$$;

create or replace function public.consumir_inventario_pedido(
  p_idempotency_key text,
  p_lineas jsonb,
  p_nota text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_idempotency_key is null or length(trim(p_idempotency_key)) < 1 then
    raise exception 'Falta idempotency_key';
  end if;

  perform public._aplicar_salidas_inventario(
    p_idempotency_key,
    'salida_domicilio',
    null,
    coalesce(p_nota, 'Pedido domicilio'),
    p_lineas
  );
end;
$$;

grant execute on function public.registrar_entrada_inventario(uuid, numeric, text, uuid) to authenticated;
grant execute on function public.registrar_merma(uuid, numeric, text, uuid) to authenticated;
grant execute on function public.confirmar_cobro_venta(uuid, text) to authenticated;
grant execute on function public.consumir_inventario_pedido(text, jsonb, text) to authenticated;
grant execute on function public.consumir_inventario_pedido(text, jsonb, text) to service_role;

revoke all on function public._aplicar_salidas_inventario(text, text, uuid, text, jsonb) from public;
revoke all on function public.calcular_salidas_desde_lineas(jsonb) from public;