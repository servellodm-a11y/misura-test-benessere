-- LinkedIn OIDC: LinkedIn does not echo the optional OIDC nonce claim.
-- Keep CSRF/replay protection through the hashed, expiring, single-use OAuth state.
alter table public.nextway_linkedin_oauth_states drop column if exists nonce_hash;
comment on table public.nextway_linkedin_oauth_states is
  'One-time hashed, expiring OAuth state records; server-only access.';
