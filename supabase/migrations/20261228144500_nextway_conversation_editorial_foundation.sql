-- NEXTWAY AI: inbound social message metadata and zero-cost editorial foundation.
-- TEST-first. No provider dispatch, publishing, or AI generation is enabled by this migration.

alter table public.nextway_setter_messages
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
  add column if not exists opt_out_at timestamptz;

create unique index if not exists nextway_setter_messages_provider_message_uidx
  on public.nextway_setter_messages(provider, provider_account_id, provider_message_id)
  where provider is not null and provider_account_id is not null and provider_message_id is not null;

create unique index if not exists nextway_setter_messages_provider_event_uidx
  on public.nextway_setter_messages(provider, provider_account_id, provider_event_id)
  where provider is not null and provider_account_id is not null and provider_event_id is not null;

create index if not exists nextway_setter_messages_conversation_occurred_idx
  on public.nextway_setter_messages(conversation_id, occurred_at desc);

create table if not exists public.nextway_editorial_settings (
  owner_profile_id uuid primary key references public.profiles(id) on delete cascade,
  cadence_hours integer not null default 48 check (cadence_hours = 48),
  local_time time not null default time '12:30',
  timezone text not null default 'Europe/Rome',
  selected_channels text[] not null default array['facebook_page','linkedin_personal','linkedin_page','facebook_personal']::text[],
  image_mode text not null default 'svg_template' check (image_mode = 'svg_template'),
  additional_budget_eur numeric(8,2) not null default 0 check (additional_budget_eur = 0),
  publishing_enabled boolean not null default false check (publishing_enabled = false),
  human_approval_required boolean not null default true check (human_approval_required = true),
  content_pillars jsonb not null default '[]'::jsonb,
  excluded_topics jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint nextway_editorial_settings_channels_check
    check (selected_channels <@ array['facebook_page','linkedin_personal','linkedin_page','facebook_personal']::text[])
);

alter table public.nextway_editorial_settings enable row level security;

drop policy if exists nextway_editorial_settings_owner_select on public.nextway_editorial_settings;
create policy nextway_editorial_settings_owner_select
  on public.nextway_editorial_settings for select
  using (owner_profile_id = auth.uid());

drop policy if exists nextway_editorial_settings_owner_insert on public.nextway_editorial_settings;
create policy nextway_editorial_settings_owner_insert
  on public.nextway_editorial_settings for insert
  with check (owner_profile_id = auth.uid());

drop policy if exists nextway_editorial_settings_owner_update on public.nextway_editorial_settings;
create policy nextway_editorial_settings_owner_update
  on public.nextway_editorial_settings for update
  using (owner_profile_id = auth.uid())
  with check (owner_profile_id = auth.uid());

create table if not exists public.nextway_editorial_cycles (
  id uuid primary key default gen_random_uuid(),
  owner_profile_id uuid not null references public.profiles(id) on delete cascade,
  pillar text not null,
  theme text not null,
  master_content text not null default '',
  visual_brief text not null default '',
  image_asset_path text,
  image_mime_type text,
  image_dimensions jsonb not null default '{}'::jsonb,
  image_hash text,
  status text not null default 'draft'
    check (status in ('draft','generated','quality_review','ready_for_human_approval','scheduled','blocked','failed','published','archived')),
  quality_checks jsonb not null default '{}'::jsonb,
  cycle_scheduled_at timestamptz,
  timezone text not null default 'Europe/Rome',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint nextway_editorial_cycles_id_owner_key unique (id, owner_profile_id)
);

create index if not exists nextway_editorial_cycles_owner_schedule_idx
  on public.nextway_editorial_cycles(owner_profile_id, cycle_scheduled_at desc);

alter table public.nextway_editorial_cycles enable row level security;

drop policy if exists nextway_editorial_cycles_owner_select on public.nextway_editorial_cycles;
create policy nextway_editorial_cycles_owner_select
  on public.nextway_editorial_cycles for select
  using (owner_profile_id = auth.uid());

drop policy if exists nextway_editorial_cycles_owner_insert on public.nextway_editorial_cycles;
create policy nextway_editorial_cycles_owner_insert
  on public.nextway_editorial_cycles for insert
  with check (owner_profile_id = auth.uid());

drop policy if exists nextway_editorial_cycles_owner_update on public.nextway_editorial_cycles;
create policy nextway_editorial_cycles_owner_update
  on public.nextway_editorial_cycles for update
  using (owner_profile_id = auth.uid())
  with check (owner_profile_id = auth.uid());

create table if not exists public.nextway_editorial_variants (
  id uuid primary key default gen_random_uuid(),
  cycle_id uuid not null,
  owner_profile_id uuid not null references public.profiles(id) on delete cascade,
  destination text not null
    check (destination in ('facebook_page','linkedin_personal','linkedin_page','facebook_personal')),
  destination_account_id text,
  caption text not null default '',
  cta text not null default '',
  hashtags text[] not null default array[]::text[],
  content_hash text,
  scheduled_at timestamptz,
  timezone text not null default 'Europe/Rome',
  status text not null default 'draft'
    check (status in ('draft','quality_review','ready_for_human_approval','scheduled','blocked','failed','published','archived')),
  quality_checks jsonb not null default '{}'::jsonb,
  approved_by uuid references public.profiles(id),
  approved_at timestamptz,
  external_post_id text,
  external_post_url text,
  published_at timestamptz,
  analytics_snapshot jsonb not null default '{}'::jsonb,
  analytics_captured_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint nextway_editorial_variants_cycle_owner_fkey
    foreign key (cycle_id, owner_profile_id)
    references public.nextway_editorial_cycles(id, owner_profile_id)
    on delete cascade,
  constraint nextway_editorial_variants_cycle_destination_key unique (cycle_id, destination)
);

create index if not exists nextway_editorial_variants_owner_schedule_idx
  on public.nextway_editorial_variants(owner_profile_id, scheduled_at);

create index if not exists nextway_editorial_variants_owner_status_idx
  on public.nextway_editorial_variants(owner_profile_id, status);

alter table public.nextway_editorial_variants enable row level security;

drop policy if exists nextway_editorial_variants_owner_select on public.nextway_editorial_variants;
create policy nextway_editorial_variants_owner_select
  on public.nextway_editorial_variants for select
  using (owner_profile_id = auth.uid());

drop policy if exists nextway_editorial_variants_owner_insert on public.nextway_editorial_variants;
create policy nextway_editorial_variants_owner_insert
  on public.nextway_editorial_variants for insert
  with check (owner_profile_id = auth.uid());

drop policy if exists nextway_editorial_variants_owner_update on public.nextway_editorial_variants;
create policy nextway_editorial_variants_owner_update
  on public.nextway_editorial_variants for update
  using (owner_profile_id = auth.uid())
  with check (owner_profile_id = auth.uid());

comment on table public.nextway_editorial_settings is
  'Owner-scoped Editorial Agent settings. Publishing and paid AI generation are hard-disabled in the initial zero-budget phase.';
comment on table public.nextway_editorial_cycles is
  'Editorial content cycles, one planned cycle every 48 hours in Europe/Rome; image assets use zero-cost deterministic templates.';
comment on table public.nextway_editorial_variants is
  'Per-channel editorial variants. Published fields are reserved for a future explicitly authorized release; current publishing remains disabled.';
comment on column public.nextway_setter_messages.provider_message_id is
  'External provider message ID for inbound event idempotency; provider tokens and raw webhook payloads must never be stored here.';
