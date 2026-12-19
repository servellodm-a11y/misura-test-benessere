#!/usr/bin/env bash
set -euo pipefail

PG_CONTAINER="$(docker ps -q --filter "ancestor=postgres:17" | head -n1)"
: "${PG_CONTAINER:?PostgreSQL service container not found}"
PSQL=(docker exec -i "$PG_CONTAINER" psql -U postgres -d nextway_test -X -v ON_ERROR_STOP=1)

"${PSQL[@]}" < scripts/nextway-messaging-postgres-bootstrap.sql
"${PSQL[@]}" < supabase/migrations/20261110001200_nextway_lead_activities.sql
"${PSQL[@]}" < supabase/migrations/20261210085117_nextway_messaging_core.sql
"${PSQL[@]}" < supabase/migrations/20261210085740_nextway_messaging_rpcs.sql
"${PSQL[@]}" < supabase/migrations/20261211170000_nextway_messaging_lead_scoped_queue_snapshot.sql
"${PSQL[@]}" < supabase/migrations/20261219140000_nextway_messaging_lead_terminal_stop.sql
"${PSQL[@]}" < supabase/migrations/20261216100000_nextway_lead_email_contacts.sql
"${PSQL[@]}" < scripts/test-nextway-messaging-postgres.sql
"${PSQL[@]}" < supabase/migrations/20261216110000_nextway_gmail_send_persistence.sql
"${PSQL[@]}" < supabase/migrations/20261216120000_nextway_gmail_send_preflight.sql
"${PSQL[@]}" < scripts/test-nextway-gmail-persistence.sql
"${PSQL[@]}" < supabase/migrations/20261216130000_nextway_gmail_atomic_claim_oauth.sql
"${PSQL[@]}" < scripts/test-nextway-gmail-atomic-claim.sql
"${PSQL[@]}" < supabase/migrations/20261216140000_nextway_gmail_send_oauth_credentials.sql
"${PSQL[@]}" < scripts/test-nextway-gmail-send-oauth.sql

# Add a test-only delay after the sequence row is inserted. This creates a real
# two-session race window while enqueue still holds FOR SHARE on its authorization.
"${PSQL[@]}" <<'SQL'
CREATE OR REPLACE FUNCTION public.test_delay_messaging_sequence_insert()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_sleep(2);
  RETURN NEW;
END;
$$;
CREATE TRIGGER test_delay_messaging_sequence_insert
BEFORE INSERT ON public.nextway_messaging_sequences
FOR EACH ROW EXECUTE FUNCTION public.test_delay_messaging_sequence_insert();
SQL

AUTH_ID=$("${PSQL[@]}" -Atq <<'SQL'
SET request.jwt.claim.sub = '10000000-0000-4000-8000-000000000001';
SET test.workspace_id = '20000000-0000-4000-8000-000000000001';
SET test.workspace_role = 'workspace_owner';
SET ROLE authenticated;
SELECT public.nextway_messaging_save_authorization(jsonb_build_object(
  'workspace_id','20000000-0000-4000-8000-000000000001',
  'lead_id','30000000-0000-4000-8000-000000000001',
  'purpose','direct_marketing','legal_basis','documented_permission',
  'evidence_ref','fixture:concurrency','channels',jsonb_build_array('email'),
  'status','approved'
),false)->>'authorization_id';
SQL
)

ENQUEUE_LOG="$(mktemp)"
(
  "${PSQL[@]}" >"$ENQUEUE_LOG" <<'SQL'
SET request.jwt.claim.sub = '10000000-0000-4000-8000-000000000001';
SET test.workspace_id = '20000000-0000-4000-8000-000000000001';
SET test.workspace_role = 'workspace_owner';
SET ROLE authenticated;
SELECT public.nextway_messaging_enqueue_sequence(jsonb_build_object(
  'workspace_id','20000000-0000-4000-8000-000000000001',
  'lead_id','30000000-0000-4000-8000-000000000001',
  'sequence_key','concurrency-lock-test',
  'jobs',jsonb_build_array(jsonb_build_object(
    'sequence_step',1,'body','Concurrency fixture','channel','email',
    'idempotency_key','concurrency-lock-job',
    'scheduled_at',to_jsonb(now()+interval '15 minutes'),
    'provider_dispatch_enabled',false,
    'approval',jsonb_build_object(
      'approved',true,
      'approved_by','10000000-0000-4000-8000-000000000001',
      'approved_at',to_jsonb(now())
    )
  ))
),false);
SQL
) &
ENQUEUE_PID=$!

sleep 0.3
START=$(date +%s)
"${PSQL[@]}" <<SQL
SET request.jwt.claim.sub = '10000000-0000-4000-8000-000000000001';
SET test.workspace_id = '20000000-0000-4000-8000-000000000001';
SET test.workspace_role = 'workspace_owner';
SET ROLE authenticated;
SELECT public.nextway_messaging_revoke_authorization(
  '20000000-0000-4000-8000-000000000001',
  '$AUTH_ID',
  'concurrent revocation test',
  false
);
SQL
END=$(date +%s)
ELAPSED=$((END-START))
wait "$ENQUEUE_PID"
cat "$ENQUEUE_LOG"
rm -f "$ENQUEUE_LOG"

if (( ELAPSED < 1 )); then
  echo "Expected revocation to wait for the in-flight enqueue lock; waited ${ELAPSED}s" >&2
  exit 1
fi

"${PSQL[@]}" <<'SQL'
DO $$
DECLARE n integer;
BEGIN
  SELECT count(*) INTO n
  FROM public.nextway_messaging_jobs j
  JOIN public.nextway_messaging_sequences s
    ON s.workspace_id=j.workspace_id AND s.id=j.sequence_id
  JOIN public.nextway_messaging_authorizations a
    ON a.workspace_id=s.workspace_id AND a.id=s.authorization_id
  WHERE s.sequence_key='concurrency-lock-test'
    AND a.status='revoked' AND j.status='suppressed';
  IF n <> 1 THEN RAISE EXCEPTION 'concurrent_enqueue_revocation_not_serialized'; END IF;
END
$$;
DROP TRIGGER test_delay_messaging_sequence_insert ON public.nextway_messaging_sequences;
DROP FUNCTION public.test_delay_messaging_sequence_insert();
SQL

echo "NEXTWAY PostgreSQL concurrency contract: PASS (revocation waited ${ELAPSED}s)"

# Race an in-flight enqueue against a terminal Lead transition. The Lead-row
# lock must serialize the transition after enqueue, then suppress its new queue.
LIFECYCLE_AUTH_ID=$("${PSQL[@]}" -Atq <<'SQL'
SET request.jwt.claim.sub = '10000000-0000-4000-8000-000000000001';
SET test.workspace_id = '20000000-0000-4000-8000-000000000001';
SET test.workspace_role = 'workspace_owner';
SET ROLE authenticated;
SELECT public.nextway_messaging_save_authorization(jsonb_build_object(
  'workspace_id','20000000-0000-4000-8000-000000000001',
  'lead_id','30000000-0000-4000-8000-000000000006',
  'purpose','direct_marketing','legal_basis','documented_permission',
  'evidence_ref','fixture:lifecycle-race','channels',jsonb_build_array('sms'),
  'status','approved'
),false)->>'authorization_id';
SQL
)

LIFECYCLE_LOG="$(mktemp)"
(
  "${PSQL[@]}" >"$LIFECYCLE_LOG" <<'SQL'
SET request.jwt.claim.sub = '10000000-0000-4000-8000-000000000001';
SET test.workspace_id = '20000000-0000-4000-8000-000000000001';
SET test.workspace_role = 'workspace_owner';
SET ROLE authenticated;
SELECT public.nextway_messaging_enqueue_sequence(jsonb_build_object(
  'workspace_id','20000000-0000-4000-8000-000000000001',
  'lead_id','30000000-0000-4000-8000-000000000006',
  'sequence_key','terminal-transition-race',
  'jobs',jsonb_build_array(jsonb_build_object(
    'sequence_step',1,'body','Lifecycle race fixture','channel','sms',
    'idempotency_key','terminal-transition-race-job',
    'scheduled_at',to_jsonb(now()+interval '15 minutes'),
    'provider_dispatch_enabled',false,
    'approval',jsonb_build_object(
      'approved',true,
      'approved_by','10000000-0000-4000-8000-000000000001',
      'approved_at',to_jsonb(now())
    )
  ))
),false);
SQL
) &
LIFECYCLE_PID=$!

sleep 0.3
LIFECYCLE_START=$(date +%s)
"${PSQL[@]}" <<'SQL'
SET request.jwt.claim.sub = '10000000-0000-4000-8000-000000000001';
SET test.workspace_id = '20000000-0000-4000-8000-000000000001';
SET test.workspace_role = 'workspace_owner';
SET ROLE authenticated;
UPDATE public.nextway_leads
SET status='Escluso'
WHERE id='30000000-0000-4000-8000-000000000006';
SQL
LIFECYCLE_END=$(date +%s)
LIFECYCLE_ELAPSED=$((LIFECYCLE_END-LIFECYCLE_START))
wait "$LIFECYCLE_PID"
cat "$LIFECYCLE_LOG"
rm -f "$LIFECYCLE_LOG"

if (( LIFECYCLE_ELAPSED < 1 )); then
  echo "Expected terminal Lead transition to wait for in-flight enqueue; waited ${LIFECYCLE_ELAPSED}s" >&2
  exit 1
fi

"${PSQL[@]}" <<'SQL'
DO $
DECLARE n integer;
BEGIN
  SELECT count(*) INTO n
  FROM public.nextway_messaging_jobs j
  JOIN public.nextway_messaging_sequences s
    ON s.workspace_id=j.workspace_id AND s.id=j.sequence_id
  WHERE s.sequence_key='terminal-transition-race'
    AND s.status='suppressed' AND j.status='suppressed';
  IF n <> 1 THEN RAISE EXCEPTION 'concurrent_terminal_transition_did_not_suppress_queue'; END IF;
END
$;
DROP TRIGGER test_delay_messaging_sequence_insert ON public.nextway_messaging_sequences;
DROP FUNCTION public.test_delay_messaging_sequence_insert();
SQL

echo "NEXTWAY PostgreSQL lifecycle race contract: PASS (transition waited ${LIFECYCLE_ELAPSED}s)"
