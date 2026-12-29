-- Grant only the authenticated application role access to owner-scoped editorial tables.
-- Row access remains restricted by the existing RLS owner policies.
revoke all on table public.nextway_editorial_settings from anon;
revoke all on table public.nextway_editorial_cycles from anon;
revoke all on table public.nextway_editorial_variants from anon;

grant select, insert, update on table public.nextway_editorial_settings to authenticated;
grant select, insert, update on table public.nextway_editorial_cycles to authenticated;
grant select, insert, update on table public.nextway_editorial_variants to authenticated;
