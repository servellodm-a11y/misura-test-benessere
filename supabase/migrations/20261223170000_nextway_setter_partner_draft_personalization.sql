-- NEXTWAY AI Setter: partner-safe personalization of unsent AI drafts.
-- Additive only. Original AI text and every manual revision are retained.
begin;

do $preflight$
begin
  if to_regclass('public.nextway_setter_messages') is null
     or to_regclass('public.nextway_setter_conversations') is null
     or to_regclass('public.nextway_lead_assignments') is null then
    raise exception 'NEXTWAY Setter or Lead assignment schema is missing.';
  end if;
end;
$preflight$;

alter table public.nextway_setter_messages
  add column if not exists original_content text,
  add column if not exists last_edited_by uuid references public.profiles(id) on delete set null,
  add column if not exists last_edited_at timestamptz;

create table if not exists public.nextway_setter_message_revisions (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.nextway_setter_messages(id) on delete restrict,
  conversation_id uuid not null references public.nextway_setter_conversations(id) on delete restrict,
  editor_profile_id uuid not null references public.profiles(id) on delete restrict,
  previous_content text not null,
  new_content text not null,
  created_at timestamptz not null default clock_timestamp()
);
create index if not exists nextway_setter_message_revisions_message_idx
  on public.nextway_setter_message_revisions(message_id,created_at desc);
alter table public.nextway_setter_message_revisions enable row level security;
revoke all on public.nextway_setter_message_revisions from public,anon,authenticated;

-- Central authorization predicate used by the Setter RLS policies.
-- SECURITY DEFINER avoids recursive policy evaluation on membership/assignment tables;
-- the caller must still be authenticated and have an active NEXTWAY profile.
create or replace function public.nextway_can_access_setter_conversation(
  p_workspace_id uuid,
  p_lead_id uuid,
  p_owner_profile_id uuid
)
returns boolean
language sql
stable
security definer
set search_path=pg_catalog,public
as $$
  select auth.uid() is not null
    and public.nextway_is_profile_active()
    and (
      p_owner_profile_id=auth.uid()
      or public.nextway_is_platform_admin()
      or (p_workspace_id is not null and public.nextway_can_manage_workspace(p_workspace_id))
      or exists (
        select 1
        from public.nextway_lead_assignments a
        join public.nextway_workspace_memberships m
          on m.workspace_id=a.workspace_id and m.user_id=a.assigned_to
        where a.lead_id=p_lead_id
          and a.workspace_id=p_workspace_id
          and a.assigned_to=auth.uid()
          and a.status='active'
          and m.membership_status='active'
          and m.workspace_role<>'workspace_viewer'
      )
    );
$$;
revoke all on function public.nextway_can_access_setter_conversation(uuid,uuid,uuid) from public,anon;
grant execute on function public.nextway_can_access_setter_conversation(uuid,uuid,uuid) to authenticated;

-- Restrict every operation separately: an active assignment is the partner's
-- boundary; workspace membership alone does not grant access to every Lead.
drop policy if exists nextway_setter_conversations_assignment_scope on public.nextway_setter_conversations;
create policy nextway_setter_conversations_assignment_select
  on public.nextway_setter_conversations as restrictive for select to authenticated
  using (public.nextway_can_access_setter_conversation(workspace_id,lead_id,owner_profile_id));
create policy nextway_setter_conversations_assignment_insert
  on public.nextway_setter_conversations as restrictive for insert to authenticated
  with check (public.nextway_can_access_setter_conversation(workspace_id,lead_id,owner_profile_id));
create policy nextway_setter_conversations_assignment_update
  on public.nextway_setter_conversations as restrictive for update to authenticated
  using (public.nextway_can_access_setter_conversation(workspace_id,lead_id,owner_profile_id))
  with check (public.nextway_can_access_setter_conversation(workspace_id,lead_id,owner_profile_id));
create policy nextway_setter_conversations_assignment_delete
  on public.nextway_setter_conversations as restrictive for delete to authenticated
  using (public.nextway_can_access_setter_conversation(workspace_id,lead_id,owner_profile_id));

drop policy if exists nextway_setter_messages_assignment_scope on public.nextway_setter_messages;
create policy nextway_setter_messages_assignment_select
  on public.nextway_setter_messages as restrictive for select to authenticated
  using (exists (
    select 1 from public.nextway_setter_conversations c
    where c.id=nextway_setter_messages.conversation_id
      and public.nextway_can_access_setter_conversation(c.workspace_id,c.lead_id,c.owner_profile_id)
  ));
create policy nextway_setter_messages_assignment_insert
  on public.nextway_setter_messages as restrictive for insert to authenticated
  with check (exists (
    select 1 from public.nextway_setter_conversations c
    where c.id=nextway_setter_messages.conversation_id
      and public.nextway_can_access_setter_conversation(c.workspace_id,c.lead_id,c.owner_profile_id)
  ));
create policy nextway_setter_messages_assignment_update
  on public.nextway_setter_messages as restrictive for update to authenticated
  using (exists (
    select 1 from public.nextway_setter_conversations c
    where c.id=nextway_setter_messages.conversation_id
      and public.nextway_can_access_setter_conversation(c.workspace_id,c.lead_id,c.owner_profile_id)
  ))
  with check (exists (
    select 1 from public.nextway_setter_conversations c
    where c.id=nextway_setter_messages.conversation_id
      and public.nextway_can_access_setter_conversation(c.workspace_id,c.lead_id,c.owner_profile_id)
  ));
create policy nextway_setter_messages_assignment_delete
  on public.nextway_setter_messages as restrictive for delete to authenticated
  using (exists (
    select 1 from public.nextway_setter_conversations c
    where c.id=nextway_setter_messages.conversation_id
      and public.nextway_can_access_setter_conversation(c.workspace_id,c.lead_id,c.owner_profile_id)
  ));

create or replace function public.nextway_update_setter_draft(
  p_message_id uuid,
  p_content text
)
returns jsonb
language plpgsql
security definer
set search_path=pg_catalog,public
as $$
declare
  v_actor uuid:=auth.uid();
  v_message record;
  v_now timestamptz:=clock_timestamp();
begin
  if v_actor is null or not public.nextway_is_profile_active() then
    raise exception 'Account attivo richiesto.' using errcode='42501';
  end if;
  if p_message_id is null or p_content is null
     or length(btrim(p_content))=0 or length(p_content)>10000 then
    raise exception 'Testo personalizzato non valido.' using errcode='22023';
  end if;

  select m.id,m.conversation_id,m.owner_profile_id,m.direction,m.content,
         m.ai_generated,m.sent_at,c.lead_id,c.workspace_id,c.status,
         c.owner_profile_id as conversation_owner
    into v_message
  from public.nextway_setter_messages m
  join public.nextway_setter_conversations c on c.id=m.conversation_id
  where m.id=p_message_id
  for update of m,c;

  if not found then
    raise exception 'Bozza non trovata o non accessibile.' using errcode='P0002';
  end if;
  if v_message.direction<>'outgoing' or v_message.ai_generated is not true then
    raise exception 'È possibile personalizzare soltanto una bozza generata dall’AI.' using errcode='42501';
  end if;
  if v_message.sent_at is not null or v_message.status in ('closed','archived') then
    raise exception 'La bozza è già stata inviata o la conversazione è chiusa.' using errcode='55000';
  end if;
  if not (
    v_message.owner_profile_id=v_actor
    or v_message.conversation_owner=v_actor
    or public.nextway_is_platform_admin()
    or (v_message.workspace_id is not null and public.nextway_can_manage_workspace(v_message.workspace_id))
    or exists (
      select 1 from public.nextway_lead_assignments a
      join public.nextway_workspace_memberships m
        on m.workspace_id=a.workspace_id and m.user_id=a.assigned_to
      where a.lead_id=v_message.lead_id
        and a.workspace_id=v_message.workspace_id
        and a.assigned_to=v_actor
        and a.status='active'
        and m.membership_status='active'
        and m.workspace_role<>'workspace_viewer'
    )
  ) then
    raise exception 'È richiesta la proprietà della conversazione o un’assegnazione Lead attiva.' using errcode='42501';
  end if;

  if btrim(p_content)=v_message.content then
    return jsonb_build_object('success',true,'unchanged',true,'message_id',v_message.id);
  end if;

  insert into public.nextway_setter_message_revisions
    (message_id,conversation_id,editor_profile_id,previous_content,new_content)
  values
    (v_message.id,v_message.conversation_id,v_actor,v_message.content,btrim(p_content));

  update public.nextway_setter_messages
     set original_content=coalesce(original_content,content),
         content=btrim(p_content),
         last_edited_by=v_actor,
         last_edited_at=v_now
   where id=v_message.id;

  return jsonb_build_object(
    'success',true,
    'unchanged',false,
    'message_id',v_message.id,
    'edited_at',v_now
  );
end;
$$;

revoke all on function public.nextway_update_setter_draft(uuid,text) from public,anon;
grant execute on function public.nextway_update_setter_draft(uuid,text) to authenticated;
comment on function public.nextway_update_setter_draft(uuid,text) is
  'Consente al proprietario o al partner con assegnazione Lead attiva di personalizzare una bozza AI non inviata, registrando ogni revisione senza inviarla.';

commit;
