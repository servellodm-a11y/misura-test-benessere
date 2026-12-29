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
      '/nextway-admin.html?conversionRequestId=' || new.id::text,
      'nextway_lead_conversion_requests',
      new.id
    );
  end loop;

  return new;
end;
$function$;

-- Resolve the Calendly inbox alert as soon as the event is explicitly handled.
create or replace function public.nextway_resolve_calendly_inbox_notification()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
begin
  if new.processing_status in ('matched', 'processed', 'ignored')
     and old.processing_status is distinct from new.processing_status then
    update public.nextway_notifications
    set read_at = coalesce(read_at, now())
    where owner_profile_id = new.owner_profile_id
      and source_table = 'nextway_calendly_webhook_events'
      and source_id = new.id
      and event_type = 'calendly_event_unmatched'
      and read_at is null;
  end if;
  return new;
end;
$function$;

drop trigger if exists nextway_calendly_resolve_inbox_notification
  on public.nextway_calendly_webhook_events;
create trigger nextway_calendly_resolve_inbox_notification
after update of processing_status on public.nextway_calendly_webhook_events
for each row execute function public.nextway_resolve_calendly_inbox_notification();

-- Social scheduling notifications are reminders only. They never publish content.
create or replace function public.nextway_notify_facebook_personal_post_scheduled()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  should_notify boolean := false;
begin
  if tg_op = 'INSERT' then
    should_notify := new.status = 'scheduled' and new.scheduled_at is not null;
  elsif tg_op = 'UPDATE' then
    should_notify := new.status = 'scheduled' and new.scheduled_at is not null
      and (old.status is distinct from new.status or old.scheduled_at is distinct from new.scheduled_at);
    if old.status = 'scheduled' and new.status <> 'scheduled' then
      update public.nextway_notifications set read_at = coalesce(read_at, now())
      where owner_profile_id = new.owner_profile_id
        and source_table = 'nextway_facebook_personal_posts' and source_id = new.id
        and event_type = 'facebook_post_scheduled' and read_at is null;
    end if;
  end if;
  if should_notify then
    perform public.nextway_emit_notification(
      new.owner_profile_id, 'personal_branding', 'facebook_post_scheduled',
      'Promemoria contenuto Facebook',
      'Hai un contenuto Facebook inserito nel calendario. La pubblicazione resta manuale: NEXTWAY non pubblica sul tuo profilo.',
      '/area-personal-branding/', 'nextway_facebook_personal_posts', new.id
    );
  end if;
  return new;
end;
$function$;

drop trigger if exists nextway_facebook_personal_post_notification
  on public.nextway_facebook_personal_posts;
create trigger nextway_facebook_personal_post_notification
after insert or update of status, scheduled_at on public.nextway_facebook_personal_posts
for each row execute function public.nextway_notify_facebook_personal_post_scheduled();

create or replace function public.nextway_notify_linkedin_post_scheduled()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
declare
  should_notify boolean := false;
begin
  if tg_op = 'INSERT' then
    should_notify := new.status = 'scheduled' and new.scheduled_at is not null;
  elsif tg_op = 'UPDATE' then
    should_notify := new.status = 'scheduled' and new.scheduled_at is not null
      and (old.status is distinct from new.status or old.scheduled_at is distinct from new.scheduled_at);
    if old.status = 'scheduled' and new.status <> 'scheduled' then
      update public.nextway_notifications set read_at = coalesce(read_at, now())
      where owner_profile_id = new.owner_profile_id
        and source_table = 'nextway_linkedin_scheduled_posts' and source_id = new.id
        and event_type = 'linkedin_post_scheduled' and read_at is null;
    end if;
  end if;
  if should_notify then
    perform public.nextway_emit_notification(
      new.owner_profile_id, 'personal_branding', 'linkedin_post_scheduled',
      'Promemoria contenuto LinkedIn',
      'Hai un contenuto LinkedIn autorizzato e inserito nel calendario. Questa notifica non avvia la pubblicazione.',
      '/area-personal-branding/', 'nextway_linkedin_scheduled_posts', new.id
    );
  end if;
  return new;
end;
$function$;

drop trigger if exists nextway_linkedin_post_notification
  on public.nextway_linkedin_scheduled_posts;
create trigger nextway_linkedin_post_notification
after insert or update of status, scheduled_at on public.nextway_linkedin_scheduled_posts
for each row execute function public.nextway_notify_linkedin_post_scheduled();

-- Deep-link Calendly notifications to the exact event in the central calendar.
create or replace function public.nextway_notify_calendly_inbox_event()
returns trigger
language plpgsql
security definer
set search_path = 'public', 'pg_temp'
as $function$
declare
  v_title text;
  v_body text;
begin
  if new.processing_status <> 'unmatched' then return new; end if;
  v_title := case new.event_type
    when 'invitee.created' then 'Nuovo appuntamento Calendly'
    when 'invitee.canceled' then 'Appuntamento Calendly cancellato'
    when 'invitee_no_show.created' then 'No-show Calendly registrato'
    when 'invitee_no_show.deleted' then 'No-show Calendly rimosso'
    else 'Nuovo evento Calendly' end;
  v_body := case when new.scheduled_start_time is not null then
    'È arrivato un evento Calendly da verificare. Appuntamento: ' ||
    to_char(new.scheduled_start_time at time zone 'Europe/Rome','DD/MM/YYYY HH24:MI') ||
    '. Associa manualmente l''evento alla conversazione corretta. Nessuna conferma o messaggio è stato inviato.'
    else 'È arrivato un evento Calendly da verificare. Associa manualmente l''evento alla conversazione corretta. Nessuna conferma o messaggio è stato inviato.'
    end;
  perform public.nextway_emit_notification(
    new.owner_profile_id,'calendar','calendly_event_unmatched',
    v_title,v_body,
    '/nextway-calendar.html?calendlyEventId=' || new.id::text,
    'nextway_calendly_webhook_events',new.id
  );
  return new;
end;
$function$;

-- Deep-link scheduled editorial content to its exact post in Personal Branding.
create or replace function public.nextway_notify_scheduled_branding_post()
returns trigger
language plpgsql
security definer
set search_path = 'public', 'pg_temp'
as $function$
declare
  should_notify boolean := false;
begin
  if tg_op = 'INSERT' then
    should_notify := (new.status = 'scheduled' and new.scheduled_at is not null);
  elsif tg_op = 'UPDATE' then
    should_notify := (
      new.status = 'scheduled'
      and new.scheduled_at is not null
      and (old.status is distinct from new.status or old.scheduled_at is distinct from new.scheduled_at)
    );
  end if;
  if should_notify then
    perform public.nextway_emit_notification(
      new.owner_profile_id,'personal_branding','branding_post_scheduled',
      'Contenuto inserito nel calendario editoriale',
      'Un contenuto è stato programmato nel calendario editoriale. Nessuna pubblicazione automatica è stata avviata.',
      '/area-personal-branding/?postId=' || new.id::text,
      'nextway_personal_branding_posts',new.id
    );
  end if;
  return new;
end;
$function$;


-- Trigger-only SECURITY DEFINER functions are not public RPC endpoints.
-- PostgreSQL invokes them through their attached triggers; callers must not
-- be able to invoke them directly through the Supabase Data API.
revoke all on function public.nextway_notify_conversion_request() from public, anon, authenticated;
revoke all on function public.nextway_resolve_calendly_inbox_notification() from public, anon, authenticated;
revoke all on function public.nextway_notify_facebook_personal_post_scheduled() from public, anon, authenticated;
revoke all on function public.nextway_notify_linkedin_post_scheduled() from public, anon, authenticated;
revoke all on function public.nextway_notify_calendly_inbox_event() from public, anon, authenticated;
revoke all on function public.nextway_notify_scheduled_branding_post() from public, anon, authenticated;
