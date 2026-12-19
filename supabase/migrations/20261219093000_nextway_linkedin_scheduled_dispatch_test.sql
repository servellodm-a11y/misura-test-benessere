-- TEST only: secure minute scheduler for approved personal LinkedIn posts.
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

create table if not exists public.nextway_linkedin_dispatch_settings (
  id boolean primary key default true check (id),
  dispatch_enabled boolean not null default false,
  updated_at timestamptz not null default now()
);
insert into public.nextway_linkedin_dispatch_settings (id, dispatch_enabled)
values (true, false)
on conflict (id) do nothing;
alter table public.nextway_linkedin_dispatch_settings enable row level security;
revoke all on public.nextway_linkedin_dispatch_settings from public, anon, authenticated;
grant select, insert, update, delete on public.nextway_linkedin_dispatch_settings to service_role;

do $$
begin
  if not exists (select 1 from vault.decrypted_secrets where name = 'nextway_linkedin_cron_hmac') then
    perform vault.create_secret(encode(gen_random_bytes(32), 'base64'), 'nextway_linkedin_cron_hmac');
  end if;
  if not exists (select 1 from vault.decrypted_secrets where name = 'nextway_linkedin_test_project_url') then
    perform vault.create_secret('https://kwpnigyjwjmiijaaatzr.supabase.co', 'nextway_linkedin_test_project_url');
  end if;
end $$;

create or replace function public.nextway_linkedin_claim_due_posts(
  p_timestamp text,
  p_signature text
)
returns table (
  id uuid,
  owner_profile_id uuid,
  content text,
  content_sha256 text,
  attempt_count integer
)
language plpgsql
security definer
set search_path = public, vault, extensions, pg_catalog
as $$
declare
  v_secret text;
  v_expected text;
  v_ts timestamptz;
  v_enabled boolean;
begin
  if p_timestamp is null or p_signature is null or p_timestamp !~ '^[0-9]{10}$' then
    raise exception 'invalid_scheduler_auth';
  end if;
  v_ts := to_timestamp(p_timestamp::double precision);
  if abs(extract(epoch from (clock_timestamp() - v_ts))) > 120 then
    raise exception 'expired_scheduler_auth';
  end if;
  select decrypted_secret into v_secret
  from vault.decrypted_secrets where name = 'nextway_linkedin_cron_hmac';
  if v_secret is null then raise exception 'scheduler_secret_missing'; end if;
  v_expected := encode(extensions.hmac(convert_to(p_timestamp, 'UTF8'), convert_to(v_secret, 'UTF8'), 'sha256'), 'hex');
  if length(p_signature) <> length(v_expected) or p_signature <> v_expected then
    raise exception 'invalid_scheduler_signature';
  end if;
  select dispatch_enabled into v_enabled
  from public.nextway_linkedin_dispatch_settings where id = true;
  if coalesce(v_enabled, false) is not true then
    return;
  end if;

  return query
  with due as (
    select p.id
    from public.nextway_linkedin_scheduled_posts p
    where (
      (p.status = 'scheduled' and p.scheduled_at <= now())
      or (p.status = 'publishing' and p.lease_until < now())
    )
      and p.approved_at is not null
      and p.scheduled_publish_authorized_at is not null
      and p.attempt_count < 1
    order by p.scheduled_at
    for update skip locked
    limit 10
  )
  update public.nextway_linkedin_scheduled_posts p
  set status = 'publishing',
      attempt_count = p.attempt_count + 1,
      lease_until = now() + interval '5 minutes',
      updated_at = now()
  from due
  where p.id = due.id
  returning p.id, p.owner_profile_id, p.content, p.content_sha256, p.attempt_count;
end;
$$;

create or replace function public.nextway_linkedin_finish_scheduled_post(
  p_id uuid,
  p_owner_profile_id uuid,
  p_linkedin_post_id text,
  p_error_code text
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
begin
  update public.nextway_linkedin_scheduled_posts
  set status = case when nullif(p_linkedin_post_id, '') is not null then 'published' else 'failed' end,
      linkedin_post_id = nullif(p_linkedin_post_id, ''),
      published_at = case when nullif(p_linkedin_post_id, '') is not null then now() else null end,
      last_error_code = case when nullif(p_linkedin_post_id, '') is not null then null else coalesce(nullif(p_error_code,''),'publish_failed') end,
      lease_until = null,
      updated_at = now()
  where id = p_id and owner_profile_id = p_owner_profile_id and status = 'publishing';
  return found;
end;
$$;

revoke all on function public.nextway_linkedin_claim_due_posts(text,text) from public, anon, authenticated;
revoke all on function public.nextway_linkedin_finish_scheduled_post(uuid,uuid,text,text) from public, anon, authenticated;
grant execute on function public.nextway_linkedin_claim_due_posts(text,text) to service_role;
grant execute on function public.nextway_linkedin_finish_scheduled_post(uuid,uuid,text,text) to service_role;

do $$
declare v_job_id bigint;
begin
  select jobid into v_job_id from cron.job where jobname = 'nextway-linkedin-scheduled-dispatch-test';
  if v_job_id is not null then perform cron.unschedule(v_job_id); end if;
  perform cron.schedule(
    'nextway-linkedin-scheduled-dispatch-test',
    '* * * * *',
    $job$
      select net.http_post(
        url := (select decrypted_secret from vault.decrypted_secrets where name = 'nextway_linkedin_test_project_url') || '/functions/v1/nextway-linkedin-schedule-worker',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'X-NEXTWAY-Timestamp', extract(epoch from clock_timestamp())::bigint::text,
          'X-NEXTWAY-Signature', encode(
            extensions.hmac(
              convert_to(extract(epoch from clock_timestamp())::bigint::text, 'UTF8'),
              convert_to((select decrypted_secret from vault.decrypted_secrets where name = 'nextway_linkedin_cron_hmac'), 'UTF8'),
              'sha256'
            ),
            'hex'
          )
        ),
        body := '{}'::jsonb,
        timeout_milliseconds := 10000
      );
    $job$
  );
end $$;
