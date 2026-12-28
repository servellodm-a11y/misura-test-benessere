# NEXTWAY — matrice dei ledger migrazioni

**Snapshot read-only:** 28 dicembre 2026  
**Branch:** `feat/nextway-integrated-client-partner-search`  
**File migration nel branch:** 119  
**Voci ledger TEST:** 123  
**Voci ledger ufficiale:** 59
**Corrispondenze esatte per nome:** 94 file branch in TEST; 49 file branch nell'ufficiale. I restanti 25/70 non hanno un nome coincidente nel rispettivo ledger e richiedono verifica; non sono automaticamente migrazioni mancanti.

> Questa matrice confronta soltanto il nome logico del file (parte dopo il timestamp) con il campo `name` del ledger Supabase. Una corrispondenza di nome NON prova equivalenza SQL; una mancata corrispondenza NON prova che la modifica sia assente. Le versioni ledger possono essere diverse dai timestamp dei file. Usare la matrice come indice per la riconciliazione oggetto-per-oggetto, mai come autorizzazione a eseguire `db push`.

## Matrice file branch → ledger

| Versione file | Nome logico file | Versione TEST con nome coincidente | Versione ufficiale con nome coincidente | Nome in TEST | Nome in ufficiale |
|---|---|---|---|---|---|
| `20261105000100` | `nextway_ai_assistant_foundation` | — | — | No | No |
| `20261110000100` | `nextway_distributed_rate_limit` | `20261203074528` | — | Sì | No |
| `20261110000200` | `nextway_setter_idempotency` | `20261203074533` | — | Sì | No |
| `20261110000300` | `nextway_rate_limit_units` | `20261203074537` | — | Sì | No |
| `20261110000400` | `nextway_idempotency_retention` | `20261203074540` | — | Sì | No |
| `20261110000500` | `nextway_setter_output_recovery` | `20261203074543` | — | Sì | No |
| `20261110000600` | `nextway_setter_output_authorization_hardening` | `20261203074546` | — | Sì | No |
| `20261110000700` | `nextway_clear_stale_staged_output` | `20261203074551` | — | Sì | No |
| `20261110000800` | `nextway_leads_soft_archive` | `20261203074553` | — | Sì | No |
| `20261110000900` | `nextway_lead_audit_trail` | `20261203074557` | — | Sì | No |
| `20261110001000` | `nextway_audit_data_minimization` | `20261203074559` | — | Sì | No |
| `20261110001100` | `nextway_lead_creation_idempotency` | `20261203074602` | — | Sì | No |
| `20261110001200` | `nextway_lead_activities` | `20261203074607` | — | Sì | No |
| `20261110001300` | `nextway_lead_lifecycle` | `20261203074610` | — | Sì | No |
| `20261110001400` | `nextway_lead_conversion_requests` | `20261203074614` | — | Sì | No |
| `20261111001500` | `nextway_conversion_provisioning` | `20261203074617` | — | Sì | No |
| `20261111150000` | `nextway_conversion_claim_cleanup` | `20261203074620` | — | Sì | No |
| `20261111160000` | `nextway_trigger_function_privileges` | `20261203074635` | — | Sì | No |
| `20261111170000` | `nextway_knowledge_base` | `20261203074638` | — | Sì | No |
| `20261111180000` | `nextway_knowledge_storage` | `20261203074641` | — | Sì | No |
| `20261111190000` | `nextway_multi_workspace_foundation` | `20261203074644` | — | Sì | No |
| `20261111200000` | `nextway_workspace_activation_rpc` | `20261203074647` | — | Sì | No |
| `20261111210000` | `nextway_workspace_data_association` | `20261203074652` | — | Sì | No |
| `20261111220000` | `nextway_workspace_memberships` | `20261203074656` | — | Sì | No |
| `20261111230000` | `nextway_workspace_scoped_rls` | `20261203074658` | `20261118074914` | Sì | Sì |
| `20261111240000` | `nextway_setter_generation_workspace` | `20261203074704` | — | Sì | No |
| `20261112000000` | `nextway_lead_creation_workspace` | `20261203074709` | — | Sì | No |
| `20261112010000` | `nextway_lead_creation_legacy_idempotency_guard` | `20261203074712` | — | Sì | No |
| `20261112020000` | `nextway_setter_generation_table_isolation` | `20261203074715` | — | Sì | No |
| `20261112030000` | `nextway_setter_governance_read_rpc` | `20261203074719` | — | Sì | No |
| `20261112170000` | `nextway_conversion_activation_integrity` | `20261203074722` | — | Sì | No |
| `20261113110000` | `nextway_platform_admin_search_path_hardening` | `20261203074727` | — | Sì | No |
| `20261113120000` | `nextway_conversion_request_workspace_snapshot` | `20261203074730` | `20261118074515` | Sì | Sì |
| `20261113130000` | `nextway_conversion_workspace_finalization` | `20261203074733` | `20261118074524` | Sì | Sì |
| `20261113140000` | `nextway_partner_conversion_cancellation` | `20261203074737` | `20261118074531` | Sì | Sì |
| `20261113150000` | `nextway_setter_stale_output_trigger_workspace_fix` | `20261203074740` | `20261118074537` | Sì | Sì |
| `20261114150000` | `nextway_lead_manual_review` | `20261203074745` | — | Sì | No |
| `20261114161500` | `nextway_manual_review_rpc_scope` | `20261203074747` | — | Sì | No |
| `20261116100000` | `nextway_prospect_identity_memory` | `20261203074750` | — | Sì | No |
| `20261116120000` | `nextway_prospect_identity_memory_rpcs` | `20261203074753` | — | Sì | No |
| `20261116130000` | `nextway_list_accessible_workspaces` | `20261203074756` | — | Sì | No |
| `20261116140000` | `nextway_workspace_commercial_config` | `20261203074802` | — | Sì | No |
| `20261116150000` | `nextway_confirm_prospect_crm_acquisition` | `20261203074805` | — | Sì | No |
| `20261117114333` | `fix_nextway_set_lead_updated_at_search_path` | `20261203074808` | `20261117114333` | Sì | Sì |
| `20261117123426` | `fix_nextway_admin_and_ai_analysis_search_paths` | `20261203074825` | `20261117123426` | Sì | Sì |
| `20261117170000` | `nextway_lead_commercial_audience` | `20261203074828` | `20261117132435` | Sì | Sì |
| `20261118080714` | `nextway_knowledge_bilingual_search` | `20261203074838` | `20261118080714` | Sì | Sì |
| `20261202145436` | `nextway_ai_budget_guard` | `20261203074841` | `20261202145436` | Sì | Sì |
| `20261202145625` | `nextway_ai_budget_reservation_scope` | `20261203074844` | `20261202145625` | Sì | Sì |
| `20261202150815` | `nextway_ai_setter_gpt6_luna` | `20261203074847` | `20261202150815` | Sì | Sì |
| `20261203114543` | `nextway_ai_setter_identity_gate` | `20261203074850` | `20261203114543` | Sì | Sì |
| `20261203114549` | `nextway_registration_approval` | `20261216093321` | `20261203114549` | Sì | Sì |
| `20261203124359` | `nextway_test_record_isolation` | `20261211144939` | `20261203124359` | Sì | Sì |
| `20261210085117` | `nextway_messaging_core` | — | `20261210102836` | No | Sì |
| `20261210085740` | `nextway_messaging_rpcs` | — | `20261210102840` | No | Sì |
| `20261211120000` | `nextway_lead_public_evidence` | — | `20261211105346` | No | Sì |
| `20261211170000` | `nextway_messaging_lead_scoped_queue_snapshot` | — | `20261212092049` | No | Sì |
| `20261212120000` | `nextway_product_material_library` | — | — | No | No |
| `20261213080000` | `nextway_knowledge_pdf_extraction_status` | — | — | No | No |
| `20261214100000` | `nextway_personal_profile` | — | `20261214080739` | No | Sì |
| `20261215100000` | `nextway_gmail_oauth_readonly` | — | `20261214121114` | No | Sì |
| `20261216100000` | `nextway_lead_email_contacts` | — | `20261214125841` | No | Sì |
| `20261216110000` | `nextway_gmail_send_persistence` | — | `20261216075348` | No | Sì |
| `20261216120000` | `nextway_gmail_send_preflight` | — | `20261216075352` | No | Sì |
| `20261216130000` | `nextway_gmail_atomic_claim_oauth` | — | `20261216075354` | No | Sì |
| `20261216140000` | `nextway_gmail_send_oauth_credentials` | — | `20261216075357` | No | Sì |
| `20261217100000` | `nextway_gmail_crm_activity_import` | — | `20261214151907` | No | Sì |
| `20261218100000` | `nextway_public_website_profile` | — | `20261215080726` | No | Sì |
| `20261218110000` | `nextway_linkedin_oidc` | — | `20261218140644` | No | Sì |
| `20261218143000` | `nextway_linkedin_state_without_nonce` | `20261218133625` | `20261218140646` | Sì | Sì |
| `20261219090000` | `nextway_linkedin_scheduled_posts` | `20261219075712` | `20261219143149` | Sì | Sì |
| `20261219093000` | `nextway_linkedin_scheduled_dispatch_test` | `20261219075933` | — | Sì | No |
| `20261219094000` | `nextway_linkedin_scheduler_hmac_and_no_retry` | `20261219075944` | — | Sì | No |
| `20261219095000` | `fix_nextway_linkedin_claim_due_ambiguity` | `20261219080112` | — | Sì | No |
| `20261219100000` | `nextway_unified_contact_registry` | `20261216093425` | `20261215083211` | Sì | Sì |
| `20261219110000` | `nextway_lead_activities_source_metadata` | `20261219082358` | `20261219143151` | Sì | Sì |
| `20261219120000` | `nextway_contact_registry_backfill` | — | `20261215084829` | No | Sì |
| `20261219120001` | `nextway_gmail_activity_source_idempotency` | `20261219120049` | `20261219143153` | Sì | Sì |
| `20261219140000` | `nextway_messaging_lead_terminal_stop` | `20261219121805` | `20261219143155` | Sì | Sì |
| `20261219160000` | `nextway_facebook_personal_manual_calendar` | `20261219125514` | `20261219143157` | Sì | Sì |
| `20261219180000` | `nextway_personal_branding_core` | `20261219132122` | `20261219143159` | Sì | Sì |
| `20261219200000` | `nextway_personal_branding_linkedin_instagram` | `20261219135402` | `20261219143200` | Sì | Sì |
| `20261219210000` | `nextway_personal_branding_content_formats` | `20261219140026` | `20261219143202` | Sì | Sì |
| `20261219220000` | `nextway_personal_branding_campaigns` | `20261219140754` | `20261219143203` | Sì | Sì |
| `20261221100000` | `nextway_workspace_public_evidence_inbox` | `20261221080350` | — | Sì | No |
| `20261221123354` | `nextway_instagram_unified_login` | `20261221123354` | — | Sì | No |
| `20261221150000` | `nextway_meta_page_instagram_oauth` | `20261221095510` | — | Sì | No |
| `20261222120000` | `nextway_personal_branding_professional_profile_contacts` | `20261222104529` | — | Sì | No |
| `20261222153000` | `nextway_central_professional_profile_contacts` | `20261222110608` | — | Sì | No |
| `20261222160000` | `nextway_central_notifications` | `20261222110614` | — | Sì | No |
| `20261222170000` | `nextway_notification_operational_events` | `20261222163512` | — | Sì | No |
| `20261222173000` | `nextway_refresh_operational_notifications` | `20261222164703` | — | Sì | No |
| `20261222180000` | `nextway_evidence_review_notification` | `20261222173647` | — | Sì | No |
| `20261223090000` | `deduplicate_evidence_notifications` | `20261223074215` | — | Sì | No |
| `20261223120000` | `restrict_partner_guard_trigger_execute` | `20261223104732` | — | Sì | No |
| `20261223121500` | `require_active_admin_for_lead_request_prune` | `20261223104811` | — | Sì | No |
| `20261223123000` | `require_active_profiles_for_admin_maintenance_and_crm_writes` | `20261223104840` | — | Sì | No |
| `20261223125012` | `nextway_partner_registration_rate_limit` | `20261223125012` | — | Sì | No |
| `20261223130000` | `require_active_profiles_for_setter_budget_rpcs` | `20261223105222` | — | Sì | No |
| `20261223130043` | `nextway_official_core_schema_alignment` | — | `20261223130043` | No | Sì |
| `20261223130047` | `nextway_official_social_partner_schema` | — | `20261223130047` | No | Sì |
| `20261223131500` | `require_active_profiles_for_workspace_config_and_conversion` | `20261223105258` | — | Sì | No |
| `20261223133000` | `require_active_profiles_for_idempotent_lead_rpcs` | `20261223105349` | — | Sì | No |
| `20261223140000` | `require_active_profiles_for_api_rate_limit` | `20261223110612` | — | Sì | No |
| `20261223140500` | `nextway_official_profile_fields` | — | `20261223130155` | No | Sì |
| `20261223161000` | `nextway_task_notification_idempotency` | `20261223150250` | — | Sì | No |
| `20261223165448` | `nextway_partner_lead_assignment_and_member_permissions` | `20261223165448` | `20261223182931` | Sì | Sì |
| `20261223165513` | `nextway_ai_member_budget_guard` | `20261223165513` | `20261223182933` | Sì | Sì |
| `20261223165646` | `nextway_assignee_lead_write_scope` | `20261223165646` | `20261223182934` | Sì | Sì |
| `20261223165702` | `fix_nextway_assigned_lead_owner_update_guard` | `20261223165702` | `20261223182936` | Sì | Sì |
| `20261223170000` | `nextway_setter_partner_draft_personalization` | `20261223172813` | `20261223182938` | Sì | Sì |
| `20261224100000` | `nextway_personal_profile_professional_contacts` | — | — | No | No |
| `20261224120000` | `nextway_setter_calendar_notifications` | — | — | No | No |
| `20261224140000` | `restrict_nextway_setter_notification_trigger_functions` | — | — | No | No |
| `20261226130000` | `nextway_interaction_opportunity_signals` | `20261227150103` | — | Sì | No |
| `20261227110000` | `nextway_setter_draft_context` | `20261227094859`, `20261227152917` | — | Sì | No |
| `20261227130000` | `nextway_real_followup_notifications` | `20261227132508` | — | Sì | No |
| `20261227160000` | `nextway_manual_review_requires_verified_at` | `20261227155006` | — | Sì | No |
| `20261228120000` | `nextway_setter_notification_sources` | — | — | No | No |

## Interpretazione

- La colonna "Nome in TEST/ufficiale" indica soltanto una corrispondenza esatta dopo la rimozione dell'eventuale prefisso temporale dal campo `name`.
- I nomi non coincidenti richiedono confronto delle definizioni SQL, degli oggetti live e delle migrazioni equivalenti già applicate con nomi differenti.
- Le voci `nextway_test_*` appartengono al progetto TEST e non vanno trasferite automaticamente.
- Le migrazioni di allineamento e riparazione ufficiali devono restare distinte dalle migrazioni generiche del branch.
- Prima di ogni rilascio, aggiornare lo snapshot e completare una decisione esplicita per ogni riga: equivalente già applicata, da applicare, esclusivamente TEST, esclusivamente ufficiale, sostituita o da investigare.

## Limiti

La rilevazione non ha letto definizioni di ogni tabella/funzione/policy, non ha confrontato checksum SQL, non ha eseguito DDL, backfill, `migration repair` o deploy. La matrice va completata con dipendenze, oggetti toccati, RLS/grants, trigger, indici, dati interessati e piano di rollback.
