create or replace function public.nextway_notify_lead_task()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
begin
  if new.activity_type = 'task'
     and new.next_action_at is not null
     and new.next_action_status = 'open'
     and (
       tg_op = 'INSERT'
       or old.next_action_at is distinct from new.next_action_at
       or old.next_action_status is distinct from new.next_action_status
     ) then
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
$function$;
