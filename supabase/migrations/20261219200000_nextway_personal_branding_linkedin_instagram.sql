alter table public.nextway_personal_branding_settings
  add column if not exists linkedin_profile_url text not null default '',
  add column if not exists linkedin_about text not null default '',
  add column if not exists instagram_profile_url text not null default '',
  add column if not exists instagram_bio text not null default '';

comment on column public.nextway_personal_branding_settings.linkedin_profile_url is
  'URL del profilo LinkedIn personale gestito dall’utente.';
comment on column public.nextway_personal_branding_settings.linkedin_about is
  'Testo della sezione Informazioni LinkedIn, con posizionamento trasversale.';
comment on column public.nextway_personal_branding_settings.instagram_profile_url is
  'URL del profilo Instagram personale gestito dall’utente.';
comment on column public.nextway_personal_branding_settings.instagram_bio is
  'Bio breve del profilo Instagram personale.';
