-- Require active profiles for admin cleanup and CRM analysis/review RPCs.
CREATE OR REPLACE FUNCTION public.nextway_prune_setter_generation_requests()
RETURNS TABLE(deleted_completed integer, deleted_abandoned_pending integer)
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog', 'public'
AS $function$
declare v_user_id uuid := auth.uid(); v_is_admin boolean := false; v_completed integer := 0; v_pending integer := 0;
begin
  if v_user_id is null then raise exception 'Autenticazione richiesta' using errcode = '28000'; end if;
  select exists (select 1 from public.profiles p where p.id=v_user_id and p.role::text='platform_admin' and p.active is true) into v_is_admin;
  if not v_is_admin then raise exception 'Operazione riservata a platform_admin attivo' using errcode='42501'; end if;
  delete from public.nextway_setter_generation_requests where status='completed' and updated_at < clock_timestamp()-interval '30 days';
  get diagnostics v_completed = row_count;
  delete from public.nextway_setter_generation_requests where status='pending' and lease_expires_at < clock_timestamp()-interval '24 hours';
  get diagnostics v_pending = row_count;
  return query select v_completed,v_pending;
end;
$function$;

CREATE OR REPLACE FUNCTION public.nextway_prune_workspace_setter_generation_requests()
RETURNS TABLE(deleted_completed integer, deleted_abandoned_generating integer)
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog', 'public'
AS $function$
declare v_actor uuid := auth.uid(); v_is_admin boolean := false; v_completed integer := 0; v_generating integer := 0;
begin
  if v_actor is null then raise exception 'Autenticazione richiesta' using errcode='28000'; end if;
  select exists (select 1 from public.profiles p where p.id=v_actor and p.role::text='platform_admin' and p.active is true) into v_is_admin;
  if not v_is_admin then raise exception 'Operazione riservata a platform_admin attivo' using errcode='42501'; end if;
  delete from public.nextway_setter_workspace_generation_requests where status='completed' and updated_at < clock_timestamp()-interval '30 days';
  get diagnostics v_completed = row_count;
  delete from public.nextway_setter_workspace_generation_requests where status='generating' and claimed_at < clock_timestamp()-interval '24 hours';
  get diagnostics v_generating = row_count;
  return query select v_completed,v_generating;
end;
$function$;

CREATE OR REPLACE FUNCTION public.nextway_save_ai_analysis(
 p_lead_id uuid, p_model text, p_analysis jsonb, p_score_fit smallint,
 p_score_activity smallint, p_score_presence smallint, p_score_interest smallint, p_score_approach smallint
)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog', 'public'
AS $function$
declare v_owner uuid; v_identity text; v_qualification text; v_total integer; v_analysis_id uuid; v_user uuid; v_is_admin boolean;
begin
 v_user:=auth.uid();
 if v_user is null then raise exception 'Accesso non autorizzato'; end if;
 if not exists(select 1 from public.profiles p where p.id=v_user and p.active is true) then
   raise exception 'Profilo non attivo' using errcode='42501';
 end if;
 if p_model is null or btrim(p_model)='' or p_analysis is null then raise exception 'Analisi incompleta'; end if;
 if p_score_fit not between 0 and 30 or p_score_activity not between 0 and 20
   or p_score_presence not between 0 and 15 or p_score_interest not between 0 and 20
   or p_score_approach not between 0 and 15 then raise exception 'Punteggi fuori dai limiti consentiti'; end if;
 v_total:=p_score_fit+p_score_activity+p_score_presence+p_score_interest+p_score_approach;
 select exists(select 1 from public.profiles p where p.id=v_user and p.role::text='platform_admin' and p.active is true) into v_is_admin;
 select owner_profile_id,identity_check,qualification into v_owner,v_identity,v_qualification from public.nextway_leads where id=p_lead_id for update;
 if not found then raise exception 'Prospect non trovato'; end if;
 if v_owner<>v_user and not v_is_admin then raise exception 'Permessi insufficienti'; end if;
 update public.nextway_leads set score_fit=p_score_fit,score_activity=p_score_activity,score_presence=p_score_presence,
  score_interest=p_score_interest,score_approach=p_score_approach,
  qualification=case when v_qualification='Escluso' then 'Escluso' when v_identity='confirmed' and v_total>=50 then 'Qualificato' else 'Da approfondire' end
 where id=p_lead_id;
 insert into public.nextway_ai_analyses(lead_id,owner_profile_id,model,score_total,analysis)
 values(p_lead_id,v_owner,btrim(p_model),v_total,p_analysis) returning id into v_analysis_id;
 return v_analysis_id;
end;
$function$;

CREATE OR REPLACE FUNCTION public.nextway_confirm_lead_manual_review(p_lead_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog', 'public'
AS $function$
declare v_lead public.nextway_leads%rowtype;
begin
 if auth.uid() is null then raise exception 'Autenticazione richiesta.' using errcode='28000'; end if;
 if not exists(select 1 from public.profiles p where p.id=auth.uid() and p.active is true) then
  raise exception 'Profilo non attivo.' using errcode='42501';
 end if;
 select * into v_lead from public.nextway_leads where id=p_lead_id for update;
 if not found then raise exception 'Lead non trovato o non accessibile.' using errcode='P0002'; end if;
 if v_lead.owner_profile_id is distinct from auth.uid() and not public.nextway_is_platform_admin() then
  raise exception 'Non autorizzato a revisionare questo Lead.' using errcode='42501';
 end if;
 if v_lead.archived_at is not null then raise exception 'Un Lead archiviato non può essere qualificato.' using errcode='22023'; end if;
 if v_lead.identity_check is distinct from 'confirmed'
  or (coalesce(v_lead.score_fit,0)+coalesce(v_lead.score_activity,0)+coalesce(v_lead.score_presence,0)+coalesce(v_lead.score_interest,0)+coalesce(v_lead.score_approach,0))<50 then
  raise exception 'Identità confermata e almeno 50 punti sono necessari.' using errcode='22023';
 end if;
 perform set_config('nextway.manual_review_rpc','on',true);
 update public.nextway_leads set qualification='Qualificato',manual_reviewed_at=clock_timestamp(),manual_reviewed_by=auth.uid()
 where id=p_lead_id returning * into v_lead;
 perform set_config('nextway.manual_review_rpc','off',true);
 return jsonb_build_object('lead_id',v_lead.id,'qualification',v_lead.qualification,'manual_reviewed_at',v_lead.manual_reviewed_at,
  'manual_reviewed_by',v_lead.manual_reviewed_by,'updated_at',v_lead.updated_at);
end;
$function$;
