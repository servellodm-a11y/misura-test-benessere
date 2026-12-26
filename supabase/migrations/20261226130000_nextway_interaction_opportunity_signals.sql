-- NEXTWAY interaction opportunity signals: candidate schema only.
-- Do not apply to TEST or official until the migration chain is reviewed and explicitly authorized.
-- No existing Lead, prospect identity, or social connection rows are modified.

begin;

do $$
begin
  if to_regclass('public.nextway_workspaces') is null
     or to_regclass('public.nextway_prospect_identity_archive') is null
     or to_regclass('public.nextway_leads') is null then
    raise exception 'NEXTWAY workspace, prospect identity archive, or Lead foundation is missing.';
  end if;
  if to_regprocedure('public.nextway_has_workspace_access(uuid,text[])') is null then
    raise exception 'NEXTWAY workspace access helper is missing.';
  end if;
end;
$$;

create table if not exists public.nextway_interaction_opportunity_signals (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.nextway_workspaces(id) on delete restrict,
  created_by uuid not null references auth.users(id) on delete restrict,
  source_prospect_identity_id uuid not null references public.nextway_prospect_identity_archive(id) on delete restrict,
  source_prospect_url text not null check (length(source_prospect_url) <= 2048 and source_prospect_url ~* '^https?://'),
  platform text not null check (platform in ('facebook','instagram','linkedin','other_public')),
  source_post_url text not null check (length(source_post_url) <= 2048 and source_post_url ~* '^https?://'),
  source_post_id text check (source_post_id is null or length(source_post_id) <= 240),
  comment_external_id text check (comment_external_id is null or length(comment_external_id) <= 240),
  comment_url text check (comment_url is null or (length(comment_url) <= 2048 and comment_url ~* '^https?://')),
  comment_excerpt text not null check (length(btrim(comment_excerpt)) between 1 and 1200),
  commenter_display_name text check (commenter_display_name is null or length(commenter_display_name) <= 240),
  commenter_profile_url text check (commenter_profile_url is null or (length(commenter_profile_url) <= 2048 and commenter_profile_url ~* '^https?://')),
  signal_type text not null check (signal_type in ('collaboration_interest','customer_information_request','not_relevant','uncertain')),
  evidence_excerpt text check (evidence_excerpt is null or length(evidence_excerpt) <= 700),
  collection_method text not null check (collection_method in ('manual_public_review','official_api')) ,
  identity_verification_status text not null default 'unverified'
    check (identity_verification_status in ('unverified','verified','rejected','not_identifiable')),
  review_status text not null default 'pending'
    check (review_status in ('pending','approved','rejected')),
  reviewed_by uuid references auth.users(id) on delete restrict,
  reviewed_at timestamptz,
  crm_lead_id uuid references public.nextway_leads(id) on delete set null,
  commented_at timestamptz,
  observed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint nextway_interaction_review_consistency check (
    (review_status = 'pending' and reviewed_by is null and reviewed_at is null)
    or (review_status in ('approved','rejected') and reviewed_by is not null and reviewed_at is not null)
  ),
  constraint nextway_interaction_crm_gate check (crm_lead_id is null or review_status = 'approved')
);

create unique index if not exists nextway_interaction_external_comment_uidx
  on public.nextway_interaction_opportunity_signals(workspace_id, platform, comment_external_id)
  where comment_external_id is not null;
create index if not exists nextway_interaction_review_queue_idx
  on public.nextway_interaction_opportunity_signals(workspace_id, review_status, observed_at desc);
create index if not exists nextway_interaction_source_prospect_idx
  on public.nextway_interaction_opportunity_signals(workspace_id, source_prospect_identity_id, observed_at desc);

alter table public.nextway_interaction_opportunity_signals enable row level security;
revoke all on public.nextway_interaction_opportunity_signals from public, anon;
revoke insert, update, delete on public.nextway_interaction_opportunity_signals from authenticated;
grant select on public.nextway_interaction_opportunity_signals to authenticated;
grant all on public.nextway_interaction_opportunity_signals to service_role;

drop policy if exists nextway_interaction_signals_workspace_read on public.nextway_interaction_opportunity_signals;
create policy nextway_interaction_signals_workspace_read
  on public.nextway_interaction_opportunity_signals
  for select to authenticated
  using (
    public.nextway_has_workspace_access(
      workspace_id,
      array['workspace_owner','workspace_admin','workspace_manager','workspace_member','workspace_viewer']::text[]
    )
  );

comment on table public.nextway_interaction_opportunity_signals is
  'NEXTWAY provisional public interaction signals. Keeps prospect-to-post-to-comment provenance; never creates a CRM Lead automatically.';
comment on column public.nextway_interaction_opportunity_signals.comment_excerpt is
  'Minimal relevant excerpt only; do not store private messages, sensitive data, or full conversation threads.';
comment on column public.nextway_interaction_opportunity_signals.crm_lead_id is
  'Null until a reviewed signal is manually and explicitly promoted to a CRM Lead.';

commit;