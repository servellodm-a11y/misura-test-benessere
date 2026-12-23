-- Require active profiles for workspace configuration reads and conversion request writes.
CREATE OR REPLACE FUNCTION public.nextway_get_workspace_commercial_config(p_workspace_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'pg_catalog','public'
AS $function$
declare v_workspace public.nextway_workspaces%rowtype; v_allowed boolean:=false;
begin
 if auth.uid() is null or p_workspace_id is null then raise exception 'Autenticazione e workspace richiesti.' using errcode='42501'; end if;
 if not public.nextway_is_profile_active() then raise exception 'Profilo non attivo.' using errcode='42501'; end if;
 select * into v_workspace from public.nextway_workspaces where id=p_workspace_id and status='active';
 if not found then raise exception 'Workspace attivo non disponibile.' using errcode='42501'; end if;
 if public.nextway_is_platform_admin() then v_allowed:=true;
 else
  select exists(select 1 from public.nextway_workspace_memberships m
   where m.workspace_id=p_workspace_id and m.user_id=auth.uid() and m.membership_status='active'
    and m.workspace_role=any(array['workspace_owner','workspace_admin','workspace_manager','workspace_member']::text[]))
  into v_allowed;
 end if;
 if not v_allowed then raise exception 'Membership attiva con permesso di ricerca richiesta.' using errcode='42501'; end if;
 return jsonb_build_object('workspace_id',v_workspace.id,'workspace_key',v_workspace.workspace_key,
  'workspace_name',v_workspace.name,'partner_name',v_workspace.partner_name,'sector',v_workspace.sector,
  'website_url',v_workspace.website_url,'market_country',v_workspace.market_country,
  'language_code',v_workspace.language_code,'commercial_config',coalesce(v_workspace.settings->'commercial','{}'::jsonb));
end;
$function$;

CREATE OR REPLACE FUNCTION public.nextway_create_lead_conversion_request(
 p_lead_id uuid,p_conversion_type text,p_full_name text,p_email text,p_phone text DEFAULT NULL::text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog','public'
AS $function$
declare v_actor uuid:=auth.uid(); v_lead public.nextway_leads%rowtype; v_request_id uuid; v_is_admin boolean;
begin
 if v_actor is null then raise exception 'Autenticazione richiesta.'; end if;
 if not public.nextway_is_profile_active() then raise exception 'Profilo non attivo.' using errcode='42501'; end if;
 if p_conversion_type is null or p_conversion_type not in ('customer','partner') then raise exception 'Tipo di conversione non valido.'; end if;
 if p_full_name is null or char_length(btrim(p_full_name)) not between 2 and 160 then raise exception 'Nome non valido.'; end if;
 if p_email is null or char_length(btrim(p_email)) not between 5 and 254 or position('@' in p_email)<=1 then raise exception 'Email non valida.'; end if;
 if p_phone is not null and char_length(p_phone)>40 then raise exception 'Telefono non valido.'; end if;
 v_is_admin:=public.nextway_is_platform_admin();
 select l.* into v_lead from public.nextway_leads l where l.id=p_lead_id for update;
 if not found or v_lead.archived_at is not null or v_lead.status<>'In valutazione' then raise exception 'Lead non disponibile per la conversione.'; end if;
 if v_lead.workspace_id is null then
  if v_lead.owner_profile_id<>v_actor and not v_is_admin then raise exception 'Non autorizzato a proporre la conversione di questo Lead.'; end if;
 else
  if not v_is_admin and not public.nextway_has_workspace_access(v_lead.workspace_id,array['workspace_owner','workspace_admin','workspace_manager','workspace_member']::text[]) then
   raise exception 'Membership attiva non autorizzata per questo workspace.'; end if;
  if not exists(select 1 from public.nextway_workspaces w where w.id=v_lead.workspace_id and w.status='active') then raise exception 'Workspace non attivo.'; end if;
 end if;
 perform pg_advisory_xact_lock(hashtextextended(lower(btrim(p_email)),0));
 if exists(select 1 from public.nextway_lead_conversion_requests q where q.lead_id=v_lead.id and q.status in ('pending','ready_for_activation','provisioning')) then
  raise exception 'Esiste già una richiesta attiva per questo Lead.'; end if;
 if exists(select 1 from public.nextway_lead_conversion_requests q where lower(btrim(q.email))=lower(btrim(p_email)) and q.status in ('pending','ready_for_activation','provisioning')) then
  raise exception 'Esiste già una richiesta attiva per questo indirizzo email.'; end if;
 insert into public.nextway_lead_conversion_requests(lead_id,owner_profile_id,sponsor_profile_id,created_by,conversion_type,full_name,email,phone,workspace_id)
 values(v_lead.id,v_lead.owner_profile_id,v_lead.owner_profile_id,v_actor,p_conversion_type,btrim(p_full_name),lower(btrim(p_email)),
  nullif(btrim(coalesce(p_phone,'')),''),v_lead.workspace_id) returning id into v_request_id;
 return v_request_id;
end;
$function$;
