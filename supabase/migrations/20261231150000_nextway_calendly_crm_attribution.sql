-- Preserve the CRM Lead reference carried by NEXTWAY's Calendly UTM link.
-- The identifier is accepted only after the webhook validates the signed Calendly payload.
alter table public.nextway_calendly_webhook_events
  add column if not exists attributed_lead_id uuid
  references public.nextway_leads(id) on delete restrict;

create index if not exists nextway_calendly_webhook_events_attributed_lead_idx
  on public.nextway_calendly_webhook_events(owner_profile_id,attributed_lead_id,received_at desc)
  where attributed_lead_id is not null;

comment on column public.nextway_calendly_webhook_events.attributed_lead_id is
  'NEXTWAY CRM Lead UUID carried in Calendly tracking. Populated only from a signed webhook with the expected NEXTWAY UTM markers.';
