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
      'Nuovo messaggio da consultare',
      'È arrivato un nuovo messaggio in una conversazione AI Setter.',
      '/nextway-ai.html?setterConversationId=' || new.conversation_id::text || '#nw-setter',
      'nextway_setter_messages',
      new.id
    );
  end if;
  return new;
end;
$function$;
