-- Secure Meta inbound-message intake foundation. Unmatched events remain owner-scoped
-- until a human links the sender to a verified CRM conversation.
create table if not exists public.nextway_social_conversation_links (
  id uuid primary key default gen_random_uuid(),
  owner_profile_id uuid not null references public.profiles(id) on delete cascade,
  provider text not null default 'meta' check (provider='meta'),
  provider_account_id text not null,
  provider_conversation_id text not null,
  conversation_id uuid not null,
  linked_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint nextway_social_conversation_links_conversation_owner_fkey
    foreign key (conversation_id,owner_profile_id)
    references public.nextway_setter_conversations(id,owner_profile_id)
    on delete cascade,
  constraint nextway_social_conversation_links_provider_account_conversation_key
    unique(provider,provider_account_id,provider_conversation_id)
);

create index if not exists nextway_social_conversation_links_owner_idx
  on public.nextway_social_conversation_links(owner_profile_id,created_at desc);

create table if not exists public.nextway_social_inbound_events (
  id uuid primary key default gen_random_uuid(),
  owner_profile_id uuid not null references public.profiles(id) on delete cascade,
  provider text not null default 'meta' check (provider='meta'),
  provider_account_id text not null,
  provider_conversation_id text not null,
  provider_message_id text not null,
  sender_external_id text not null,
  message_content text not null default '',
  payload_type text not null default 'text',
  attachment_metadata jsonb not null default '[]'::jsonb,
  occurred_at timestamptz,
  processing_status text not null default 'unmatched'
    check (processing_status in ('unmatched','processed','ignored','failed')),
  matched_conversation_id uuid,
  error_code text,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  constraint nextway_social_inbound_events_provider_message_key
    unique(provider,provider_account_id,provider_message_id),
  constraint nextway_social_inbound_events_matched_conversation_owner_fkey
    foreign key (matched_conversation_id,owner_profile_id)
    references public.nextway_setter_conversations(id,owner_profile_id)
    on delete set null
);

create index if not exists nextway_social_inbound_events_owner_status_idx
  on public.nextway_social_inbound_events(owner_profile_id,processing_status,received_at desc);

alter table public.nextway_social_conversation_links enable row level security;
alter table public.nextway_social_inbound_events enable row level security;

drop policy if exists nextway_social_links_owner_select on public.nextway_social_conversation_links;
create policy nextway_social_links_owner_select
on public.nextway_social_conversation_links for select to authenticated
using (owner_profile_id=(select auth.uid()));

drop policy if exists nextway_social_links_owner_insert on public.nextway_social_conversation_links;
create policy nextway_social_links_owner_insert
on public.nextway_social_conversation_links for insert to authenticated
with check (
  owner_profile_id=(select auth.uid())
  and exists (
    select 1 from public.nextway_meta_assets a
    where a.owner_profile_id=(select auth.uid())
      and a.external_id=provider_account_id
  )
);

drop policy if exists nextway_social_links_owner_update on public.nextway_social_conversation_links;
create policy nextway_social_links_owner_update
on public.nextway_social_conversation_links for update to authenticated
using (owner_profile_id=(select auth.uid()))
with check (
  owner_profile_id=(select auth.uid())
  and exists (
    select 1 from public.nextway_meta_assets a
    where a.owner_profile_id=(select auth.uid())
      and a.external_id=provider_account_id
  )
);

drop policy if exists nextway_social_events_owner_select on public.nextway_social_inbound_events;
create policy nextway_social_events_owner_select
on public.nextway_social_inbound_events for select to authenticated
using (owner_profile_id=(select auth.uid()));

drop policy if exists nextway_social_events_owner_update on public.nextway_social_inbound_events;
create policy nextway_social_events_owner_update
on public.nextway_social_inbound_events for update to authenticated
using (owner_profile_id=(select auth.uid()))
with check (owner_profile_id=(select auth.uid()));

revoke all on table public.nextway_social_conversation_links from anon;
revoke all on table public.nextway_social_inbound_events from anon;
grant select,insert,update on table public.nextway_social_conversation_links to authenticated;
grant select,update on table public.nextway_social_inbound_events to authenticated;

comment on table public.nextway_social_conversation_links is
  'Human-verified mapping between Meta account/sender IDs and a NEXTWAY CRM conversation.';
comment on table public.nextway_social_inbound_events is
  'Minimal Meta webhook inbox. Stores message text and limited attachment metadata only; no raw webhook payload or provider token.';
