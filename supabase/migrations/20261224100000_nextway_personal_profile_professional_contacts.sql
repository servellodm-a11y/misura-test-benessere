-- Completa lo schema del profilo personale centrale già usato da nextway-profile.js.
-- I recapiti sono professionali e restano protetti dalle policy RLS owner-only esistenti.
alter table public.nextway_personal_profile
  add column if not exists professional_role text not null default ''
    check (char_length(professional_role) <= 180),
  add column if not exists professional_city text not null default ''
    check (char_length(professional_city) <= 120),
  add column if not exists professional_phone text not null default ''
    check (char_length(professional_phone) <= 40),
  add column if not exists professional_whatsapp text not null default ''
    check (char_length(professional_whatsapp) <= 40),
  add column if not exists professional_bio text not null default ''
    check (char_length(professional_bio) <= 1800);

comment on column public.nextway_personal_profile.professional_role is
  'Ruolo o qualifica professionale del titolare del profilo.';
comment on column public.nextway_personal_profile.professional_city is
  'Città e provincia professionale; non contiene indirizzi privati.';
comment on column public.nextway_personal_profile.professional_phone is
  'Telefono professionale privato, non pubblicato automaticamente.';
comment on column public.nextway_personal_profile.professional_whatsapp is
  'WhatsApp professionale privato; non abilita invii automatici.';
comment on column public.nextway_personal_profile.professional_bio is
  'Presentazione professionale personale.';
