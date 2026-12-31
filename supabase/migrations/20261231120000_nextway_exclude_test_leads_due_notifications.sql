-- Keep technical/test Lead records out of automatic CRM due notifications.
-- No data is read or changed by this migration beyond replacing the notification worker.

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
    select a.id, a.owner_profile_id, a.lead_id, a.subject, a.next_action_at, l.display_name
    from public.nextway_lead_activities a
    join public.nextway_leads l
      on l.id = a.lead_id
     and l.owner_profile_id = a.owner_profile_id
    where a.next_action_status = 'open'
      and a.next_action_at is not null
      and a.next_action_at <= now()
      and a.next_action_notified_at is null
      and l.archived_at is null
      and coalesce(l.is_test, false) = false
    order by a.next_action_at asc
    for update of a skip locked
  loop
    perform public.nextway_emit_notification(
      v_activity.owner_profile_id, 'crm', 'lead_activity_due',
      'Attività CRM da gestire',
      'È in scadenza l’attività "' || left(v_activity.subject, 140) ||
      '" relativa a ' || left(coalesce(v_activity.display_name, 'un Lead'), 120) ||
      '. Scadenza: ' || to_char(v_activity.next_action_at at time zone 'Europe/Rome', 'DD/MM/YYYY HH24:MI') ||
      '. Apri Gestione Lead per consultare e aggiornare l’attività.',
      '/nextway-ai.html#centralProspectsPanel',
      'nextway_lead_activities', v_activity.id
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

revoke all on function public.nextway_emit_due_lead_activity_notifications() from public, anon, authenticated;
