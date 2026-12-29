-- Future follow-ups are activities, not immediate notifications.
-- The due-time cron job is the only path that emits setter_followup_due.
create or replace function public.nextway_notify_setter_followup()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  notification_title text;
  notification_body text;
begin
  -- Creating or rescheduling a pending follow-up must not notify before due_at.
  if tg_op = 'INSERT' then
    return new;
  end if;

  -- Only notify meaningful terminal state transitions.
  if old.status is not distinct from new.status
     or new.status not in ('completed', 'cancelled') then
    return new;
  end if;

  notification_title := case
    when new.status = 'completed' then 'Follow-up AI Setter completato'
    else 'Follow-up AI Setter annullato'
  end;

  notification_body := 'Scadenza prevista: '
    || to_char(new.due_at at time zone 'Europe/Rome', 'DD/MM/YYYY HH24:MI')
    || '. Stato: ' || new.status
    || case when nullif(trim(coalesce(new.instructions, '')), '') is not null
      then '. Nota: ' || left(trim(new.instructions), 300)
      else '. Apri la conversazione per consultare i dettagli.'
    end;

  perform public.nextway_emit_notification(
    new.owner_profile_id,
    'setter',
    'setter_followup_updated',
    notification_title,
    notification_body,
    '/nextway-ai.html?setterConversationId=' || new.conversation_id::text || '#nw-setter',
    'nextway_setter_followups',
    new.id
  );

  return new;
end;
$function$;
