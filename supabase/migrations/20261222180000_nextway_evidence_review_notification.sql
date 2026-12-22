-- Notify the owner when a new public-evidence item enters the review inbox.
-- No Lead is created, and existing evidence is not backfilled.

create or replace function public.nextway_notify_pending_evidence()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.review_status = 'pending'
     and new.created_by is not null then
    perform public.nextway_emit_notification(
      new.created_by,
      'evidence',
      'evidence_pending_review',
      'Nuova evidenza da verificare',
      'Un contenuto pubblico è stato aggiunto alla coda di revisione. Verifica la fonte prima di associarlo a un Lead.',
      '/nextway-evidenze.html',
      'nextway_lead_public_evidence',
      new.id
    );
  end if;
  return new;
end;
$$;

drop trigger if exists nextway_pending_evidence_notification
  on public.nextway_lead_public_evidence;
create trigger nextway_pending_evidence_notification
  after insert on public.nextway_lead_public_evidence
  for each row execute function public.nextway_notify_pending_evidence();

revoke all on function public.nextway_notify_pending_evidence()
  from public, anon, authenticated;

comment on function public.nextway_notify_pending_evidence() is
  'Creates an owner-only notification when a new public evidence item is inserted for manual review.';
