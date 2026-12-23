begin;
create table if not exists public.nextway_partner_registration_rate_limits (
 token_hash text primary key check (token_hash ~ '^[a-f0-9]{64}$'),
 window_started_at timestamptz not null default now(),
 request_count integer not null default 0 check(request_count >= 0),
 updated_at timestamptz not null default now()
);
alter table public.nextway_partner_registration_rate_limits enable row level security;
revoke all on public.nextway_partner_registration_rate_limits from public,anon,authenticated;
grant all on public.nextway_partner_registration_rate_limits to service_role;
create or replace function public.nextway_consume_partner_registration_rate_limit(
 p_token_hash text,
 p_limit integer default 5,
 p_window_seconds integer default 900
) returns boolean
language plpgsql
security definer
set search_path=pg_catalog,public
as $function$
declare
 v_count integer;
begin
 if coalesce(auth.jwt()->>'role','') <> 'service_role' then
  raise exception 'Operazione riservata al servizio di registrazione.';
 end if;
 if p_token_hash !~ '^[a-f0-9]{64}$' or p_limit < 1 or p_limit > 20
   or p_window_seconds < 60 or p_window_seconds > 3600 then
  raise exception 'Parametri rate limit non validi.';
 end if;
 insert into public.nextway_partner_registration_rate_limits(token_hash,window_started_at,request_count,updated_at)
 values(p_token_hash,now(),1,now())
 on conflict(token_hash) do update set
  window_started_at = case
   when public.nextway_partner_registration_rate_limits.window_started_at <= now() - make_interval(secs => p_window_seconds)
   then now() else public.nextway_partner_registration_rate_limits.window_started_at end,
  request_count = case
   when public.nextway_partner_registration_rate_limits.window_started_at <= now() - make_interval(secs => p_window_seconds)
   then 1 else public.nextway_partner_registration_rate_limits.request_count + 1 end,
  updated_at = now()
 returning request_count into v_count;
 return v_count <= p_limit;
end;
$function$;
revoke all on function public.nextway_consume_partner_registration_rate_limit(text,integer,integer) from public,anon,authenticated;
grant execute on function public.nextway_consume_partner_registration_rate_limit(text,integer,integer) to service_role;
commit;
