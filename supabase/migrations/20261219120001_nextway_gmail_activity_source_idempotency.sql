-- Gmail thread imports must be idempotent per owner.
-- NULL source fields remain unrestricted for manually recorded CRM activities.
create unique index if not exists nextway_lead_activities_source_external_unique
  on public.nextway_lead_activities (owner_profile_id, source_system, source_external_id);

comment on index public.nextway_lead_activities_source_external_unique is
  'Prevents importing the same external Gmail conversation more than once for the same owner.';
