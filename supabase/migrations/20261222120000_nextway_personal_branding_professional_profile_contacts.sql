alter table public.nextway_personal_branding_settings
  add column if not exists full_name text not null default 'Domenico Servello',
  add column if not exists professional_role text not null default '',
  add column if not exists professional_bio text not null default '',
  add column if not exists professional_city text not null default '',
  add column if not exists professional_website text not null default '',
  add column if not exists professional_email text not null default '',
  add column if not exists professional_phone text not null default '',
  add column if not exists professional_whatsapp text not null default '';

comment on column public.nextway_personal_branding_settings.full_name is
  'Nome e cognome per il profilo professionale personale.';
comment on column public.nextway_personal_branding_settings.professional_role is
  'Ruolo o qualifica professionale.';
comment on column public.nextway_personal_branding_settings.professional_bio is
  'Presentazione professionale personale, distinta dalle bio dei social.';
comment on column public.nextway_personal_branding_settings.professional_city is
  'Città e provincia professionale, senza indirizzo privato.';
comment on column public.nextway_personal_branding_settings.professional_website is
  'Sito web professionale.';
comment on column public.nextway_personal_branding_settings.professional_email is
  'Email professionale di contatto.';
comment on column public.nextway_personal_branding_settings.professional_phone is
  'Telefono professionale di contatto.';
comment on column public.nextway_personal_branding_settings.professional_whatsapp is
  'Numero WhatsApp professionale di contatto.';
