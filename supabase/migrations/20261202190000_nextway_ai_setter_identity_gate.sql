-- NEXTWAY AI Setter: require explicit human identity confirmation before creating a Lead.
-- Candidate migration only. Do not apply to Supabase without separate authorization.

begin;

do $nextway_preflight$
begin
  if to_regprocedure('public.nextway_create_lead_with_conversation_commercial_v3(uuid,text,uuid,text,text,text,text,text,text,text,text)') is null then
    raise exception 'NEXTWAY commercial Lead creation v3 is missing.';
  end if;
  if to_regclass('public.nextway_lead_creation_requests') is null then
    raise exception 'NEXTWAY Lead creation idempotency table is missing.';
  end if;
  if not exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='nextway_leads' and column_name='identity_check'
  ) or not exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='nextway_leads' and column_name='verified_at'
  ) or not exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='nextway_leads' and column_name='status'
  ) then
    raise exception 'NEXTWAY Lead identity verification columns are missing.';
  end if;
end;
$nextway_preflight$;

create or replace function public.nextway_create_lead_with_conversation_commercial_v4(
  p_request_id uuid,
  p_request_hash text,
  p_workspace_id uuid,
  p_commercial_audience text,
  p_display_name text,
  p_category text,
  p_source_name text,
  p_source_url text,
  p_public_evidence text,
  p_objective text default 'Valutare il prospect e preparare il primo contatto',
  p_channel text default 'manual',
  p_identity_confirmed boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_response jsonb;
  v_lead_id uuid;
  v_updated integer;
  v_identity_check text;
  v_verified_at date;
  v_existing_hash text;
  v_existing_response jsonb;
  v_existing_audience text;
begin
  if auth.uid() is null then
    raise exception 'Autenticazione richiesta' using errcode='28000';
  end if;
  if p_identity_confirmed is distinct from true then
    raise exception 'La verifica personale dell’identità è obbligatoria prima della creazione del Lead.' using errcode='42501';
  end if;
  if p_commercial_audience is null or p_commercial_audience not in ('customer','partner') then
    raise exception 'Percorso commerciale Cliente o Partner obbligatorio.' using errcode='22023';
  end if;

  -- Check a completed idempotency key before calling v3: that legacy wrapper
  -- rewrites commercial_audience on replay. A replay must not undo later human edits.
  select r.request_hash,r.response
    into v_existing_hash,v_existing_response
  from public.nextway_lead_creation_requests r
  where r.owner_profile_id=auth.uid()
    and r.request_id=p_request_id
  for update;

  if found then
    if v_existing_hash is distinct from p_request_hash then
      raise exception 'La chiave di richiesta esiste già con dati differenti. Avvia una nuova richiesta.' using errcode='22023';
    end if;
    if v_existing_response is null then
      raise exception 'Richiesta in elaborazione; riprovare tra qualche secondo.' using errcode='40001';
    end if;
    v_lead_id := nullif(v_existing_response->>'lead_id','')::uuid;
    select l.identity_check,l.verified_at,l.commercial_audience
      into v_identity_check,v_verified_at,v_existing_audience
    from public.nextway_leads l
    where l.id=v_lead_id
      and l.owner_profile_id=auth.uid()
      and l.workspace_id is not distinct from p_workspace_id
    for update;
    if not found
       or v_identity_check is distinct from 'confirmed'
       or v_verified_at is null
       or v_existing_audience is distinct from p_commercial_audience then
      raise exception 'La richiesta esiste già ma i dati del Lead sono stati modificati. Apri la scheda CRM e verifica identità e percorso commerciale.' using errcode='42501';
    end if;
    return v_existing_response || jsonb_build_object('commercial_audience',p_commercial_audience,'idempotent_replay',true);
  end if;

  v_response := public.nextway_create_lead_with_conversation_commercial_v3(
    p_request_id,p_request_hash,p_workspace_id,p_commercial_audience,p_display_name,
    p_category,p_source_name,p_source_url,p_public_evidence,p_objective,p_channel
  );

  if coalesce((v_response->>'success')::boolean,false) is not true then
    return v_response;
  end if;

  v_lead_id := nullif(v_response->>'lead_id','')::uuid;
  if v_lead_id is null then
    raise exception 'Creazione Lead non confermata.' using errcode='P0001';
  end if;

  -- An idempotent replay must never overwrite a later human identity or commercial-audience decision.
  if coalesce((v_response->>'idempotent_replay')::boolean,false) then
    select l.identity_check,l.verified_at,l.commercial_audience
      into v_identity_check,v_verified_at,v_existing_audience
    from public.nextway_leads l
    where l.id=v_lead_id
      and l.owner_profile_id=auth.uid()
      and l.workspace_id is not distinct from p_workspace_id
    for update;
    if not found
       or v_identity_check is distinct from 'confirmed'
       or v_verified_at is null
       or v_existing_audience is distinct from p_commercial_audience then
      raise exception 'La richiesta esiste già ma i dati del Lead sono cambiati. Apri la scheda CRM e verifica identità e percorso commerciale.' using errcode='42501';
    end if;
    return v_response;
  end if;

  update public.nextway_leads
     set identity_check='confirmed',
         verified_at=current_date,
         status='Verificato'
   where id=v_lead_id
     and owner_profile_id=auth.uid()
     and workspace_id is not distinct from p_workspace_id;
  get diagnostics v_updated = row_count;
  if v_updated <> 1 then
    raise exception 'Impossibile registrare la verifica manuale del Lead.' using errcode='42501';
  end if;

  return v_response || jsonb_build_object(
    'identity_check','confirmed',
    'verified_at',current_date
  );
end;
$$;

alter function public.nextway_create_lead_with_conversation_commercial_v4(uuid, text, uuid, text, text, text, text, text, text, text, text, boolean) owner to postgres;
-- Close the old authenticated entry point: only v4 may create Setter Leads after identity confirmation.
-- The SECURITY DEFINER v4 wrapper can still invoke v3 as its owner.
revoke all on function public.nextway_create_lead_with_conversation_commercial_v3(uuid, text, uuid, text, text, text, text, text, text, text, text) from public, anon, authenticated;
revoke all on function public.nextway_create_lead_with_conversation_commercial_v4(uuid, text, uuid, text, text, text, text, text, text, text, text, boolean) from public, anon, service_role;
grant execute on function public.nextway_create_lead_with_conversation_commercial_v4(uuid, text, uuid, text, text, text, text, text, text, text, text, boolean) to authenticated;

comment on function public.nextway_create_lead_with_conversation_commercial_v4(uuid, text, uuid, text, text, text, text, text, text, text, text, boolean) is
  'Creates an AI Setter Lead only after explicit human identity confirmation; idempotent replays never overwrite later identity or commercial-audience decisions.';

commit;
