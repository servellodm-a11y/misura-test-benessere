-- Mark the known synthetic AI Setter fixture as test-only and keep it out of operational CRM.
-- Candidate migration: do not apply to Supabase without separate approval.
begin;

alter table public.nextway_leads
  add column if not exists is_test boolean not null default false;

update public.nextway_leads
set is_test = true,
    archived_at = coalesce(archived_at, now()),
    archive_reason = coalesce(archive_reason, 'Record tecnico fittizio: escluso da CRM e AI Setter'),
    updated_at = now()
where display_name = 'NEXTWAY TEST AI SETTER 15112026'
  and source_name = 'TEST TECNICO NEXTWAY'
  and source_url = 'https://example.com/nextway-test'
  and public_evidence like 'Record fittizio creato esclusivamente per verificare il funzionamento tecnico dell''AI Setter. Nessuna persona reale.%';

-- Close only conversations attached to the exact, explicitly marked fixture.
-- Generation-request rows are retained for audit; they are not deleted or rewritten.
update public.nextway_setter_conversations c
set status = 'archived'
from public.nextway_leads l
where c.lead_id = l.id
  and l.is_test is true
  and l.display_name = 'NEXTWAY TEST AI SETTER 15112026'
  and c.status not in ('closed', 'archived');

create or replace function public.nextway_guard_lead_test_flag()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if auth.role() in ('anon', 'authenticated') then
    if (tg_op = 'INSERT' and new.is_test is distinct from false)
       or (tg_op = 'UPDATE' and new.is_test is distinct from old.is_test) then
      raise exception 'Il flag tecnico del Lead è gestito esclusivamente dal sistema.'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.nextway_guard_lead_test_flag() from public, anon, authenticated;
drop trigger if exists nextway_guard_lead_test_flag on public.nextway_leads;
create trigger nextway_guard_lead_test_flag
before insert or update on public.nextway_leads
for each row execute function public.nextway_guard_lead_test_flag();

comment on column public.nextway_leads.is_test is
  'True only for synthetic NEXTWAY technical fixtures; excluded from operational CRM and AI Setter.';

commit;
