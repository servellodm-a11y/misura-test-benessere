-- NEXTWAY in-app notification scheduler
-- Prerequisite: enable the pg_cron extension in the official Supabase project.
-- This script is intentionally NOT part of supabase/migrations and must only be
-- applied after explicit approval to activate automatic in-app reminders.
-- It sends no email, message, social post, or external notification.

-- Re-running this script replaces only the two NEXTWAY notification jobs.
select cron.unschedule(jobid)
from cron.job
where jobname in (
  'nextway-due-lead-activity-notifications',
  'nextway-due-setter-followup-notifications'
);

select cron.schedule(
  'nextway-due-lead-activity-notifications',
  '*/5 * * * *',
  'select public.nextway_emit_due_lead_activity_notifications();'
);

select cron.schedule(
  'nextway-due-setter-followup-notifications',
  '*/5 * * * *',
  'select public.nextway_emit_due_setter_followup_notifications();'
);
