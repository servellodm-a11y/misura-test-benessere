-- Secure manual review workflow for Lead conversion requests.
create or replace function public.nextway_review_lead_conversion_request(
  p_request_id uuid,
  p_decision text,
  p_review_notes text default null
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $function$
declare
  v_actor uuid := auth.uid();
  v_request public.nextway_lead_conversion_requests%rowtype;
  v_status text;
  v_notes text := nullif(btrim(coalesce(p_review_notes, '')), '');
begin
  if v_actor is null then
    raise exception 'Autenticazione richiesta.';
  end if;
  if not coalesce(public.nextway_is_platform_admin(), false) then
    raise exception 'Operazione riservata al platform_admin.';
  end if;
  if p_request_id is null then
    raise exception 'Identificativo richiesta mancante.';
  end if;
  if p_decision is null or p_decision not in ('approve', 'reject') then
    raise exception 'Decisione non valida.';
  end if;
  if p_decision = 'reject' and (v_notes is null or char_length(v_notes) > 1000) then
    raise exception 'La motivazione del rifiuto è obbligatoria (massimo 1.000 caratteri).';
  end if;
  if v_notes is not null and char_length(v_notes) > 1000 then
    raise exception 'La nota di revisione supera 1.000 caratteri.';
  end if;

  select * into v_request
  from public.nextway_lead_conversion_requests
  where id = p_request_id
  for update;

  if not found then
    raise exception 'Richiesta di conversione non trovata.';
  end if;
  if v_request.status <> 'pending' then
    raise exception 'La richiesta non è più in attesa di revisione.';
  end if;

  v_status := case when p_decision = 'approve' then 'ready_for_activation' else 'rejected' end;

  update public.nextway_lead_conversion_requests
  set status = v_status,
      reviewed_by = v_actor,
      reviewed_at = clock_timestamp(),
      review_notes = v_notes
  where id = p_request_id;

  return jsonb_build_object(
    'success', true,
    'request_id', p_request_id,
    'status', v_status,
    'reviewed_at', clock_timestamp()
  );
end;
$function$;

revoke all on function public.nextway_review_lead_conversion_request(uuid, text, text) from public;
revoke all on function public.nextway_review_lead_conversion_request(uuid, text, text) from anon;
grant execute on function public.nextway_review_lead_conversion_request(uuid, text, text) to authenticated;

-- Conversion review alerts belong to active platform administrators, not the
-- Lead owner, who may be a workspace member without administrative access.
create or replace function public.nextway_notify_conversion_request()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  v_admin_id uuid;
begin
  if new.status <> 'pending' then
    return new;
  end if;

  for v_admin_id in
    select p.id
    from public.profiles p
    where p.role::text = 'platform_admin'
      and p.active is true
  loop
    perform public.nextway_emit_notification(
      v_admin_id,
      'admin',
      'lead_conversion_pending',
      'Richiesta di conversione da esaminare',
      'Una richiesta di conversione Lead è in attesa di verifica amministrativa.',
      '/nextway-admin.html',
      'nextway_lead_conversion_requests',
      new.id
    );
  end loop;

  return new;
end;
$function$;
