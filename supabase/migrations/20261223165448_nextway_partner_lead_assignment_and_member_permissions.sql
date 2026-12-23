-- NEXTWAY partner governance. No existing Lead rows are rewritten.
begin;
create table if not exists public.nextway_workspace_member_permissions (
 workspace_id uuid not null references public.nextway_workspaces(id) on delete restrict,
 user_id uuid not null references auth.users(id) on delete restrict,
 can_search_leads boolean not null default false,
 monthly_search_limit integer not null default 0 check(monthly_search_limit between 0 and 10000),
 can_use_ai_budget boolean not null default false,
 monthly_ai_budget_usd numeric(12,2) not null default 0 check(monthly_ai_budget_usd between 0 and 500),
 updated_by uuid references public.profiles(id) on delete set null,
 updated_at timestamptz not null default now(),
 primary key(workspace_id,user_id),
 foreign key(workspace_id,user_id) references public.nextway_workspace_memberships(workspace_id,user_id) on delete restrict
);
create table if not exists public.nextway_workspace_search_usage_events (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.nextway_workspaces(id) on delete restrict,
 user_id uuid not null references auth.users(id) on delete restrict,
 created_at timestamptz not null default now()
);
create index if not exists nextway_workspace_search_usage_month_idx on public.nextway_workspace_search_usage_events(workspace_id,user_id,created_at desc);
create table if not exists public.nextway_lead_assignments (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.nextway_workspaces(id) on delete restrict,
 lead_id uuid not null references public.nextway_leads(id) on delete restrict,
 assigned_to uuid not null references public.profiles(id) on delete restrict,
 assigned_by uuid not null references public.profiles(id) on delete restrict,
 status text not null default 'active' check(status in ('active','revoked','completed')),
 assigned_at timestamptz not null default now(),
 revoked_at timestamptz,
 note text,
 constraint nextway_lead_assignment_revoked_check check((status='revoked' and revoked_at is not null) or status<>'revoked')
);
create unique index if not exists nextway_lead_one_active_assignment_uidx on public.nextway_lead_assignments(lead_id) where status='active';
create index if not exists nextway_lead_assignments_assignee_idx on public.nextway_lead_assignments(assigned_to,status,assigned_at desc);
create index if not exists nextway_lead_assignments_workspace_idx on public.nextway_lead_assignments(workspace_id,status,assigned_at desc);
alter table public.nextway_workspace_member_permissions enable row level security;
alter table public.nextway_workspace_search_usage_events enable row level security;
alter table public.nextway_lead_assignments enable row level security;
revoke all on public.nextway_workspace_member_permissions,public.nextway_workspace_search_usage_events,public.nextway_lead_assignments from public,anon,authenticated;
grant select on public.nextway_workspace_member_permissions,public.nextway_workspace_search_usage_events,public.nextway_lead_assignments to authenticated;
drop policy if exists nextway_member_permissions_self_or_manager_read on public.nextway_workspace_member_permissions;
create policy nextway_member_permissions_self_or_manager_read on public.nextway_workspace_member_permissions for select to authenticated using(user_id=auth.uid() or public.nextway_can_manage_workspace(workspace_id));
drop policy if exists nextway_search_usage_self_or_manager_read on public.nextway_workspace_search_usage_events;
create policy nextway_search_usage_self_or_manager_read on public.nextway_workspace_search_usage_events for select to authenticated using(user_id=auth.uid() or public.nextway_can_manage_workspace(workspace_id));
drop policy if exists nextway_lead_assignments_participant_read on public.nextway_lead_assignments;
create policy nextway_lead_assignments_participant_read on public.nextway_lead_assignments for select to authenticated using(assigned_to=auth.uid() or assigned_by=auth.uid() or public.nextway_is_platform_admin() or public.nextway_can_manage_workspace(workspace_id));
drop policy if exists nextway_leads_assignment_scope on public.nextway_leads;
create policy nextway_leads_assignment_scope on public.nextway_leads as restrictive for select to authenticated using(
 workspace_id is null or owner_profile_id=auth.uid() or public.nextway_is_platform_admin() or public.nextway_can_manage_workspace(workspace_id)
 or exists(select 1 from public.nextway_lead_assignments a where a.lead_id=nextway_leads.id and a.workspace_id=nextway_leads.workspace_id and a.assigned_to=auth.uid() and a.status='active')
);
drop policy if exists nextway_lead_activities_assignment_scope on public.nextway_lead_activities;
create policy nextway_lead_activities_assignment_scope on public.nextway_lead_activities as restrictive for select to authenticated using(exists(
 select 1 from public.nextway_leads l where l.id=nextway_lead_activities.lead_id and (
 l.workspace_id is null or l.owner_profile_id=auth.uid() or public.nextway_is_platform_admin() or public.nextway_can_manage_workspace(l.workspace_id)
 or exists(select 1 from public.nextway_lead_assignments a where a.lead_id=l.id and a.assigned_to=auth.uid() and a.status='active'))
));
drop policy if exists nextway_conversion_assignment_scope on public.nextway_lead_conversion_requests;
create policy nextway_conversion_assignment_scope on public.nextway_lead_conversion_requests as restrictive for select to authenticated using(exists(
 select 1 from public.nextway_leads l where l.id=nextway_lead_conversion_requests.lead_id and (
 l.workspace_id is null or l.owner_profile_id=auth.uid() or public.nextway_is_platform_admin() or public.nextway_can_manage_workspace(l.workspace_id)
 or exists(select 1 from public.nextway_lead_assignments a where a.lead_id=l.id and a.assigned_to=auth.uid() and a.status='active'))
));
drop policy if exists nextway_lead_audit_assignment_scope on public.nextway_lead_audit_logs;
create policy nextway_lead_audit_assignment_scope on public.nextway_lead_audit_logs as restrictive for select to authenticated using(
 lead_owner_profile_id=auth.uid() or public.nextway_is_platform_admin() or (workspace_id is not null and public.nextway_can_manage_workspace(workspace_id))
 or exists(select 1 from public.nextway_lead_assignments a where a.lead_id=nextway_lead_audit_logs.lead_id and a.assigned_to=auth.uid() and a.status='active')
);
create or replace function public.nextway_set_workspace_member_permissions(p_workspace_id uuid,p_user_id uuid,p_can_search_leads boolean,p_monthly_search_limit integer,p_can_use_ai_budget boolean,p_monthly_ai_budget_usd numeric)
returns public.nextway_workspace_member_permissions language plpgsql security definer set search_path=pg_catalog,public as $$
declare v_row public.nextway_workspace_member_permissions%rowtype;
begin
 if auth.uid() is null or not public.nextway_is_profile_active() or not public.nextway_can_manage_workspace(p_workspace_id) then raise exception 'Solo il proprietario o amministratore del workspace può gestire i permessi.' using errcode='42501'; end if;
 if p_user_id is null or p_monthly_search_limit is null or p_monthly_search_limit<0 or p_monthly_search_limit>10000 or p_monthly_ai_budget_usd is null or p_monthly_ai_budget_usd<0 or p_monthly_ai_budget_usd>500 then raise exception 'Limiti o utente non validi.' using errcode='22023'; end if;
 if not exists(select 1 from public.nextway_workspace_memberships m join public.profiles p on p.id=m.user_id where m.workspace_id=p_workspace_id and m.user_id=p_user_id and m.membership_status='active' and p.active=true) then raise exception 'Il partner deve avere una membership attiva e un profilo approvato.' using errcode='23503'; end if;
 insert into public.nextway_workspace_member_permissions(workspace_id,user_id,can_search_leads,monthly_search_limit,can_use_ai_budget,monthly_ai_budget_usd,updated_by,updated_at)
 values(p_workspace_id,p_user_id,p_can_search_leads,p_monthly_search_limit,p_can_use_ai_budget,p_monthly_ai_budget_usd,auth.uid(),clock_timestamp())
 on conflict(workspace_id,user_id) do update set can_search_leads=excluded.can_search_leads,monthly_search_limit=excluded.monthly_search_limit,can_use_ai_budget=excluded.can_use_ai_budget,monthly_ai_budget_usd=excluded.monthly_ai_budget_usd,updated_by=auth.uid(),updated_at=clock_timestamp()
 returning * into v_row; return v_row;
end; $$;
create or replace function public.nextway_reserve_workspace_search(p_workspace_id uuid)
returns table(allowed boolean,used_monthly integer,monthly_limit integer) language plpgsql security definer set search_path=pg_catalog,public as $$
declare v_actor uuid:=auth.uid(); v_permission public.nextway_workspace_member_permissions%rowtype; v_used integer; v_month_start timestamptz:=date_trunc('month',clock_timestamp() at time zone 'UTC') at time zone 'UTC';
begin
 if v_actor is null or not public.nextway_is_profile_active() then raise exception 'Account attivo richiesto.' using errcode='42501'; end if;
 if public.nextway_is_platform_admin() then return query select true,0,2147483647; return; end if;
 select * into v_permission from public.nextway_workspace_member_permissions p where p.workspace_id=p_workspace_id and p.user_id=v_actor for update;
 if not found or not v_permission.can_search_leads or v_permission.monthly_search_limit<=0 then return query select false,0,coalesce(v_permission.monthly_search_limit,0); return; end if;
 select count(*)::integer into v_used from public.nextway_workspace_search_usage_events e where e.workspace_id=p_workspace_id and e.user_id=v_actor and e.created_at>=v_month_start;
 if v_used>=v_permission.monthly_search_limit then return query select false,v_used,v_permission.monthly_search_limit; return; end if;
 insert into public.nextway_workspace_search_usage_events(workspace_id,user_id) values(p_workspace_id,v_actor);
 return query select true,v_used+1,v_permission.monthly_search_limit;
end; $$;
create or replace function public.nextway_assign_lead(p_workspace_id uuid,p_lead_id uuid,p_assigned_to uuid,p_note text default null)
returns public.nextway_lead_assignments language plpgsql security definer set search_path=pg_catalog,public as $$
declare v_row public.nextway_lead_assignments%rowtype;
begin
 if auth.uid() is null or not public.nextway_is_profile_active() or not public.nextway_can_manage_workspace(p_workspace_id) then raise exception 'Solo il proprietario o amministratore del workspace può assegnare Lead.' using errcode='42501'; end if;
 if not exists(select 1 from public.nextway_leads l where l.id=p_lead_id and l.workspace_id=p_workspace_id and l.archived_at is null) then raise exception 'Lead non trovato nel workspace o già archiviato.' using errcode='P0002'; end if;
 if not exists(select 1 from public.nextway_workspace_memberships m join public.profiles p on p.id=m.user_id where m.workspace_id=p_workspace_id and m.user_id=p_assigned_to and m.membership_status='active' and p.active=true and m.workspace_role<>'workspace_viewer') then raise exception 'Il destinatario deve essere un membro operativo attivo del workspace.' using errcode='23503'; end if;
 update public.nextway_lead_assignments set status='revoked',revoked_at=clock_timestamp() where lead_id=p_lead_id and status='active';
 insert into public.nextway_lead_assignments(workspace_id,lead_id,assigned_to,assigned_by,note) values(p_workspace_id,p_lead_id,p_assigned_to,auth.uid(),nullif(left(coalesce(p_note,''),1000),'')) returning * into v_row; return v_row;
end; $$;
create or replace function public.nextway_revoke_lead_assignment(p_assignment_id uuid)
returns boolean language plpgsql security definer set search_path=pg_catalog,public as $$
declare v_workspace_id uuid;
begin
 select workspace_id into v_workspace_id from public.nextway_lead_assignments where id=p_assignment_id;
 if v_workspace_id is null or auth.uid() is null or not public.nextway_is_profile_active() or not public.nextway_can_manage_workspace(v_workspace_id) then raise exception 'Solo il proprietario o amministratore del workspace può revocare l’assegnazione.' using errcode='42501'; end if;
 update public.nextway_lead_assignments set status='revoked',revoked_at=clock_timestamp() where id=p_assignment_id and status='active'; return found;
end; $$;
revoke all on function public.nextway_set_workspace_member_permissions(uuid,uuid,boolean,integer,boolean,numeric) from public,anon;
revoke all on function public.nextway_reserve_workspace_search(uuid) from public,anon;
revoke all on function public.nextway_assign_lead(uuid,uuid,uuid,text) from public,anon;
revoke all on function public.nextway_revoke_lead_assignment(uuid) from public,anon;
grant execute on function public.nextway_set_workspace_member_permissions(uuid,uuid,boolean,integer,boolean,numeric) to authenticated;
grant execute on function public.nextway_reserve_workspace_search(uuid) to authenticated;
grant execute on function public.nextway_assign_lead(uuid,uuid,uuid,text) to authenticated;
grant execute on function public.nextway_revoke_lead_assignment(uuid) to authenticated;
commit;