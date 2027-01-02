create or replace function public.nextway_instagram_unified_get_status()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner uuid := auth.uid();
  v_result jsonb;
begin
  if v_owner is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.profiles p where p.id = v_owner and p.active is true
  ) then
    raise exception 'active_profile_required' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'connected', c.owner_profile_id is not null,
    'client_business_id', c.client_business_id,
    'config_id', c.config_id,
    'connected_at', c.connected_at,
    'updated_at', c.updated_at,
    'assets', coalesce((
      select jsonb_agg(jsonb_build_object(
        'external_id', a.external_id,
        'username', a.username,
        'discovered_at', a.discovered_at,
        'updated_at', a.updated_at
      ) order by a.username)
      from public.nextway_instagram_unified_assets a
      where a.owner_profile_id = v_owner
    ), '[]'::jsonb),
    'webhook_subscription', jsonb_build_object(
      'status', coalesce(w.status, 'not_configured'),
      'subscribed_accounts', coalesce(w.subscribed_accounts, 0),
      'error', w.error_code,
      'updated_at', w.updated_at
    )
  )
  into v_result
  from (select v_owner as owner_profile_id) o
  left join public.nextway_instagram_unified_connections c on c.owner_profile_id = o.owner_profile_id
  left join public.nextway_instagram_unified_webhook_status w on w.owner_profile_id = o.owner_profile_id;

  return coalesce(v_result, jsonb_build_object(
    'connected', false,
    'client_business_id', null,
    'config_id', null,
    'connected_at', null,
    'updated_at', null,
    'assets', '[]'::jsonb,
    'webhook_subscription', jsonb_build_object('status','not_configured','subscribed_accounts',0,'updated_at',null)
  ));
end;
$$;

revoke all on function public.nextway_instagram_unified_get_status() from public, anon;
grant execute on function public.nextway_instagram_unified_get_status() to authenticated;
