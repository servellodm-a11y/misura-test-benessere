alter table public.nextway_lead_activities
  add column if not exists source_system text,
  add column if not exists source_external_id text;

comment on column public.nextway_lead_activities.source_system is
  'Sistema di origine dell’attività CRM, se importata o sincronizzata.';
comment on column public.nextway_lead_activities.source_external_id is
  'Identificativo esterno dell’attività nel sistema di origine, se disponibile.';
