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

commit;
