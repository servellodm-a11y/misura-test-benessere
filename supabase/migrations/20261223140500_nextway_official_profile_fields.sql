begin;
alter table public.nextway_personal_profile
  add column if not exists professional_role text not null default '',
  add column if not exists organization_name text not null default '',
  add column if not exists professional_bio text not null default '',
  add column if not exists message_signature text not null default '';
comment on column public.nextway_personal_profile.professional_role is 'Ruolo o qualifica professionale del profilo NEXTWAY.';
comment on column public.nextway_personal_profile.organization_name is 'Organizzazione professionale indicata dall’utente.';
comment on column public.nextway_personal_profile.professional_bio is 'Presentazione professionale personale.';
comment on column public.nextway_personal_profile.message_signature is 'Firma professionale utilizzabile nelle comunicazioni preparate.';
commit;