-- Consolidated official notification behavior.
alter table public.nextway_editorial_cycles
  add column if not exists review_notified_at timestamptz;

create index if not exists nextway_editorial_cycles_review_due_idx
  on public.nextway_editorial_cycles(cycle_scheduled_at)
  where status='ready_for_human_approval'
    and review_notified_at is null
    and cycle_scheduled_at is not null;

-- Requires the canonical editorial, social inbox and Calendly tables to exist.
-- No cron scheduling, outbound messages, emails, calendar writes or publishing.

alter table public.nextway_notifications
  drop constraint if exists nextway_notifications_area_check;
alter table public.nextway_notifications
  add constraint nextway_notifications_area_check
  check (area = any (array[
    'evidence'::text,'setter'::text,'admin'::text,'lead'::text,
    'personal_branding'::text,'editorial'::text,'crm'::text,'calendar'::text
  ]));

alter table public.nextway_notifications
  drop constraint if exists nextway_notifications_source_table_check;
alter table public.nextway_notifications
  add constraint nextway_notifications_source_table_check
  check (source_table = any (array[
    'nextway_lead_public_evidence'::text,
    'nextway_setter_messages'::text,
    'nextway_lead_conversion_requests'::text,
    'nextway_lead_activities'::text,
    'nextway_personal_branding_posts'::text,
    'nextway_setter_appointments'::text,
    'nextway_setter_followups'::text,
    'nextway_calendly_webhook_events'::text
  ]));

create or replace function public.nextway_notify_incoming_setter_message()
returns trigger
language plpgsql
security definer
set search_path to 'public','pg_temp'
as $function$
begin
  if new.direction='incoming' then
    perform public.nextway_emit_notification(
      new.owner_profile_id,'setter','setter_incoming_message',
      'Nuova risposta ricevuta',
      'È arrivata una nuova risposta nella conversazione AI Setter. Apri la conversazione per leggerla e valutare il prossimo passo. Nessun messaggio è stato inviato.',
      '/nextway-ai.html?setterConversationId='||new.conversation_id::text||'#nw-setter',
      'nextway_setter_messages',new.id
    );
  end if;
  return new;
end;
$function$;
revoke all on function public.nextway_notify_incoming_setter_message() from public,anon,authenticated;

-- Pending follow-ups are notified only by the due-time worker, never on creation.
create or replace function public.nextway_notify_setter_followup()
returns trigger
language plpgsql
security definer
set search_path to 'public','pg_temp'
as $function$
declare
  notification_title text;
  notification_body text;
begin
  if tg_op='INSERT' then return new; end if;
  if old.status is not distinct from new.status
     or new.status not in ('completed','cancelled') then
    return new;
  end if;

  notification_title := case when new.status='completed'
    then 'Follow-up AI Setter completato' else 'Follow-up AI Setter annullato' end;
  notification_body := 'Scadenza prevista: '||
    to_char(new.due_at at time zone 'Europe/Rome','DD/MM/YYYY HH24:MI')||
    '. Stato: '||new.status||
    case when nullif(trim(coalesce(new.instructions,'')),'') is not null
      then '. Nota: '||left(trim(new.instructions),300)
      else '. Apri la conversazione per consultare i dettagli.' end;

  perform public.nextway_emit_notification(
    new.owner_profile_id,'setter','setter_followup_updated',
    notification_title,notification_body,
    '/nextway-ai.html?setterConversationId='||new.conversation_id::text||'#nw-setter',
    'nextway_setter_followups',new.id
  );
  return new;
end;
$function$;
revoke all on function public.nextway_notify_setter_followup() from public,anon,authenticated;

-- Existing official CRM trigger sent a notification immediately on insert.
-- The due worker is now the sole creator of open-task due notifications.
create or replace function public.nextway_notify_lead_task()
returns trigger
language plpgsql
security definer
set search_path to 'public','pg_temp'
as $function$
declare
  v_owner uuid;
  v_id uuid;
begin
  if tg_op='DELETE' then
    v_owner:=old.owner_profile_id;
    v_id:=old.id;
    update public.nextway_notifications
      set read_at=coalesce(read_at,now())
      where owner_profile_id=v_owner
        and source_table='nextway_lead_activities'
        and source_id=v_id
        and event_type in ('lead_task_due','lead_activity_due')
        and read_at is null;
    return old;
  end if;

  if tg_op='UPDATE' and (
    old.next_action_at is distinct from new.next_action_at
    or old.next_action_status is distinct from new.next_action_status
  ) then
    update public.nextway_notifications
      set read_at=coalesce(read_at,now())
      where owner_profile_id=new.owner_profile_id
        and source_table='nextway_lead_activities'
        and source_id=new.id
        and event_type in ('lead_task_due','lead_activity_due')
        and read_at is null;
  end if;
  return new;
end;
$function$;
revoke all on function public.nextway_notify_lead_task() from public,anon,authenticated;

drop trigger if exists nextway_lead_task_notification on public.nextway_lead_activities;
create trigger nextway_lead_task_notification
after insert or delete or update of next_action_at,next_action_status
on public.nextway_lead_activities
for each row execute function public.nextway_notify_lead_task();

create or replace function public.nextway_reset_lead_activity_due_notification()
returns trigger
language plpgsql
set search_path to 'public','pg_temp'
as $function$
begin
  if new.next_action_status='open' and (
    old.next_action_at is distinct from new.next_action_at
    or old.next_action_status is distinct from new.next_action_status
  ) then
    new.next_action_notified_at:=null;
  end if;
  return new;
end;
$function$;

drop trigger if exists nextway_reset_lead_activity_due_notification on public.nextway_lead_activities;
create trigger nextway_reset_lead_activity_due_notification
before update of next_action_at,next_action_status
on public.nextway_lead_activities
for each row execute function public.nextway_reset_lead_activity_due_notification();

create or replace function public.nextway_emit_due_setter_followup_notifications()
returns integer
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_followup record;
  v_count integer := 0;
begin
  for v_followup in
    select f.id, f.owner_profile_id, f.conversation_id, f.due_at, f.instructions
    from public.nextway_setter_followups f
    join public.nextway_setter_conversations c
      on c.id = f.conversation_id
     and c.owner_profile_id = f.owner_profile_id
    left join public.nextway_leads l
      on l.id = c.lead_id
     and l.owner_profile_id = c.owner_profile_id
    where f.status = 'pending'
      and f.notified_at is null
      and f.due_at <= now()
      and (c.lead_id is null or coalesce(l.is_test, false) = false)
    order by f.due_at asc
    for update of f skip locked
  loop
    perform public.nextway_emit_notification(
      v_followup.owner_profile_id,
      'setter',
      'setter_followup_due',
      'Follow-up da gestire',
      coalesce(nullif(v_followup.instructions, ''), 'È arrivato il momento di verificare questa conversazione e valutare il prossimo passo.'),
      '/nextway-ai.html?setterConversationId=' || v_followup.conversation_id::text || '#nw-setter',
      'nextway_setter_followups',
      v_followup.id
    );

    update public.nextway_setter_followups
      set notified_at = now()
      where id = v_followup.id
        and owner_profile_id = v_followup.owner_profile_id
        and notified_at is null;

    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$function$;
revoke all on function public.nextway_emit_due_setter_followup_notifications() from public,anon,authenticated;

create or replace function public.nextway_emit_due_lead_activity_notifications()
returns integer
language plpgsql
security definer
set search_path to 'public','pg_temp'
as $function$
declare
  v_activity record;
  v_count integer:=0;
begin
  for v_activity in
    select a.id,a.owner_profile_id,a.lead_id,a.subject,a.next_action_at,l.display_name
    from public.nextway_lead_activities a
    join public.nextway_leads l on l.id=a.lead_id and l.owner_profile_id=a.owner_profile_id
    where a.next_action_status='open' and a.next_action_at is not null
      and a.next_action_at<=now() and a.next_action_notified_at is null
      and l.archived_at is null
      and coalesce(l.is_test,false)=false
    order by a.next_action_at asc
    for update of a skip locked
  loop
    perform public.nextway_emit_notification(
      v_activity.owner_profile_id,'crm','lead_activity_due',
      'Attività CRM da gestire',
      'È in scadenza l’attività "'||left(v_activity.subject,140)||
      '" relativa a '||left(coalesce(v_activity.display_name,'un Lead'),120)||
      '. Scadenza: '||to_char(v_activity.next_action_at at time zone 'Europe/Rome','DD/MM/YYYY HH24:MI')||
      '. Apri Gestione Lead per consultare e aggiornare l’attività.',
      '/nextway-ai.html#centralProspectsPanel',
      'nextway_lead_activities',v_activity.id
    );
    update public.nextway_lead_activities set next_action_notified_at=now()
      where id=v_activity.id and owner_profile_id=v_activity.owner_profile_id
        and next_action_notified_at is null;
    v_count:=v_count+1;
  end loop;
  return v_count;
end;
$function$;
revoke all on function public.nextway_emit_due_lead_activity_notifications() from public,anon,authenticated;

create or replace function public.nextway_emit_due_editorial_cycle_review_notifications()
returns integer
language plpgsql
security invoker
set search_path to 'public','pg_temp'
as $function$
declare
  v_cycle record;
  v_count integer:=0;
begin
  for v_cycle in
    select c.id,c.owner_profile_id,c.pillar,c.theme,c.cycle_scheduled_at
    from public.nextway_editorial_cycles c
    join public.nextway_editorial_settings s on s.owner_profile_id=c.owner_profile_id
    where c.status='ready_for_human_approval'
      and c.review_notified_at is null
      and c.cycle_scheduled_at is not null
      and c.cycle_scheduled_at<=now()+interval '1 hour'
      and s.cadence_hours=48 and s.timezone='Europe/Rome'
      and s.publishing_enabled=false and s.human_approval_required=true
      and (select count(*) from public.nextway_editorial_variants v
           where v.cycle_id=c.id and v.owner_profile_id=c.owner_profile_id
             and v.status='ready_for_human_approval')=4
    order by c.cycle_scheduled_at asc
    for update of c skip locked
  loop
    perform public.nextway_emit_notification(
      v_cycle.owner_profile_id,'editorial','editorial_cycle_review_due',
      'Revisione editoriale in programma',
      'Il ciclo "'||left(v_cycle.theme,120)||'" ('||v_cycle.pillar||
      ') è pianificato per '||
      to_char(v_cycle.cycle_scheduled_at at time zone 'Europe/Rome','DD/MM/YYYY HH24:MI')||
      '. Apri NEXTWAY per rivedere e approvare manualmente le quattro bozze. Nessuna pubblicazione automatica è attiva.',
      '/nextway-ai.html#nw-editorial-agent',
      'nextway_editorial_cycles',v_cycle.id
    );
    update public.nextway_editorial_cycles set review_notified_at=now()
      where id=v_cycle.id and owner_profile_id=v_cycle.owner_profile_id
        and review_notified_at is null;
    v_count:=v_count+1;
  end loop;
  return v_count;
end;
$function$;
revoke all on function public.nextway_emit_due_editorial_cycle_review_notifications() from public,anon,authenticated;

create or replace function public.nextway_notify_calendly_inbox_event()
returns trigger
language plpgsql
security definer
set search_path to 'public','pg_temp'
as $function$
declare
  v_title text;
  v_body text;
begin
  if new.processing_status<>'unmatched' then return new; end if;
  v_title:=case new.event_type
    when 'invitee.created' then 'Nuovo appuntamento Calendly'
    when 'invitee.canceled' then 'Appuntamento Calendly cancellato'
    when 'invitee_no_show.created' then 'No-show Calendly registrato'
    when 'invitee_no_show.deleted' then 'No-show Calendly rimosso'
    else 'Nuovo evento Calendly' end;
  v_body:=case when new.scheduled_start_time is not null then
    'È arrivato un evento Calendly da verificare. Appuntamento: '||
    to_char(new.scheduled_start_time at time zone 'Europe/Rome','DD/MM/YYYY HH24:MI')||
    '. Associa manualmente l''evento alla conversazione corretta. Nessuna conferma o messaggio è stato inviato.'
    else 'È arrivato un evento Calendly da verificare. Associa manualmente l''evento alla conversazione corretta. Nessuna conferma o messaggio è stato inviato.'
    end;
  perform public.nextway_emit_notification(
    new.owner_profile_id,'calendar','calendly_event_unmatched',
    v_title,v_body,'/nextway-ai.html#nw-calendly-inbox',
    'nextway_calendly_webhook_events',new.id
  );
  return new;
end;
$function$;
revoke all on function public.nextway_notify_calendly_inbox_event() from public,anon,authenticated;

drop trigger if exists nextway_calendly_inbox_notification on public.nextway_calendly_webhook_events;
create trigger nextway_calendly_inbox_notification
after insert on public.nextway_calendly_webhook_events
for each row execute function public.nextway_notify_calendly_inbox_event();

comment on function public.nextway_notify_lead_task() is
  'Does not emit early CRM reminders. Due notifications are emitted only by nextway_emit_due_lead_activity_notifications.';
comment on function public.nextway_notify_incoming_setter_message() is
  'Creates one owner-scoped internal notification for each inbound AI Setter message. No outbound communication.';
