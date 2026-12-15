-- Estende il profilo centrale con il sito web pubblico, senza esporre recapiti privati.
alter table public.nextway_personal_profile
  add column if not exists website_url text not null default '' check (char_length(website_url) <= 500);
