# NEXTWAY — Riconciliazione Supabase TEST / ufficiale

**Data rilevazione:** 27 dicembre 2026  
**Branch sorgente:** `feat/nextway-integrated-client-partner-search`  
**Commit sorgente:** `ea32b0808f363ba964e0e96dda61456b060378f3`  
**Ambiente TEST:** `kwpnigyjwjmiijaaatzr`  
**Ambiente ufficiale:** `obqwbtlltxjfeirstsya`

> Questo documento è un audit in sola lettura. Non applica migration, non modifica dati, non distribuisce Edge Functions e non cambia configurazioni o segreti.

## 1. Esito sintetico

| Oggetto | TEST | Ufficiale |
|---|---:|---:|
| File SQL in `supabase/migrations` della branch | 117 | — |
| File SQL in `main` | 113 | — |
| Migration registrate nello storico remoto | 120 | 59 |
| Tabelle pubbliche | 61 | 60 |
| Funzioni pubbliche | 92 | 89 |
| Trigger non interni | 47 | 45 |
| Policy RLS | 114 | 114 |
| Constraint | 448 | 442 |
| Indici | 188 | 189 |

### Corrispondenza per nome migration

La corrispondenza è stata calcolata normalizzando il nome del file e il nome registrato nello storico, rimuovendo l'eventuale prefisso data di 14 cifre e il suffisso data finale. Le versioni nello storico remoto sono riportate separatamente: non sono state considerate equivalenti al prefisso del file.

| Esito | Numero |
|---|---:|
| Presente nello storico TEST e ufficiale | 36 |
| Presente solo nello storico ufficiale | 18 |
| Presente solo nello storico TEST | 61 |
| Non presente in nessuno dei due storici | 2 |
| **Totale file nella branch** | **117** |

**Attenzione:** la corrispondenza nominale non dimostra che il contenuto SQL sia identico né che gli oggetti attuali del database siano equivalenti. Lo schema è stato confrontato separatamente nella sezione 3.

## 2. Migration ufficiali senza file sorgente nella branch

Queste cinque voci sono registrate nello storico ufficiale, ma non hanno un file SQL con nome corrispondente nella branch di integrazione:

- `20261203114554` — `nextway_ai_budget_admin_serialization`
- `20261215083224` — `nextway_contact_registry_regex_correction`
- `20261223131651` — `nextway_require_active_profiles_workspace_config_conversion`
- `20261223131654` — `nextway_require_active_profiles_idempotent_lead_rpcs`
- `20261223131655` — `nextway_require_active_profiles_api_rate_limit`

Non è stata ricostruita né inventata la SQL originaria. Occorre recuperare la sorgente storica oppure documentare e verificare una sostituzione successiva prima di dichiarare la riconciliazione completa.

## 3. Differenze effettive dello schema

Confronto eseguito sui cataloghi PostgreSQL di entrambi i progetti.

### Tabelle e colonne

- TEST ha una tabella aggiuntiva: `nextway_linkedin_dispatch_settings`; ha RLS attiva e non ha FORCE RLS.
- `nextway_knowledge_documents`: l'ufficiale ha anche `extraction_status` e `extraction_note`; TEST non le ha.
- `nextway_lead_conversion_requests`: TEST ha i cinque campi di verifica iscrizione partner (`company_key`, `company_partner_id`, `enrollment_proof_reference`, `enrollment_verified_at`, `enrollment_verified_by`) che non risultano nell'ufficiale.
- `nextway_personal_profile`: le colonne coincidono, ma il default di `website_url` è diverso (stringa vuota in TEST; sito pubblico configurato nell'ufficiale).
- `nextway_setter_generation_requests`: schema sostanzialmente divergente. TEST usa `user_id`, `lease_expires_at` e `response`; l'ufficiale usa `owner_profile_id`, `cached_response`, `claimed_at` e `completed_at`, con stati e default differenti.
- `nextway_setter_messages`: TEST ha anche `setter_audience`, `setter_approach` e `setter_channel`; l'ufficiale non li ha.

### Funzioni

- 30 firme presenti in entrambi gli ambienti hanno definizioni SQL differenti.
- 9 firme risultano solo in TEST.
- 6 firme risultano solo nell'ufficiale.
- Tra le funzioni solo ufficiali figurano le RPC Gmail per claim invio, gestione stato OAuth, preflight e memorizzazione connessione invio. La loro presenza nello schema non equivale ad autorizzazione operativa all'invio.
- Tra le funzioni solo TEST figurano quelle del worker LinkedIn programmato e funzioni aggiuntive per registrazione partner e contesto AI Setter.

### Trigger

- TEST ha 47 trigger non interni; l'ufficiale 45.
- Il trigger `nextway_lead_task_notification` in TEST include anche DELETE; nell'ufficiale risulta solo INSERT/UPDATE.
- TEST ha inoltre due trigger di protezione della registrazione partner non presenti nell'ufficiale.

### Policy RLS

Sono presenti 114 policy per ambiente. Sei definizioni differiscono pur mantenendo lo stesso nome e la stessa tabella. In particolare, alcune policy TEST usano direttamente `auth.uid()`, mentre quelle ufficiali usano la forma `(select auth.uid())`; le condizioni devono essere mantenute o riallineate dopo revisione, non sostituite alla cieca.

### Constraint e indici

- I constraint sono 448 in TEST e 442 nell'ufficiale; le differenze riguardano anche la verifica dell'iscrizione partner e i due diversi modelli di generazione Setter.
- Gli indici sono 188 in TEST e 189 nell'ufficiale; 12 definizioni risultano solo in TEST e 13 solo nell'ufficiale.
- L'ufficiale contiene, tra gli altri, il vincolo sulla coppia `source_system/source_external_id` delle attività Lead e i vincoli del modello Setter basato su `owner_profile_id` e `cached_response`.

## 4. File presenti nella branch d'integrazione ma non in main

Quattro file migration sono presenti nella branch integrata e non in `main`:

- `20261221123354_nextway_instagram_unified_login.sql` — presente nello storico TEST.
- `20261226130000_nextway_interaction_opportunity_signals.sql` — non risulta in nessuno dei due storici per nome.
- `20261227110000_nextway_setter_draft_context.sql` — presente nello storico TEST con versione registrata `20261227094859`.
- `20261227130000_nextway_real_followup_notifications.sql` — presente nello storico TEST con versione registrata `20261227132508`.

## 5. Matrice completa dei 117 file

| File sorgente | Stato per nome | Versione TEST registrata | Versione ufficiale registrata | Presente in main |
|---|---|---:|---:|---|
| `20261105000100_nextway_ai_assistant_foundation.sql` | Nessuno | — | — | Sì |
| `20261110000100_nextway_distributed_rate_limit.sql` | Solo TEST | 20261203074528 | — | Sì |
| `20261110000200_nextway_setter_idempotency.sql` | Solo TEST | 20261203074533 | — | Sì |
| `20261110000300_nextway_rate_limit_units.sql` | Solo TEST | 20261203074537 | — | Sì |
| `20261110000400_nextway_idempotency_retention.sql` | Solo TEST | 20261203074540 | — | Sì |
| `20261110000500_nextway_setter_output_recovery.sql` | Solo TEST | 20261203074543 | — | Sì |
| `20261110000600_nextway_setter_output_authorization_hardening.sql` | Solo TEST | 20261203074546 | — | Sì |
| `20261110000700_nextway_clear_stale_staged_output.sql` | Solo TEST | 20261203074551 | — | Sì |
| `20261110000800_nextway_leads_soft_archive.sql` | Solo TEST | 20261203074553 | — | Sì |
| `20261110000900_nextway_lead_audit_trail.sql` | Solo TEST | 20261203074557 | — | Sì |
| `20261110001000_nextway_audit_data_minimization.sql` | Solo TEST | 20261203074559 | — | Sì |
| `20261110001100_nextway_lead_creation_idempotency.sql` | Solo TEST | 20261203074602 | — | Sì |
| `20261110001200_nextway_lead_activities.sql` | Solo TEST | 20261203074607 | — | Sì |
| `20261110001300_nextway_lead_lifecycle.sql` | Solo TEST | 20261203074610 | — | Sì |
| `20261110001400_nextway_lead_conversion_requests.sql` | Solo TEST | 20261203074614 | — | Sì |
| `20261111001500_nextway_conversion_provisioning.sql` | Solo TEST | 20261203074617 | — | Sì |
| `20261111150000_nextway_conversion_claim_cleanup.sql` | Solo TEST | 20261203074620 | — | Sì |
| `20261111160000_nextway_trigger_function_privileges.sql` | Solo TEST | 20261203074635 | — | Sì |
| `20261111170000_nextway_knowledge_base.sql` | Solo TEST | 20261203074638 | — | Sì |
| `20261111180000_nextway_knowledge_storage.sql` | Solo TEST | 20261203074641 | — | Sì |
| `20261111190000_nextway_multi_workspace_foundation.sql` | Solo TEST | 20261203074644 | — | Sì |
| `20261111200000_nextway_workspace_activation_rpc.sql` | Solo TEST | 20261203074647 | — | Sì |
| `20261111210000_nextway_workspace_data_association.sql` | Solo TEST | 20261203074652 | — | Sì |
| `20261111220000_nextway_workspace_memberships.sql` | Solo TEST | 20261203074656 | — | Sì |
| `20261111230000_nextway_workspace_scoped_rls.sql` | Entrambi | 20261203074658 | 20261118074914 | Sì |
| `20261111240000_nextway_setter_generation_workspace.sql` | Solo TEST | 20261203074704 | — | Sì |
| `20261112000000_nextway_lead_creation_workspace.sql` | Solo TEST | 20261203074709 | — | Sì |
| `20261112010000_nextway_lead_creation_legacy_idempotency_guard.sql` | Solo TEST | 20261203074712 | — | Sì |
| `20261112020000_nextway_setter_generation_table_isolation.sql` | Solo TEST | 20261203074715 | — | Sì |
| `20261112030000_nextway_setter_governance_read_rpc.sql` | Solo TEST | 20261203074719 | — | Sì |
| `20261112170000_nextway_conversion_activation_integrity.sql` | Solo TEST | 20261203074722 | — | Sì |
| `20261113110000_nextway_platform_admin_search_path_hardening.sql` | Solo TEST | 20261203074727 | — | Sì |
| `20261113120000_nextway_conversion_request_workspace_snapshot.sql` | Entrambi | 20261203074730 | 20261118074515 | Sì |
| `20261113130000_nextway_conversion_workspace_finalization.sql` | Entrambi | 20261203074733 | 20261118074524 | Sì |
| `20261113140000_nextway_partner_conversion_cancellation.sql` | Entrambi | 20261203074737 | 20261118074531 | Sì |
| `20261113150000_nextway_setter_stale_output_trigger_workspace_fix.sql` | Entrambi | 20261203074740 | 20261118074537 | Sì |
| `20261114150000_nextway_lead_manual_review.sql` | Solo TEST | 20261203074745 | — | Sì |
| `20261114161500_nextway_manual_review_rpc_scope.sql` | Solo TEST | 20261203074747 | — | Sì |
| `20261116100000_nextway_prospect_identity_memory.sql` | Solo TEST | 20261203074750 | — | Sì |
| `20261116120000_nextway_prospect_identity_memory_rpcs.sql` | Solo TEST | 20261203074753 | — | Sì |
| `20261116130000_nextway_list_accessible_workspaces.sql` | Solo TEST | 20261203074756 | — | Sì |
| `20261116140000_nextway_workspace_commercial_config.sql` | Solo TEST | 20261203074802 | — | Sì |
| `20261116150000_nextway_confirm_prospect_crm_acquisition.sql` | Solo TEST | 20261203074805 | — | Sì |
| `20261117114333_fix_nextway_set_lead_updated_at_search_path.sql` | Entrambi | 20261203074808 | 20261117114333 | Sì |
| `20261117123426_fix_nextway_admin_and_ai_analysis_search_paths.sql` | Entrambi | 20261203074825 | 20261117123426 | Sì |
| `20261117170000_nextway_lead_commercial_audience.sql` | Entrambi | 20261203074828 | 20261117132435 | Sì |
| `20261118080714_nextway_knowledge_bilingual_search.sql` | Entrambi | 20261203074838 | 20261118080714 | Sì |
| `20261202145436_nextway_ai_budget_guard.sql` | Entrambi | 20261203074841 | 20261202145436 | Sì |
| `20261202145625_nextway_ai_budget_reservation_scope.sql` | Entrambi | 20261203074844 | 20261202145625 | Sì |
| `20261202150815_nextway_ai_setter_gpt6_luna.sql` | Entrambi | 20261203074847 | 20261202150815 | Sì |
| `20261203114543_nextway_ai_setter_identity_gate.sql` | Entrambi | 20261203074850 | 20261203114543 | Sì |
| `20261203114549_nextway_registration_approval.sql` | Entrambi | 20261216093321 | 20261203114549 | Sì |
| `20261203124359_nextway_test_record_isolation.sql` | Entrambi | 20261211144939 | 20261203124359 | Sì |
| `20261210085117_nextway_messaging_core.sql` | Solo ufficiale | — | 20261210102836 | Sì |
| `20261210085740_nextway_messaging_rpcs.sql` | Solo ufficiale | — | 20261210102840 | Sì |
| `20261211120000_nextway_lead_public_evidence.sql` | Entrambi | 20261211102624 | 20261211105346 | Sì |
| `20261211170000_nextway_messaging_lead_scoped_queue_snapshot.sql` | Solo ufficiale | — | 20261212092049 | Sì |
| `20261212120000_nextway_product_material_library.sql` | Entrambi | 20261224093646 | 20261212142709 | Sì |
| `20261213080000_nextway_knowledge_pdf_extraction_status.sql` | Solo ufficiale | — | 20261213080702 | Sì |
| `20261214100000_nextway_personal_profile.sql` | Solo ufficiale | — | 20261214080739 | Sì |
| `20261215100000_nextway_gmail_oauth_readonly.sql` | Solo ufficiale | — | 20261214121114 | Sì |
| `20261216100000_nextway_lead_email_contacts.sql` | Solo ufficiale | — | 20261214125841 | Sì |
| `20261216110000_nextway_gmail_send_persistence.sql` | Solo ufficiale | — | 20261216075348 | Sì |
| `20261216120000_nextway_gmail_send_preflight.sql` | Solo ufficiale | — | 20261216075352 | Sì |
| `20261216130000_nextway_gmail_atomic_claim_oauth.sql` | Solo ufficiale | — | 20261216075354 | Sì |
| `20261216140000_nextway_gmail_send_oauth_credentials.sql` | Solo ufficiale | — | 20261216075357 | Sì |
| `20261217100000_nextway_gmail_crm_activity_import.sql` | Solo ufficiale | — | 20261214151907 | Sì |
| `20261218100000_nextway_public_website_profile.sql` | Solo ufficiale | — | 20261215080726 | Sì |
| `20261218110000_nextway_linkedin_oidc.sql` | Entrambi | 20261218115338 | 20261218140644 | Sì |
| `20261218143000_nextway_linkedin_state_without_nonce.sql` | Entrambi | 20261218133625 | 20261218140646 | Sì |
| `20261219090000_nextway_linkedin_scheduled_posts.sql` | Entrambi | 20261219075712 | 20261219143149 | Sì |
| `20261219093000_nextway_linkedin_scheduled_dispatch_test.sql` | Solo TEST | 20261219075933 | — | Sì |
| `20261219094000_nextway_linkedin_scheduler_hmac_and_no_retry.sql` | Solo TEST | 20261219075944 | — | Sì |
| `20261219095000_fix_nextway_linkedin_claim_due_ambiguity.sql` | Solo TEST | 20261219080112 | — | Sì |
| `20261219100000_nextway_unified_contact_registry.sql` | Entrambi | 20261216093425 | 20261215083211 | Sì |
| `20261219110000_nextway_lead_activities_source_metadata.sql` | Entrambi | 20261219082358 | 20261219143151 | Sì |
| `20261219120000_nextway_contact_registry_backfill.sql` | Solo ufficiale | — | 20261215084829 | Sì |
| `20261219120000_nextway_gmail_activity_source_idempotency.sql` | Entrambi | 20261219120049 | 20261219143153 | Sì |
| `20261219140000_nextway_messaging_lead_terminal_stop.sql` | Entrambi | 20261219121805 | 20261219143155 | Sì |
| `20261219160000_nextway_facebook_personal_manual_calendar.sql` | Entrambi | 20261219125514 | 20261219143157 | Sì |
| `20261219180000_nextway_personal_branding_core.sql` | Entrambi | 20261219132122 | 20261219143159 | Sì |
| `20261219200000_nextway_personal_branding_linkedin_instagram.sql` | Entrambi | 20261219135402 | 20261219143200 | Sì |
| `20261219210000_nextway_personal_branding_content_formats.sql` | Entrambi | 20261219140026 | 20261219143202 | Sì |
| `20261219220000_nextway_personal_branding_campaigns.sql` | Entrambi | 20261219140754 | 20261219143203 | Sì |
| `20261221100000_nextway_workspace_public_evidence_inbox.sql` | Solo TEST | 20261221080350 | — | Sì |
| `20261221123354_nextway_instagram_unified_login.sql` | Solo TEST | 20261221123354 | — | No |
| `20261221150000_nextway_meta_page_instagram_oauth.sql` | Solo TEST | 20261221095510 | — | Sì |
| `20261222120000_nextway_personal_branding_professional_profile_contacts.sql` | Solo TEST | 20261222104529 | — | Sì |
| `20261222153000_nextway_central_professional_profile_contacts.sql` | Solo TEST | 20261222110608 | — | Sì |
| `20261222160000_nextway_central_notifications.sql` | Solo TEST | 20261222110614 | — | Sì |
| `20261222170000_nextway_notification_operational_events.sql` | Solo TEST | 20261222163512 | — | Sì |
| `20261222173000_nextway_refresh_operational_notifications.sql` | Solo TEST | 20261222164703 | — | Sì |
| `20261222180000_nextway_evidence_review_notification.sql` | Solo TEST | 20261222173647 | — | Sì |
| `20261223090000_deduplicate_evidence_notifications.sql` | Solo TEST | 20261223074215 | — | Sì |
| `20261223120000_restrict_partner_guard_trigger_execute.sql` | Solo TEST | 20261223104732 | — | Sì |
| `20261223121500_require_active_admin_for_lead_request_prune.sql` | Solo TEST | 20261223104811 | — | Sì |
| `20261223123000_require_active_profiles_for_admin_maintenance_and_crm_writes.sql` | Solo TEST | 20261223104840 | — | Sì |
| `20261223125012_nextway_partner_registration_rate_limit.sql` | Solo TEST | 20261223125012 | — | Sì |
| `20261223130000_require_active_profiles_for_setter_budget_rpcs.sql` | Solo TEST | 20261223105222 | — | Sì |
| `20261223130043_nextway_official_core_schema_alignment.sql` | Solo ufficiale | — | 20261223130043 | Sì |
| `20261223130047_nextway_official_social_partner_schema.sql` | Solo ufficiale | — | 20261223130047 | Sì |
| `20261223131500_require_active_profiles_for_workspace_config_and_conversion.sql` | Solo TEST | 20261223105258 | — | Sì |
| `20261223133000_require_active_profiles_for_idempotent_lead_rpcs.sql` | Solo TEST | 20261223105349 | — | Sì |
| `20261223140000_require_active_profiles_for_api_rate_limit.sql` | Solo TEST | 20261223110612 | — | Sì |
| `20261223140500_nextway_official_profile_fields.sql` | Solo ufficiale | — | 20261223130155 | Sì |
| `20261223161000_nextway_task_notification_idempotency.sql` | Solo TEST | 20261223150250 | — | Sì |
| `20261223165448_nextway_partner_lead_assignment_and_member_permissions.sql` | Entrambi | 20261223165448 | 20261223182931 | Sì |
| `20261223165513_nextway_ai_member_budget_guard.sql` | Entrambi | 20261223165513 | 20261223182933 | Sì |
| `20261223165646_nextway_assignee_lead_write_scope.sql` | Entrambi | 20261223165646 | 20261223182934 | Sì |
| `20261223165702_fix_nextway_assigned_lead_owner_update_guard.sql` | Entrambi | 20261223165702 | 20261223182936 | Sì |
| `20261223170000_nextway_setter_partner_draft_personalization.sql` | Entrambi | 20261223172813 | 20261223182938 | Sì |
| `20261224100000_nextway_personal_profile_professional_contacts.sql` | Solo ufficiale | — | 20261224072425 | Sì |
| `20261224120000_nextway_setter_calendar_notifications.sql` | Entrambi | 20261224093231 | 20261224093232 | Sì |
| `20261224140000_restrict_nextway_setter_notification_trigger_functions.sql` | Entrambi | 20261224105732 | 20261224105756 | Sì |
| `20261226130000_nextway_interaction_opportunity_signals.sql` | Nessuno | — | — | No |
| `20261227110000_nextway_setter_draft_context.sql` | Solo TEST | 20261227094859 | — | No |
| `20261227130000_nextway_real_followup_notifications.sql` | Solo TEST | 20261227132508 | — | No |

## 6. Percorso di integrazione sicuro

1. **Non riprodurre le 117 migration** sull'ufficiale. Gli storici e gli schemi sono diversi.
2. Recuperare le cinque sorgenti ufficiali mancanti e verificare se sono state sostituite da modifiche successive.
3. Per ogni funzione, trigger, policy, constraint e indice divergente, stabilire se la differenza è intenzionale, se è un'evoluzione già presente nell'ufficiale o se è una funzione da trasferire.
4. Usare lo schema ufficiale come baseline autonoma. Preparare solo migration additive e mirate per le funzionalità mancanti, con controlli precondizione, idempotenza e rollback documentato ove praticabile.
5. Separare le modifiche di schema dalle Edge Functions e dalla UI. Nessun deploy o flusso OAuth reale prima di una verifica specifica.
6. Eseguire i controlli finali in TEST; solo dopo, predisporre un piano ufficiale con elenco puntuale di SQL, funzioni, segreti e configurazioni da toccare.

## 7. Stato delle operazioni

- Consultati solo cataloghi e storico migration dei due progetti.
- Nessuna migration applicata in questo audit.
- Nessun dato utente copiato o modificato.
- Nessun segreto letto o cambiato.
- Nessuna Edge Function distribuita.
- Nessun merge in `main`, deploy o pubblicazione.

**Conclusione:** l'integrazione ufficiale richiede una riconciliazione per oggetto e per funzione, non un replay dello storico TEST. Le differenze di schema su Setter, conversione partner e profilo rendono insicura un'applicazione massiva delle migration.


## 8. Aggiornamento ledger live — 28 dicembre 2026

È stato eseguito un nuovo confronto read-only degli storici Supabase dopo l'applicazione autorizzata della migration notifiche nell'ambiente TEST.

| Voce | TEST | Ufficiale |
|---|---:|---:|
| Migration registrate | 124 | 59 |
| Ultima versione registrata | `20261228125234` | `20261224105756` |
| Versioni duplicate nello stesso ledger | 0 | 0 |

Normalizzando i nomi delle migration registrate (rimozione dei prefissi/suffissi temporali), il confronto live restituisce 34 nomi corrispondenti, 90 voci presenti solo nel ledger TEST e 25 presenti solo nel ledger ufficiale. Le versioni numeriche dei due ledger non coincidono: TEST contiene una baseline e registrazioni di riconciliazione con timestamp propri. La versione numerica non va quindi usata come chiave di equivalenza tra i due ambienti.

La migration appena applicata in TEST è registrata come `20261228125234 / nextway_setter_notification_sources_20261228`. Non compare nel ledger ufficiale e non deve essere applicata lì senza una successiva autorizzazione esplicita e una revisione del piano di rilascio.

**Decisione di rilascio:** non eseguire `supabase db push` né replay massivo delle migration TEST verso l'ufficiale. Prima dell'integrazione occorre costruire un piano incrementale per oggetto, preservando le differenze funzionali già presenti nell'ufficiale (in particolare Gmail e il modello Setter) e verificando ogni dipendenza SQL/Edge Function.

Questo aggiornamento è documentale e basato su letture degli storici. Non modifica schema, dati, segreti o configurazioni di alcun progetto.


## 9. Notifiche AI Setter — differenza verificata tra i due database

Lettura comparativa del vincolo `public.nextway_notifications_source_table_check`:

- **TEST:** ammette `nextway_setter_appointments` e `nextway_setter_followups`, oltre alle sorgenti già presenti. La modifica è registrata dalla migration `20261228125234 / nextway_setter_notification_sources_20261228`.
- **Ufficiale:** il vincolo continua ad ammettere soltanto le cinque sorgenti precedenti; appuntamenti e follow-up non sono ancora inclusi.

Questa differenza è intenzionale nello stato corrente: il progetto ufficiale non è stato modificato. La migration notifiche dovrà essere inserita nel piano incrementale di rilascio ufficiale, dopo aver verificato che le tabelle, i trigger e le funzioni corrispondenti siano presenti e compatibili. Non applicarla tramite replay dell'intero storico TEST.

Il controllo è stato eseguito con SELECT sui cataloghi PostgreSQL; nessun record o schema è stato modificato.
