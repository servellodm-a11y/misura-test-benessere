alter table public.nextway_personal_branding_posts
  add column if not exists content_format text not null default 'standard';

alter table public.nextway_personal_branding_posts
  drop constraint if exists nextway_personal_branding_posts_content_format_check;

alter table public.nextway_personal_branding_posts
  add constraint nextway_personal_branding_posts_content_format_check
  check (content_format in ('standard','linkedin_insight','linkedin_story','instagram_carousel','instagram_reel','instagram_story','facebook_story'));

comment on column public.nextway_personal_branding_posts.content_format is
  'Formato editoriale selezionato per il contenuto social.';
