-- Catálogo: descripción e imagen; movimientos de ajuste y pedido cliente; stock público de lectura.

alter table public.productos
  add column if not exists descripcion text,
  add column if not exists imagen_url text;

comment on column public.productos.descripcion is
  'Texto para menú y catálogo.';
comment on column public.productos.imagen_url is
  'URL pública de la imagen del producto.';

alter table public.movimientos_inventario
  add column if not exists pedido_id uuid references public.pedidos_domicilio (id);

alter table public.movimientos_inventario
  drop constraint if exists movimientos_tipo;

alter table public.movimientos_inventario
  add constraint movimientos_tipo check (
    tipo in (
      'entrada',
      'salida_venta',
      'cancelacion',
      'salida_ajuste',
      'salida_pedido'
    )
  );

alter table public.movimientos_inventario
  drop constraint if exists movimientos_origen;

alter table public.movimientos_inventario
  add constraint movimientos_origen check (
    (tipo = 'entrada' and venta_id is null and pedido_id is null)
    or (tipo = 'salida_ajuste' and venta_id is null and pedido_id is null)
    or (tipo in ('salida_venta', 'cancelacion') and venta_id is not null)
    or (tipo = 'salida_pedido' and pedido_id is not null and venta_id is null)
  );

grant select on table public.existencias to anon;

drop policy if exists existencias_anon_select on public.existencias;

create policy existencias_anon_select
  on public.existencias
  for select
  to anon
  using (true);

create or replace function public.descontar_inventario_pedido(p_pedido_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  fila record;
  v_stock numeric;
  v_nombre text;
begin
  drop table if exists tmp_salidas_pedido;
  create temp table tmp_salidas_pedido (
    producto_id uuid primary key,
    cantidad numeric not null
  ) on commit drop;

  insert into tmp_salidas_pedido (producto_id, cantidad)
  select pl.producto_id, sum(pl.cantidad)
  from public.pedido_lineas pl
  join public.productos p on p.id = pl.producto_id
  where pl.pedido_id = p_pedido_id
    and pl.producto_id is not null
    and p.tipo = 'directo'
  group by pl.producto_id;

  insert into tmp_salidas_pedido (producto_id, cantidad)
  select ri.insumo_id,
    sum(ri.cantidad * pl.cantidad / greatest(rec.rendimiento, 1))
  from public.pedido_lineas pl
  join public.productos p on p.id = pl.producto_id
  join public.recetas rec on rec.producto_id = p.id
  join public.receta_insumos ri on ri.receta_id = rec.id
  where pl.pedido_id = p_pedido_id
    and pl.producto_id is not null
    and p.tipo = 'preparado'
  group by ri.insumo_id
  on conflict (producto_id) do update
    set cantidad = tmp_salidas_pedido.cantidad + excluded.cantidad;

  for fila in select * from tmp_salidas_pedido
  loop
    select e.cantidad, p.nombre
      into v_stock, v_nombre
    from public.productos p
    left join public.existencias e on e.producto_id = fila.producto_id
    where p.id = fila.producto_id;

    v_stock := coalesce(v_stock, 0);
    if v_stock < fila.cantidad then
      return format(
        'No alcanza existencia de %s. Hay %s, se necesitan %s.',
        coalesce(v_nombre, 'insumo'),
        v_stock,
        fila.cantidad
      );
    end if;
  end loop;

  for fila in select * from tmp_salidas_pedido
  loop
    update public.existencias
      set cantidad = cantidad - fila.cantidad
    where producto_id = fila.producto_id;

    insert into public.movimientos_inventario (
      producto_id,
      pedido_id,
      tipo,
      cantidad,
      nota
    )
    values (
      fila.producto_id,
      p_pedido_id,
      'salida_pedido',
      fila.cantidad,
      'Pedido en línea'
    );
  end loop;

  return null;
end;
$$;

revoke all on function public.descontar_inventario_pedido(uuid) from public;

grant execute on function public.descontar_inventario_pedido(uuid) to anon, authenticated;