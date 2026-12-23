-- Require an active platform administrator for the maintenance RPC.
CREATE OR REPLACE FUNCTION public.nextway_prune_lead_creation_requests()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
declare
  v_user_id uuid := auth.uid();
  v_is_admin boolean := false;
  v_deleted integer := 0;
begin
  if v_user_id is null then
    raise exception 'Autenticazione richiesta' using errcode = '28000';
  end if;

  select exists (
    select 1
    from public.profiles p
    where p.id = v_user_id
      and p.role::text = 'platform_admin'
      and p.active is true
  ) into v_is_admin;

  if not v_is_admin then
    raise exception 'Operazione riservata a platform_admin attivo'
      using errcode = '42501';
  end if;

  delete from public.nextway_lead_creation_requests
  where created_at < clock_timestamp() - interval '30 days';

  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$function$;
