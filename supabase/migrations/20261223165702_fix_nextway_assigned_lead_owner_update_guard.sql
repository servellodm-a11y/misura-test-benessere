begin;
create or replace function public.nextway_guard_assigned_lead_update()
returns trigger language plpgsql set search_path=pg_catalog,public as $$
begin
 if auth.uid() is null or public.nextway_is_platform_admin() then return new; end if;
 if new.owner_profile_id is distinct from old.owner_profile_id or new.workspace_id is distinct from old.workspace_id or new.is_test is distinct from old.is_test then
  raise exception 'Il partner assegnatario non può modificare origine, workspace o classificazione TEST del Lead.' using errcode='42501';
 end if;
 if old.owner_profile_id <> auth.uid() and not public.nextway_can_manage_workspace(old.workspace_id)
    and not exists(select 1 from public.nextway_lead_assignments a where a.lead_id=old.id and a.assigned_to=auth.uid() and a.status='active') then
  raise exception 'Assegnazione attiva al Lead richiesta per la modifica.' using errcode='42501';
 end if;
 return new;
end; $$;
commit;