-- Notify the owner one hour before an editorial cycle is scheduled for review.
-- This creates an internal reminder only: no content generation, message, or post is dispatched.

alter table public.nextway_editorial_cycles
  add column if not exists review_notified_at timestamptz;

create index if not exists nextway_editorial_cycles_review_due_idx
  on public.nextway_editorial_cycles (cycle_scheduled_at)
  where status = 'ready_for_human_approval'
    and review_notified_at is null
    and cycle_scheduled_at is not null;

create or replace function public.nextway_emit_due_editorial_cycle_review_notifications()
returns integer
language plpgsql
security invoker
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_cycle record;
  v_count integer := 0;
begin
  for v_cycle in
    select
      c.id,
      c.owner_profile_id,
      c.pillar,
      c.theme,
      c.cycle_scheduled_at
    from public.nextway_editorial_cycles c
    join public.nextway_editorial_settings s
      on s.owner_profile_id = c.owner_profile_id
    where c.status = 'ready_for_human_approval'
      and c.review_notified_at is null
      and c.cycle_scheduled_at is not null
      and c.cycle_scheduled_at <= now() + interval '1 hour'
      and s.cadence_hours = 48
      and s.timezone = 'Europe/Rome'
      and s.publishing_enabled = false
      and s.human_approval_required = true
      and (
        select count(*)
        from public.nextway_editorial_variants v
        where v.cycle_id = c.id
          and v.owner_profile_id = c.owner_profile_id
          and v.status = 'ready_for_human_approval'
      ) = 4
    order by c.cycle_scheduled_at asc
    for update of c skip locked
  loop
    perform public.nextway_emit_notification(
      v_cycle.owner_profile_id,
      'editorial',
      'editorial_cycle_review_due',
      'Revisione editoriale in programma',
      'Il ciclo "' || left(v_cycle.theme, 120) || '" (' || v_cycle.pillar ||
        ') è pianificato per ' ||
        to_char(v_cycle.cycle_scheduled_at at time zone 'Europe/Rome', 'DD/MM/YYYY HH24:MI') ||
        '. Apri NEXTWAY per rivedere e approvare manualmente le quattro bozze. Nessuna pubblicazione automatica è attiva.',
      '/nextway-ai.html#nw-editorial-agent',
      'nextway_editorial_cycles',
      v_cycle.id
    );

    update public.nextway_editorial_cycles
      set review_notified_at = now()
      where id = v_cycle.id
        and owner_profile_id = v_cycle.owner_profile_id
        and review_notified_at is null;

    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$function$;

revoke all on function public.nextway_emit_due_editorial_cycle_review_notifications()
  from public, anon, authenticated;

select cron.schedule(
  'nextway-editorial-cycle-review-notifications',
  '* * * * *',
  'select public.nextway_emit_due_editorial_cycle_review_notifications();'
);

comment on column public.nextway_editorial_cycles.review_notified_at is
  'Timestamp of the one-hour-before editorial review reminder. This is not a publishing signal.';
