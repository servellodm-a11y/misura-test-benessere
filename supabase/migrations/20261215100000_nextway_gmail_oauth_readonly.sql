-- Gmail OAuth read-only: token cifrati e stato OAuth monouso.
-- Nessuna lettura/scrittura diretta da client autenticati; solo Edge Functions con service role.
create table if not exists public.nextway_gmail_oauth_states (
  state_hash text primary key check (char_length(state_hash) = 64),
  owner_profile_id uuid not null references public.profiles(id) on delete cascade,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists nextway_gmail_oauth_states_expiry_idx
  on public.nextway_gmail_oauth_states (expires_at);

create table if not exists public.nextway_gmail_connections (
  owner_profile_id uuid primary key references public.profiles(id) on delete cascade,
  google_email text not null check (char_length(google_email) <= 254),
  access_token_ciphertext text not null,
  access_token_iv text not null,
  refresh_token_ciphertext text not null,
  refresh_token_iv text not null,
  token_expires_at timestamptz not null,
  granted_scopes text[] not null default array[]::text[],
  connected_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.nextway_gmail_oauth_states enable row level security;
alter table public.nextway_gmail_connections enable row level security;
revoke all on public.nextway_gmail_oauth_states from anon, authenticated;
revoke all on public.nextway_gmail_connections from anon, authenticated;
grant all on public.nextway_gmail_oauth_states to service_role;
grant all on public.nextway_gmail_connections to service_role;
