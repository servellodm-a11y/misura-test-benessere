-- Estende il profilo personale privato con identità professionale e firma per le bozze NEXTWAY.
alter table public.nextway_personal_profile
  add column if not exists professional_role text not null default '' check (char_length(professional_role) <= 120),
  add column if not exists organization_name text not null default '' check (char_length(organization_name) <= 160),
  add column if not exists professional_bio text not null default '' check (char_length(professional_bio) <= 1200),
  add column if not exists message_signature text not null default '' check (char_length(message_signature) <= 500);
