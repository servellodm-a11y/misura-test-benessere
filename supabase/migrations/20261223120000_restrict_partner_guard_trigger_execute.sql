-- Restrict direct execution of trigger-only partner guard functions.
-- Existing triggers continue to invoke their trigger functions; direct API execution
-- is not part of the application contract.

REVOKE ALL ON FUNCTION public.nextway_guard_partner_company_enrollment() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.nextway_guard_partner_company_enrollment() FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.nextway_guard_partner_company_enrollment() TO service_role;

REVOKE ALL ON FUNCTION public.nextway_guard_partner_registration_review() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.nextway_guard_partner_registration_review() FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.nextway_guard_partner_registration_review() TO service_role;

COMMENT ON FUNCTION public.nextway_guard_partner_company_enrollment()
IS 'Trigger-only guard for partner conversion requests; execution is restricted to service_role for direct calls.';

COMMENT ON FUNCTION public.nextway_guard_partner_registration_review()
IS 'Trigger-only guard for partner registration review transitions; execution is restricted to service_role for direct calls.';
