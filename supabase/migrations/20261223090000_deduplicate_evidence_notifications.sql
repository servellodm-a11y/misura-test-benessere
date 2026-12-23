-- Keep one owner notification for each pending public evidence record.
-- The pending-evidence trigger supersedes the older duplicate trigger.
drop trigger if exists nextway_public_evidence_notification
  on public.nextway_lead_public_evidence;

drop function if exists public.nextway_notify_new_public_evidence();
