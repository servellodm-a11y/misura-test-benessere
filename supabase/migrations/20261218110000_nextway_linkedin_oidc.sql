-- LinkedIn OpenID Connect storage for NEXTWAY TEST only.
create table if not exists public.nextway_linkedin_oauth_states (
  state_hash text primary key,
  owner_profile_id uuid not null references public.profiles(id) on delete cascade,
  nonce_hash text not null,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists nextway_linkedin_oauth_states_expiry_idx
  on public.nextway_linkedin_oauth_states (expires_at)
  where consumed_at is null;

create table if not exists public.nextway_linkedin_connections (
  owner_profile_id uuid primary key references public.profiles(id) on delete cascade,
  linkedin_subject text not null unique,
  display_name text,
  email text,
  email_verified boolean,
  picture_url text,
  access_token_ciphertext text not null,
  access_token_iv text not null,
  token_expires_at timestamptz not null,
  granted_scopes text[] not null default array['openid','profile','email']::text[],
  connected_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.nextway_linkedin_oauth_states enable row level security;
alter table public.nextway_linkedin_connections enable row level security;
revoke all on public.nextway_linkedin_oauth_states from anon, authenticated;
revoke all on public.nextway_linkedin_connections from anon, authenticated;
grant all on public.nextway_linkedin_oauth_states to service_role;
grant all on public.nextway_linkedin_connections to service_role;

comment on table public.nextway_linkedin_oauth_states is
  'One-time hashed OAuth state and OIDC nonce records; server-only access.';
comment on table public.nextway_linkedin_connections is
  'LinkedIn OIDC connection metadata and AES-GCM encrypted access token; server-only access.';
