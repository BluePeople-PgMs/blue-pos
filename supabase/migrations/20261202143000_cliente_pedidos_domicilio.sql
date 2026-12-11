-- Canal cliente: teléfono e instrucciones en el pedido y lectura/altas anónimas.

alter table public.pedidos_domicilio
  add column if not exists cliente_telefono text,
  add column if not exists instrucciones text,
  add column if not exists metodo_pago text,
  add column if not exists pago_estado text,
  add column if not exists pago_referencia text;

comment on column public.pedidos_domicilio.cliente_telefono is
  'Teléfono de contacto capturado desde la app del cliente.';
comment on column public.pedidos_domicilio.instrucciones is
  'Indicaciones de entrega (portería, timbre, etc.).';
comment on column public.pedidos_domicilio.metodo_pago is
  'efectivo, tarjeta o transferencia. El cargo de tarjeta es simulado.';
comment on column public.pedidos_domicilio.pago_estado is
  'simulado (autorizado en la demo) o contra_entrega.';
comment on column public.pedidos_domicilio.pago_referencia is
  'Últimos 4 de la tarjeta o folio de transferencia. Nunca el número completo.';

alter table public.pedidos_domicilio
  drop constraint if exists pedidos_domicilio_metodo_pago;
alter table public.pedidos_domicilio
  add constraint pedidos_domicilio_metodo_pago
  check (
    metodo_pago is null
    or metodo_pago in ('efectivo', 'tarjeta', 'transferencia')
  );

alter table public.pedidos_domicilio
  drop constraint if exists pedidos_domicilio_pago_estado;
alter table public.pedidos_domicilio
  add constraint pedidos_domicilio_pago_estado
  check (
    pago_estado is null
    or pago_estado in ('simulado', 'contra_entrega')
  );

grant select, insert on public.pedidos_domicilio to anon;
grant select, insert on public.pedido_lineas to anon;

drop policy if exists pedidos_domicilio_anon_insert on public.pedidos_domicilio;
create policy pedidos_domicilio_anon_insert
  on public.pedidos_domicilio
  for insert
  to anon
  with check (estado = 'recibido');

drop policy if exists pedidos_domicilio_anon_select on public.pedidos_domicilio;
create policy pedidos_domicilio_anon_select
  on public.pedidos_domicilio
  for select
  to anon
  using (true);

drop policy if exists pedido_lineas_anon_insert on public.pedido_lineas;
create policy pedido_lineas_anon_insert
  on public.pedido_lineas
  for insert
  to anon
  with check (true);

drop policy if exists pedido_lineas_anon_select on public.pedido_lineas;
create policy pedido_lineas_anon_select
  on public.pedido_lineas
  for select
  to anon
  using (true);

-- El seguimiento del cliente escucha cambios de estado. Si la publicación
-- de Realtime no existe (Postgres local), no falla la migración.
do $$
begin
  alter publication supabase_realtime add table public.pedidos_domicilio;
exception
  when duplicate_object then
    null;
  when undefined_object then
    null;
end $$;