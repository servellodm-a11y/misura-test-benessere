-- NEXTWAY Meta OAuth: read-only discovery of Pages managed by the owner and linked Instagram Professional accounts.
-- No Facebook personal-profile access, no Instagram consumer accounts, and no publishing permissions in this phase.
create table if not exists public.nextway_meta_oauth_states (
  state_hash text primary key,
  owner_profile_id uuid not null references public.profiles(id) on delete cascade,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists nextway_meta_oauth_states_expiry_idx
  on public.nextway_meta_oauth_states (expires_at)
  where consumed_at is null;

create table if not exists public.nextway_meta_connections (
  owner_profile_id uuid primary key references public.profiles(id) on delete cascade,
  meta_user_id text not null,
  display_name text,
  access_token_ciphertext text not null,
  access_token_iv text not null,
  token_expires_at timestamptz,
  granted_scopes text[] not null default '{}'::text[],
  connected_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.nextway_meta_assets (
  id uuid primary key default gen_random_uuid(),
  owner_profile_id uuid not null references public.profiles(id) on delete cascade,
  asset_type text not null check (asset_type in ('facebook_page','instagram_professional')),
  external_id text not null,
  name text not null,
  username text,
  parent_page_id text,
  page_tasks text[] not null default '{}'::text[],
  access_token_ciphertext text not null,
  access_token_iv text not null,
  discovered_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_profile_id, asset_type, external_id)
);
create index if not exists nextway_meta_assets_owner_idx
  on public.nextway_meta_assets (owner_profile_id, asset_type, name);

alter table public.nextway_meta_oauth_states enable row level security;
alter table public.nextway_meta_connections enable row level security;
alter table public.nextway_meta_assets enable row level security;
revoke all on public.nextway_meta_oauth_states from public, anon, authenticated;
revoke all on public.nextway_meta_connections from public, anon, authenticated;
revoke all on public.nextway_meta_assets from public, anon, authenticated;
grant all on public.nextway_meta_oauth_states to service_role;
grant all on public.nextway_meta_connections to service_role;
grant all on public.nextway_meta_assets to service_role;

comment on table public.nextway_meta_oauth_states is
  'One-time hashed Meta OAuth state; server-only access.';
comment on table public.nextway_meta_connections is
  'Meta user token encrypted with AES-GCM; server-only access. Tokens are never exposed to the browser.';
comment on table public.nextway_meta_assets is
  'Encrypted Page access tokens for Pages managed by the owner and linked Instagram Professional assets; server-only access.';
