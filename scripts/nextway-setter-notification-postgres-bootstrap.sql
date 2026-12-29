create table public.nextway_notifications (
  id bigserial primary key,
  owner_profile_id uuid not null,
  area text not null,
  event_type text not null,
  title text not null,
  body text not null,
  target_url text not null,
  source_table text not null check (source_table in (
    'nextway_lead_public_evidence',
    'nextway_setter_messages',
    'nextway_lead_conversion_requests',
    'nextway_lead_activities',
    'nextway_personal_branding_posts'
  )),
  source_id uuid not null,
  created_at timestamptz not null default now(),
  read_at timestamptz
);

create or replace function public.nextway_emit_notification(
  p_owner_profile_id uuid,
  p_area text,
  p_event_type text,
  p_title text,
  p_body text,
  p_target_url text,
  p_source_table text,
  p_source_id uuid
) returns void
language sql
as $$
  insert into public.nextway_notifications (
    owner_profile_id, area, event_type, title, body, target_url, source_table, source_id
  ) values (
    p_owner_profile_id, p_area, p_event_type, p_title, p_body, p_target_url, p_source_table, p_source_id
  );
$$;

create table public.nextway_setter_appointments (
  id uuid primary key,
  owner_profile_id uuid not null,
  conversation_id uuid not null,
  status text not null,
  scheduled_at timestamptz not null
);

create table public.nextway_setter_followups (
  id uuid primary key,
  owner_profile_id uuid not null,
  conversation_id uuid not null,
  status text not null,
  due_at timestamptz not null,
  instructions text
);
