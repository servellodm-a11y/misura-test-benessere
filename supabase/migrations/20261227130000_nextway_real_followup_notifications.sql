-- Notify the owner about every real open CRM follow-up, not only activity_type=task.
-- Resolve the in-app notification when its follow-up is completed, cancelled, or removed.
-- This migration is source-only until explicitly applied to the TEST Supabase project.

create or replace function public.nextway_notify_lead_task()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  activity_label text;
begin
  if tg_op = 'DELETE' then
    update public.nextway_notifications
       set read_at = coalesce(read_at, now())
     where owner_profile_id = old.owner_profile_id
       and source_table = 'nextway_lead_activities'
       and source_id = old.id
       and event_type = 'lead_task_due'
       and read_at is null;
    return old;
  end if;

  if tg_op = 'UPDATE'
     and old.next_action_at is not distinct from new.next_action_at
     and old.next_action_status is not distinct from new.next_action_status then
    return new;
  end if;

  if new.next_action_at is not null
     and new.next_action_status = 'open' then
    activity_label := case new.activity_type
      when 'call' then 'Telefonata'
      when 'message' then 'Messaggio'
      when 'email' then 'Email'
      when 'meeting' then 'Incontro'
      when 'note' then 'Nota'
      when 'task' then 'Attività'
      else 'Follow-up'
    end;

    perform public.nextway_emit_notification(
      new.owner_profile_id,
      'lead',
      'lead_task_due',
      'Follow-up CRM da gestire',
      activity_label || ': ' || new.subject || '. Scadenza: '
        || to_char(new.next_action_at at time zone 'Europe/Rome', 'DD/MM/YYYY HH24:MI')
        || '. Apri Gestione Lead per consultare il contatto e aggiornare l’esito.',
      '/nextway-ai.html',
      'nextway_lead_activities',
      new.id
    );
  elsif tg_op = 'UPDATE' then
    update public.nextway_notifications
       set read_at = coalesce(read_at, now())
     where owner_profile_id = new.owner_profile_id
       and source_table = 'nextway_lead_activities'
       and source_id = new.id
       and event_type = 'lead_task_due'
       and read_at is null;
  end if;

  return new;
end;
$$;

drop trigger if exists nextway_lead_task_notification
  on public.nextway_lead_activities;

create trigger nextway_lead_task_notification
  after insert or update of next_action_at, next_action_status or delete
  on public.nextway_lead_activities
  for each row execute function public.nextway_notify_lead_task();

revoke all on function public.nextway_notify_lead_task()
  from public, anon, authenticated;

comment on function public.nextway_notify_lead_task() is
  'Creates or refreshes an owner-only in-app notification for any open CRM follow-up and marks it read when the follow-up is closed or deleted. It does not send external messages.';
