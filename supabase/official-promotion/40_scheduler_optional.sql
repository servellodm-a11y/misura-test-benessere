begin;

-- OPTIONAL AND SEPARATELY AUTHORIZED.
-- This script does not install pg_cron. It stops unless the extension/table already exist.
-- Run only after explicit approval to activate automatic due notifications in official.

do $$
begin
  if not exists (select 1 from pg_extension where extname='pg_cron')
     or to_regclass('cron.job') is null then
    raise exception 'Scheduler non disponibile: pg_cron/cron.job assenti. Nessuna pianificazione eseguita.';
  end if;

  if exists (
    select 1 from cron.job
    where jobname in (
      'nextway-setter-followup-due-notifications',
      'nextway-lead-activity-due-notifications',
      'nextway-editorial-cycle-review-notifications'
    )
  ) then
    raise exception 'Uno o più job NEXTWAY esistono già. Verificare manualmente prima di pianificare: nessun job duplicato creato.';
  end if;
end $$;

select cron.schedule(
  'nextway-setter-followup-due-notifications','* * * * *',
  'select public.nextway_emit_due_setter_followup_notifications();'
);
select cron.schedule(
  'nextway-lead-activity-due-notifications','* * * * *',
  'select public.nextway_emit_due_lead_activity_notifications();'
);
select cron.schedule(
  'nextway-editorial-cycle-review-notifications','* * * * *',
  'select public.nextway_emit_due_editorial_cycle_review_notifications();'
);

commit;
