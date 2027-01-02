-- Temporary social contact review queue uses nextway_social_inbound_events
-- with processing_status='new_contact_pending'. No Lead is created on receipt.
alter table public.nextway_social_inbound_events
  drop constraint if exists nextway_social_inbound_events_processing_status_check;
alter table public.nextway_social_inbound_events
  add constraint nextway_social_inbound_events_processing_status_check
  check (processing_status = any (array[
    'unmatched','processed','ignored','failed','new_contact_pending','converted_to_lead'
  ]::text[]));

create index if not exists nextway_social_inbound_events_pending_owner_received_idx
  on public.nextway_social_inbound_events (owner_profile_id, received_at desc)
  where processing_status = 'new_contact_pending';

create or replace function public.nextway_convert_social_contact_to_lead(
  p_event_id uuid,
  p_display_name text,
  p_profile_url text,
  p_category text default 'potential_partner'
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_owner uuid := auth.uid();
  v_event public.nextway_social_inbound_events%rowtype;
  v_lead_id uuid;
  v_conversation_id uuid;
  v_channel text;
  v_source text;
  v_content text;
begin
  if v_owner is null or not public.nextway_is_profile_active() then
    raise exception 'not_authorized' using errcode = '42501';
  end if;
  if coalesce(length(trim(p_display_name)), 0) < 2 or length(trim(p_display_name)) > 120 then
    raise exception 'invalid_display_name' using errcode = '22023';
  end if;
  if coalesce(p_profile_url, '') !~* '^https://[^[:space:]]+
    raise exception 'invalid_profile_url' using errcode = '22023';
  end if;
  if coalesce(p_category, '') not in ('potential_partner','final_customer','wellness_professional') then
    raise exception 'invalid_category' using errcode = '22023';
  end if;

  select * into v_event
  from public.nextway_social_inbound_events
  where id = p_event_id
    and owner_profile_id = v_owner
    and processing_status = 'new_contact_pending'
  for update;

  if not found then
    raise exception 'queue_item_not_found_or_already_processed' using errcode = 'P0002';
  end if;

  select case
    when exists (
      select 1 from public.nextway_instagram_unified_assets a
      where a.owner_profile_id = v_owner and a.external_id = v_event.provider_account_id
    ) then 'instagram'
    else 'facebook'
  end into v_channel;

  v_source := case when v_channel = 'instagram' then 'Instagram Direct' else 'Facebook Messenger' end;
  v_content := coalesce(nullif(v_event.message_content,''), 'Messaggio ricevuto con allegato.');

  insert into public.nextway_leads (
    owner_profile_id, display_name, category, source_name, source_url, public_evidence,
    status, identity_check, qualification, score_fit, score_activity, score_presence,
    score_interest, score_approach, notes
  ) values (
    v_owner, trim(p_display_name), p_category, v_source, trim(p_profile_url),
    'Messaggio privato ricevuto tramite social; acquisizione manuale approvata dall’utente. Non costituisce evidenza pubblica.',
    'Da verificare', 'pending', 'Da approfondire', 0, 0, 0, 0, 0,
    'Creato manualmente dalla coda contatti social. Nessuna risposta automatica inviata.'
  ) returning id into v_lead_id;

  insert into public.nextway_setter_conversations (
    lead_id, owner_profile_id, channel, status, objective, last_message_at
  ) values (
    v_lead_id, v_owner, v_channel, 'open', 'Nuovo contatto social · valutazione manuale', coalesce(v_event.occurred_at, v_event.received_at)
  ) returning id into v_conversation_id;

  insert into public.nextway_social_conversation_links (
    owner_profile_id, provider, provider_account_id, provider_conversation_id,
    conversation_id, linked_by, updated_at
  ) values (
    v_owner, 'meta', v_event.provider_account_id, v_event.provider_conversation_id,
    v_conversation_id, v_owner, now()
  )
  on conflict (provider, provider_account_id, provider_conversation_id)
  do update set
    owner_profile_id = excluded.owner_profile_id,
    conversation_id = excluded.conversation_id,
    linked_by = excluded.linked_by,
    updated_at = now();

  insert into public.nextway_setter_messages (
    conversation_id, owner_profile_id, direction, content, message_type, ai_generated,
    setter_channel, provider, provider_account_id, provider_conversation_id,
    provider_message_id, provider_event_id, occurred_at, payload_type, attachment_metadata,
    ai_analysis, ai_draft_status
  ) values (
    v_conversation_id, v_owner, 'incoming', v_content,
    case when jsonb_array_length(coalesce(v_event.attachment_metadata,'[]'::jsonb)) > 0 then 'attachment' else 'text' end,
    false, v_channel, 'meta', v_event.provider_account_id, v_event.provider_conversation_id,
    v_event.provider_message_id, v_event.provider_message_id, coalesce(v_event.occurred_at,v_event.received_at),
    v_event.payload_type, coalesce(v_event.attachment_metadata,'[]'::jsonb),
    jsonb_build_object('source','manual_social_contact_conversion','human_review_required',true),
    'none'
  );

  update public.nextway_social_inbound_events
  set processing_status = 'converted_to_lead',
      matched_conversation_id = v_conversation_id,
      processed_at = now(),
      error_code = null
  where id = v_event.id and owner_profile_id = v_owner;

  return jsonb_build_object('lead_id', v_lead_id, 'conversation_id', v_conversation_id, 'channel', v_channel);
end;
$$;

create or replace function public.nextway_discard_social_contact(p_event_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_owner uuid := auth.uid();
begin
  if v_owner is null or not public.nextway_is_profile_active() then
    raise exception 'not_authorized' using errcode = '42501';
  end if;
  delete from public.nextway_social_inbound_events
  where id = p_event_id
    and owner_profile_id = v_owner
    and processing_status = 'new_contact_pending';
  return found;
end;
$$;

create or replace function public.nextway_expire_social_contact_queue()
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_owner uuid := auth.uid();
  v_deleted integer;
begin
  if v_owner is null or not public.nextway_is_profile_active() then
    raise exception 'not_authorized' using errcode = '42501';
  end if;
  delete from public.nextway_social_inbound_events
  where owner_profile_id = v_owner
    and processing_status = 'new_contact_pending'
    and received_at < now() - interval '30 days';
  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

revoke all on function public.nextway_convert_social_contact_to_lead(uuid,text,text,text) from public, anon;
revoke all on function public.nextway_discard_social_contact(uuid) from public, anon;
revoke all on function public.nextway_expire_social_contact_queue() from public, anon;
grant execute on function public.nextway_convert_social_contact_to_lead(uuid,text,text,text) to authenticated;
grant execute on function public.nextway_discard_social_contact(uuid) to authenticated;
grant execute on function public.nextway_expire_social_contact_queue() to authenticated;
 or length(p_profile_url) > 2048 then
    raise exception 'invalid_profile_url' using errcode = '22023';
  end if;
  if p_category not in ('potential_partner','final_customer','wellness_professional') then
    raise exception 'invalid_category' using errcode = '22023';
  end if;

  select * into v_event
  from public.nextway_social_inbound_events
  where id = p_event_id
    and owner_profile_id = v_owner
    and processing_status = 'new_contact_pending'
  for update;

  if not found then
    raise exception 'queue_item_not_found_or_already_processed' using errcode = 'P0002';
  end if;

  select case
    when exists (
      select 1 from public.nextway_instagram_unified_assets a
      where a.owner_profile_id = v_owner and a.external_id = v_event.provider_account_id
    ) then 'instagram'
    else 'facebook'
  end into v_channel;

  v_source := case when v_channel = 'instagram' then 'Instagram Direct' else 'Facebook Messenger' end;
  v_content := coalesce(nullif(v_event.message_content,''), 'Messaggio ricevuto con allegato.');

  insert into public.nextway_leads (
    owner_profile_id, display_name, category, source_name, source_url, public_evidence,
    status, identity_check, qualification, score_fit, score_activity, score_presence,
    score_interest, score_approach, notes
  ) values (
    v_owner, trim(p_display_name), p_category, v_source, trim(p_profile_url),
    'Contatto acquisito manualmente dopo una conversazione privata. Identità e pertinenza commerciale da verificare.',
    'Da verificare', 'pending', 'Da approfondire', 0, 0, 0, 0, 0,
    'Creato manualmente dalla coda contatti social. Nessuna risposta automatica inviata.'
  ) returning id into v_lead_id;

  insert into public.nextway_setter_conversations (
    lead_id, owner_profile_id, channel, status, objective, last_message_at
  ) values (
    v_lead_id, v_owner, v_channel, 'open', 'Nuovo contatto social · valutazione manuale', coalesce(v_event.occurred_at, v_event.received_at)
  ) returning id into v_conversation_id;

  insert into public.nextway_social_conversation_links (
    owner_profile_id, provider, provider_account_id, provider_conversation_id,
    conversation_id, linked_by, updated_at
  ) values (
    v_owner, 'meta', v_event.provider_account_id, v_event.provider_conversation_id,
    v_conversation_id, v_owner, now()
  )
  on conflict (provider, provider_account_id, provider_conversation_id)
  do update set
    owner_profile_id = excluded.owner_profile_id,
    conversation_id = excluded.conversation_id,
    linked_by = excluded.linked_by,
    updated_at = now();

  insert into public.nextway_setter_messages (
    conversation_id, owner_profile_id, direction, content, message_type, ai_generated,
    setter_channel, provider, provider_account_id, provider_conversation_id,
    provider_message_id, provider_event_id, occurred_at, payload_type, attachment_metadata,
    ai_analysis, ai_draft_status
  ) values (
    v_conversation_id, v_owner, 'incoming', v_content,
    case when jsonb_array_length(coalesce(v_event.attachment_metadata,'[]'::jsonb)) > 0 then 'attachment' else 'text' end,
    false, v_channel, 'meta', v_event.provider_account_id, v_event.provider_conversation_id,
    v_event.provider_message_id, v_event.provider_message_id, coalesce(v_event.occurred_at,v_event.received_at),
    v_event.payload_type, coalesce(v_event.attachment_metadata,'[]'::jsonb),
    jsonb_build_object('source','manual_social_contact_conversion','human_review_required',true),
    'none'
  );

  update public.nextway_social_inbound_events
  set processing_status = 'converted_to_lead',
      matched_conversation_id = v_conversation_id,
      processed_at = now(),
      error_code = null
  where id = v_event.id and owner_profile_id = v_owner;

  return jsonb_build_object('lead_id', v_lead_id, 'conversation_id', v_conversation_id, 'channel', v_channel);
end;
$$;

create or replace function public.nextway_discard_social_contact(p_event_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_owner uuid := auth.uid();
begin
  if v_owner is null or not public.nextway_is_profile_active() then
    raise exception 'not_authorized' using errcode = '42501';
  end if;
  delete from public.nextway_social_inbound_events
  where id = p_event_id
    and owner_profile_id = v_owner
    and processing_status = 'new_contact_pending';
  return found;
end;
$$;

create or replace function public.nextway_expire_social_contact_queue()
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_owner uuid := auth.uid();
  v_deleted integer;
begin
  if v_owner is null or not public.nextway_is_profile_active() then
    raise exception 'not_authorized' using errcode = '42501';
  end if;
  delete from public.nextway_social_inbound_events
  where owner_profile_id = v_owner
    and processing_status = 'new_contact_pending'
    and received_at < now() - interval '30 days';
  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

revoke all on function public.nextway_convert_social_contact_to_lead(uuid,text,text,text) from public, anon;
revoke all on function public.nextway_discard_social_contact(uuid) from public, anon;
revoke all on function public.nextway_expire_social_contact_queue() from public, anon;
grant execute on function public.nextway_convert_social_contact_to_lead(uuid,text,text,text) to authenticated;
grant execute on function public.nextway_discard_social_contact(uuid) to authenticated;
grant execute on function public.nextway_expire_social_contact_queue() to authenticated;
