-- Backfill public contact points already present in the central prospect archive.
-- This migration writes only to nextway_contact_points; it does not modify CRM Leads.
begin;

with archived as (
  select
    a.id,
    a.owner_user_id,
    a.workspace_id,
    a.canonical_url,
    a.public_contacts,
    a.first_seen_at,
    a.last_seen_at,
    (
      select evidence.value
      from jsonb_array_elements(
        case when jsonb_typeof(a.source_evidence) = 'array'
          then a.source_evidence else '[]'::jsonb end
      ) with ordinality as evidence(value, ordinal)
      order by coalesce(evidence.value ->> 'collected_at', '') desc, evidence.ordinal desc
      limit 1
    ) as latest_evidence
  from public.nextway_prospect_identity_archive a
),
contact_values as (
  select
    a.*,
    contact.contact_type,
    left(btrim(contact.display_value), 500) as display_value,
    contact.normalized_value
  from archived a
  cross join lateral (
    select
      'email'::text as contact_type,
      value as display_value,
      lower(btrim(value)) as normalized_value
    from jsonb_array_elements_text(
      case when jsonb_typeof(a.public_contacts -> 'emails') = 'array'
        then a.public_contacts -> 'emails' else '[]'::jsonb end
    ) as email_values(value)
    union all
    select
      'phone',
      value,
      regexp_replace(btrim(value), '[^0-9+]', '', 'g')
    from jsonb_array_elements_text(
      case when jsonb_typeof(a.public_contacts -> 'phones') = 'array'
        then a.public_contacts -> 'phones' else '[]'::jsonb end
    ) as phone_values(value)
    union all
    select
      'whatsapp',
      value,
      lower(regexp_replace(btrim(value), '[?#].*$', ''))
    from jsonb_array_elements_text(
      case when jsonb_typeof(a.public_contacts -> 'whatsapp') = 'array'
        then a.public_contacts -> 'whatsapp' else '[]'::jsonb end
    ) as whatsapp_values(value)
    union all
    select
      case
        when lower(value) ~ '^https?://(www\.)?linkedin\.com/' then 'linkedin'
        when lower(value) ~ '^https?://(www\.)?facebook\.com/' then 'facebook'
        when lower(value) ~ '^https?://(www\.)?instagram\.com/' then 'instagram'
        else 'social_profile'
      end,
      value,
      lower(regexp_replace(btrim(value), '[?#].*$', ''))
    from jsonb_array_elements_text(
      case when jsonb_typeof(a.public_contacts -> 'socials') = 'array'
        then a.public_contacts -> 'socials' else '[]'::jsonb end
    ) as social_values(value)
  ) contact
  where btrim(contact.display_value) <> ''
    and (
      (contact.contact_type = 'email'
        and contact.display_value ~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$')
      or (contact.contact_type = 'phone'
        and length(regexp_replace(contact.normalized_value, '[^0-9]', '', 'g')) between 9 and 15)
      or (contact.contact_type = 'whatsapp'
        and contact.display_value ~* '^https?://(wa\.me|api\.whatsapp\.com|web\.whatsapp\.com)/')
      or (contact.contact_type in ('linkedin','facebook','instagram','social_profile')
        and contact.display_value ~* '^https?://')
    )
),
prepared as (
  select
    c.owner_user_id as owner_profile_id,
    c.workspace_id,
    c.id as prospect_identity_id,
    c.contact_type,
    c.display_value,
    c.normalized_value,
    case
      when coalesce(c.latest_evidence ->> 'url', c.canonical_url) ~*
        '^https?://(\[[0-9a-f:.]+\]|[a-z0-9.-]+)(:[0-9]{1,5})?([/?#]|$)'
      then coalesce(c.latest_evidence ->> 'url', c.canonical_url)
      else null
    end as source_url,
    nullif(left(c.latest_evidence ->> 'title', 180), '') as source_title,
    nullif(left(c.latest_evidence ->> 'snippet', 700), '') as source_snippet,
    coalesce(c.first_seen_at, now()) as first_seen_at,
    coalesce(c.last_seen_at, now()) as last_seen_at
  from contact_values c
)
insert into public.nextway_contact_points (
  owner_profile_id, workspace_id, prospect_identity_id, contact_type,
  display_value, normalized_value, source_type, source_url, source_title,
  source_snippet, verification_status, first_seen_at, last_seen_at
)
select
  owner_profile_id, workspace_id, prospect_identity_id, contact_type,
  display_value, normalized_value, 'public_source', source_url, source_title,
  source_snippet, 'unverified', first_seen_at, last_seen_at
from prepared
on conflict (owner_profile_id, prospect_identity_id, contact_type, normalized_value)
  where prospect_identity_id is not null
do update set
  display_value = case
    when nextway_contact_points.source_type = 'manual' then nextway_contact_points.display_value
    else excluded.display_value
  end,
  source_url = coalesce(nextway_contact_points.source_url, excluded.source_url),
  source_title = coalesce(nextway_contact_points.source_title, excluded.source_title),
  source_snippet = coalesce(nextway_contact_points.source_snippet, excluded.source_snippet),
  verification_status = case
    when nextway_contact_points.verification_status in ('verified','rejected')
      then nextway_contact_points.verification_status
    else 'unverified'
  end,
  first_seen_at = least(nextway_contact_points.first_seen_at, excluded.first_seen_at),
  last_seen_at = greatest(nextway_contact_points.last_seen_at, excluded.last_seen_at),
  updated_at = clock_timestamp();

commit;
