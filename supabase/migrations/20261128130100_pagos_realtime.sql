-- Notificaciones en vivo en el POS cuando entra un pago del portal.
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