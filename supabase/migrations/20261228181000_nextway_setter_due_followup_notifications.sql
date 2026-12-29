alter table public.nextway_setter_followups
  add column if not exists notified_at timestamptz;

create index if not exists nextway_setter_followups_due_pending_idx
  on public.nextway_setter_followups (due_at)
  where status = 'pending' and notified_at is null;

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
    where f.status = 'pending'
      and f.notified_at is null
      and f.due_at <= now()
    order by f.due_at asc
    for update skip locked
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
        and notified_at is null;

    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$function$;

revoke all on function public.nextway_emit_due_setter_followup_notifications() from public, anon, authenticated;

select cron.schedule(
  'nextway-setter-followup-due-notifications',
  '* * * * *',
  'select public.nextway_emit_due_setter_followup_notifications();'
);
