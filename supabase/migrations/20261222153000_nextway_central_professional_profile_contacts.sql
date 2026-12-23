alter table public.nextway_personal_profile
  add column if not exists professional_city text not null default '',
  add column if not exists professional_phone text not null default '',
  add column if not exists professional_whatsapp text not null default '';

comment on column public.nextway_personal_profile.professional_city is
  'Città e provincia professionale; non contiene indirizzi privati.';
comment on column public.nextway_personal_profile.professional_phone is
  'Recapito telefonico professionale privato del profilo NEXTWAY.';
comment on column public.nextway_personal_profile.professional_whatsapp is
  'Recapito WhatsApp professionale privato; nessun invio automatico abilitato.';
