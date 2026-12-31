-- Keep technical/test Lead records out of due AI Setter follow-up notifications.
-- Existing follow-ups without a linked Lead remain eligible.
-- This migration does not enable or schedule a background worker.

create or replace function public.nextway_emit_due_setter_followup_notifications()
returns integer
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_followup record;
  v_count integer := 0;
begin
  for v_followup in
    select f.id, f.owner_profile_id, f.conversation_id, f.due_at, f.instructions
    from public.nextway_setter_followups f
    join public.nextway_setter_conversations c
      on c.id = f.conversation_id
     and c.owner_profile_id = f.owner_profile_id
    left join public.nextway_leads l
      on l.id = c.lead_id
     and l.owner_profile_id = c.owner_profile_id
    where f.status = 'pending'
      and f.notified_at is null
      and f.due_at <= now()
      and (c.lead_id is null or coalesce(l.is_test, false) = false)
    order by f.due_at asc
    for update of f skip locked
  loop
    perform public.nextway_emit_notification(
      v_followup.owner_profile_id,
      'setter',
      'setter_followup_due',
      'Follow-up da gestire',
      coalesce(nullif(v_followup.instructions, ''), 'È arrivato il momento di verificare questa conversazione e valutare il prossimo passo.'),
      '/nextway-ai.html?setterConversationId=' || v_followup.conversation_id::text || '#nw-setter',
      'nextway_setter_followups',
      v_followup.id
    );

    update public.nextway_setter_followups
      set notified_at = now()
      where id = v_followup.id
        and owner_profile_id = v_followup.owner_profile_id
        and notified_at is null;

    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$function$;

revoke all on function public.nextway_emit_due_setter_followup_notifications() from public, anon, authenticated;
