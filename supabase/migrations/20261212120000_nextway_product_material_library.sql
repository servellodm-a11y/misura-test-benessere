-- NEXTWAY product material library metadata.
-- Existing documents remain valid; new metadata is optional and workspace-scoped.
alter table public.nextway_knowledge_documents
  add column if not exists material_kind text not null default 'general',
  add column if not exists product_name text,
  add column if not exists ingredient_name text,
  add column if not exists topic_key text,
  add column if not exists audience_type text not null default 'both',
  add column if not exists market_code text,
  add column if not exists doi text,
  add column if not exists authors text,
  add column if not exists publication_date date,
  add column if not exists evidence_scope text,
  add column if not exists evidence_summary text,
  add column if not exists media_url text,
  add column if not exists duration_seconds integer,
  add column if not exists rights_status text not null default 'unverified';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'nextway_knowledge_material_kind_check') then
    alter table public.nextway_knowledge_documents
      add constraint nextway_knowledge_material_kind_check
      check (material_kind in ('general','product_sheet','scientific_evidence','video'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'nextway_knowledge_audience_check') then
    alter table public.nextway_knowledge_documents
      add constraint nextway_knowledge_audience_check
      check (audience_type in ('customer','partner','both'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'nextway_knowledge_evidence_scope_check') then
    alter table public.nextway_knowledge_documents
      add constraint nextway_knowledge_evidence_scope_check
      check (evidence_scope is null or evidence_scope in ('finished_product','ingredient','general'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'nextway_knowledge_media_url_check') then
    alter table public.nextway_knowledge_documents
      add constraint nextway_knowledge_media_url_check
      check (media_url is null or (media_url ~* '^https://' and length(media_url) <= 2048));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'nextway_knowledge_duration_check') then
    alter table public.nextway_knowledge_documents
      add constraint nextway_knowledge_duration_check
      check (duration_seconds is null or duration_seconds between 1 and 86400);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'nextway_knowledge_rights_status_check') then
    alter table public.nextway_knowledge_documents
      add constraint nextway_knowledge_rights_status_check
      check (rights_status in ('unverified','authorized','restricted'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'nextway_knowledge_doi_check') then
    alter table public.nextway_knowledge_documents
      add constraint nextway_knowledge_doi_check
      check (doi is null or (length(doi) <= 240 and doi ~* '^10\\.[0-9]{4,9}/[^[:space:]]+$'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'nextway_knowledge_video_requires_url_check') then
    alter table public.nextway_knowledge_documents
      add constraint nextway_knowledge_video_requires_url_check
      check (material_kind <> 'video' or media_url is not null);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'nextway_knowledge_video_approval_rights_check') then
    alter table public.nextway_knowledge_documents
      add constraint nextway_knowledge_video_approval_rights_check
      check (material_kind <> 'video' or approval_status <> 'approved' or rights_status = 'authorized');
  end if;
end $$;

create index if not exists nextway_knowledge_material_lookup_idx
  on public.nextway_knowledge_documents
  (workspace_id, material_kind, audience_type, product_name, approval_status);

comment on column public.nextway_knowledge_documents.material_kind is
  'NEXTWAY material category: general document, product sheet, scientific evidence, or video reference.';
comment on column public.nextway_knowledge_documents.evidence_scope is
  'Separates evidence on the finished product from evidence on an ingredient or general topic.';
comment on column public.nextway_knowledge_documents.rights_status is
  'Video usage rights review state. Videos cannot be approved until rights_status is authorized.';
