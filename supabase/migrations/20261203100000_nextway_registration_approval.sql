-- NEXTWAY self-registration approval gate.
-- New Auth users remain inactive until a platform administrator approves them.
-- Candidate migration only: do not apply to Supabase without separate authorization.

begin;

do $preflight$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='profiles' and column_name='active'
  ) then
    raise exception 'profiles.active is required for registration approval.';
  end if;
  if to_regprocedure('public.nextway_is_platform_admin()') is null
     or to_regprocedure('public.nextway_has_workspace_access(uuid,text[])') is null
     or to_regprocedure('public.nextway_list_accessible_workspaces()') is null then
    raise exception 'NEXTWAY authorization helper functions are missing.';
  end if;
end;
$preflight$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  insert into public.profiles (id, email, active)
  values (new.id, new.email, false)
  on conflict (id) do nothing;

  return new;
end;
$function$;

create or replace function public.nextway_is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = 'pg_catalog', 'public'
as $function$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.role::text = 'platform_admin'
      and p.active is true
  );
$function$;

create or replace function public.nextway_has_workspace_access(
  p_workspace_id uuid,
  p_allowed_roles text[] default array[
    'workspace_owner','workspace_admin','workspace_manager','workspace_member','workspace_viewer'
  ]::text[]
)
returns boolean
language sql
stable
security definer
set search_path = 'pg_catalog', 'public'
as $function$
  select
    auth.uid() is not null
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.active is true
    )
    and (
      public.nextway_is_platform_admin()
      or (
        p_workspace_id is not null
        and exists (
          select 1
          from public.nextway_workspace_memberships m
          join public.nextway_workspaces w on w.id = m.workspace_id
          where m.workspace_id = p_workspace_id
            and m.user_id = auth.uid()
            and m.membership_status = 'active'
            and w.status = 'active'
            and m.workspace_role = any(coalesce(p_allowed_roles, array[]::text[]))
        )
      )
    );
$function$;

create or replace function public.nextway_list_accessible_workspaces()
returns table(workspace_id uuid, workspace_name text, workspace_role text)
language sql
stable
security definer
set search_path = 'pg_catalog', 'public'
as $function$
  select w.id as workspace_id, w.name as workspace_name, 'platform_admin'::text as workspace_role
  from public.nextway_workspaces w
  where auth.uid() is not null
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.active is true
    )
    and w.status = 'active'
    and public.nextway_is_platform_admin()

  union all

  select w.id as workspace_id, w.name as workspace_name, m.workspace_role as workspace_role
  from public.nextway_workspaces w
  join public.nextway_workspace_memberships m on m.workspace_id = w.id
  where auth.uid() is not null
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.active is true
    )
    and not public.nextway_is_platform_admin()
    and w.status = 'active'
    and m.user_id = auth.uid()
    and m.membership_status = 'active'
    and m.workspace_role = any(array[
      'workspace_owner','workspace_admin','workspace_manager','workspace_member'
    ]::text[])
  order by 2, 1;
$function$;

comment on function public.handle_new_user() is
  'Creates every self-registered NEXTWAY profile inactive; a platform administrator must approve it after email confirmation.';
comment on column public.profiles.active is
  'Account activation gate. Self-registration sets false; only an authorized platform administrator may activate after email confirmation.';


create or replace function public.nextway_is_profile_active()
returns boolean
language sql
stable
security definer
set search_path = 'pg_catalog', 'public'
as $function$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.active is true
  );
$function$;
revoke all on function public.nextway_is_profile_active() from public, anon;
grant execute on function public.nextway_is_profile_active() to authenticated;

-- Defense in depth: SECURITY DEFINER RPCs still execute row triggers with the
-- caller's JWT role. This blocks writes from inactive authenticated accounts,
-- including calls that bypass the browser and Edge Function.
create or replace function public.nextway_guard_inactive_profile_write()
returns trigger
language plpgsql
security definer
set search_path = 'pg_catalog', 'public'
as $function$
begin
  if auth.role() = 'authenticated'
     and not public.nextway_is_profile_active() then
    raise exception 'Account in attesa di approvazione o disattivato.'
      using errcode = '42501';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$function$;
revoke all on function public.nextway_guard_inactive_profile_write() from public, anon, authenticated;

do $guard_triggers$
declare
  v_table text;
begin
  foreach v_table in array array[
    'nextway_leads',
    'nextway_setter_conversations',
    'nextway_setter_messages',
    'nextway_lead_creation_requests',
    'nextway_lead_conversion_requests',
    'nextway_setter_workspace_generation_requests',
    'nextway_ai_analyses',
    'nextway_ai_usage_events',
    'nextway_lead_activities',
    'nextway_lead_audit_logs',
    'nextway_setter_appointments',
    'nextway_setter_followups',
    'nextway_workspace_memberships',
    'clients',
    'partner_details'
  ] loop
    if to_regclass('public.' || v_table) is not null then
      execute format('drop trigger if exists nextway_active_profile_write_guard on public.%I', v_table);
      execute format(
        'create trigger nextway_active_profile_write_guard before insert or update or delete on public.%I for each row execute function public.nextway_guard_inactive_profile_write()',
        v_table
      );
    end if;
  end loop;
end;
$guard_triggers$;

-- Owner-based policies must also require an active profile. Workspace-scoped
-- access is independently guarded by nextway_has_workspace_access().
drop policy if exists nextway_leads_insert_owner_or_admin on public.nextway_leads;
create policy nextway_leads_insert_owner_or_admin on public.nextway_leads
  for insert to authenticated
  with check (public.nextway_is_profile_active() and
    (owner_profile_id = auth.uid() or public.nextway_is_platform_admin()));

drop policy if exists nextway_leads_select_owner_or_admin on public.nextway_leads;
create policy nextway_leads_select_owner_or_admin on public.nextway_leads
  for select to authenticated
  using (public.nextway_is_profile_active() and
    (owner_profile_id = auth.uid() or public.nextway_is_platform_admin()));

drop policy if exists nextway_leads_update_owner_or_admin on public.nextway_leads;
create policy nextway_leads_update_owner_or_admin on public.nextway_leads
  for update to authenticated
  using (public.nextway_is_profile_active() and
    (owner_profile_id = auth.uid() or public.nextway_is_platform_admin()))
  with check (public.nextway_is_profile_active() and
    (owner_profile_id = auth.uid() or public.nextway_is_platform_admin()));

drop policy if exists nextway_leads_delete_owner_or_admin on public.nextway_leads;
create policy nextway_leads_delete_owner_or_admin on public.nextway_leads
  for delete to authenticated
  using (public.nextway_is_profile_active() and
    (owner_profile_id = auth.uid() or public.nextway_is_platform_admin()));

drop policy if exists nextway_leads_workspace_scope on public.nextway_leads;
create policy nextway_leads_workspace_scope on public.nextway_leads
  for all to authenticated
  using (public.nextway_is_profile_active() and
    (workspace_id is null or public.nextway_has_workspace_access(workspace_id)))
  with check (public.nextway_is_profile_active() and
    (workspace_id is null or public.nextway_has_workspace_access(workspace_id)));

drop policy if exists nextway_leads_workspace_select on public.nextway_leads;
create policy nextway_leads_workspace_select on public.nextway_leads
  for select to authenticated
  using (public.nextway_is_profile_active() and workspace_id is not null
    and public.nextway_has_workspace_access(workspace_id));

drop policy if exists nextway_setter_access on public.nextway_setter_conversations;
create policy nextway_setter_access on public.nextway_setter_conversations
  for all to authenticated
  using (public.nextway_is_profile_active() and
    (owner_profile_id = auth.uid() or public.nextway_is_platform_admin()))
  with check (public.nextway_is_profile_active() and
    (owner_profile_id = auth.uid() or public.nextway_is_platform_admin()));

drop policy if exists nextway_setter_conversations_workspace_delete on public.nextway_setter_conversations;
create policy nextway_setter_conversations_workspace_delete on public.nextway_setter_conversations
  for delete to authenticated
  using (public.nextway_is_profile_active() and
    (workspace_id is null or public.nextway_has_workspace_access(
      workspace_id, array['workspace_owner','workspace_admin','workspace_manager','workspace_member']::text[]
    )));

drop policy if exists nextway_setter_conversations_workspace_manage on public.nextway_setter_conversations;
create policy nextway_setter_conversations_workspace_manage on public.nextway_setter_conversations
  for all to authenticated
  using (public.nextway_is_profile_active() and workspace_id is not null and
    public.nextway_has_workspace_access(
      workspace_id, array['workspace_owner','workspace_admin','workspace_manager','workspace_member']::text[]
    ))
  with check (public.nextway_is_profile_active() and workspace_id is not null and
    public.nextway_has_workspace_access(
      workspace_id, array['workspace_owner','workspace_admin','workspace_manager','workspace_member']::text[]
    ));

drop policy if exists nextway_setter_conversations_workspace_scope on public.nextway_setter_conversations;
create policy nextway_setter_conversations_workspace_scope on public.nextway_setter_conversations
  for all to authenticated
  using (public.nextway_is_profile_active() and
    (workspace_id is null or public.nextway_has_workspace_access(
      workspace_id, array['workspace_owner','workspace_admin','workspace_manager','workspace_member','workspace_viewer']::text[]
    )))
  with check (public.nextway_is_profile_active() and
    (workspace_id is null or public.nextway_has_workspace_access(
      workspace_id, array['workspace_owner','workspace_admin','workspace_manager','workspace_member']::text[]
    )));

drop policy if exists nextway_setter_conversations_workspace_select on public.nextway_setter_conversations;
create policy nextway_setter_conversations_workspace_select on public.nextway_setter_conversations
  for select to authenticated
  using (public.nextway_is_profile_active() and workspace_id is not null and
    public.nextway_has_workspace_access(
      workspace_id, array['workspace_owner','workspace_admin','workspace_manager','workspace_member','workspace_viewer']::text[]
    ));

drop policy if exists nextway_setter_access on public.nextway_setter_messages;
create policy nextway_setter_access on public.nextway_setter_messages
  for all to authenticated
  using (public.nextway_is_profile_active() and
    (owner_profile_id = auth.uid() or public.nextway_is_platform_admin()))
  with check (public.nextway_is_profile_active() and
    (owner_profile_id = auth.uid() or public.nextway_is_platform_admin()));

drop policy if exists nextway_setter_messages_workspace_delete on public.nextway_setter_messages;
create policy nextway_setter_messages_workspace_delete on public.nextway_setter_messages
  for delete to authenticated
  using (public.nextway_is_profile_active() and exists (
    select 1 from public.nextway_setter_conversations c
    where c.id = nextway_setter_messages.conversation_id
      and (c.workspace_id is null or public.nextway_has_workspace_access(
        c.workspace_id, array['workspace_owner','workspace_admin','workspace_manager','workspace_member']::text[]
      ))
  ));

drop policy if exists nextway_setter_messages_workspace_scope on public.nextway_setter_messages;
create policy nextway_setter_messages_workspace_scope on public.nextway_setter_messages
  for all to authenticated
  using (public.nextway_is_profile_active() and exists (
    select 1 from public.nextway_setter_conversations c
    where c.id = nextway_setter_messages.conversation_id
      and (c.workspace_id is null or public.nextway_has_workspace_access(
        c.workspace_id, array['workspace_owner','workspace_admin','workspace_manager','workspace_member','workspace_viewer']::text[]
      ))
  ))
  with check (public.nextway_is_profile_active() and exists (
    select 1 from public.nextway_setter_conversations c
    where c.id = nextway_setter_messages.conversation_id
      and (c.workspace_id is null or public.nextway_has_workspace_access(
        c.workspace_id, array['workspace_owner','workspace_admin','workspace_manager','workspace_member']::text[]
      ))
  ));

drop policy if exists nextway_setter_messages_workspace_select on public.nextway_setter_messages;
create policy nextway_setter_messages_workspace_select on public.nextway_setter_messages
  for select to authenticated
  using (public.nextway_is_profile_active() and exists (
    select 1 from public.nextway_setter_conversations c
    where c.id = nextway_setter_messages.conversation_id
      and c.workspace_id is not null
      and public.nextway_has_workspace_access(
        c.workspace_id, array['workspace_owner','workspace_admin','workspace_manager','workspace_member','workspace_viewer']::text[]
      )
  ));

drop policy if exists clients_delete_owner_or_admin on public.clients;
create policy clients_delete_owner_or_admin on public.clients
  for delete to authenticated
  using (public.nextway_is_profile_active() and
    (partner_profile_id = auth.uid() or public.nextway_is_platform_admin()));

drop policy if exists clients_insert_owner_or_admin on public.clients;
create policy clients_insert_owner_or_admin on public.clients
  for insert to authenticated
  with check (public.nextway_is_profile_active() and
    (partner_profile_id = auth.uid() or public.nextway_is_platform_admin()));

drop policy if exists clients_select_owner_or_admin on public.clients;
create policy clients_select_owner_or_admin on public.clients
  for select to authenticated
  using (public.nextway_is_profile_active() and
    (partner_profile_id = auth.uid() or public.nextway_is_platform_admin()));

drop policy if exists clients_update_owner_or_admin on public.clients;
create policy clients_update_owner_or_admin on public.clients
  for update to authenticated
  using (public.nextway_is_profile_active() and
    (partner_profile_id = auth.uid() or public.nextway_is_platform_admin()))
  with check (public.nextway_is_profile_active() and
    (partner_profile_id = auth.uid() or public.nextway_is_platform_admin()));

drop policy if exists nextway_conversion_insert_owner_or_admin on public.nextway_lead_conversion_requests;
create policy nextway_conversion_insert_owner_or_admin on public.nextway_lead_conversion_requests
  for insert to authenticated
  with check (public.nextway_is_profile_active() and
    created_by = auth.uid() and sponsor_profile_id = owner_profile_id and exists (
      select 1 from public.nextway_leads l
      where l.id = nextway_lead_conversion_requests.lead_id
        and l.owner_profile_id = nextway_lead_conversion_requests.owner_profile_id
        and l.archived_at is null and l.status = 'In valutazione'
        and (l.owner_profile_id = auth.uid() or public.nextway_is_platform_admin())
    ));

drop policy if exists nextway_conversion_select_owner_or_admin on public.nextway_lead_conversion_requests;
create policy nextway_conversion_select_owner_or_admin on public.nextway_lead_conversion_requests
  for select to authenticated
  using (public.nextway_is_profile_active() and
    (owner_profile_id = auth.uid() or public.nextway_is_platform_admin()));

drop policy if exists nextway_conversion_update_admin on public.nextway_lead_conversion_requests;
create policy nextway_conversion_update_admin on public.nextway_lead_conversion_requests
  for update to authenticated
  using (public.nextway_is_profile_active() and status = 'pending' and public.nextway_is_platform_admin())
  with check (public.nextway_is_profile_active() and public.nextway_is_platform_admin()
    and reviewed_by = auth.uid()
    and status = any(array['ready_for_activation','rejected']::text[])
    and reviewed_at is not null);

drop policy if exists nextway_conversion_workspace_scope on public.nextway_lead_conversion_requests;
create policy nextway_conversion_workspace_scope on public.nextway_lead_conversion_requests
  for all to authenticated
  using (public.nextway_is_profile_active() and exists (
    select 1 from public.nextway_leads l
    where l.id = nextway_lead_conversion_requests.lead_id
      and (l.workspace_id is null or public.nextway_has_workspace_access(l.workspace_id))
  ))
  with check (public.nextway_is_profile_active() and exists (
    select 1 from public.nextway_leads l
    where l.id = nextway_lead_conversion_requests.lead_id
      and (l.workspace_id is null or public.nextway_has_workspace_access(l.workspace_id))
  ));

drop policy if exists nextway_conversion_workspace_select on public.nextway_lead_conversion_requests;
create policy nextway_conversion_workspace_select on public.nextway_lead_conversion_requests
  for select to authenticated
  using (public.nextway_is_profile_active() and exists (
    select 1 from public.nextway_leads l
    where l.id = nextway_lead_conversion_requests.lead_id
      and l.workspace_id is not null
      and public.nextway_has_workspace_access(l.workspace_id)
  ));

drop policy if exists partner_details_admin_all on public.partner_details;
create policy partner_details_admin_all on public.partner_details
  for all to authenticated
  using (public.nextway_is_profile_active() and public.nextway_is_platform_admin())
  with check (public.nextway_is_profile_active() and public.nextway_is_platform_admin());

drop policy if exists partner_details_select_self_or_admin on public.partner_details;
create policy partner_details_select_self_or_admin on public.partner_details
  for select to authenticated
  using (public.nextway_is_profile_active() and
    (profile_id = auth.uid() or public.nextway_is_platform_admin()));

drop policy if exists nextway_ai_analyses_read_owner_or_admin on public.nextway_ai_analyses;
create policy nextway_ai_analyses_read_owner_or_admin on public.nextway_ai_analyses
  for select to authenticated
  using (public.nextway_is_profile_active() and
    (owner_profile_id = auth.uid() or public.nextway_is_platform_admin()));


drop policy if exists nextway_lead_creation_requests_insert_owner on public.nextway_lead_creation_requests;
create policy nextway_lead_creation_requests_insert_owner on public.nextway_lead_creation_requests
  for insert to authenticated
  with check (public.nextway_is_profile_active() and owner_profile_id = auth.uid());

drop policy if exists nextway_lead_creation_requests_select_owner on public.nextway_lead_creation_requests;
create policy nextway_lead_creation_requests_select_owner on public.nextway_lead_creation_requests
  for select to authenticated
  using (public.nextway_is_profile_active() and owner_profile_id = auth.uid());

drop policy if exists nextway_lead_creation_requests_update_owner on public.nextway_lead_creation_requests;
create policy nextway_lead_creation_requests_update_owner on public.nextway_lead_creation_requests
  for update to authenticated
  using (public.nextway_is_profile_active() and owner_profile_id = auth.uid())
  with check (public.nextway_is_profile_active() and owner_profile_id = auth.uid());

drop policy if exists nextway_knowledge_documents_approved_read on public.nextway_knowledge_documents;
create policy nextway_knowledge_documents_approved_read on public.nextway_knowledge_documents
  for select to authenticated
  using (public.nextway_is_profile_active()
    and approval_status = 'approved'
    and (valid_from is null or valid_from <= current_date)
    and (valid_until is null or valid_until >= current_date));

-- A separately verified Partner conversion is a trusted, admin-authorized account path.
-- Keep it operational when the Auth trigger defaults self-registration to inactive.
CREATE OR REPLACE FUNCTION public.nextway_finalize_conversion_activation(p_request_id uuid, p_claim_token uuid, p_auth_user_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'auth'
AS $function$
declare
  r public.nextway_lead_conversion_requests%rowtype;
  l public.nextway_leads%rowtype;
  v_profile public.profiles%rowtype;
  v_partner public.partner_details%rowtype;
  v_first text;
  v_last text;
  v_client_id uuid;
  v_lead_id uuid;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Operazione riservata al servizio di provisioning.';
  end if;

  select * into r
  from public.nextway_lead_conversion_requests
  where id = p_request_id
  for update;

  if not found then
    raise exception 'Richiesta conversione non trovata.';
  end if;

  if r.status = 'activated' then
    select c.id into v_client_id
    from public.clients c
    where c.nextway_conversion_request_id = r.id;
    return jsonb_build_object(
      'success', true,
      'already_activated', true,
      'request_id', r.id,
      'conversion_type', r.conversion_type,
      'activation_user_id', r.activation_user_id,
      'client_id', v_client_id,
      'workspace_id', r.workspace_id
    );
  end if;

  if r.status <> 'provisioning'
    or r.activation_claim_token is distinct from p_claim_token then
    raise exception 'Claim provisioning non valido o scaduto.';
  end if;

  select * into l
  from public.nextway_leads
  where id = r.lead_id
  for update;

  if not found
    or l.owner_profile_id is distinct from r.owner_profile_id
    or l.status <> 'In valutazione'
    or l.archived_at is not null then
    raise exception 'Il Lead non è più disponibile per la conversione.';
  end if;

  if l.workspace_id is distinct from r.workspace_id then
    raise exception 'Il workspace del Lead è cambiato dopo la richiesta: conversione bloccata per revisione.';
  end if;

  if r.workspace_id is not null and not exists (
    select 1 from public.nextway_workspaces w
    where w.id = r.workspace_id and w.status = 'active'
  ) then
    raise exception 'Il workspace della richiesta non è attivo.';
  end if;

  update public.nextway_leads
  set status = case
    when r.conversion_type = 'partner' then 'Convertito partner'
    else 'Convertito cliente'
  end
  where id = r.lead_id
    and owner_profile_id = r.owner_profile_id
    and status = 'In valutazione'
    and archived_at is null
    and workspace_id is not distinct from r.workspace_id
  returning id into v_lead_id;

  if v_lead_id is null then
    raise exception 'Impossibile aggiornare il Lead: conversione annullata.';
  end if;

  v_first := split_part(btrim(r.full_name), ' ', 1);
  v_last := nullif(btrim(substr(btrim(r.full_name), length(v_first) + 1)), '');

  if r.conversion_type = 'partner' then
    if p_auth_user_id is null or not exists (
      select 1
      from auth.users u
      where u.id = p_auth_user_id
        and lower(u.email) = lower(r.email)
        and u.raw_user_meta_data ->> 'nextway_conversion_request_id' = r.id::text
    ) then
      raise exception 'Account Auth invitato non trovato o non associato a questa richiesta.';
    end if;

    -- Il trigger Auth può aver già creato il profilo. Lo si completa solo se
    -- è già un profilo partner compatibile; ruoli/sponsor/dati non vengono sovrascritti.
    select * into v_profile
    from public.profiles
    where id = p_auth_user_id
    for update;

    if found then
      if v_profile.role is null or v_profile.role::text <> 'partner'
        or (v_profile.email is not null and lower(v_profile.email) <> lower(r.email))
        or (nullif(btrim(v_profile.full_name), '') is not null and v_profile.full_name <> r.full_name)
        or (v_profile.sponsor_id is not null and v_profile.sponsor_id <> r.sponsor_profile_id) then
        raise exception 'Esiste già un profilo incompatibile: nessun dato è stato sovrascritto.';
      end if;

      update public.profiles
      set email = coalesce(email, r.email),
          full_name = coalesce(nullif(btrim(full_name), ''), r.full_name),
          sponsor_id = coalesce(sponsor_id, r.sponsor_profile_id),
          active = true
      where id = p_auth_user_id;
    else
      insert into public.profiles (id, email, full_name, role, sponsor_id, active)
      values (p_auth_user_id, r.email, r.full_name, 'partner', r.sponsor_profile_id, true);
    end if;

    select * into v_partner
    from public.partner_details
    where profile_id = p_auth_user_id
    for update;

    if found then
      if v_partner.nextway_conversion_request_id is distinct from r.id
        or v_partner.sponsor_profile_id is distinct from r.sponsor_profile_id
        or v_partner.first_name is distinct from v_first
        or v_partner.last_name is distinct from v_last
        or v_partner.phone is distinct from r.phone
        or v_partner.status <> 'active' then
        raise exception 'Esistono già dettagli partner incompatibili: nessun dato è stato sovrascritto.';
      end if;
    else
      insert into public.partner_details
        (profile_id, first_name, last_name, phone, language,
         sponsor_profile_id, team_side, status, nextway_conversion_request_id)
      values
        (p_auth_user_id, v_first, v_last, r.phone, 'it',
         r.sponsor_profile_id, null, 'active', r.id);
    end if;

    if r.workspace_id is not null then
      if exists (
        select 1 from public.nextway_workspace_memberships m
        where m.workspace_id = r.workspace_id and m.user_id = p_auth_user_id
      ) then
        raise exception 'Esiste già una membership per questo utente nel workspace: richiesta da verificare.';
      end if;

      insert into public.nextway_workspace_memberships
        (workspace_id, user_id, workspace_role, membership_status, invited_by)
      values
        (r.workspace_id, p_auth_user_id, 'workspace_member', 'invited', r.owner_profile_id);
    end if;

  elsif r.conversion_type = 'customer' then
    if p_auth_user_id is not null then
      raise exception 'Un cliente non deve avere un account Auth NEXTWAY.';
    end if;

    insert into public.clients
      (partner_profile_id, first_name, last_name, email, phone, source, status,
       nextway_conversion_request_id)
    values
      (r.owner_profile_id, v_first, v_last, r.email, r.phone,
       'NEXTWAY CRM', 'potential', r.id)
    returning id into v_client_id;

    if r.workspace_id is not null then
      insert into public.nextway_client_workspace_attributions
        (client_id, workspace_id, conversion_request_id, owner_profile_id)
      values (v_client_id, r.workspace_id, r.id, r.owner_profile_id);
    end if;
  else
    raise exception 'Tipo conversione non supportato.';
  end if;

  update public.nextway_lead_conversion_requests
  set status = 'activated',
      activation_user_id = p_auth_user_id,
      activated_at = now(),
      activation_claim_token = null,
      activation_claimed_at = null
  where id = r.id;

  return jsonb_build_object(
    'success', true,
    'already_activated', false,
    'request_id', r.id,
    'conversion_type', r.conversion_type,
    'activation_user_id', p_auth_user_id,
    'client_id', v_client_id,
    'lead_id', v_lead_id,
    'workspace_id', r.workspace_id
  );
end;
$function$
;

-- A previously staged Setter response is still a protected read operation.
CREATE OR REPLACE FUNCTION public.nextway_get_staged_setter_output(p_idempotency_key uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare
  v_actor uuid := auth.uid();
  v_result jsonb;
  v_conversation_id uuid;
  v_conversation public.nextway_setter_conversations%rowtype;
begin
  if v_actor is null then
    raise exception 'Autenticazione richiesta' using errcode='28000';
  end if;

  if not public.nextway_is_profile_active() then
    raise exception 'Account in attesa di approvazione o disattivato.' using errcode='42501';
  end if;

  select r.generated_output,r.conversation_id
    into v_result,v_conversation_id
  from public.nextway_setter_workspace_generation_requests r
  where r.owner_profile_id=v_actor
    and r.idempotency_key=p_idempotency_key
    and r.status='generating';

  if not found then
    return null;
  end if;

  select c.* into v_conversation
  from public.nextway_setter_conversations c
  where c.id=v_conversation_id;

  if not found then
    raise exception 'Conversazione non autorizzata' using errcode='42501';
  end if;

  if v_conversation.workspace_id is null then
    if v_conversation.owner_profile_id is distinct from v_actor
       and not public.nextway_is_platform_admin() then
      raise exception 'Conversazione legacy non autorizzata' using errcode='42501';
    end if;
  elsif not public.nextway_has_workspace_access(
    v_conversation.workspace_id,
    array['workspace_owner','workspace_admin','workspace_manager','workspace_member']::text[]
  ) then
    raise exception 'Membership workspace attiva richiesta' using errcode='42501';
  end if;

  return v_result;
end;
$function$
;


drop policy if exists nextway_lead_activities_insert_owner_or_admin on public.nextway_lead_activities;
create policy nextway_lead_activities_insert_owner_or_admin on public.nextway_lead_activities
  for insert to authenticated
  with check (public.nextway_is_profile_active() and created_by = auth.uid() and exists (
    select 1 from public.nextway_leads l
    where l.id = nextway_lead_activities.lead_id
      and l.owner_profile_id = nextway_lead_activities.owner_profile_id
      and (l.owner_profile_id = auth.uid() or public.nextway_is_platform_admin())
  ));

drop policy if exists nextway_lead_activities_select_owner_or_admin on public.nextway_lead_activities;
create policy nextway_lead_activities_select_owner_or_admin on public.nextway_lead_activities
  for select to authenticated
  using (public.nextway_is_profile_active() and exists (
    select 1 from public.nextway_leads l
    where l.id = nextway_lead_activities.lead_id
      and l.owner_profile_id = nextway_lead_activities.owner_profile_id
      and (l.owner_profile_id = auth.uid() or public.nextway_is_platform_admin())
  ));

drop policy if exists nextway_lead_activities_update_owner_or_admin on public.nextway_lead_activities;
create policy nextway_lead_activities_update_owner_or_admin on public.nextway_lead_activities
  for update to authenticated
  using (public.nextway_is_profile_active() and exists (
    select 1 from public.nextway_leads l
    where l.id = nextway_lead_activities.lead_id
      and l.owner_profile_id = nextway_lead_activities.owner_profile_id
      and (l.owner_profile_id = auth.uid() or public.nextway_is_platform_admin())
  ))
  with check (public.nextway_is_profile_active() and exists (
    select 1 from public.nextway_leads l
    where l.id = nextway_lead_activities.lead_id
      and l.owner_profile_id = nextway_lead_activities.owner_profile_id
      and (l.owner_profile_id = auth.uid() or public.nextway_is_platform_admin())
  ));

-- Replace the legacy permissive ALL policy with operation-specific workspace rules.
-- The old policy allowed NULL-workspace rows through an OR-combined policy,
-- bypassing the Lead owner check.
drop policy if exists nextway_lead_activities_workspace_scope on public.nextway_lead_activities;

drop policy if exists nextway_lead_activities_workspace_select on public.nextway_lead_activities;
create policy nextway_lead_activities_workspace_select on public.nextway_lead_activities
  for select to authenticated
  using (public.nextway_is_profile_active() and exists (
    select 1 from public.nextway_leads l
    where l.id = nextway_lead_activities.lead_id
      and l.workspace_id is not null
      and public.nextway_has_workspace_access(
        l.workspace_id,
        array['workspace_owner','workspace_admin','workspace_manager','workspace_member','workspace_viewer']::text[]
      )
  ));

drop policy if exists nextway_lead_activities_workspace_insert on public.nextway_lead_activities;
create policy nextway_lead_activities_workspace_insert on public.nextway_lead_activities
  for insert to authenticated
  with check (public.nextway_is_profile_active() and exists (
    select 1 from public.nextway_leads l
    where l.id = nextway_lead_activities.lead_id
      and l.workspace_id is not null
      and public.nextway_has_workspace_access(
        l.workspace_id,
        array['workspace_owner','workspace_admin','workspace_manager','workspace_member']::text[]
      )
  ));

drop policy if exists nextway_lead_activities_workspace_update on public.nextway_lead_activities;
create policy nextway_lead_activities_workspace_update on public.nextway_lead_activities
  for update to authenticated
  using (public.nextway_is_profile_active() and exists (
    select 1 from public.nextway_leads l
    where l.id = nextway_lead_activities.lead_id
      and l.workspace_id is not null
      and public.nextway_has_workspace_access(
        l.workspace_id,
        array['workspace_owner','workspace_admin','workspace_manager','workspace_member']::text[]
      )
  ))
  with check (public.nextway_is_profile_active() and exists (
    select 1 from public.nextway_leads l
    where l.id = nextway_lead_activities.lead_id
      and l.workspace_id is not null
      and public.nextway_has_workspace_access(
        l.workspace_id,
        array['workspace_owner','workspace_admin','workspace_manager','workspace_member']::text[]
      )
  ));

drop policy if exists nextway_lead_activities_delete_owner_or_admin on public.nextway_lead_activities;
create policy nextway_lead_activities_delete_owner_or_admin on public.nextway_lead_activities
  for delete to authenticated
  using (public.nextway_is_profile_active() and exists (
    select 1 from public.nextway_leads l
    where l.id = nextway_lead_activities.lead_id
      and l.owner_profile_id = nextway_lead_activities.owner_profile_id
      and (l.owner_profile_id = auth.uid() or public.nextway_is_platform_admin())
  ));

drop policy if exists nextway_lead_activities_workspace_delete on public.nextway_lead_activities;
create policy nextway_lead_activities_workspace_delete on public.nextway_lead_activities
  for delete to authenticated
  using (public.nextway_is_profile_active() and exists (
    select 1 from public.nextway_leads l
    where l.id = nextway_lead_activities.lead_id
      and l.workspace_id is not null
      and public.nextway_has_workspace_access(
        l.workspace_id,
        array['workspace_owner','workspace_admin','workspace_manager','workspace_member']::text[]
      )
  ));

-- The legacy audit policy admitted all NULL-workspace rows. Keep only the
-- active owner/admin and explicit active workspace-member read paths.
drop policy if exists nextway_lead_audit_logs_workspace_scope on public.nextway_lead_audit_logs;
drop policy if exists nextway_lead_audit_logs_workspace_select on public.nextway_lead_audit_logs;
create policy nextway_lead_audit_logs_workspace_select on public.nextway_lead_audit_logs
  for select to authenticated
  using (public.nextway_is_profile_active() and workspace_id is not null
    and public.nextway_has_workspace_access(workspace_id));

drop policy if exists nextway_lead_audit_logs_select_owner_or_admin on public.nextway_lead_audit_logs;
create policy nextway_lead_audit_logs_select_owner_or_admin on public.nextway_lead_audit_logs
  for select to authenticated
  using (public.nextway_is_profile_active() and
    (lead_owner_profile_id = auth.uid() or public.nextway_is_platform_admin()));

drop policy if exists nextway_setter_access on public.nextway_setter_appointments;
create policy nextway_setter_access on public.nextway_setter_appointments
  for all to authenticated
  using (public.nextway_is_profile_active() and
    (owner_profile_id = auth.uid() or public.nextway_is_platform_admin()))
  with check (public.nextway_is_profile_active() and
    (owner_profile_id = auth.uid() or public.nextway_is_platform_admin()));

drop policy if exists nextway_setter_access on public.nextway_setter_followups;
create policy nextway_setter_access on public.nextway_setter_followups
  for all to authenticated
  using (public.nextway_is_profile_active() and
    (owner_profile_id = auth.uid() or public.nextway_is_platform_admin()))
  with check (public.nextway_is_profile_active() and
    (owner_profile_id = auth.uid() or public.nextway_is_platform_admin()));

drop policy if exists nextway_workspace_memberships_self_read on public.nextway_workspace_memberships;
create policy nextway_workspace_memberships_self_read on public.nextway_workspace_memberships
  for select to authenticated
  using (public.nextway_is_profile_active() and user_id = auth.uid());

commit;
