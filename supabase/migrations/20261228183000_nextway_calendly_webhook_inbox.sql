-- Calendly webhook inbox: minimal event metadata only, no raw payload or invitee PII.
create table if not exists public.nextway_calendly_webhook_events (
  id uuid primary key default gen_random_uuid(),
  owner_profile_id uuid not null references public.profiles(id) on delete cascade,
  event_type text not null
    check (event_type in ('invitee.created','invitee.canceled','invitee_no_show.created','invitee_no_show.deleted')),
  resource_uri text not null,
  invitee_uri text not null,
  scheduled_event_uri text,
  scheduled_start_time timestamptz,
  scheduled_end_time timestamptz,
  invitee_status text,
  rescheduled boolean not null default false,
  old_invitee_uri text,
  new_invitee_uri text,
  event_created_at timestamptz,
  processing_status text not null default 'unmatched'
    check (processing_status in ('unmatched','matched','processed','ignored','failed')),
  matched_conversation_id uuid,
  error_code text,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  constraint nextway_calendly_webhook_events_resource_key unique(event_type,resource_uri),
  constraint nextway_calendly_webhook_events_conversation_owner_fkey
    foreign key (matched_conversation_id,owner_profile_id)
    references public.nextway_setter_conversations(id,owner_profile_id)
    on delete restrict
);

create index if not exists nextway_calendly_webhook_events_owner_status_idx
  on public.nextway_calendly_webhook_events(owner_profile_id,processing_status,received_at desc);

create index if not exists nextway_calendly_webhook_events_invitee_idx
  on public.nextway_calendly_webhook_events(owner_profile_id,invitee_uri,received_at desc);

alter table public.nextway_calendly_webhook_events enable row level security;

drop policy if exists nextway_calendly_events_owner_select on public.nextway_calendly_webhook_events;
create policy nextway_calendly_events_owner_select
on public.nextway_calendly_webhook_events for select to authenticated
using (owner_profile_id=(select auth.uid()));

drop policy if exists nextway_calendly_events_owner_update on public.nextway_calendly_webhook_events;
create policy nextway_calendly_events_owner_update
on public.nextway_calendly_webhook_events for update to authenticated
using (owner_profile_id=(select auth.uid()))
with check (owner_profile_id=(select auth.uid()));

revoke all on table public.nextway_calendly_webhook_events from anon;
grant select,update on table public.nextway_calendly_webhook_events to authenticated;
grant select,insert,update on table public.nextway_calendly_webhook_events to service_role;

comment on table public.nextway_calendly_webhook_events is
  'Owner-scoped Calendly webhook inbox. Stores event references and booking times only; no raw payload, invitee name, or email.';
