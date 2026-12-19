-- NEXTWAY: stop pending messaging when a Lead is archived, disqualified or converted.
-- The Lead row lock serializes these transitions against enqueue_sequence().
CREATE OR REPLACE FUNCTION nextway_private.guard_messaging_lead_eligibility()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_lead public.nextway_leads%ROWTYPE;
BEGIN
  SELECT l.* INTO v_lead
  FROM public.nextway_leads l
  WHERE l.id = NEW.lead_id
    AND l.workspace_id = NEW.workspace_id
  FOR UPDATE;

  IF NOT FOUND
     OR v_lead.archived_at IS NOT NULL
     OR v_lead.status IN ('Non interessato','Escluso','Convertito cliente','Convertito partner')
     OR v_lead.qualification = 'Escluso' THEN
    RAISE EXCEPTION 'lead_not_eligible_for_messaging';
  END IF;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION nextway_private.suppress_ineligible_lead_queue()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_jobs integer := 0;
  v_sequences integer := 0;
  v_reason text;
  v_actor uuid := auth.uid();
BEGIN
  IF NEW.archived_at IS NULL
     AND NEW.status NOT IN ('Non interessato','Escluso','Convertito cliente','Convertito partner')
     AND NEW.qualification IS DISTINCT FROM 'Escluso' THEN
    RETURN NEW;
  END IF;

  IF NEW.archived_at IS NOT NULL THEN
    v_reason := 'Lead archived';
  ELSIF NEW.status IN ('Non interessato','Escluso') THEN
    v_reason := 'Lead status: ' || NEW.status;
  ELSIF NEW.status IN ('Convertito cliente','Convertito partner') THEN
    v_reason := 'Lead converted: ' || NEW.status;
  ELSE
    v_reason := 'Lead qualification: Escluso';
  END IF;

  UPDATE public.nextway_messaging_jobs
  SET status = 'suppressed', updated_at = pg_catalog.now()
  WHERE workspace_id = NEW.workspace_id
    AND lead_id = NEW.id
    AND status IN ('scheduled','paused');
  GET DIAGNOSTICS v_jobs = ROW_COUNT;

  UPDATE public.nextway_messaging_sequences
  SET status = 'suppressed', updated_at = pg_catalog.now()
  WHERE workspace_id = NEW.workspace_id
    AND lead_id = NEW.id
    AND status IN ('draft','scheduled','paused');
  GET DIAGNOSTICS v_sequences = ROW_COUNT;

  IF v_jobs > 0 OR v_sequences > 0 THEN
    INSERT INTO public.nextway_messaging_audit (
      workspace_id, lead_id, actor_id, action, entity_type, reason
    ) VALUES (
      NEW.workspace_id, NEW.id, v_actor, 'lead_ineligible_queue_suppressed',
      'lead', v_reason || '; jobs=' || v_jobs::text || '; sequences=' || v_sequences::text
    );
  END IF;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS nextway_messaging_authorization_lead_guard
  ON public.nextway_messaging_authorizations;
CREATE TRIGGER nextway_messaging_authorization_lead_guard
BEFORE INSERT ON public.nextway_messaging_authorizations
FOR EACH ROW
EXECUTE FUNCTION nextway_private.guard_messaging_lead_eligibility();

DROP TRIGGER IF EXISTS nextway_messaging_sequence_lead_guard
  ON public.nextway_messaging_sequences;
CREATE TRIGGER nextway_messaging_sequence_lead_guard
BEFORE INSERT ON public.nextway_messaging_sequences
FOR EACH ROW
EXECUTE FUNCTION nextway_private.guard_messaging_lead_eligibility();

DROP TRIGGER IF EXISTS nextway_messaging_lead_terminal_state
  ON public.nextway_leads;
CREATE TRIGGER nextway_messaging_lead_terminal_state
AFTER UPDATE OF archived_at, status, qualification ON public.nextway_leads
FOR EACH ROW
WHEN (
  OLD.archived_at IS DISTINCT FROM NEW.archived_at
  OR OLD.status IS DISTINCT FROM NEW.status
  OR OLD.qualification IS DISTINCT FROM NEW.qualification
)
EXECUTE FUNCTION nextway_private.suppress_ineligible_lead_queue();

REVOKE ALL ON FUNCTION nextway_private.guard_messaging_lead_eligibility()
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION nextway_private.suppress_ineligible_lead_queue()
  FROM PUBLIC, anon, authenticated;

ALTER FUNCTION nextway_private.guard_messaging_lead_eligibility() OWNER TO postgres;
ALTER FUNCTION nextway_private.suppress_ineligible_lead_queue() OWNER TO postgres;

COMMENT ON FUNCTION nextway_private.guard_messaging_lead_eligibility() IS
  'Blocks creation of messaging authorizations and sequences for archived, excluded, not-interested or converted Leads.';
COMMENT ON FUNCTION nextway_private.suppress_ineligible_lead_queue() IS
  'Atomically suppresses pending messaging jobs and sequences when a Lead is archived, excluded, not interested or converted.';
