-- Owner-scoped notification read state and due reminders for CRM activities.
-- No outbound communication or social publishing is performed.

-- RLS already limits notification rows to their owner. Grant only the read timestamp column.
alter table public.nextway_notifications
  drop constraint if exists nextway_notifications_area_check;

alter table public.nextway_notifications
  add constraint nextway_notifications_area_check
  check (area = any (array[
    'evidence'::text,
    'setter'::text,
    'admin'::text,
    'lead'::text,
    'personal_branding'::text,
    'editorial'::text,
    'crm'::text
  ]));

grant update (read_at) on public.nextway_notifications to authenticated;

alter table public.nextway_lead_activities
  add column if not exists next_action_notified_at timestamptz;

create index if not exists nextway_lead_activities_due_notification_idx
  on public.nextway_lead_activities (next_action_at)
  where next_action_status = 'open'
    and next_action_at is not null
    and next_action_notified_at is null;

create or replace function public.nextway_reset_lead_activity_due_notification()
returns trigger
language plpgsql
set search_path to 'public', 'pg_temp'
as $function$
begin
  if new.next_action_status = 'open'
     and (
       old.next_action_at is distinct from new.next_action_at
       or old.next_action_status is distinct from new.next_action_status
     ) then
    new.next_action_notified_at := null;
  end if;
  return new;
end;
$function$;

drop trigger if exists nextway_reset_lead_activity_due_notification
  on public.nextway_lead_activities;

create trigger nextway_reset_lead_activity_due_notification
before update of next_action_at, next_action_status
on public.nextway_lead_activities
for each row
execute function public.nextway_reset_lead_activity_due_notification();

create or replace function public.nextway_emit_due_lead_activity_notifications()
returns integer
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_activity record;
  v_count integer := 0;
begin
  for v_activity in
    select a.id, a.owner_profile_id, a.lead_id, a.subject, a.next_action_at,
           l.display_name
    from public.nextway_lead_activities a
    join public.nextway_leads l
      on l.id = a.lead_id
     and l.owner_profile_id = a.owner_profile_id
    where a.next_action_status = 'open'
      and a.next_action_at is not null
      and a.next_action_at <= now()
      and a.next_action_notified_at is null
      and l.archived_at is null
    order by a.next_action_at asc
    for update of a skip locked
  loop
    perform public.nextway_emit_notification(
      v_activity.owner_profile_id,
      'crm',
      'lead_activity_due',
      'Attività CRM da gestire',
      'È in scadenza l’attività "' || left(v_activity.subject, 140) ||
        '" relativa a ' || left(coalesce(v_activity.display_name, 'un Lead'), 120) ||
        '. Scadenza: ' ||
        to_char(v_activity.next_action_at at time zone 'Europe/Rome', 'DD/MM/YYYY HH24:MI') ||
        '. Apri Gestione Lead per consultare e aggiornare l’attività.',
      '/nextway-ai.html#centralProspectsPanel',
      'nextway_lead_activities',
      v_activity.id
    );

    update public.nextway_lead_activities
      set next_action_notified_at = now()
      where id = v_activity.id
        and owner_profile_id = v_activity.owner_profile_id
        and next_action_notified_at is null;

    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$function$;

revoke all on function public.nextway_emit_due_lead_activity_notifications()
  from public, anon, authenticated;

select cron.schedule(
  'nextway-lead-activity-due-notifications',
  '* * * * *',
  'select public.nextway_emit_due_lead_activity_notifications();'
);

comment on column public.nextway_lead_activities.next_action_notified_at is
  'Timestamp when the internal due reminder was emitted. Reset when an open activity is rescheduled.';
