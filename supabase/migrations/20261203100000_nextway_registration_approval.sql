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

commit;
