create table if not exists public.nextway_instagram_unified_webhook_status (
  owner_profile_id uuid primary key references public.profiles(id) on delete cascade,
  status text not null default 'not_configured' check (status in ('active','failed','not_configured')),
  subscribed_accounts integer not null default 0 check (subscribed_accounts >= 0),
  error_code text,
  updated_at timestamptz not null default now()
);

alter table public.nextway_instagram_unified_webhook_status enable row level security;
revoke all on public.nextway_instagram_unified_webhook_status from anon, authenticated;
grant all on public.nextway_instagram_unified_webhook_status to service_role;
