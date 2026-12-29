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

- TEST: active development and migration validation.
- Official: read-only comparison only; unchanged.
- Production promotion: blocked pending schema reconciliation and a separate explicit authorization.
