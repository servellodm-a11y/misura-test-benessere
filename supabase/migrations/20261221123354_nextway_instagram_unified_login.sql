-- Separate server-only storage for Instagram API with Unified Login.
create table if not exists public.nextway_instagram_unified_oauth_states (
  state_hash text primary key,
  owner_profile_id uuid not null references public.profiles(id) on delete cascade,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists nextway_instagram_unified_oauth_states_expiry_idx
  on public.nextway_instagram_unified_oauth_states (expires_at)
  where consumed_at is null;

create table if not exists public.nextway_instagram_unified_connections (
  owner_profile_id uuid primary key references public.profiles(id) on delete cascade,
  app_scoped_user_id text not null,
  client_business_id text not null,
  config_id text not null,
  access_token_ciphertext text not null,
  access_token_iv text not null,
  connected_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.nextway_instagram_unified_assets (
  id uuid primary key default gen_random_uuid(),
  owner_profile_id uuid not null references public.profiles(id) on delete cascade,
  external_id text not null,
  username text,
  discovered_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_profile_id, external_id)
);
create index if not exists nextway_instagram_unified_assets_owner_idx
  on public.nextway_instagram_unified_assets (owner_profile_id, username);

alter table public.nextway_instagram_unified_oauth_states enable row level security;
alter table public.nextway_instagram_unified_connections enable row level security;
alter table public.nextway_instagram_unified_assets enable row level security;
revoke all on public.nextway_instagram_unified_oauth_states from public, anon, authenticated;
revoke all on public.nextway_instagram_unified_connections from public, anon, authenticated;
revoke all on public.nextway_instagram_unified_assets from public, anon, authenticated;
grant all on public.nextway_instagram_unified_oauth_states to service_role;
grant all on public.nextway_instagram_unified_connections to service_role;
grant all on public.nextway_instagram_unified_assets to service_role;

comment on table public.nextway_instagram_unified_connections is
  'Encrypted Business Integration System User Access Token for Instagram Unified Login; server-only.';
comment on table public.nextway_instagram_unified_assets is
  'Instagram professional accounts explicitly shared with NEXTWAY through Unified Login; server-only.';
