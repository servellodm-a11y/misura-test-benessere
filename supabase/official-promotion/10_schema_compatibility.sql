-- Additive schema prerequisites for the official database.
-- Run only after the official preflight and explicit approval.
-- Existing rows are preserved; all new fields are nullable or have safe defaults.

alter table public.nextway_setter_messages
  add column if not exists setter_audience text,
  add column if not exists setter_approach text,
  add column if not exists setter_channel text,
  add column if not exists provider text,
  add column if not exists provider_account_id text,
  add column if not exists provider_conversation_id text,
  add column if not exists provider_message_id text,
  add column if not exists provider_event_id text,
  add column if not exists occurred_at timestamptz,
  add column if not exists payload_type text,
  add column if not exists attachment_metadata jsonb not null default '[]'::jsonb,
  add column if not exists intent_classification text,
  add column if not exists intent_confidence numeric(5,4),
  add column if not exists ai_analysis jsonb not null default '{}'::jsonb,
  add column if not exists ai_draft_message text,
  add column if not exists ai_draft_status text not null default 'none',
  add column if not exists opt_out_at timestamptz,
  add column if not exists source_inbound_message_id uuid;

do $$
begin
  if not exists (select 1 from pg_constraint where conrelid='public.nextway_setter_messages'::regclass and conname='nextway_setter_messages_setter_audience_check') then
    alter table public.nextway_setter_messages add constraint nextway_setter_messages_setter_audience_check
      check (setter_audience is null or setter_audience = any (array['customer','professional','partner']::text[]));
  end if;
  if not exists (select 1 from pg_constraint where conrelid='public.nextway_setter_messages'::regclass and conname='nextway_setter_messages_setter_approach_check') then
    alter table public.nextway_setter_messages add constraint nextway_setter_messages_setter_approach_check
      check (setter_approach is null or setter_approach = any (array['first_contact','compare','client_value','collaboration','curiosity']::text[]));
  end if;
  if not exists (select 1 from pg_constraint where conrelid='public.nextway_setter_messages'::regclass and conname='nextway_setter_messages_setter_channel_check') then
    alter table public.nextway_setter_messages add constraint nextway_setter_messages_setter_channel_check
      check (setter_channel is null or setter_channel = any (array['whatsapp','facebook','linkedin','instagram','email','sms','phone']::text[]));
  end if;
  if not exists (select 1 from pg_constraint where conrelid='public.nextway_setter_messages'::regclass and conname='nextway_setter_messages_source_inbound_message_fkey') then
    alter table public.nextway_setter_messages add constraint nextway_setter_messages_source_inbound_message_fkey
      foreign key (source_inbound_message_id) references public.nextway_setter_messages(id) on delete cascade;
  end if;
end $$;

create unique index if not exists nextway_setter_messages_provider_message_uidx
  on public.nextway_setter_messages(provider,provider_account_id,provider_message_id)
  where provider is not null and provider_account_id is not null and provider_message_id is not null;

create unique index if not exists nextway_setter_messages_provider_event_uidx
  on public.nextway_setter_messages(provider,provider_account_id,provider_event_id)
  where provider is not null and provider_account_id is not null and provider_event_id is not null;

create index if not exists nextway_setter_messages_conversation_occurred_idx
  on public.nextway_setter_messages(conversation_id,occurred_at desc);

create unique index if not exists nextway_setter_messages_source_inbound_uidx
  on public.nextway_setter_messages(source_inbound_message_id)
  where source_inbound_message_id is not null;

alter table public.nextway_setter_followups
  add column if not exists notified_at timestamptz;

create index if not exists nextway_setter_followups_due_pending_idx
  on public.nextway_setter_followups(due_at)
  where status='pending' and notified_at is null;

alter table public.nextway_lead_activities
  add column if not exists next_action_notified_at timestamptz;

create index if not exists nextway_lead_activities_due_notification_idx
  on public.nextway_lead_activities(next_action_at)
  where next_action_status='open' and next_action_at is not null and next_action_notified_at is null;
