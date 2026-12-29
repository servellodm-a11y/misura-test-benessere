# NEXTWAY official database reconciliation

Read-only comparison performed on 29 December 2026 between:
- TEST: `kwpnigyjwjmiijaaatzr`
- Official: `obqwbtlltxjfeirstsya`

No SQL, migration, extension, data, or configuration was changed in the official project.

## Executive result

The official database is not yet a safe direct target for the current TEST migration set. A controlled reconciliation is required before promotion.

| Inventory | TEST | Official |
| --- | ---: | ---: |
| Recorded migrations | 141 | 59 |
| Public tables | 68 | 60 |
| Migration names present in both histories | 18 | — |
| TEST-only public tables | 8 | — |
| Official-only public tables | 0 | — |

Migration names are not a complete schema comparison: both projects have migration histories with different naming and reconciliation conventions. Do not replay all TEST-only names as a batch.

## Public tables present in TEST but not official

- `nextway_linkedin_dispatch_settings`
- `nextway_interaction_opportunity_signals`
- `nextway_editorial_settings`
- `nextway_editorial_cycles`
- `nextway_editorial_variants`
- `nextway_social_conversation_links`
- `nextway_social_inbound_events`
- `nextway_calendly_webhook_events`

The official project also lacks the following columns found in TEST:
- `nextway_setter_messages`: TEST has 31 columns; official has 13. Missing fields include provider/event identity, occurrence time, inbound payload metadata, intent analysis, AI draft state, opt-out state, and source-inbound-message linkage.
- `nextway_setter_followups.notified_at`
- `nextway_lead_activities.next_action_notified_at`

These are schema prerequisites for the current inbound conversation, Calendly, and due-notification workflows.

## Exact Setter message-schema gap

The official `nextway_setter_messages` table has the same 13 base columns as TEST, but is missing these 18 columns:
- `setter_audience`, `setter_approach`, `setter_channel`
- `provider`, `provider_account_id`, `provider_conversation_id`, `provider_message_id`, `provider_event_id`
- `occurred_at`, `payload_type`, `attachment_metadata`
- `intent_classification`, `intent_confidence`, `ai_analysis`
- `ai_draft_message`, `ai_draft_status`, `opt_out_at`
- `source_inbound_message_id`

The additive schema file in `supabase/official-promotion/10_schema_compatibility.sql` defines these fields, the three existing Setter taxonomy checks, the inbound-draft self-reference, and the supporting indexes. It also prepares `nextway_setter_followups.notified_at` and `nextway_lead_activities.next_action_notified_at`.

## Notification behavior that needs reconciliation

The official `nextway_notify_lead_task()` currently emits an internal CRM notification immediately when a task is inserted with a future due date. The due-time worker is intended to notify only when the task is actually due. The official package replaces the trigger behavior so the due worker is the sole creator of open-task due notifications and stale reminders are marked read on reschedule, completion, or deletion.

The official `nextway_notify_setter_followup()` currently emits a notification for a newly inserted pending follow-up. The official package changes this to notify pending follow-ups only at due time, while retaining completion/cancellation notifications.

## Meta asset read-path security

The official Meta asset table contains encrypted access-token fields and currently has no owner-scoped RLS policy. A `security_invoker` view alone is insufficient if the authenticated role has no SELECT permission on the underlying table. The official package enables owner RLS, grants column-level SELECT only for `owner_profile_id, external_id, name, asset_type`, and then exposes the matching security-invoker view. Token ciphertext and IV remain inaccessible to browser roles.

## Existing behavior that must be preserved

Both databases already have an inbound Setter trigger named `nextway_setter_incoming_notification` using `nextway_notify_incoming_setter_message()`.

The initial TEST implementation briefly added a second trigger. The TEST reconciliation migration now removes that duplicate and enhances the existing function in place. The final TEST state has one Setter inbound notification trigger, one Calendly inbox notification trigger, and an allowlist that accepts `nextway_calendly_webhook_events` as a notification source.

Official already has the existing Setter trigger/function, so promotion must update that function rather than create a parallel trigger.

## Notification and scheduler differences

- TEST notification area constraint allows `evidence`, `setter`, `admin`, `lead`, `personal_branding`, `editorial`, `crm`, and `calendar`.
- Official currently allows only `evidence`, `setter`, `admin`, `lead`, and `personal_branding`.
- TEST notification source allowlist includes `nextway_calendly_webhook_events`; official does not.
- TEST has `pg_cron` and `pg_net` extensions and four NEXTWAY cron jobs.
- Official has neither `pg_cron` nor `pg_net`, and `cron.job` is absent. Any migration that schedules due notifications or editorial reminders is blocked until scheduler prerequisites are deliberately provisioned and validated in the official environment.

## Official-only capabilities to preserve

The official database also contains Gmail send OAuth/preflight functions that are absent from TEST:
- `nextway_gmail_claim_send_attempt`
- `nextway_gmail_consume_send_oauth_state`
- `nextway_gmail_create_send_oauth_state`
- `nextway_gmail_send_preflight`
- `nextway_gmail_store_send_connection`

These are official-only capabilities and must not be dropped or replaced during any schema alignment. The official project also has migration-history entries for Gmail send persistence and OAuth that do not appear in TEST's migration history. This reinforces that promotion must be additive and object-aware, not a full schema replacement.

## Safe promotion sequence (not executed)

1. Reconcile the official migration history with the repository's canonical source files; identify equivalent migrations already applied under different names.
2. Build an explicit official prerequisite migration set for the eight missing tables and missing columns. Review dependencies, foreign keys, RLS policies, grants, triggers, and indexes before applying.
3. Preserve and update existing official trigger functions in place. Do not create duplicate inbound Setter triggers.
4. Add notification area/source categories only after the referenced tables and notification event producers exist.
5. Decide separately whether official scheduling is required. Do not install or activate `pg_cron` / `pg_net` without explicit approval and an environment-specific plan.
6. Apply migrations in dependency order only after explicit authorization, then verify schema, privileges, RLS, triggers, and scheduler state.
7. Migrate only intentionally approved profile/configuration data. Never copy TEST accounts, technical fixtures, test Leads, tokens, OAuth credentials, or test events into official.

## Current decision

### Prepared promotion bundle

The incremental bundle is now in `supabase/official-promotion/`:
- read-only preflight and postflight;
- additive schema compatibility for the 18 Setter columns and due-notification markers;
- Meta asset RLS and column-level grants;
- consolidated notification trigger/worker definitions without cron activation;
- a separate transactional scheduler script that stops unless `pg_cron` is already available and no duplicate NEXTWAY jobs exist.

The bundle has a dedicated static contract test in `scripts/test-nextway-official-promotion-package.mjs`, included in the NEXTWAY Editorial Agent GitHub Actions workflow. This test checks file presence, safe Meta grants, the no-duplicate-Setter-trigger rule, separation of scheduler activation, and read-only pre/postflight scripts. It does not execute SQL. No script has been executed in the official database.


- TEST: active development and migration validation.
- Official: read-only comparison only; unchanged.
- Production promotion: blocked pending schema reconciliation and a separate explicit authorization.


## Official controlled promotion — completed 29 December 2026

Following explicit authorization, the incremental bundle was applied to official project `obqwbtlltxjfeirstsya`. All 12 migration operations returned success. The official migration history now records:

| Official version | Migration name |
| --- | --- |
| `20261229102300` | `official_schema_compatibility` |
| `20261229102303` | `nextway_conversation_editorial_foundation_20261228` |
| `20261229102306` | `nextway_editorial_private_assets_20261228` |
| `20261229102311` | `nextway_editorial_authenticated_grants_20261228` |
| `20261229102313` | `nextway_meta_inbound_foundation_20261228` |
| `20261229102316` | `fix_meta_inbound_conversation_fk_20261228` |
| `20261229102319` | `nextway_setter_inbound_draft_link_20261228` |
| `20261229102321` | `harden_editorial_rls_roles_20261228` |
| `20261229102324` | `allow_zero_ai_budget_and_disable_20261228` |
| `20261229102327` | `nextway_calendly_webhook_inbox_20261228` |
| `20261229102331` | `official_security_compatibility` |
| `20261229102334` | `official_notification_reconciliation` |

### Postflight verification

- All six previously missing Editorial, Meta inbox, and Calendly tables exist.
- All 18 required Setter message columns exist; both due-notification marker columns exist.
- Meta assets RLS is enabled. Authenticated access is limited to `owner_profile_id, external_id, name, asset_type`; anonymous SELECT is denied. The `nextway_meta_assets_public` view is both `security_barrier` and `security_invoker`.
- The existing Setter inbound trigger remains single; the Calendly trigger exists; CRM and Setter follow-up triggers were reconciled in place.
- Due-worker and notification trigger functions are not executable by `PUBLIC`, `anon`, or `authenticated`.
- Authenticated users can update only `nextway_notifications.read_at`, not other notification columns.
- All five pre-existing Gmail send functions remain present and unchanged by this package.
- AI budget row `id=1` is confirmed at `monthly_budget_usd=0`, `reservation_usd=0`, `enabled=false`.
- `pg_cron`, `pg_net`, and `cron.job` remain absent. No scheduler was installed or activated.
- No inbound messages, Calendly events, Leads, TEST identities, OAuth credentials, or tokens were copied or generated.

The Supabase security advisor still reports pre-existing findings elsewhere in the official project (including RLS-without-policy and callable SECURITY DEFINER findings). The new package's five notification/worker functions were separately checked and are not executable by browser roles. Those broader pre-existing findings were not changed as part of this narrowly scoped promotion.

### Remaining release boundary

Database schema promotion is complete, but this does not publish or deploy the NEXTWAY frontend. PR #217 remains a separate code-review/integration step. No merge, Cloudflare Pages deployment, social publication, outbound message, email send, or scheduler activation was performed.

