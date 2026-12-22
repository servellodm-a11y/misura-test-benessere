-- Extend the central notification stream to real CRM tasks and editorial reminders.
-- Existing Lead data is not backfilled and no notification is fabricated.

alter table public.nextway_notifications
  drop constraint if exists nextway_notifications_source_table_check;
alter table public.nextway_notifications
  add constraint nextway_notifications_source_table_check
  check (source_table in (
    'nextway_lead_public_evidence',
    'nextway_setter_messages',
    'nextway_lead_conversion_requests',
    'nextway_lead_activities',
    'nextway_personal_branding_posts'
  ));

create or replace function public.nextway_notify_lead_task()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.activity_type = 'task'
     and new.next_action_at is not null
     and new.next_action_status = 'open' then
    perform public.nextway_emit_notification(
      new.owner_profile_id,
      'lead',
      'lead_task_due',
      'Nuova attività da seguire',
      'Hai un’attività CRM programmata. Apri Gestione Lead per consultare i dettagli.',
      '/nextway-ai.html',
      'nextway_lead_activities',
      new.id
    );
  end if;
  return new;
end;
$$;

drop trigger if exists nextway_lead_task_notification on public.nextway_lead_activities;
create trigger nextway_lead_task_notification
  after insert or update of next_action_at, next_action_status
  on public.nextway_lead_activities
  for each row execute function public.nextway_notify_lead_task();

create or replace function public.nextway_notify_scheduled_branding_post()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.status = 'scheduled' and new.scheduled_at is not null
     and (
       tg_op = 'INSERT'
       or (tg_op = 'UPDATE' and (
         old.status is distinct from new.status
         or old.scheduled_at is distinct from new.scheduled_at
       ))
     ) then
    perform public.nextway_emit_notification(
      new.owner_profile_id,
      'personal_branding',
      'branding_post_scheduled',
      'Contenuto inserito nel calendario',
      'Un contenuto è stato programmato nel calendario editoriale. Nessuna pubblicazione automatica è stata avviata.',
      '/area-personal-branding/',
      'nextway_personal_branding_posts',
      new.id
    );
  end if;
  return new;
end;
$$;

drop trigger if exists nextway_branding_post_notification on public.nextway_personal_branding_posts;
create trigger nextway_branding_post_notification
  after insert or update of status, scheduled_at
  on public.nextway_personal_branding_posts
  for each row execute function public.nextway_notify_scheduled_branding_post();

revoke all on function public.nextway_notify_lead_task() from public, anon, authenticated;
revoke all on function public.nextway_notify_scheduled_branding_post() from public, anon, authenticated;

comment on function public.nextway_notify_lead_task() is
  'Creates an owner-only notification when a real CRM task with a due date is saved.';
comment on function public.nextway_notify_scheduled_branding_post() is
  'Creates an owner-only notification when a real editorial post is scheduled; does not publish content.';
