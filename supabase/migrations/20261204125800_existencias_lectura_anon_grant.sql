-- /pedir y POST /api/stripe/checkout leen existencias con la publishable key (rol anon).
-- La política RLS sola no basta: hace falta GRANT SELECT además de la política.

grant select on table public.existencias to anon;

do $$
begin
  if not exists (
    select 1
    from pg_catalog.pg_policies
    where schemaname = 'public'
      and tablename = 'existencias'
      and policyname = 'existencias_anon_select'
  ) then
    create policy existencias_anon_select
      on public.existencias
      for select
      to anon
      using (true);
  end if;
end $$;