-- Restore the display name for the official NEXTWAY platform administrator.
-- This changes only the matching active administrator profile and does not alter access rights.
update public.profiles
set full_name = 'Domenico Servello',
    updated_at = now()
where lower(email) = 'servello.dm@gmail.com'
  and role = 'platform_admin'
  and active is true
  and nullif(btrim(full_name), '') is null;
