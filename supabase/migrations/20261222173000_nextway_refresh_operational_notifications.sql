-- Refresh an existing notification when its source activity is rescheduled.
-- Keep one notification per source event, but make the latest change visible again.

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
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if p_owner_profile_id is null or p_source_id is null then return; end if;

  insert into public.nextway_notifications(
    owner_profile_id, area, event_type, title, body, target_url,
    source_table, source_id, event_key
  ) values (
    p_owner_profile_id, p_area, p_event_type, left(p_title,180),
    left(coalesce(p_body,''),500), p_target_url, p_source_table,
    p_source_id, p_source_table || ':' || p_source_id::text || ':' || p_event_type
  )
  on conflict (owner_profile_id, event_key) do update
    set area = excluded.area,
        title = excluded.title,
        body = excluded.body,
        target_url = excluded.target_url,
        source_table = excluded.source_table,
        source_id = excluded.source_id,
        created_at = now(),
        read_at = null;
end;
$$;

revoke all on function public.nextway_emit_notification(uuid,text,text,text,text,text,text,uuid)
  from public, anon, authenticated;

comment on function public.nextway_emit_notification(uuid,text,text,text,text,text,text,uuid) is
  'Creates an owner-only notification and refreshes it as unread when the same source event is updated.';
