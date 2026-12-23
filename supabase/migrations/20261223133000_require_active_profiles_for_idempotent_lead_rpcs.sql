-- Require active profiles before idempotent Lead creation and replay paths.
CREATE OR REPLACE FUNCTION public.nextway_create_lead_with_conversation_idempotent_v2(
 p_request_id uuid,p_request_hash text,p_workspace_id uuid,p_display_name text,p_category text,
 p_source_name text,p_source_url text,p_public_evidence text,
 p_objective text DEFAULT 'Valutare il prospect e preparare il primo contatto'::text,p_channel text DEFAULT 'manual'::text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog','public'
AS $function$
declare v_actor uuid:=auth.uid(); v_inserted boolean:=false; v_existing_hash text;
 v_existing_response jsonb; v_existing_workspace_id uuid; v_response jsonb;
begin
 if v_actor is null then raise exception 'Autenticazione richiesta' using errcode='28000'; end if;
 if not public.nextway_is_profile_active() then raise exception 'Profilo non attivo' using errcode='42501'; end if;
 if p_request_id is null or p_request_hash is null or p_request_hash !~ '^[a-f0-9]{64}$' then
  raise exception 'Chiave idempotenza non valida' using errcode='22023'; end if;
 insert into public.nextway_lead_creation_requests(owner_profile_id,request_id,request_hash,workspace_id)
 values(v_actor,p_request_id,p_request_hash,p_workspace_id)
 on conflict(owner_profile_id,request_id) do nothing returning true into v_inserted;
 if not coalesce(v_inserted,false) then
  select r.request_hash,r.response,r.workspace_id into v_existing_hash,v_existing_response,v_existing_workspace_id
  from public.nextway_lead_creation_requests r where r.owner_profile_id=v_actor and r.request_id=p_request_id for update;
  if not found then raise exception 'Richiesta concorrente non recuperabile; riprovare' using errcode='40001'; end if;
  if v_existing_hash is distinct from p_request_hash or v_existing_workspace_id is distinct from p_workspace_id then
   return jsonb_build_object('success',false,'error','La chiave di richiesta esiste già con dati differenti. Avvia una nuova richiesta.');
  end if;
  if v_existing_response is null then raise exception 'Richiesta in elaborazione; riprovare tra qualche secondo' using errcode='40001'; end if;
  return v_existing_response || jsonb_build_object('idempotent_replay',true);
 end if;
 v_response:=public.nextway_create_lead_with_conversation_v2(p_workspace_id,p_display_name,p_category,p_source_name,p_source_url,p_public_evidence,p_objective,p_channel);
 if v_response is null or coalesce((v_response->>'success')::boolean,false) is not true
  or nullif(v_response->>'lead_id','') is null or nullif(v_response->>'conversation_id','') is null then
  raise exception 'Creazione Lead non confermata: %',coalesce(v_response->>'error','risposta incompleta') using errcode='P0001';
 end if;
 update public.nextway_lead_creation_requests set response=v_response,completed_at=clock_timestamp()
 where owner_profile_id=v_actor and request_id=p_request_id;
 return v_response || jsonb_build_object('idempotent_replay',false);
end;
$function$;

CREATE OR REPLACE FUNCTION public.nextway_create_lead_with_conversation_commercial_v4(
 p_request_id uuid,p_request_hash text,p_workspace_id uuid,p_commercial_audience text,p_display_name text,
 p_category text,p_source_name text,p_source_url text,p_public_evidence text,
 p_objective text DEFAULT 'Valutare il prospect e preparare il primo contatto'::text,
 p_channel text DEFAULT 'manual'::text,p_identity_confirmed boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog','public'
AS $function$
declare v_response jsonb; v_lead_id uuid; v_updated integer; v_identity_check text; v_verified_at date;
 v_existing_hash text; v_existing_response jsonb; v_existing_audience text;
begin
 if auth.uid() is null then raise exception 'Autenticazione richiesta' using errcode='28000'; end if;
 if not public.nextway_is_profile_active() then raise exception 'Profilo non attivo' using errcode='42501'; end if;
 if p_identity_confirmed is distinct from true then raise exception 'La verifica personale dell’identità è obbligatoria prima della creazione del Lead.' using errcode='42501'; end if;
 if p_commercial_audience not in ('customer','partner') then raise exception 'Percorso commerciale Cliente o Partner obbligatorio.' using errcode='22023'; end if;
 select r.request_hash,r.response into v_existing_hash,v_existing_response
 from public.nextway_lead_creation_requests r where r.owner_profile_id=auth.uid() and r.request_id=p_request_id for update;
 if found then
  if v_existing_hash is distinct from p_request_hash then raise exception 'La chiave di richiesta esiste già con dati differenti. Avvia una nuova richiesta.' using errcode='22023'; end if;
  if v_existing_response is null then raise exception 'Richiesta in elaborazione; riprovare tra qualche secondo.' using errcode='40001'; end if;
  v_lead_id:=nullif(v_existing_response->>'lead_id','')::uuid;
  select l.identity_check,l.verified_at,l.commercial_audience into v_identity_check,v_verified_at,v_existing_audience
  from public.nextway_leads l where l.id=v_lead_id and l.owner_profile_id=auth.uid()
   and l.workspace_id is not distinct from p_workspace_id for update;
  if not found or v_identity_check is distinct from 'confirmed' or v_verified_at is null
   or v_existing_audience is distinct from p_commercial_audience then
   raise exception 'La richiesta esiste già ma i dati del Lead sono stati modificati. Apri la scheda CRM e verifica identità e percorso commerciale.' using errcode='42501';
  end if;
  return v_existing_response || jsonb_build_object('commercial_audience',p_commercial_audience,'idempotent_replay',true);
 end if;
 v_response:=public.nextway_create_lead_with_conversation_commercial_v3(
  p_request_id,p_request_hash,p_workspace_id,p_commercial_audience,p_display_name,p_category,
  p_source_name,p_source_url,p_public_evidence,p_objective,p_channel);
 if coalesce((v_response->>'success')::boolean,false) is not true then return v_response; end if;
 v_lead_id:=nullif(v_response->>'lead_id','')::uuid;
 if v_lead_id is null then raise exception 'Creazione Lead non confermata.' using errcode='P0001'; end if;
 if coalesce((v_response->>'idempotent_replay')::boolean,false) then
  select l.identity_check,l.verified_at,l.commercial_audience into v_identity_check,v_verified_at,v_existing_audience
  from public.nextway_leads l where l.id=v_lead_id and l.owner_profile_id=auth.uid()
   and l.workspace_id is not distinct from p_workspace_id for update;
  if not found or v_identity_check is distinct from 'confirmed' or v_verified_at is null
   or v_existing_audience is distinct from p_commercial_audience then
   raise exception 'La richiesta esiste già ma i dati del Lead sono cambiati. Apri la scheda CRM e verifica identità e percorso commerciale.' using errcode='42501';
  end if;
  return v_response;
 end if;
 update public.nextway_leads set identity_check='confirmed',verified_at=current_date,status='Verificato'
 where id=v_lead_id and owner_profile_id=auth.uid() and workspace_id is not distinct from p_workspace_id;
 get diagnostics v_updated=row_count;
 if v_updated<>1 then raise exception 'Impossibile registrare la verifica manuale del Lead.' using errcode='42501'; end if;
 return v_response || jsonb_build_object('identity_check','confirmed','verified_at',current_date);
end;
$function$;
