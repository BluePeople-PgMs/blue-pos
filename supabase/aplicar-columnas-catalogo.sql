-- Si Admin catálogo dice: column productos.descripcion does not exist
-- Ejecuta esto en Supabase → SQL Editor → Run.

alter table public.productos
  add column if not exists descripcion text,
  add column if not exists imagen_url text;