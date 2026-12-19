-- LinkedIn personal-profile scheduled posts. This queue is separate from Lead messaging.
-- A scheduled post requires both content approval and explicit scheduled-publishing consent.
CREATE TABLE public.nextway_linkedin_scheduled_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  content text NOT NULL CHECK (length(btrim(content)) BETWEEN 1 AND 3000),
  content_sha256 text NOT NULL CHECK (content_sha256 ~ '^[0-9a-f]{64}$'),
  scheduled_at timestamptz NOT NULL,
  timezone text NOT NULL DEFAULT 'Europe/Rome' CHECK (length(btrim(timezone)) BETWEEN 1 AND 64),
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft','scheduled','publishing','published','failed','cancelled')),
  approved_by uuid REFERENCES public.profiles(id) ON DELETE RESTRICT,
  approved_at timestamptz,
  scheduled_publish_authorized_by uuid REFERENCES public.profiles(id) ON DELETE RESTRICT,
  scheduled_publish_authorized_at timestamptz,
  idempotency_key text NOT NULL CHECK (length(btrim(idempotency_key)) BETWEEN 1 AND 160),
  attempt_count integer NOT NULL DEFAULT 0 CHECK (attempt_count >= 0 AND attempt_count <= 5),
  lease_until timestamptz,
  linkedin_post_id text,
  last_error_code text,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT nextway_linkedin_scheduled_posts_approval_check CHECK (
    (approved_by IS NULL AND approved_at IS NULL)
    OR (approved_by = owner_profile_id AND approved_at IS NOT NULL)
  ),
  CONSTRAINT nextway_linkedin_scheduled_posts_schedule_consent_check CHECK (
    (scheduled_publish_authorized_by IS NULL AND scheduled_publish_authorized_at IS NULL)
    OR (scheduled_publish_authorized_by = owner_profile_id AND scheduled_publish_authorized_at IS NOT NULL)
  ),
  CONSTRAINT nextway_linkedin_scheduled_posts_ready_check CHECK (
    status NOT IN ('scheduled','publishing','published')
    OR (approved_at IS NOT NULL AND scheduled_publish_authorized_at IS NOT NULL)
  ),
  CONSTRAINT nextway_linkedin_scheduled_posts_published_check CHECK (
    status <> 'published' OR (linkedin_post_id IS NOT NULL AND published_at IS NOT NULL)
  ),
  CONSTRAINT nextway_linkedin_scheduled_posts_owner_idempotency UNIQUE (owner_profile_id, idempotency_key)
);

CREATE INDEX nextway_linkedin_scheduled_posts_due_idx
  ON public.nextway_linkedin_scheduled_posts (status, scheduled_at)
  WHERE status = 'scheduled';
CREATE INDEX nextway_linkedin_scheduled_posts_owner_idx
  ON public.nextway_linkedin_scheduled_posts (owner_profile_id, scheduled_at DESC);

ALTER TABLE public.nextway_linkedin_scheduled_posts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.nextway_linkedin_scheduled_posts FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.nextway_linkedin_scheduled_posts TO authenticated;

CREATE POLICY nextway_linkedin_scheduled_posts_owner_read
  ON public.nextway_linkedin_scheduled_posts
  FOR SELECT TO authenticated
  USING (owner_profile_id = auth.uid());

COMMENT ON TABLE public.nextway_linkedin_scheduled_posts IS
  'Personal LinkedIn post queue. Publication requires per-post approval plus separate scheduled-publishing consent; provider dispatch is implemented separately.';
