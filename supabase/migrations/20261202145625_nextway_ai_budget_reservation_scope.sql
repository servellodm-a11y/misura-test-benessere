-- Tighten budget reservations: tie them to an authenticated, active Setter claim
-- and permit at most one paid attempt per idempotency request.
begin;

create unique index if not exists nextway_ai_usage_events_request_id_uidx
  on public.nextway_ai_usage_events (request_id);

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
  v_conversation public.nextway_setter_conversations%rowtype;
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

  -- A reservation is valid only for a real generation claim created by the
  -- authenticated Setter workflow, never for arbitrary direct RPC calls.
  select c.* into v_conversation
  from public.nextway_setter_workspace_generation_requests r
  join public.nextway_setter_conversations c on c.id = r.conversation_id
  where r.owner_profile_id = v_actor
    and r.idempotency_key = p_request_id
    and r.status = 'generating'
  for update of r;

  if not found then
    raise exception 'Claim Setter attivo non trovato per la prenotazione budget' using errcode = '42501';
  end if;
  if v_conversation.workspace_id is distinct from p_workspace_id then
    raise exception 'Workspace della prenotazione non coerente con la conversazione' using errcode = '42501';
  end if;
  if v_conversation.status in ('closed','archived') then
    raise exception 'La conversazione è chiusa o archiviata' using errcode = '55000';
  end if;
  if v_conversation.workspace_id is null then
    if v_conversation.owner_profile_id is distinct from v_actor
       and not public.nextway_is_platform_admin() then
      raise exception 'Conversazione legacy non autorizzata' using errcode = '42501';
    end if;
  elsif not public.nextway_has_workspace_access(
    v_conversation.workspace_id,
    array['workspace_owner','workspace_admin','workspace_manager','workspace_member']::text[]
  ) then
    raise exception 'Membership workspace attiva richiesta' using errcode = '42501';
  end if;

  select coalesce(sum(e.reservation_usd), 0)
  into v_reserved
  from public.nextway_ai_usage_events e
  where e.created_at >= v_month_start;

  -- Do not let a caller create multiple reservations for one idempotency key.
  if exists (
    select 1 from public.nextway_ai_usage_events e
    where e.request_id = p_request_id
  ) then
    return query select false, v_config.monthly_budget_usd, v_reserved,
      greatest(v_config.monthly_budget_usd - v_reserved, 0), v_config.reservation_usd;
    return;
  end if;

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

commit;
