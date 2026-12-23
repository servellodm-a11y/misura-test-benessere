-- Require active profiles before consuming API rate-limit quota.
-- Existing authenticated callers and scope/unit limits are preserved.
create or replace function public.nextway_consume_api_rate_limit(
  p_scope text,
  p_units integer default 1
)
returns table(allowed boolean, remaining integer, reset_at timestamptz)
language plpgsql
security definer
set search_path to 'pg_catalog', 'public'
as $function$
declare
  v_user_id uuid := auth.uid();
  v_limit integer;
  v_window_start timestamptz;
  v_count integer;
begin
  if v_user_id is null then
    raise exception 'Autenticazione richiesta' using errcode = '28000';
  end if;

  if not public.nextway_is_profile_active() then
    raise exception 'Profilo non attivo' using errcode = '42501';
  end if;

  if p_units is null or p_units < 1 or p_units > 5 then
    raise exception 'Numero di unità non valido' using errcode = '22023';
  end if;

  case p_scope
    when 'ai_setter' then
      v_limit := 5;
      if p_units <> 1 then
        raise exception 'Unità non valide per AI Setter' using errcode = '22023';
      end if;
    when 'public_search' then
      v_limit := 10;
    else
      raise exception 'Ambito rate limit non valido' using errcode = '22023';
  end case;

  v_window_start := to_timestamp(
    floor(extract(epoch from clock_timestamp()) / 60) * 60
  );

  insert into public.nextway_api_rate_limits as current_limit
    (user_id, scope, window_start, request_count, updated_at)
  values
    (v_user_id, p_scope, v_window_start, p_units, clock_timestamp())
  on conflict (user_id, scope) do update
    set window_start = excluded.window_start,
        request_count = case
          when current_limit.window_start = excluded.window_start
            then least(current_limit.request_count + excluded.request_count, v_limit + 1)
          else excluded.request_count
        end,
        updated_at = clock_timestamp()
  returning request_count into v_count;

  return query
    select
      (v_count <= v_limit),
      greatest(v_limit - v_count, 0),
      v_window_start + interval '60 seconds';
end;
$function$;

revoke all on function public.nextway_consume_api_rate_limit(text, integer) from public, anon;
grant execute on function public.nextway_consume_api_rate_limit(text, integer) to authenticated;
