begin;
create or replace function public.nextway_guard_assigned_lead_update()
returns trigger language plpgsql set search_path=pg_catalog,public as $$
begin
 if auth.uid() is null or public.nextway_is_platform_admin() then return new; end if;
 if new.owner_profile_id is distinct from old.owner_profile_id or new.workspace_id is distinct from old.workspace_id or new.is_test is distinct from old.is_test then
  raise exception 'Il partner assegnatario non può modificare origine, workspace o classificazione TEST del Lead.' using errcode='42501';
 end if;
 if not public.nextway_can_manage_workspace(old.workspace_id) and not exists(select 1 from public.nextway_lead_assignments a where a.lead_id=old.id and a.assigned_to=auth.uid() and a.status='active') then
  raise exception 'Assegnazione attiva al Lead richiesta per la modifica.' using errcode='42501';
 end if;
 return new;
end; $$;
revoke all on function public.nextway_guard_assigned_lead_update() from public,anon,authenticated;
drop trigger if exists nextway_leads_assignee_update_guard on public.nextway_leads;
create trigger nextway_leads_assignee_update_guard before update on public.nextway_leads for each row execute function public.nextway_guard_assigned_lead_update();
drop policy if exists nextway_leads_update_assignee on public.nextway_leads;
create policy nextway_leads_update_assignee on public.nextway_leads for update to authenticated
using(exists(select 1 from public.nextway_lead_assignments a where a.lead_id=nextway_leads.id and a.assigned_to=auth.uid() and a.status='active'))
with check(exists(select 1 from public.nextway_lead_assignments a where a.lead_id=nextway_leads.id and a.assigned_to=auth.uid() and a.status='active'));
drop policy if exists nextway_lead_activities_insert_assignee on public.nextway_lead_activities;
create policy nextway_lead_activities_insert_assignee on public.nextway_lead_activities for insert to authenticated
with check(created_by=auth.uid() and exists(select 1 from public.nextway_leads l where l.id=nextway_lead_activities.lead_id and l.owner_profile_id=nextway_lead_activities.owner_profile_id and (l.owner_profile_id=auth.uid() or public.nextway_is_platform_admin() or public.nextway_can_manage_workspace(l.workspace_id) or exists(select 1 from public.nextway_lead_assignments a where a.lead_id=l.id and a.assigned_to=auth.uid() and a.status='active'))));
drop policy if exists nextway_lead_activities_update_assignee on public.nextway_lead_activities;
create policy nextway_lead_activities_update_assignee on public.nextway_lead_activities for update to authenticated
using(created_by=auth.uid() and exists(select 1 from public.nextway_leads l join public.nextway_lead_assignments a on a.lead_id=l.id where l.id=nextway_lead_activities.lead_id and a.assigned_to=auth.uid() and a.status='active'))
with check(created_by=auth.uid() and exists(select 1 from public.nextway_leads l join public.nextway_lead_assignments a on a.lead_id=l.id where l.id=nextway_lead_activities.lead_id and a.assigned_to=auth.uid() and a.status='active'));
commit;