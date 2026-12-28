-- Allow central notifications to reference real AI Setter appointments and follow-ups.
-- The corresponding event triggers already exist in 20261224120000.
-- This migration only aligns the source-table allowlist; it creates no records.

alter table public.nextway_notifications
  drop constraint if exists nextway_notifications_source_table_check;

alter table public.nextway_notifications
  add constraint nextway_notifications_source_table_check
  check (source_table in (
    'nextway_lead_public_evidence',
    'nextway_setter_messages',
    'nextway_lead_conversion_requests',
    'nextway_lead_activities',
    'nextway_personal_branding_posts',
    'nextway_setter_appointments',
    'nextway_setter_followups'
  ));

comment on constraint nextway_notifications_source_table_check
  on public.nextway_notifications is
  'Restricts notification source references to approved NEXTWAY operational tables.';
