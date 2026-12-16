-- Sucursales de Pizza Loka: dirección, horarios y enlace a mapas (demo).

create table if not exists public.sucursales (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  direccion_linea1 text not null default '',
  direccion_linea2 text not null default '',
  codigo_postal text not null default '',
  ciudad text not null default '',
  estado text not null default '',
  pais text not null default 'México',
  link_mapas text not null default '',
  horarios jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.sucursales is
  'Locales de Pizza Loka con dirección, horario semanal y URL de mapas.';

alter table public.sucursales enable row level security;

drop policy if exists sucursales_authenticated_all on public.sucursales;

create policy sucursales_authenticated_all
  on public.sucursales
  for all
  to authenticated
  using (true)
  with check (true);

grant select, insert, update, delete on table public.sucursales to authenticated;
grant select, insert, update, delete on table public.sucursales to service_role;
grant select on table public.sucursales to anon;

notify pgrst, 'reload schema';

-- Sembrar cinco sucursales de ejemplo solo si la tabla está vacía.
do $$
begin
  if not exists (select 1 from public.sucursales limit 1) then
    insert into public.sucursales (
      nombre,
      direccion_linea1,
      direccion_linea2,
      codigo_postal,
      ciudad,
      estado,
      pais,
      link_mapas,
      horarios
    )
    values
      (
        'Pizza Loka Centro',
        'Av. Juárez 215',
        'Local 3',
        '64000',
        'Monterrey',
        'Nuevo León',
        'México',
        'https://maps.example.com/pizza-loka-centro',
        '[
          {"dia":"lunes","cerrado":false,"apertura":"11:00","cierre":"22:00"},
          {"dia":"martes","cerrado":false,"apertura":"11:00","cierre":"22:00"},
          {"dia":"miercoles","cerrado":false,"apertura":"11:00","cierre":"22:00"},
          {"dia":"jueves","cerrado":false,"apertura":"11:00","cierre":"23:00"},
          {"dia":"viernes","cerrado":false,"apertura":"11:00","cierre":"23:30"},
          {"dia":"sabado","cerrado":false,"apertura":"10:00","cierre":"23:30"},
          {"dia":"domingo","cerrado":false,"apertura":"10:00","cierre":"22:00"}
        ]'::jsonb
      ),
      (
        'Pizza Loka Valle',
        'Blvd. Antonio L. Rodríguez 4500',
        'Planta baja',
        '66220',
        'San Pedro Garza García',
        'Nuevo León',
        'México',
        'https://maps.example.com/pizza-loka-valle',
        '[
          {"dia":"lunes","cerrado":false,"apertura":"12:00","cierre":"22:00"},
          {"dia":"martes","cerrado":false,"apertura":"12:00","cierre":"22:00"},
          {"dia":"miercoles","cerrado":false,"apertura":"12:00","cierre":"22:00"},
          {"dia":"jueves","cerrado":false,"apertura":"12:00","cierre":"22:00"},
          {"dia":"viernes","cerrado":false,"apertura":"12:00","cierre":"23:00"},
          {"dia":"sabado","cerrado":false,"apertura":"11:00","cierre":"23:00"},
          {"dia":"domingo","cerrado":true,"apertura":"","cierre":""}
        ]'::jsonb
      ),
      (
        'Pizza Loka Condesa',
        'Av. Ámsterdam 132',
        '',
        '06140',
        'Ciudad de México',
        'CDMX',
        'México',
        'https://maps.example.com/pizza-loka-condesa',
        '[
          {"dia":"lunes","cerrado":false,"apertura":"13:00","cierre":"23:00"},
          {"dia":"martes","cerrado":false,"apertura":"13:00","cierre":"23:00"},
          {"dia":"miercoles","cerrado":false,"apertura":"13:00","cierre":"23:00"},
          {"dia":"jueves","cerrado":false,"apertura":"13:00","cierre":"23:00"},
          {"dia":"viernes","cerrado":false,"apertura":"13:00","cierre":"00:00"},
          {"dia":"sabado","cerrado":false,"apertura":"12:00","cierre":"00:00"},
          {"dia":"domingo","cerrado":false,"apertura":"12:00","cierre":"22:00"}
        ]'::jsonb
      ),
      (
        'Pizza Loka Guadalajara Sur',
        'Av. López Mateos Sur 3131',
        'Esquina con Moctezuma',
        '44510',
        'Guadalajara',
        'Jalisco',
        'México',
        'https://maps.example.com/pizza-loka-gdl-sur',
        '[
          {"dia":"lunes","cerrado":false,"apertura":"11:30","cierre":"22:30"},
          {"dia":"martes","cerrado":false,"apertura":"11:30","cierre":"22:30"},
          {"dia":"miercoles","cerrado":false,"apertura":"11:30","cierre":"22:30"},
          {"dia":"jueves","cerrado":false,"apertura":"11:30","cierre":"22:30"},
          {"dia":"viernes","cerrado":false,"apertura":"11:30","cierre":"23:30"},
          {"dia":"sabado","cerrado":false,"apertura":"11:00","cierre":"23:30"},
          {"dia":"domingo","cerrado":false,"apertura":"11:00","cierre":"21:30"}
        ]'::jsonb
      ),
      (
        'Pizza Loka Puebla Angelópolis',
        'Blvd. del Niño Poblano 2510',
        'Local 12',
        '72450',
        'Puebla',
        'Puebla',
        'México',
        'https://maps.example.com/pizza-loka-puebla',
        '[
          {"dia":"lunes","cerrado":false,"apertura":"12:00","cierre":"22:00"},
          {"dia":"martes","cerrado":false,"apertura":"12:00","cierre":"22:00"},
          {"dia":"miercoles","cerrado":false,"apertura":"12:00","cierre":"22:00"},
          {"dia":"jueves","cerrado":false,"apertura":"12:00","cierre":"22:00"},
          {"dia":"viernes","cerrado":false,"apertura":"12:00","cierre":"23:00"},
          {"dia":"sabado","cerrado":false,"apertura":"11:30","cierre":"23:00"},
          {"dia":"domingo","cerrado":false,"apertura":"11:30","cierre":"21:00"}
        ]'::jsonb
      );
  end if;
end $$;