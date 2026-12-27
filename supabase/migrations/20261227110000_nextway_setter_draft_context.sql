-- Persist the context that produced each AI Setter draft.
alter table public.nextway_setter_messages
  add column if not exists setter_audience text,
  add column if not exists setter_approach text,
  add column if not exists setter_channel text;

alter table public.nextway_setter_messages
  drop constraint if exists nextway_setter_messages_setter_audience_check,
  add constraint nextway_setter_messages_setter_audience_check
    check (setter_audience is null or setter_audience in ('customer','professional','partner')),
  drop constraint if exists nextway_setter_messages_setter_approach_check,
  add constraint nextway_setter_messages_setter_approach_check
    check (setter_approach is null or setter_approach in ('first_contact','compare','client_value','collaboration','curiosity')),
  drop constraint if exists nextway_setter_messages_setter_channel_check,
  add constraint nextway_setter_messages_setter_channel_check
    check (setter_channel is null or setter_channel in ('whatsapp','facebook','linkedin','instagram','email','sms','phone'));

drop function if exists public.nextway_complete_setter_generation(uuid,text,text,text,text,text);

create function public.nextway_complete_setter_generation(
  p_idempotency_key uuid,
  p_message text,
  p_strategy text,
  p_objective text,
  p_tone text,
  p_next_step text,
  p_audience text,
  p_approach text,
  p_channel text
) returns jsonb
language plpgsql
security definer
set search_path to 'pg_catalog','public'
as $function$
declare
  v_actor uuid:=auth.uid();
  v_request public.nextway_setter_workspace_generation_requests%rowtype;
  v_conversation_id uuid;
  v_conversation public.nextway_setter_conversations%rowtype;
  v_message_id uuid;
  v_response jsonb;
begin
  if v_actor is null then raise exception 'Autenticazione richiesta' using errcode='28000'; end if;
  if not public.nextway_is_profile_active() then raise exception 'Profilo non attivo' using errcode='42501'; end if;
  if p_idempotency_key is null or nullif(btrim(p_message),'') is null or length(p_message)>10000
    or p_strategy is null or p_objective is null or p_tone is null or p_next_step is null
    or p_audience not in ('customer','professional','partner')
    or p_approach not in ('first_contact','compare','client_value','collaboration','curiosity')
    or p_channel not in ('whatsapp','facebook','linkedin','instagram','email','sms','phone') then
    raise exception 'Dati bozza non validi' using errcode='22023';
  end if;
  select r.conversation_id into v_conversation_id
    from public.nextway_setter_workspace_generation_requests r
    where r.owner_profile_id=v_actor and r.idempotency_key=p_idempotency_key;
  if not found then raise exception 'Richiesta generazione non trovata' using errcode='P0002'; end if;
  select c.* into v_conversation from public.nextway_setter_conversations c
    where c.id=v_conversation_id for update;
  if not found then raise exception 'Conversazione non autorizzata' using errcode='42501'; end if;
  if v_conversation.workspace_id is null then
    if v_conversation.owner_profile_id is distinct from v_actor and not public.nextway_is_platform_admin() then
      raise exception 'Conversazione legacy non autorizzata' using errcode='42501';
    end if;
  elsif not public.nextway_has_workspace_access(v_conversation.workspace_id,array['workspace_owner','workspace_admin','workspace_manager','workspace_member']::text[]) then
    raise exception 'Membership workspace attiva richiesta' using errcode='42501';
  end if;
  select r.* into v_request from public.nextway_setter_workspace_generation_requests r
    where r.owner_profile_id=v_actor and r.idempotency_key=p_idempotency_key for update;
  if not found or v_request.conversation_id is distinct from v_conversation_id then
    raise exception 'Richiesta generazione non trovata' using errcode='P0002';
  end if;
  if v_request.status='completed' then return v_request.cached_response; end if;
  if v_conversation.status in ('closed','archived') then
    raise exception 'La conversazione è chiusa o archiviata' using errcode='55000';
  end if;
  if v_request.generated_output is null
    or v_request.generated_output->>'message' is distinct from p_message
    or v_request.generated_output->>'strategy' is distinct from p_strategy
    or v_request.generated_output->>'objective' is distinct from p_objective
    or v_request.generated_output->>'tone' is distinct from p_tone
    or v_request.generated_output->>'next_step' is distinct from p_next_step then
    raise exception 'La bozza non corrisponde all’output temporaneo registrato' using errcode='22023';
  end if;
  insert into public.nextway_setter_messages(
    conversation_id,owner_profile_id,direction,content,message_type,ai_generated,
    setter_audience,setter_approach,setter_channel
  ) values (
    v_conversation.id,v_conversation.owner_profile_id,'outgoing',btrim(p_message),'text',true,
    p_audience,p_approach,p_channel
  ) returning id into v_message_id;
  update public.nextway_setter_conversations set last_message_at=clock_timestamp() where id=v_conversation.id;
  v_response:=jsonb_build_object(
    'success',true,'conversation_id',v_conversation.id,'message_id',v_message_id,
    'message',btrim(p_message),'strategy',p_strategy,'objective',p_objective,'tone',p_tone,
    'next_step',p_next_step,'status','draft','audience',p_audience,'approach',p_approach,'channel',p_channel
  );
  update public.nextway_setter_workspace_generation_requests
    set status='completed',cached_response=v_response,completed_at=clock_timestamp(),updated_at=clock_timestamp()
    where id=v_request.id;
  return v_response;
end;
$function$;

revoke all on function public.nextway_complete_setter_generation(uuid,text,text,text,text,text,text,text,text) from public, anon;
grant execute on function public.nextway_complete_setter_generation(uuid,text,text,text,text,text,text,text,text) to authenticated;
