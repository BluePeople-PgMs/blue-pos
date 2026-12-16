-- Teléfono de contacto por sucursal.

alter table public.sucursales
  add column if not exists telefono text not null default '';

comment on column public.sucursales.telefono is
  'Teléfono del local para pedidos o atención.';

update public.sucursales
set telefono = case nombre
  when 'Pizza Loka Centro' then '81 8123 4500'
  when 'Pizza Loka Valle' then '81 8123 4501'
  when 'Pizza Loka Condesa' then '55 8123 4502'
  when 'Pizza Loka Guadalajara Sur' then '33 8123 4503'
  when 'Pizza Loka Puebla Angelópolis' then '222 8123 4504'
  else telefono
end
where telefono = '';

notify pgrst, 'reload schema';