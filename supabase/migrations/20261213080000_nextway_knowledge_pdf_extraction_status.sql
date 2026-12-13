-- Preserve valid source PDFs even when they contain no extractable text.
-- Such documents remain pending and are excluded from text retrieval until a verified text version exists.
alter table public.nextway_knowledge_documents
  add column if not exists extraction_status text not null default 'extracted',
  add column if not exists extraction_note text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'nextway_knowledge_extraction_status_check'
      and conrelid = 'public.nextway_knowledge_documents'::regclass
  ) then
    alter table public.nextway_knowledge_documents
      add constraint nextway_knowledge_extraction_status_check
      check (extraction_status in ('extracted', 'unavailable'));
  end if;
end $$;

comment on column public.nextway_knowledge_documents.extraction_status is
  'Text extraction state. unavailable means the original file is retained but no text chunks were created.';
comment on column public.nextway_knowledge_documents.extraction_note is
  'Administrative note describing why text extraction is unavailable; never treated as source content.';
