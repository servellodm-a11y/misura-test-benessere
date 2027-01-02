-- Instagram Unified Login: owner-scoped RPCs for webhook subscription.
-- The caller can read only its own encrypted connection and write only its own status.
create or replace function public.nextway_instagram_unified_get_subscription_context()
returns table(access_token_ciphertext text, access_token_iv text, external_ids text[])
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner uuid := auth.uid();
begin
  if v_owner is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.profiles p where p.id = v_owner and p.active is true
  ) then
    raise exception 'active_profile_required' using errcode = '42501';
  end if;
  return query
    select c.access_token_ciphertext,
           c.access_token_iv,
           coalesce(array_agg(a.external_id) filter (where a.external_id is not null and a.external_id <> ''), array[]::text[])
    from public.nextway_instagram_unified_connections c
    left join public.nextway_instagram_unified_assets a on a.owner_profile_id = c.owner_profile_id
    where c.owner_profile_id = v_owner
    group by c.access_token_ciphertext, c.access_token_iv;
end;
$$;

create or replace function public.nextway_instagram_unified_save_webhook_status(
  p_status text,
  p_subscribed_accounts integer,
  p_error_code text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner uuid := auth.uid();
begin
  if v_owner is null then
    raise exception 'authentication_required' using errcode = '42501';
  end if;
  if p_status not in ('active','failed','not_configured') or p_subscribed_accounts < 0 then
    raise exception 'invalid_status_payload' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.profiles p where p.id = v_owner and p.active is true
  ) then
    raise exception 'active_profile_required' using errcode = '42501';
  end if;
  insert into public.nextway_instagram_unified_webhook_status
    (owner_profile_id,status,subscribed_accounts,error_code,updated_at)
  values (v_owner,p_status,p_subscribed_accounts,p_error_code,now())
  on conflict (owner_profile_id) do update set
    status=excluded.status,
    subscribed_accounts=excluded.subscribed_accounts,
    error_code=excluded.error_code,
    updated_at=excluded.updated_at;
end;
$$;

revoke all on function public.nextway_instagram_unified_get_subscription_context() from public, anon;
revoke all on function public.nextway_instagram_unified_save_webhook_status(text,integer,text) from public, anon;
grant execute on function public.nextway_instagram_unified_get_subscription_context() to authenticated;
grant execute on function public.nextway_instagram_unified_save_webhook_status(text,integer,text) to authenticated;
