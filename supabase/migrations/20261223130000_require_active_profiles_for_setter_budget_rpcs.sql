-- Require an active profile at every direct Setter/budget RPC entry point,
-- including legacy conversations that do not pass through workspace membership checks.
CREATE OR REPLACE FUNCTION public.nextway_begin_setter_generation(p_conversation_id uuid,p_idempotency_key uuid)
RETURNS TABLE(claimed boolean,completed boolean,cached_response jsonb,retry_after_seconds integer)
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog','public'
AS $function$
declare v_actor uuid:=auth.uid(); v_conversation public.nextway_setter_conversations%rowtype;
 v_request public.nextway_setter_workspace_generation_requests%rowtype; v_now timestamptz:=clock_timestamp(); v_inserted boolean:=false;
begin
 if v_actor is null then raise exception 'Autenticazione richiesta' using errcode='28000'; end if;
 if not public.nextway_is_profile_active() then raise exception 'Profilo non attivo' using errcode='42501'; end if;
 if p_conversation_id is null or p_idempotency_key is null then raise exception 'Identificativi generazione mancanti' using errcode='22023'; end if;
 select c.* into v_conversation from public.nextway_setter_conversations c where c.id=p_conversation_id for update;
 if not found then raise exception 'Conversazione non trovata' using errcode='P0002'; end if;
 if v_conversation.workspace_id is null then
  if v_conversation.owner_profile_id is distinct from v_actor and not public.nextway_is_platform_admin() then
   raise exception 'Conversazione legacy non autorizzata' using errcode='42501'; end if;
 elsif not public.nextway_has_workspace_access(v_conversation.workspace_id,array['workspace_owner','workspace_admin','workspace_manager','workspace_member']::text[]) then
  raise exception 'Membership workspace attiva richiesta' using errcode='42501';
 end if;
 if v_conversation.status in ('closed','archived') then raise exception 'La conversazione è chiusa o archiviata' using errcode='55000'; end if;
 insert into public.nextway_setter_workspace_generation_requests(owner_profile_id,conversation_id,idempotency_key,status,claimed_at)
 values(v_actor,p_conversation_id,p_idempotency_key,'generating',v_now)
 on conflict(owner_profile_id,idempotency_key) do nothing returning true into v_inserted;
 select r.* into v_request from public.nextway_setter_workspace_generation_requests r
 where r.owner_profile_id=v_actor and r.idempotency_key=p_idempotency_key for update;
 if not found then raise exception 'Claim generazione non recuperabile' using errcode='40001'; end if;
 if v_request.conversation_id is distinct from p_conversation_id then raise exception 'Chiave idempotenza già associata a un’altra conversazione' using errcode='22023'; end if;
 if v_request.status='completed' then return query select false,true,v_request.cached_response,0; return; end if;
 if coalesce(v_inserted,false) then return query select true,false,null::jsonb,0; return; end if;
 if v_request.claimed_at>v_now-interval '2 minutes' then
  return query select false,false,null::jsonb,greatest(1,ceil(extract(epoch from(v_request.claimed_at+interval '2 minutes'-v_now)))::integer); return;
 end if;
 update public.nextway_setter_workspace_generation_requests set claimed_at=v_now,updated_at=v_now where id=v_request.id;
 return query select true,false,null::jsonb,0;
end;
$function$;

CREATE OR REPLACE FUNCTION public.nextway_complete_setter_generation(
 p_idempotency_key uuid,p_message text,p_strategy text,p_objective text,p_tone text,p_next_step text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog','public'
AS $function$
declare v_actor uuid:=auth.uid(); v_request public.nextway_setter_workspace_generation_requests%rowtype;
 v_conversation_id uuid; v_conversation public.nextway_setter_conversations%rowtype; v_message_id uuid; v_response jsonb;
begin
 if v_actor is null then raise exception 'Autenticazione richiesta' using errcode='28000'; end if;
 if not public.nextway_is_profile_active() then raise exception 'Profilo non attivo' using errcode='42501'; end if;
 if p_idempotency_key is null or nullif(btrim(p_message),'') is null or length(p_message)>10000
  or p_strategy is null or p_objective is null or p_tone is null or p_next_step is null then
  raise exception 'Dati bozza non validi' using errcode='22023'; end if;
 select r.conversation_id into v_conversation_id from public.nextway_setter_workspace_generation_requests r
 where r.owner_profile_id=v_actor and r.idempotency_key=p_idempotency_key;
 if not found then raise exception 'Richiesta generazione non trovata' using errcode='P0002'; end if;
 select c.* into v_conversation from public.nextway_setter_conversations c where c.id=v_conversation_id for update;
 if not found then raise exception 'Conversazione non autorizzata' using errcode='42501'; end if;
 if v_conversation.workspace_id is null then
  if v_conversation.owner_profile_id is distinct from v_actor and not public.nextway_is_platform_admin() then
   raise exception 'Conversazione legacy non autorizzata' using errcode='42501'; end if;
 elsif not public.nextway_has_workspace_access(v_conversation.workspace_id,array['workspace_owner','workspace_admin','workspace_manager','workspace_member']::text[]) then
  raise exception 'Membership workspace attiva richiesta' using errcode='42501';
 end if;
 select r.* into v_request from public.nextway_setter_workspace_generation_requests r
 where r.owner_profile_id=v_actor and r.idempotency_key=p_idempotency_key for update;
 if not found or v_request.conversation_id is distinct from v_conversation_id then raise exception 'Richiesta generazione non trovata' using errcode='P0002'; end if;
 if v_request.status='completed' then return v_request.cached_response; end if;
 if v_conversation.status in ('closed','archived') then raise exception 'La conversazione è chiusa o archiviata' using errcode='55000'; end if;
 if v_request.generated_output is null or v_request.generated_output->>'message' is distinct from p_message
  or v_request.generated_output->>'strategy' is distinct from p_strategy or v_request.generated_output->>'objective' is distinct from p_objective
  or v_request.generated_output->>'tone' is distinct from p_tone or v_request.generated_output->>'next_step' is distinct from p_next_step then
  raise exception 'La bozza non corrisponde all’output temporaneo registrato' using errcode='22023'; end if;
 insert into public.nextway_setter_messages(conversation_id,owner_profile_id,direction,content,message_type,ai_generated)
 values(v_conversation.id,v_conversation.owner_profile_id,'outgoing',btrim(p_message),'text',true) returning id into v_message_id;
 update public.nextway_setter_conversations set last_message_at=clock_timestamp() where id=v_conversation.id;
 v_response:=jsonb_build_object('success',true,'conversation_id',v_conversation.id,'message_id',v_message_id,
  'message',btrim(p_message),'strategy',p_strategy,'objective',p_objective,'tone',p_tone,'next_step',p_next_step,'status','draft');
 update public.nextway_setter_workspace_generation_requests set status='completed',cached_response=v_response,
  completed_at=clock_timestamp(),updated_at=clock_timestamp() where id=v_request.id;
 return v_response;
end;
$function$;

CREATE OR REPLACE FUNCTION public.nextway_store_setter_generation_output(p_idempotency_key uuid,p_generated_output jsonb)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog','public'
AS $function$
declare v_actor uuid:=auth.uid(); v_request public.nextway_setter_workspace_generation_requests%rowtype;
 v_conversation_id uuid; v_conversation public.nextway_setter_conversations%rowtype;
begin
 if v_actor is null then raise exception 'Autenticazione richiesta' using errcode='28000'; end if;
 if not public.nextway_is_profile_active() then raise exception 'Profilo non attivo' using errcode='42501'; end if;
 if p_idempotency_key is null or jsonb_typeof(p_generated_output) is distinct from 'object' then raise exception 'Output generato non valido' using errcode='22023'; end if;
 select r.conversation_id into v_conversation_id from public.nextway_setter_workspace_generation_requests r
 where r.owner_profile_id=v_actor and r.idempotency_key=p_idempotency_key;
 if not found then raise exception 'Claim generazione non trovato' using errcode='55000'; end if;
 select c.* into v_conversation from public.nextway_setter_conversations c where c.id=v_conversation_id for update;
 if not found then raise exception 'Conversazione non autorizzata' using errcode='42501'; end if;
 if v_conversation.workspace_id is null then
  if v_conversation.owner_profile_id is distinct from v_actor and not public.nextway_is_platform_admin() then raise exception 'Conversazione legacy non autorizzata' using errcode='42501'; end if;
 elsif not public.nextway_has_workspace_access(v_conversation.workspace_id,array['workspace_owner','workspace_admin','workspace_manager','workspace_member']::text[]) then
  raise exception 'Membership workspace attiva richiesta' using errcode='42501';
 end if;
 if v_conversation.status in ('closed','archived') then raise exception 'La conversazione è chiusa o archiviata' using errcode='55000'; end if;
 select r.* into v_request from public.nextway_setter_workspace_generation_requests r
 where r.owner_profile_id=v_actor and r.idempotency_key=p_idempotency_key for update;
 if not found or v_request.status<>'generating' or v_request.conversation_id is distinct from v_conversation_id then raise exception 'Claim generazione non valido o scaduto' using errcode='55000'; end if;
 if v_request.generated_output is not null then return v_request.generated_output=p_generated_output; end if;
 update public.nextway_setter_workspace_generation_requests set generated_output=p_generated_output,updated_at=clock_timestamp() where id=v_request.id;
 return true;
end;
$function$;

CREATE OR REPLACE FUNCTION public.nextway_reserve_ai_budget(p_attempt_id uuid,p_request_id uuid,p_workspace_id uuid,p_model text)
RETURNS TABLE(allowed boolean,monthly_budget_usd numeric,reserved_monthly_usd numeric,remaining_usd numeric,reservation_usd numeric)
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog','public'
AS $function$
declare v_actor uuid:=auth.uid(); v_config public.nextway_ai_budget_config%rowtype;
 v_conversation public.nextway_setter_conversations%rowtype;
 v_month_start timestamptz:=date_trunc('month',clock_timestamp() at time zone 'UTC') at time zone 'UTC';
 v_reserved numeric(12,4);
begin
 if v_actor is null then raise exception 'Autenticazione richiesta' using errcode='28000'; end if;
 if not public.nextway_is_profile_active() then raise exception 'Profilo non attivo' using errcode='42501'; end if;
 if p_attempt_id is null or p_request_id is null or p_model is null then raise exception 'Parametri budget non validi' using errcode='22023'; end if;
 select * into v_config from public.nextway_ai_budget_config where id=1 for update;
 if not found or not v_config.enabled then raise exception 'Generazione AI disabilitata dalla governance del budget' using errcode='55000'; end if;
 if p_model is distinct from v_config.model then raise exception 'Modello AI non autorizzato dalla configurazione del budget' using errcode='22023'; end if;
 select c.* into v_conversation from public.nextway_setter_workspace_generation_requests r
 join public.nextway_setter_conversations c on c.id=r.conversation_id
 where r.owner_profile_id=v_actor and r.idempotency_key=p_request_id and r.status='generating' for update of r;
 if not found then raise exception 'Claim Setter attivo non trovato per la prenotazione budget' using errcode='42501'; end if;
 if v_conversation.workspace_id is distinct from p_workspace_id then raise exception 'Workspace della prenotazione non coerente con la conversazione' using errcode='42501'; end if;
 if v_conversation.status in ('closed','archived') then raise exception 'La conversazione è chiusa o archiviata' using errcode='55000'; end if;
 if v_conversation.workspace_id is null then
  if v_conversation.owner_profile_id is distinct from v_actor and not public.nextway_is_platform_admin() then raise exception 'Conversazione legacy non autorizzata' using errcode='42501'; end if;
 elsif not public.nextway_has_workspace_access(v_conversation.workspace_id,array['workspace_owner','workspace_admin','workspace_manager','workspace_member']::text[]) then
  raise exception 'Membership workspace attiva richiesta' using errcode='42501';
 end if;
 select coalesce(sum(e.reservation_usd),0) into v_reserved from public.nextway_ai_usage_events e where e.created_at>=v_month_start;
 if exists(select 1 from public.nextway_ai_usage_events e where e.request_id=p_request_id) then
  return query select false,v_config.monthly_budget_usd,v_reserved,greatest(v_config.monthly_budget_usd-v_reserved,0),v_config.reservation_usd; return;
 end if;
 if v_reserved+v_config.reservation_usd>v_config.monthly_budget_usd then
  return query select false,v_config.monthly_budget_usd,v_reserved,greatest(v_config.monthly_budget_usd-v_reserved,0),v_config.reservation_usd; return;
 end if;
 insert into public.nextway_ai_usage_events(attempt_id,request_id,owner_profile_id,workspace_id,model,reservation_usd,
  input_price_per_million_usd,cached_input_price_per_million_usd,output_price_per_million_usd)
 values(p_attempt_id,p_request_id,v_actor,p_workspace_id,v_config.model,v_config.reservation_usd,
  v_config.input_price_per_million_usd,v_config.cached_input_price_per_million_usd,v_config.output_price_per_million_usd);
 v_reserved:=v_reserved+v_config.reservation_usd;
 return query select true,v_config.monthly_budget_usd,v_reserved,greatest(v_config.monthly_budget_usd-v_reserved,0),v_config.reservation_usd;
end;
$function$;
