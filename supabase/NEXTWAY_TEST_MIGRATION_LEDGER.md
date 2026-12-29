# NEXTWAY TEST migration ledger

This ledger records the SQL migration files in this PR that have already been applied to the TEST project `kwpnigyjwjmiijaaatzr`.

## Important deployment rule

The Supabase migration tool records its own database version timestamp when `apply_migration` is used. That timestamp is not necessarily the numeric prefix of the repository filename. The stable reconciliation key is the migration `name` recorded in `supabase_migrations.schema_migrations`, together with the exact SQL source file below.

For promotion to the official project:
1. Keep the TEST and official projects separate.
2. Apply the source SQL files below to the official project in dependency order, using the recorded migration names as the reconciliation keys.
3. Before each application, check whether that migration name already exists in the official project's migration history; never blindly replay an already-applied migration.
4. After application, verify the expected objects and privileges. Do not use a bulk schema push until the historical migration-version mapping has been reconciled.
5. Never copy TEST-only records, test identities, or secrets into the official project.

## Applied migration mapping

| Repository SQL file | TEST migration version | TEST migration name |
| --- | --- | --- |
| `20261228144500_nextway_conversation_editorial_foundation.sql` | `20261228133433` | `nextway_conversation_editorial_foundation_20261228` |
| `20261228153000_nextway_editorial_private_assets.sql` | `20261228134850` | `nextway_editorial_private_assets_20261228` |
| `20261228160000_nextway_editorial_authenticated_grants.sql` | `20261228135027` | `nextway_editorial_authenticated_grants_20261228` |
| `20261228163000_nextway_meta_inbound_foundation.sql` | `20261228135114` | `nextway_meta_inbound_foundation_20261228` |
| `20261228164000_fix_meta_inbound_conversation_fk.sql` | `20261228135123` | `fix_meta_inbound_conversation_fk_20261228` |
| `20261228170000_nextway_setter_inbound_draft_link.sql` | `20261228135255` | `nextway_setter_inbound_draft_link_20261228` |
| `20261228172000_harden_editorial_rls_roles.sql` | `20261228135658` | `harden_editorial_rls_roles_20261228` |
| `20261228174000_allow_zero_ai_budget_and_disable.sql` | `20261228135825` | `allow_zero_ai_budget_and_disable_20261228` |
| `20261228180000_nextway_setter_followup_deep_links.sql` | `20261228144421` | `nextway_setter_followup_deep_links` |
| `20261228181000_nextway_setter_due_followup_notifications.sql` | `20261228144746` | `nextway_setter_due_followup_notifications` |
| `20261228182000_nextway_defer_followup_notifications_until_due.sql` | `20261228145609` | `nextway_defer_followup_notifications_until_due` |
| `20261228183000_nextway_calendly_webhook_inbox.sql` | `20261228145857` | `nextway_calendly_webhook_inbox` |
| `20261229100000_nextway_meta_assets_safe_read_view.sql` | `20261229083203` | `nextway_meta_assets_safe_read_view` |
| `20261229110000_nextway_editorial_cycle_review_notifications.sql` | `20261229085713` | `nextway_editorial_cycle_review_notifications` |
| `20261229120000_nextway_notification_read_scope_and_crm_activity_due.sql` | `20261229094120` | `nextway_notification_read_scope_and_crm_activity_due` |
| `20261229130000_nextway_inbound_calendar_notifications.sql` | `20261229094804` | `nextway_inbound_calendar_notifications` |
| `20261229140000_nextway_inbound_calendar_notification_reconciliation.sql` | `20261229095237` | `nextway_inbound_calendar_notification_reconciliation` |

## Current TEST verification

- All 17 migration names above are present in the TEST migration history.
- The inbound/Calendar notification migrations are applied. The final state uses the existing single AI Setter inbound trigger (no duplicate trigger), and the Calendly trigger is present.
- The notification source allowlist includes `nextway_calendly_webhook_events`.
- The authenticated and anonymous browser roles cannot execute either trigger function directly.
- The notification category constraint accepts `calendar`.
- GitHub validation for the latest branch commit includes the inbound Setter, Calendly, and Personal Branding notification contract test.

This is a TEST deployment record, not authorization to modify the official project. Official promotion remains a separate, explicitly authorized operation.
