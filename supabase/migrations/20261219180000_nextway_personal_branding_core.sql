create table if not exists public.nextway_personal_branding_settings (
  owner_profile_id uuid primary key references public.profiles(id) on delete cascade,
  brand_name text not null default 'Domenico Servello',
  headline text not null default 'Imprenditore nel Network Marketing · Builder internazionale · Formatore · Innovatore',
  positioning text not null default 'Oltre 30 anni di esperienza nel Network Marketing. Metodo, formazione, supporto e tecnologia per aiutare le persone a sviluppare un’attività professionale al passo con i tempi.',
  social_bio text not null default '',
  personal_facebook_url text not null default '',
  managed_page_name text not null default 'VITA IN equilibrio',
  managed_page_url text not null default '',
  proposed_page_name text not null default 'Domenico Servello | Network Marketing & Innovazione',
  proposed_page_bio text not null default '',
  content_pillars jsonb not null default '["Esperienza e visione imprenditoriale","Network Marketing professionale e costruzione team","Metodo, formazione e duplicazione","Intelligenza artificiale e agenti AI","CRM, piattaforme e innovazione tecnologica","Leadership, organizzazione e crescita personale"]'::jsonb,
  excluded_social_topics jsonb not null default '["Promozione di prodotti o aziende specifiche","Salute e prevenzione","Benessere e integratori","Promesse di guadagno o risultati garantiti"]'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.nextway_personal_branding_posts (
  id uuid primary key default gen_random_uuid(),
  owner_profile_id uuid not null references public.profiles(id) on delete cascade,
  destination text not null check (destination in ('facebook_personal','facebook_page','linkedin_personal','instagram_personal')),
  destination_label text not null default '',
  title text not null default '',
  content text not null check (char_length(content) between 1 and 5000),
  status text not null default 'draft' check (status in ('draft','approved','scheduled','published','archived')),
  scheduled_at timestamptz,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((status = 'published' and published_at is not null) or (status <> 'published' and published_at is null))
);

create index if not exists nextway_personal_branding_posts_owner_created_idx
  on public.nextway_personal_branding_posts(owner_profile_id, created_at desc);

alter table public.nextway_personal_branding_settings enable row level security;
alter table public.nextway_personal_branding_posts enable row level security;

drop policy if exists nextway_personal_branding_settings_owner_select on public.nextway_personal_branding_settings;
create policy nextway_personal_branding_settings_owner_select on public.nextway_personal_branding_settings
  for select to authenticated using (owner_profile_id = auth.uid());
drop policy if exists nextway_personal_branding_settings_owner_insert on public.nextway_personal_branding_settings;
create policy nextway_personal_branding_settings_owner_insert on public.nextway_personal_branding_settings
  for insert to authenticated with check (owner_profile_id = auth.uid());
drop policy if exists nextway_personal_branding_settings_owner_update on public.nextway_personal_branding_settings;
create policy nextway_personal_branding_settings_owner_update on public.nextway_personal_branding_settings
  for update to authenticated using (owner_profile_id = auth.uid()) with check (owner_profile_id = auth.uid());

drop policy if exists nextway_personal_branding_posts_owner_select on public.nextway_personal_branding_posts;
create policy nextway_personal_branding_posts_owner_select on public.nextway_personal_branding_posts
  for select to authenticated using (owner_profile_id = auth.uid());
drop policy if exists nextway_personal_branding_posts_owner_insert on public.nextway_personal_branding_posts;
create policy nextway_personal_branding_posts_owner_insert on public.nextway_personal_branding_posts
  for insert to authenticated with check (owner_profile_id = auth.uid());
drop policy if exists nextway_personal_branding_posts_owner_update on public.nextway_personal_branding_posts;
create policy nextway_personal_branding_posts_owner_update on public.nextway_personal_branding_posts
  for update to authenticated using (owner_profile_id = auth.uid()) with check (owner_profile_id = auth.uid());

grant select, insert, update on public.nextway_personal_branding_settings to authenticated;
grant select, insert, update on public.nextway_personal_branding_posts to authenticated;
revoke all on public.nextway_personal_branding_settings from anon;
revoke all on public.nextway_personal_branding_posts from anon;