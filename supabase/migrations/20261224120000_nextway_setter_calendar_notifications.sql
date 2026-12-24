-- Collega gli appuntamenti e i follow-up AI Setter alle notifiche personali.
-- Le notifiche sono generate solo da INSERT/UPDATE reali; nessun invio esterno viene avviato.

create or replace function public.nextway_notify_setter_appointment()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
declare
  should_notify boolean := false;
  notification_title text;
  notification_body text;
begin
  if tg_op = 'INSERT' then
    should_notify := new.status in ('proposed', 'confirmed');
  elsif tg_op = 'UPDATE' then
    should_notify := (
      old.status is distinct from new.status
      or old.scheduled_at is distinct from new.scheduled_at
    );
  end if;

  if not should_notify then
    return new;
  end if;

  notification_title := case
    when new.status = 'cancelled' then 'Appuntamento AI Setter annullato'
    when new.status = 'completed' then 'Appuntamento AI Setter completato'
    when new.status = 'no_show' then 'Appuntamento AI Setter non svolto'
    else 'Appuntamento AI Setter aggiornato'
  end;

  notification_body := 'Data: '
    || to_char(new.scheduled_at at time zone coalesce(nullif(new.timezone, ''), 'Europe/Rome'), 'DD/MM/YYYY HH24:MI')
    || '. Stato: ' || new.status || '. Apri la conversazione per consultare i dettagli.';

  perform public.nextway_emit_notification(
    new.owner_profile_id,
    'setter',
    'setter_appointment_updated',
    notification_title,
    notification_body,
    '/nextway-ai.html?setterConversationId=' || new.conversation_id::text || '#nw-setter',
    'nextway_setter_appointments',
    new.id
  );

  return new;
end;
$function$;

drop trigger if exists nextway_setter_appointment_notification
  on public.nextway_setter_appointments;

create trigger nextway_setter_appointment_notification
after insert or update of scheduled_at, status
on public.nextway_setter_appointments
for each row
execute function public.nextway_notify_setter_appointment();


create or replace function public.nextway_notify_setter_followup()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
declare
  should_notify boolean := false;
  notification_title text;
  notification_body text;
begin
  if tg_op = 'INSERT' then
    should_notify := new.status = 'pending';
  elsif tg_op = 'UPDATE' then
    should_notify := (
      old.status is distinct from new.status
      or old.due_at is distinct from new.due_at
      or old.instructions is distinct from new.instructions
    );
  end if;

  if not should_notify then
    return new;
  end if;

  notification_title := case
    when new.status = 'completed' then 'Follow-up AI Setter completato'
    when new.status = 'cancelled' then 'Follow-up AI Setter annullato'
    else 'Nuovo follow-up AI Setter'
  end;

  notification_body := 'Scadenza: '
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

drop trigger if exists nextway_setter_followup_notification
  on public.nextway_setter_followups;

create trigger nextway_setter_followup_notification
after insert or update of due_at, status, instructions
on public.nextway_setter_followups
for each row
execute function public.nextway_notify_setter_followup();

comment on function public.nextway_notify_setter_appointment() is
  'Crea o aggiorna la notifica personale per gli appuntamenti AI Setter; non invia comunicazioni esterne.';
comment on function public.nextway_notify_setter_followup() is
  'Crea o aggiorna la notifica personale per i follow-up AI Setter; non invia comunicazioni esterne.';
