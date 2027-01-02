-- Add manual intake for Facebook personal and LinkedIn messages.
alter table public.nextway_social_inbound_events
  add column if not exists sender_display_name text;

alter table public.nextway_social_inbound_events
  drop constraint if exists nextway_social_inbound_events_provider_check;
alter table public.nextway_social_inbound_events
  add constraint nextway_social_inbound_events_provider_check
  check (provider = any (array['meta','manual_facebook_personal','manual_linkedin']::text[]));

alter table public.nextway_social_conversation_links
  drop constraint if exists nextway_social_conversation_links_provider_check;
alter table public.nextway_social_conversation_links
  add constraint nextway_social_conversation_links_provider_check
  check (provider = any (array['meta','manual_facebook_personal','manual_linkedin']::text[]));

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
  if p_profile_url is null
    or length(trim(p_profile_url)) > 2048
    or left(trim(p_profile_url), 8) <> 'https://'
    or position(' ' in trim(p_profile_url)) > 0 then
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

  if v_event.provider = 'manual_linkedin' then
    v_channel := 'linkedin';
    v_source := 'LinkedIn · inserimento manuale';
  elsif v_event.provider = 'manual_facebook_personal' then
    v_channel := 'facebook';
    v_source := 'Facebook personale · inserimento manuale';
  elsif exists (
    select 1 from public.nextway_instagram_unified_assets a
    where a.owner_profile_id = v_owner and a.external_id = v_event.provider_account_id
  ) then
    v_channel := 'instagram';
    v_source := 'Instagram Direct';
  else
    v_channel := 'facebook';
    v_source := 'Facebook Messenger';
  end if;

  v_content := coalesce(nullif(v_event.message_content,''), 'Messaggio ricevuto con allegato.');

  insert into public.nextway_leads (
    owner_profile_id, display_name, category, source_name, source_url, public_evidence,
    status, identity_check, qualification, score_fit, score_activity, score_presence,
    score_interest, score_approach, notes
  ) values (
    v_owner, trim(p_display_name), p_category, v_source, trim(p_profile_url),
    'Messaggio ricevuto tramite social; acquisizione manuale approvata dall’utente. Non costituisce evidenza pubblica.',
    'Da verificare', 'pending', 'Da approfondire', 0, 0, 0, 0, 0,
    'Creato manualmente dalla coda contatti social. Nessuna risposta automatica inviata.'
  ) returning id into v_lead_id;

  insert into public.nextway_setter_conversations (
    lead_id, owner_profile_id, channel, status, objective, last_message_at
  ) values (
    v_lead_id, v_owner, v_channel, 'open',
    'Nuovo contatto social · valutazione manuale',
    coalesce(v_event.occurred_at, v_event.received_at)
  ) returning id into v_conversation_id;

  insert into public.nextway_social_conversation_links (
    owner_profile_id, provider, provider_account_id, provider_conversation_id,
    conversation_id, linked_by, updated_at
  ) values (
    v_owner, v_event.provider, v_event.provider_account_id, v_event.provider_conversation_id,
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
    false, v_channel, v_event.provider, v_event.provider_account_id, v_event.provider_conversation_id,
    v_event.provider_message_id, v_event.provider_message_id,
    coalesce(v_event.occurred_at,v_event.received_at),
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

  return jsonb_build_object(
    'lead_id', v_lead_id,
    'conversation_id', v_conversation_id,
    'channel', v_channel
  );
end;
$$;

create or replace function public.nextway_add_manual_social_contact(
  p_channel text,
  p_display_name text,
  p_profile_url text,
  p_message text
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_owner uuid := auth.uid();
  v_provider text;
  v_channel text;
  v_account_id text;
  v_conversation_id text;
  v_message_id text := gen_random_uuid()::text;
  v_event_id uuid;
  v_linked_conversation uuid;
  v_content text := trim(coalesce(p_message,''));
begin
  if v_owner is null or not public.nextway_is_profile_active() then
    raise exception 'not_authorized' using errcode = '42501';
  end if;
  if coalesce(p_channel,'') not in ('facebook_personal','linkedin') then
    raise exception 'invalid_manual_social_channel' using errcode = '22023';
  end if;
  if coalesce(length(trim(p_display_name)),0) < 2 or length(trim(p_display_name)) > 120 then
    raise exception 'invalid_display_name' using errcode = '22023';
  end if;
  if p_profile_url is null
    or length(trim(p_profile_url)) > 2048
    or left(trim(p_profile_url),8) <> 'https://'
    or position(' ' in trim(p_profile_url)) > 0 then
    raise exception 'invalid_profile_url' using errcode = '22023';
  end if;
  if length(v_content) < 1 or length(v_content) > 10000 then
    raise exception 'invalid_message_content' using errcode = '22023';
  end if;

  v_provider := case p_channel
    when 'facebook_personal' then 'manual_facebook_personal'
    else 'manual_linkedin'
  end;
  v_channel := case p_channel when 'facebook_personal' then 'facebook' else 'linkedin' end;
  v_account_id := 'manual:' || p_channel;
  v_conversation_id := lower(trim(p_profile_url));

  insert into public.nextway_social_inbound_events (
    owner_profile_id, provider, provider_account_id, provider_conversation_id,
    provider_message_id, sender_external_id, sender_display_name, message_content,
    payload_type, attachment_metadata, occurred_at, processing_status
  ) values (
    v_owner, v_provider, v_account_id, v_conversation_id,
    v_message_id, trim(p_profile_url), trim(p_display_name), v_content,
    'text', '[]'::jsonb, now(), 'new_contact_pending'
  ) returning id into v_event_id;

  select c.id into v_linked_conversation
  from public.nextway_social_conversation_links l
  join public.nextway_setter_conversations c
    on c.id = l.conversation_id and c.owner_profile_id = l.owner_profile_id
  join public.nextway_leads lead
    on lead.id = c.lead_id and lead.owner_profile_id = c.owner_profile_id
  where l.owner_profile_id = v_owner
    and l.provider = v_provider
    and l.provider_account_id = v_account_id
    and l.provider_conversation_id = v_conversation_id
  limit 1;

  if v_linked_conversation is not null then
    insert into public.nextway_setter_messages (
      conversation_id, owner_profile_id, direction, content, message_type, ai_generated,
      setter_channel, provider, provider_account_id, provider_conversation_id,
      provider_message_id, provider_event_id, occurred_at, payload_type, attachment_metadata,
      ai_analysis, ai_draft_status
    ) values (
      v_linked_conversation, v_owner, 'incoming', v_content, 'text', false,
      v_channel, v_provider, v_account_id, v_conversation_id,
      v_message_id, v_message_id, now(), 'text', '[]'::jsonb,
      jsonb_build_object('source','manual_social_message_capture','human_review_required',true),
      'none'
    );

    update public.nextway_social_inbound_events
    set processing_status = 'processed',
        matched_conversation_id = v_linked_conversation,
        processed_at = now()
    where id = v_event_id and owner_profile_id = v_owner;

    return jsonb_build_object(
      'event_id',v_event_id,
      'status','processed',
      'conversation_id',v_linked_conversation,
      'channel',v_channel
    );
  end if;

  return jsonb_build_object(
    'event_id',v_event_id,
    'status','new_contact_pending',
    'channel',v_channel
  );
end;
$$;

revoke all on function public.nextway_add_manual_social_contact(text,text,text,text) from public, anon;
grant execute on function public.nextway_add_manual_social_contact(text,text,text,text) to authenticated;


create or replace function public.nextway_add_manual_social_contact(
  p_channel text,
  p_display_name text,
  p_profile_url text,
  p_message text
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_owner uuid := auth.uid();
  v_provider text;
  v_channel text;
  v_account_id text;
  v_conversation_id text;
  v_message_id text := gen_random_uuid()::text;
  v_event_id uuid;
  v_linked_conversation uuid;
  v_content text := trim(coalesce(p_message,''));
begin
  if v_owner is null or not public.nextway_is_profile_active() then
    raise exception 'not_authorized' using errcode = '42501';
  end if;
  if p_channel not in ('facebook_personal','linkedin') then
    raise exception 'invalid_manual_social_channel' using errcode = '22023';
  end if;
  if coalesce(length(trim(p_display_name)),0) < 2 or length(trim(p_display_name)) > 120 then
    raise exception 'invalid_display_name' using errcode = '22023';
  end if;
  if p_profile_url is null
    or length(trim(p_profile_url)) > 2048
    or left(trim(p_profile_url),8) <> 'https://'
    or position(' ' in trim(p_profile_url)) > 0 then
    raise exception 'invalid_profile_url' using errcode = '22023';
  end if;
  if length(v_content) < 1 or length(v_content) > 10000 then
    raise exception 'invalid_message_content' using errcode = '22023';
  end if;

  v_provider := case p_channel
    when 'facebook_personal' then 'manual_facebook_personal'
    else 'manual_linkedin'
  end;
  v_channel := case p_channel when 'facebook_personal' then 'facebook' else 'linkedin' end;
  v_account_id := 'manual:' || p_channel;
  v_conversation_id := lower(trim(p_profile_url));

  insert into public.nextway_social_inbound_events (
    owner_profile_id, provider, provider_account_id, provider_conversation_id,
    provider_message_id, sender_external_id, sender_display_name, message_content,
    payload_type, attachment_metadata, occurred_at, processing_status
  ) values (
    v_owner, v_provider, v_account_id, v_conversation_id,
    v_message_id, trim(p_profile_url), trim(p_display_name), v_content,
    'text', '[]'::jsonb, now(), 'new_contact_pending'
  ) returning id into v_event_id;

  select c.id into v_linked_conversation
  from public.nextway_social_conversation_links l
  join public.nextway_setter_conversations c
    on c.id = l.conversation_id and c.owner_profile_id = l.owner_profile_id
  join public.nextway_leads lead
    on lead.id = c.lead_id and lead.owner_profile_id = c.owner_profile_id
  where l.owner_profile_id = v_owner
    and l.provider = v_provider
    and l.provider_account_id = v_account_id
    and l.provider_conversation_id = v_conversation_id
  limit 1;

  if v_linked_conversation is not null then
    insert into public.nextway_setter_messages (
      conversation_id, owner_profile_id, direction, content, message_type, ai_generated,
      setter_channel, provider, provider_account_id, provider_conversation_id,
      provider_message_id, provider_event_id, occurred_at, payload_type, attachment_metadata,
      ai_analysis, ai_draft_status
    ) values (
      v_linked_conversation, v_owner, 'incoming', v_content, 'text', false,
      v_channel, v_provider, v_account_id, v_conversation_id,
      v_message_id, v_message_id, now(), 'text', '[]'::jsonb,
      jsonb_build_object('source','manual_social_message_capture','human_review_required',true),
      'none'
    );

    update public.nextway_social_inbound_events
    set processing_status = 'processed',
        matched_conversation_id = v_linked_conversation,
        processed_at = now()
    where id = v_event_id and owner_profile_id = v_owner;

    return jsonb_build_object(
      'event_id',v_event_id,
      'status','processed',
      'conversation_id',v_linked_conversation,
      'channel',v_channel
    );
  end if;

  return jsonb_build_object(
    'event_id',v_event_id,
    'status','new_contact_pending',
    'channel',v_channel
  );
end;
$$;

revoke all on function public.nextway_add_manual_social_contact(text,text,text,text) from public, anon;
grant execute on function public.nextway_add_manual_social_contact(text,text,text,text) to authenticated;


