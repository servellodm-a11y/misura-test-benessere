-- NEXTWAY AI monthly budget guard and per-generation usage telemetry.
-- Default project budget: USD 5/month. A conservative USD 0.05 reservation
-- protects the hard application cap before each paid provider request.
begin;

create table if not exists public.nextway_ai_budget_config (
  id smallint primary key default 1 check (id = 1),
  monthly_budget_usd numeric(12,2) not null default 5.00 check (monthly_budget_usd >= 0.05 and monthly_budget_usd <= 500.00),
  reservation_usd numeric(12,4) not null default 0.0500 check (reservation_usd >= 0.001 and reservation_usd <= 1.00),
  model text not null default 'gpt-4o-mini' check (model = 'gpt-4o-mini'),
  input_price_per_million_usd numeric(12,6) not null default 0.150000,
  cached_input_price_per_million_usd numeric(12,6) not null default 0.075000,
  output_price_per_million_usd numeric(12,6) not null default 0.600000,
  enabled boolean not null default true,
  updated_at timestamptz not null default now()
);

insert into public.nextway_ai_budget_config (id)
values (1)
on conflict (id) do nothing;

create table if not exists public.nextway_ai_usage_events (
  attempt_id uuid primary key,
  request_id uuid not null,
  owner_profile_id uuid not null references public.profiles(id) on delete restrict,
  workspace_id uuid,
  model text not null,
  status text not null default 'reserved' check (status in ('reserved','settled')),
  reservation_usd numeric(12,4) not null,
  input_tokens integer not null default 0 check (input_tokens >= 0),
  output_tokens integer not null default 0 check (output_tokens >= 0),
  cached_input_tokens integer not null default 0 check (cached_input_tokens >= 0),
  actual_cost_usd numeric(12,8),
  input_price_per_million_usd numeric(12,6) not null,
  cached_input_price_per_million_usd numeric(12,6) not null,
  output_price_per_million_usd numeric(12,6) not null,
  created_at timestamptz not null default now(),
  settled_at timestamptz,
  constraint nextway_ai_usage_cached_tokens_check check (cached_input_tokens <= input_tokens)
);

create index if not exists nextway_ai_usage_events_month_idx
  on public.nextway_ai_usage_events (created_at);

create index if not exists nextway_ai_usage_events_owner_idx
  on public.nextway_ai_usage_events (owner_profile_id, created_at desc);

alter table public.nextway_ai_budget_config enable row level security;
alter table public.nextway_ai_usage_events enable row level security;
revoke all on public.nextway_ai_budget_config from public, anon, authenticated;
revoke all on public.nextway_ai_usage_events from public, anon, authenticated;

create or replace function public.nextway_reserve_ai_budget(
  p_attempt_id uuid,
  p_request_id uuid,
  p_workspace_id uuid,
  p_model text
)
returns table (
  allowed boolean,
  monthly_budget_usd numeric,
  reserved_monthly_usd numeric,
  remaining_usd numeric,
  reservation_usd numeric
)
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_actor uuid := auth.uid();
  v_config public.nextway_ai_budget_config%rowtype;
  v_month_start timestamptz := date_trunc('month', clock_timestamp() at time zone 'UTC') at time zone 'UTC';
  v_reserved numeric(12,4);
begin
  if v_actor is null then
    raise exception 'Autenticazione richiesta' using errcode = '28000';
  end if;
  if p_attempt_id is null or p_request_id is null or p_model is null then
    raise exception 'Parametri budget non validi' using errcode = '22023';
  end if;

  select * into v_config
  from public.nextway_ai_budget_config
  where id = 1
  for update;

  if not found or not v_config.enabled then
    raise exception 'Generazione AI disabilitata dalla governance del budget' using errcode = '55000';
  end if;
  if p_model is distinct from v_config.model then
    raise exception 'Modello AI non autorizzato dalla configurazione del budget' using errcode = '22023';
  end if;
  if p_workspace_id is not null and not public.nextway_has_workspace_access(
    p_workspace_id,
    array['workspace_owner','workspace_admin','workspace_manager','workspace_member']::text[]
  ) then
    raise exception 'Membership workspace attiva richiesta' using errcode = '42501';
  end if;

  if exists (
    select 1 from public.nextway_ai_usage_events e
    where e.attempt_id = p_attempt_id
  ) then
    return query select false, v_config.monthly_budget_usd, 0::numeric,
      v_config.monthly_budget_usd, v_config.reservation_usd;
    return;
  end if;

  select coalesce(sum(e.reservation_usd), 0)
  into v_reserved
  from public.nextway_ai_usage_events e
  where e.created_at >= v_month_start;

  if v_reserved + v_config.reservation_usd > v_config.monthly_budget_usd then
    return query select false, v_config.monthly_budget_usd, v_reserved,
      greatest(v_config.monthly_budget_usd - v_reserved, 0), v_config.reservation_usd;
    return;
  end if;

  insert into public.nextway_ai_usage_events (
    attempt_id, request_id, owner_profile_id, workspace_id, model, reservation_usd,
    input_price_per_million_usd, cached_input_price_per_million_usd,
    output_price_per_million_usd
  ) values (
    p_attempt_id, p_request_id, v_actor, p_workspace_id, v_config.model, v_config.reservation_usd,
    v_config.input_price_per_million_usd, v_config.cached_input_price_per_million_usd,
    v_config.output_price_per_million_usd
  );

  v_reserved := v_reserved + v_config.reservation_usd;
  return query select true, v_config.monthly_budget_usd, v_reserved,
    greatest(v_config.monthly_budget_usd - v_reserved, 0), v_config.reservation_usd;
end;
$$;

create or replace function public.nextway_record_ai_usage(
  p_attempt_id uuid,
  p_input_tokens integer,
  p_output_tokens integer,
  p_cached_input_tokens integer default 0
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_actor uuid := auth.uid();
  v_event public.nextway_ai_usage_events%rowtype;
  v_actual_cost numeric(12,8);
begin
  if v_actor is null then
    raise exception 'Autenticazione richiesta' using errcode = '28000';
  end if;
  if p_attempt_id is null or p_input_tokens is null or p_output_tokens is null
     or p_cached_input_tokens is null
     or p_input_tokens < 0 or p_output_tokens < 0
     or p_cached_input_tokens < 0 or p_cached_input_tokens > p_input_tokens
     or p_input_tokens > 200000 or p_output_tokens > 20000 then
    raise exception 'Metriche token non valide' using errcode = '22023';
  end if;

  select * into v_event
  from public.nextway_ai_usage_events e
  where e.attempt_id = p_attempt_id and e.owner_profile_id = v_actor
  for update;

  if not found then
    raise exception 'Prenotazione budget non trovata' using errcode = 'P0002';
  end if;
  if v_event.status = 'settled' then
    return true;
  end if;

  v_actual_cost := (
    greatest(p_input_tokens - p_cached_input_tokens, 0) * v_event.input_price_per_million_usd
    + p_cached_input_tokens * v_event.cached_input_price_per_million_usd
    + p_output_tokens * v_event.output_price_per_million_usd
  ) / 1000000;

  update public.nextway_ai_usage_events
  set status = 'settled',
      input_tokens = p_input_tokens,
      output_tokens = p_output_tokens,
      cached_input_tokens = p_cached_input_tokens,
      actual_cost_usd = v_actual_cost,
      settled_at = clock_timestamp()
  where attempt_id = p_attempt_id;

  return true;
end;
$$;

create or replace function public.nextway_get_ai_budget_status()
returns table (
  monthly_budget_usd numeric,
  reserved_monthly_usd numeric,
  actual_cost_monthly_usd numeric,
  remaining_usd numeric,
  generations_monthly bigint,
  model text
)
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_config public.nextway_ai_budget_config%rowtype;
  v_month_start timestamptz := date_trunc('month', clock_timestamp() at time zone 'UTC') at time zone 'UTC';
  v_reserved numeric(12,4);
  v_actual numeric(12,8);
  v_count bigint;
begin
  if auth.uid() is null or not public.nextway_is_platform_admin() then
    raise exception 'Solo platform_admin può leggere il budget AI' using errcode = '42501';
  end if;
  select * into v_config from public.nextway_ai_budget_config where id = 1;
  select coalesce(sum(reservation_usd),0), coalesce(sum(actual_cost_usd),0), count(*)
    into v_reserved, v_actual, v_count
  from public.nextway_ai_usage_events
  where created_at >= v_month_start;
  return query select v_config.monthly_budget_usd, v_reserved, v_actual,
    greatest(v_config.monthly_budget_usd - v_reserved, 0), v_count, v_config.model;
end;
$$;

create or replace function public.nextway_set_ai_monthly_budget(p_budget_usd numeric)
returns numeric
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_month_start timestamptz := date_trunc('month', clock_timestamp() at time zone 'UTC') at time zone 'UTC';
  v_reserved numeric(12,4);
  v_budget numeric(12,2);
begin
  if auth.uid() is null or not public.nextway_is_platform_admin() then
    raise exception 'Solo platform_admin può modificare il budget AI' using errcode = '42501';
  end if;
  if p_budget_usd is null or p_budget_usd < 0.05 or p_budget_usd > 500 then
    raise exception 'Budget mensile ammesso: da 0,05 a 500 USD' using errcode = '22023';
  end if;
  -- Serialize budget changes with reservations, which lock this same config row.
  perform 1 from public.nextway_ai_budget_config where id = 1 for update;
  if not found then
    raise exception 'Configurazione budget NEXTWAY non disponibile' using errcode = '55000';
  end if;

  select coalesce(sum(reservation_usd),0) into v_reserved
  from public.nextway_ai_usage_events
  where created_at >= v_month_start;
  if p_budget_usd < v_reserved then
    raise exception 'Il nuovo budget non può essere inferiore alle prenotazioni già registrate nel mese' using errcode = '22023';
  end if;
  update public.nextway_ai_budget_config
  set monthly_budget_usd = p_budget_usd, updated_at = clock_timestamp()
  where id = 1
  returning monthly_budget_usd into v_budget;
  return v_budget;
end;
$$;

revoke all on function public.nextway_reserve_ai_budget(uuid,uuid,uuid,text) from public, anon;
revoke all on function public.nextway_record_ai_usage(uuid,integer,integer,integer) from public, anon;
revoke all on function public.nextway_get_ai_budget_status() from public, anon;
revoke all on function public.nextway_set_ai_monthly_budget(numeric) from public, anon;
grant execute on function public.nextway_reserve_ai_budget(uuid,uuid,uuid,text) to authenticated;
grant execute on function public.nextway_record_ai_usage(uuid,integer,integer,integer) to authenticated;
grant execute on function public.nextway_get_ai_budget_status() to authenticated;
grant execute on function public.nextway_set_ai_monthly_budget(numeric) to authenticated;

comment on table public.nextway_ai_budget_config is
  'NEXTWAY AI project-level monthly budget. Default USD 5; increase only through platform-admin RPC.';
comment on table public.nextway_ai_usage_events is
  'Per-attempt AI usage telemetry. Monthly budget uses conservative reservations, not provider spend estimates.';
comment on function public.nextway_reserve_ai_budget(uuid,uuid,uuid,text) is
  'Atomically reserves a conservative allowance before an OpenAI request; only authenticated owner may reserve.';
comment on function public.nextway_set_ai_monthly_budget(numeric) is
  'Platform-admin-only monthly AI budget adjustment, bounded to USD 0.05–500.';

commit;
