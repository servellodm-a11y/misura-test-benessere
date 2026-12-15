-- Estende il profilo centrale con il sito web pubblico ufficiale, senza esporre recapiti privati.
alter table public.nextway_personal_profile
  add column if not exists website_url text not null
  default 'https://misura-test-benessere.netlify.app/'
  check (char_length(website_url) <= 500);
