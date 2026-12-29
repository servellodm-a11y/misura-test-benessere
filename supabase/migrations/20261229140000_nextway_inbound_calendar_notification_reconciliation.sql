-- Reconcile inbound notification handlers with existing production-compatible trigger contracts.
-- Remove the duplicate Setter trigger and enhance the established handler in place.
-- Add Calendly inbox events to the notification source allowlist.
-- TEST and official promotion must apply this migration only after its prerequisites.

alter table public.nextway_notifications
  drop constraint if exists nextway_notifications_source_table_check;

alter table public.nextway_notifications
  add constraint nextway_notifications_source_table_check
  check (source_table = any (array[
    'nextway_lead_public_evidence'::text,
    'nextway_setter_messages'::text,
    'nextway_lead_conversion_requests'::text,
    'nextway_lead_activities'::text,
    'nextway_personal_branding_posts'::text,
    'nextway_setter_appointments'::text,
    'nextway_setter_followups'::text,
    'nextway_calendly_webhook_events'::text
  ]));

-- The TEST database already had nextway_setter_incoming_notification.
-- Keep one notification per inbound message by reusing that established trigger.
drop trigger if exists nextway_setter_inbound_notification on public.nextway_setter_messages;
drop function if exists public.nextway_notify_setter_inbound_message();

create or replace function public.nextway_notify_incoming_setter_message()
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
      'setter_incoming_message',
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

comment on function public.nextway_notify_incoming_setter_message() is
  'Creates one owner-scoped internal notification for each inbound AI Setter message. No outbound communication.';
