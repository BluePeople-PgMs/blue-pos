-- Números de pedido legibles (D-019) y forma de pago en domicilio.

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
grant execute on function public.siguiente_folio_domicilio() to service_role;