begin;
create or replace function public.nextway_guard_ai_member_budget()
returns trigger language plpgsql security definer set search_path=pg_catalog,public as $$
declare
 v_permission public.nextway_workspace_member_permissions%rowtype;
 v_month_start timestamptz:=date_trunc('month',clock_timestamp() at time zone 'UTC') at time zone 'UTC';
 v_used numeric(12,8);
begin
 if auth.uid() is null or auth.uid()<>new.owner_profile_id then raise exception 'Prenotazione AI non associata alla sessione autenticata.' using errcode='42501'; end if;
 if public.nextway_is_platform_admin() then return new; end if;
 if new.workspace_id is null then raise exception 'Workspace obbligatorio per l’utilizzo AI dei partner.' using errcode='42501'; end if;
 select * into v_permission from public.nextway_workspace_member_permissions p where p.workspace_id=new.workspace_id and p.user_id=new.owner_profile_id;
 if not found or not v_permission.can_use_ai_budget or v_permission.monthly_ai_budget_usd<=0 then raise exception 'Utilizzo del budget AI non autorizzato per questo account.' using errcode='42501'; end if;
 -- Serialize reservations for the same workspace/member until this transaction ends.
 -- This prevents concurrent requests from both observing the same remaining budget.
 perform pg_catalog.pg_advisory_xact_lock(
   pg_catalog.hashtextextended(new.workspace_id::text || ':' || new.owner_profile_id::text, 0)
 );
 select coalesce(sum(case when e.status='settled' then coalesce(e.actual_cost_usd,0) else e.reservation_usd end),0) into v_used
 from public.nextway_ai_usage_events e where e.owner_profile_id=new.owner_profile_id and e.workspace_id=new.workspace_id and e.created_at>=v_month_start;
 if v_used+new.reservation_usd>v_permission.monthly_ai_budget_usd then raise exception 'Limite mensile AI individuale raggiunto.' using errcode='P0001'; end if;
 return new;
end; $$;
revoke all on function public.nextway_guard_ai_member_budget() from public,anon,authenticated;
drop trigger if exists nextway_ai_member_budget_guard on public.nextway_ai_usage_events;
create trigger nextway_ai_member_budget_guard before insert on public.nextway_ai_usage_events for each row execute function public.nextway_guard_ai_member_budget();
commit;