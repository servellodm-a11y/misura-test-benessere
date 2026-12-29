-- Immediate, owner-scoped in-app notifications for inbound AI Setter replies and Calendly events.
-- Editorial review reminders are already handled by nextway_editorial_cycle_review_notifications.
-- No external message, email, calendar action, or social publication is performed.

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
    'crm'::text,
    'calendar'::text
  ]));

create or replace function public.nextway_notify_setter_inbound_message()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
begin
  if new.direction = 'incoming' then
    perform public.nextway_emit_notification(
      new.owner_profile_id,
      'setter',
      'setter_inbound_reply',
      'Nuova risposta ricevuta',
      'È arrivata una nuova risposta nella conversazione AI Setter. Apri la conversazione per leggerla e valutare il prossimo passo. Nessun messaggio è stato inviato.',
      '/nextway-ai.html?setterConversationId=' || new.conversation_id::text || '#nw-setter',
      'nextway_setter_messages',
      new.id
    );
  end if;
  return new;
end;
$function$;

drop trigger if exists nextway_setter_inbound_notification on public.nextway_setter_messages;
create trigger nextway_setter_inbound_notification
after insert on public.nextway_setter_messages
for each row
execute function public.nextway_notify_setter_inbound_message();

revoke all on function public.nextway_notify_setter_inbound_message() from public, anon, authenticated;

create or replace function public.nextway_notify_calendly_inbox_event()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_title text;
  v_body text;
begin
  if new.processing_status <> 'unmatched' then
    return new;
  end if;

  v_title := case new.event_type
    when 'invitee.created' then 'Nuovo appuntamento Calendly'
    when 'invitee.canceled' then 'Appuntamento Calendly cancellato'
    when 'invitee_no_show.created' then 'No-show Calendly registrato'
    when 'invitee_no_show.deleted' then 'No-show Calendly rimosso'
    else 'Nuovo evento Calendly'
  end;

  v_body := case
    when new.scheduled_start_time is not null then
      'È arrivato un evento Calendly da verificare. Appuntamento: ' ||
      to_char(new.scheduled_start_time at time zone 'Europe/Rome', 'DD/MM/YYYY HH24:MI') ||
      '. Associa manualmente l''evento alla conversazione corretta. Nessuna conferma o messaggio è stato inviato.'
    else
      'È arrivato un evento Calendly da verificare. Associa manualmente l''evento alla conversazione corretta. Nessuna conferma o messaggio è stato inviato.'
  end;

  perform public.nextway_emit_notification(
    new.owner_profile_id,
    'calendar',
    'calendly_event_unmatched',
    v_title,
    v_body,
    '/nextway-ai.html#nw-calendly-inbox',
    'nextway_calendly_webhook_events',
    new.id
  );

  return new;
end;
$function$;

drop trigger if exists nextway_calendly_inbox_notification on public.nextway_calendly_webhook_events;
create trigger nextway_calendly_inbox_notification
after insert on public.nextway_calendly_webhook_events
for each row
execute function public.nextway_notify_calendly_inbox_event();

revoke all on function public.nextway_notify_calendly_inbox_event() from public, anon, authenticated;

comment on function public.nextway_notify_setter_inbound_message() is
  'Creates an owner-scoped internal notification for each newly stored inbound AI Setter message. No outbound communication.';
comment on function public.nextway_notify_calendly_inbox_event() is
  'Creates an owner-scoped internal notification for unmatched Calendly inbox events. No calendar or messaging action.';
