# NEXTWAY — Riconciliazione migration e schema TEST → ufficiale

**Rilevazione read-only: 27 dicembre 2026**  
**Branch TEST di riferimento:** `feat/nextway-integrated-client-partner-search` — `ea32b0808f363ba964e0e96dda61456b060378f3`  
**Main:** `d68615dea3310ed2bff608eca00f2d75da372900`  
**Supabase TEST:** `kwpnigyjwjmiijaaatzr`  
**Supabase ufficiale:** `obqwbtlltxjfeirstsya`  
**PR #203:** aperta, draft, non merged.

## 1. Perimetro e regole

Questo documento registra il confronto tra repository, registri migration e oggetti SQL effettivamente presenti nei due database. Le query Supabase sono state esclusivamente di lettura.

- Nessuna migration è stata applicata durante questa ricognizione.
- Nessun deploy di Edge Function è stato eseguito.
- Nessun secret, token OAuth o dato personale è stato letto o modificato.
- Nessuna modifica a `main`, nessun merge della PR #203 e nessuna pubblicazione/invio.
- Il registro migration non è una lista di comandi da riprodurre: una migration può essere stata sostituita da una riconciliazione consolidata o avere una versione/nome diverso.

## 2. Inventario Git e registri Supabase

| Elemento | Risultato |
|---|---:|
| File SQL in branch di integrazione | 117 |
| File SQL in `main` | 113 |
| File SQL presenti solo nel branch di integrazione | 4 |
| Migration registrate in Supabase TEST | 120 |
| Migration registrate in Supabase ufficiale | 59 |
| Versioni numeriche condivise tra i due registri | 0 |
| Sorgenti branch con corrispondenza nominale nel registro TEST | 97 / 117 |
| Sorgenti branch con corrispondenza nominale nel registro ufficiale | 54 / 117 |
| Sorgenti branch con corrispondenza nominale in entrambi | 36 / 117 |

Le corrispondenze nominali sono un primo indice, non una prova di equivalenza SQL. Il confronto manuale ha ricondotto le 59 migration ufficiali a 54 sorgenti dirette, 3 sorgenti con nome diverso e 2 effetti ricostruibili dal database ufficiale ma senza file migration autonomo.

### 2.1 Matrice completa del registro ufficiale

Tutte le 59 voci qui sotto risultano già registrate nell'ambiente ufficiale. La colonna sorgente identifica il file del repository o, nei due casi segnalati, l'oggetto live dal quale è stato ricostruito l'effetto. **Non riapplicare queste migration.**

| Versione ufficiale | Nome nel registro ufficiale | Sorgente repository / riscontro live | Tipo di corrispondenza |
|---|---|---|---|
| 20261117114333 | `20261117130000_fix_nextway_set_lead_updated_at_search_path` | `20261117114333_fix_nextway_set_lead_updated_at_search_path.sql` | Diretta |
| 20261117123426 | `fix_nextway_admin_and_ai_analysis_search_paths` | `20261117123426_fix_nextway_admin_and_ai_analysis_search_paths.sql` | Diretta |
| 20261117132435 | `nextway_lead_commercial_audience` | `20261117170000_nextway_lead_commercial_audience.sql` | Diretta |
| 20261118074515 | `nextway_conversion_request_workspace_snapshot` | `20261113120000_nextway_conversion_request_workspace_snapshot.sql` | Diretta |
| 20261118074524 | `nextway_conversion_workspace_finalization` | `20261113130000_nextway_conversion_workspace_finalization.sql` | Diretta |
| 20261118074531 | `nextway_partner_conversion_cancellation` | `20261113140000_nextway_partner_conversion_cancellation.sql` | Diretta |
| 20261118074537 | `nextway_setter_stale_output_trigger_workspace_fix` | `20261113150000_nextway_setter_stale_output_trigger_workspace_fix.sql` | Diretta |
| 20261118074914 | `nextway_workspace_scoped_rls` | `20261111230000_nextway_workspace_scoped_rls.sql` | Diretta |
| 20261118080714 | `nextway_knowledge_bilingual_search` | `20261118080714_nextway_knowledge_bilingual_search.sql` | Diretta |
| 20261202145436 | `nextway_ai_budget_guard` | `20261202145436_nextway_ai_budget_guard.sql` | Diretta |
| 20261202145625 | `nextway_ai_budget_reservation_scope` | `20261202145625_nextway_ai_budget_reservation_scope.sql` | Diretta |
| 20261202150815 | `nextway_ai_setter_gpt6_luna` | `20261202150815_nextway_ai_setter_gpt6_luna.sql` | Diretta |
| 20261203114543 | `nextway_ai_setter_identity_gate` | `20261203114543_nextway_ai_setter_identity_gate.sql` | Diretta |
| 20261203114549 | `nextway_registration_approval` | `20261203114549_nextway_registration_approval.sql` | Diretta |
| 20261203114554 | `nextway_ai_budget_admin_serialization` | `Effetto verificato in nextway_set_ai_monthly_budget e nextway_guard_ai_member_budget` | Sorgente autonoma assente; effetto live ricostruito |
| 20261203124359 | `nextway_test_record_isolation` | `20261203124359_nextway_test_record_isolation.sql` | Diretta |
| 20261210102836 | `nextway_messaging_core` | `20261210085117_nextway_messaging_core.sql` | Diretta |
| 20261210102840 | `nextway_messaging_rpcs` | `20261210085740_nextway_messaging_rpcs.sql` | Diretta |
| 20261211105346 | `nextway_lead_public_evidence` | `20261211120000_nextway_lead_public_evidence.sql` | Diretta |
| 20261212092049 | `nextway_messaging_lead_scoped_queue_snapshot` | `20261211170000_nextway_messaging_lead_scoped_queue_snapshot.sql` | Diretta |
| 20261212142709 | `nextway_product_material_library_20261212120000` | `20261212120000_nextway_product_material_library.sql` | Diretta |
| 20261213080702 | `nextway_knowledge_pdf_extraction_status_20261213080000` | `20261213080000_nextway_knowledge_pdf_extraction_status.sql` | Diretta |
| 20261214080739 | `nextway_personal_profile` | `20261214100000_nextway_personal_profile.sql` | Diretta |
| 20261214121114 | `nextway_gmail_oauth_readonly` | `20261215100000_nextway_gmail_oauth_readonly.sql` | Diretta |
| 20261214125841 | `nextway_lead_email_contacts` | `20261216100000_nextway_lead_email_contacts.sql` | Diretta |
| 20261214151907 | `nextway_gmail_crm_activity_import` | `20261217100000_nextway_gmail_crm_activity_import.sql` | Diretta |
| 20261215080726 | `nextway_public_website_profile` | `20261218100000_nextway_public_website_profile.sql` | Diretta |
| 20261215083211 | `nextway_unified_contact_registry` | `20261219100000_nextway_unified_contact_registry.sql` | Diretta |
| 20261215083224 | `nextway_contact_registry_regex_correction` | `Effetto verificato nei vincoli nextway_contact_points_source_url_check e nextway_lead_email_contacts_email_valid` | Sorgente autonoma assente; effetto live ricostruito |
| 20261215084829 | `nextway_contact_registry_backfill` | `20261219120000_nextway_contact_registry_backfill.sql` | Diretta |
| 20261216075348 | `nextway_gmail_send_persistence` | `20261216110000_nextway_gmail_send_persistence.sql` | Diretta |
| 20261216075352 | `nextway_gmail_send_preflight` | `20261216120000_nextway_gmail_send_preflight.sql` | Diretta |
| 20261216075354 | `nextway_gmail_atomic_claim_oauth` | `20261216130000_nextway_gmail_atomic_claim_oauth.sql` | Diretta |
| 20261216075357 | `nextway_gmail_send_oauth_credentials` | `20261216140000_nextway_gmail_send_oauth_credentials.sql` | Diretta |
| 20261218140644 | `nextway_linkedin_oidc` | `20261218110000_nextway_linkedin_oidc.sql` | Diretta |
| 20261218140646 | `nextway_linkedin_state_without_nonce` | `20261218143000_nextway_linkedin_state_without_nonce.sql` | Diretta |
| 20261219143149 | `nextway_linkedin_scheduled_posts` | `20261219090000_nextway_linkedin_scheduled_posts.sql` | Diretta |
| 20261219143151 | `nextway_lead_activities_source_metadata` | `20261219110000_nextway_lead_activities_source_metadata.sql` | Diretta |
| 20261219143153 | `nextway_gmail_activity_source_idempotency` | `20261219120000_nextway_gmail_activity_source_idempotency.sql` | Diretta |
| 20261219143155 | `nextway_messaging_lead_terminal_stop` | `20261219140000_nextway_messaging_lead_terminal_stop.sql` | Diretta |
| 20261219143157 | `nextway_facebook_personal_manual_calendar` | `20261219160000_nextway_facebook_personal_manual_calendar.sql` | Diretta |
| 20261219143159 | `nextway_personal_branding_core` | `20261219180000_nextway_personal_branding_core.sql` | Diretta |
| 20261219143200 | `nextway_personal_branding_linkedin_instagram` | `20261219200000_nextway_personal_branding_linkedin_instagram.sql` | Diretta |
| 20261219143202 | `nextway_personal_branding_content_formats` | `20261219210000_nextway_personal_branding_content_formats.sql` | Diretta |
| 20261219143203 | `nextway_personal_branding_campaigns` | `20261219220000_nextway_personal_branding_campaigns.sql` | Diretta |
| 20261223130043 | `nextway_official_core_schema_alignment` | `20261223130043_nextway_official_core_schema_alignment.sql` | Diretta |
| 20261223130047 | `nextway_official_social_partner_schema` | `20261223130047_nextway_official_social_partner_schema.sql` | Diretta |
| 20261223130155 | `nextway_official_profile_fields` | `20261223140500_nextway_official_profile_fields.sql` | Diretta |
| 20261223131651 | `nextway_require_active_profiles_workspace_config_conversion` | `20261223131500_require_active_profiles_for_workspace_config_and_conversion.sql` | Alias funzionale |
| 20261223131654 | `nextway_require_active_profiles_idempotent_lead_rpcs` | `20261223133000_require_active_profiles_for_idempotent_lead_rpcs.sql` | Alias funzionale |
| 20261223131655 | `nextway_require_active_profiles_api_rate_limit` | `20261223140000_require_active_profiles_for_api_rate_limit.sql` | Alias funzionale |
| 20261223182931 | `nextway_partner_lead_assignment_and_member_permissions` | `20261223165448_nextway_partner_lead_assignment_and_member_permissions.sql` | Diretta |
| 20261223182933 | `nextway_ai_member_budget_guard` | `20261223165513_nextway_ai_member_budget_guard.sql` | Diretta |
| 20261223182934 | `nextway_assignee_lead_write_scope` | `20261223165646_nextway_assignee_lead_write_scope.sql` | Diretta |
| 20261223182936 | `fix_nextway_assigned_lead_owner_update_guard` | `20261223165702_fix_nextway_assigned_lead_owner_update_guard.sql` | Diretta |
| 20261223182938 | `nextway_setter_partner_draft_personalization` | `20261223170000_nextway_setter_partner_draft_personalization.sql` | Diretta |
| 20261224072425 | `nextway_personal_profile_professional_contacts_20261224` | `20261224100000_nextway_personal_profile_professional_contacts.sql` | Diretta |
| 20261224093232 | `nextway_setter_calendar_notifications_20261224` | `20261224120000_nextway_setter_calendar_notifications.sql` | Diretta |
| 20261224105756 | `restrict_nextway_setter_notification_trigger_functions_20261224` | `20261224140000_restrict_nextway_setter_notification_trigger_functions.sql` | Diretta |

### 2.2 File SQL aggiunti al branch rispetto a main

| File | Stato nei registri e nei database | Decisione |
|---|---|---|
| `20261221123354_nextway_instagram_unified_login.sql` | Applicato in TEST. Le tabelle Instagram sono presenti anche nell'ufficiale tramite il pacchetto consolidato `nextway_official_social_partner_schema`; gli endpoint OAuth Instagram non risultano distribuiti nell'ufficiale. | Non riapplicare lo schema. L'eventuale porting OAuth richiede configurazione e deploy ufficiali separati. |
| `20261226130000_nextway_interaction_opportunity_signals.sql` | Non registrato in TEST né nell'ufficiale; la tabella `nextway_interaction_opportunity_signals` è assente in entrambi. | È ancora una migration candidata. Prima va validata in TEST; non portarla nell'ufficiale ora. |
| `20261227110000_nextway_setter_draft_context.sql` | Presente nel registro TEST come `20261227094859 / nextway_setter_draft_context`; i tre campi di contesto sono presenti in TEST e assenti nell'ufficiale. | Preparare in futuro una migration ufficiale additiva, senza alterare la struttura ufficiale delle richieste Setter. |
| `20261227130000_nextway_real_followup_notifications.sql` | Presente in TEST come `20261227132508`; trigger TEST aggiornato per INSERT, UPDATE e DELETE. L'ufficiale conserva il trigger precedente, senza evento DELETE. | Porting ufficiale da preparare dopo il collaudo funzionale completo in TEST. |

I restanti file del branch che non hanno una corrispondenza nominale nel registro ufficiale non sono automaticamente migration da applicare: comprendono baseline, riparazioni TEST e sorgenti già rappresentate da pacchetti consolidati. La loro destinazione va decisa per oggetto e dipendenza.

## 3. Confronto dello schema live

Il confronto è stato eseguito sulle tabelle `public.nextway_*`, colonne, vincoli, policy RLS e trigger.

### 3.1 Tabelle e colonne

| Misura | TEST | Ufficiale |
|---|---:|---:|
| Tabelle NEXTWAY | 58 | 57 |
| Colonne NEXTWAY | 690 | 682 |
| Vincoli | 434 | 426 |
| Policy RLS | 107 | 107 |
| Trigger | 45 | 43 |

Unica tabella presente soltanto in TEST: `nextway_linkedin_dispatch_settings`. Ha RLS attiva ed è una configurazione specifica del dispatcher TEST; non va trasferita nell'ufficiale.

**Colonne presenti solo in TEST (14):**
- `nextway_lead_conversion_requests`: `company_key`, `company_partner_id`, `enrollment_proof_reference`, `enrollment_verified_at`, `enrollment_verified_by`.
- `nextway_linkedin_dispatch_settings`: `id`, `dispatch_enabled`, `updated_at`.
- `nextway_setter_generation_requests`: `user_id`, `lease_expires_at`, `response`.
- `nextway_setter_messages`: `setter_audience`, `setter_approach`, `setter_channel`.

**Colonne presenti solo nell'ufficiale (6):**
- `nextway_knowledge_documents`: `extraction_status`, `extraction_note`.
- `nextway_setter_generation_requests`: `owner_profile_id`, `cached_response`, `claimed_at`, `completed_at`.

**Default diversi (5):**
- `nextway_personal_branding_settings.full_name`: TEST usa un valore predefinito nominativo; ufficiale usa stringa vuota.
- `nextway_personal_profile.website_url`: TEST usa stringa vuota; ufficiale conserva il sito canonico.
- `nextway_setter_generation_requests.status`: TEST usa `pending`; ufficiale usa `generating`.
- `created_at` e `updated_at` della stessa tabella: TEST usa `now()`; ufficiale usa `clock_timestamp()`.

**Decisioni di conservazione:**
- Non sovrascrivere la struttura ufficiale di `nextway_setter_generation_requests`: colonne, stati e vincoli sono diversi e l'ufficiale contiene campi di claim/output che non esistono in TEST.
- Preservare i campi ufficiali di estrazione Knowledge e il vincolo ufficiale `nextway_lead_activities_source_pair_check`.
- I campi di enrollment aziendale e il relativo trigger di guardia sono specifici TEST: non trasferirli automaticamente.
- I tre campi `setter_audience / setter_approach / setter_channel` sono invece una funzione richiesta per la personalizzazione delle bozze; vanno portati con una migration additiva e verificata, senza sostituire la tabella delle richieste di generazione.

### 3.2 Vincoli, RLS e trigger

- Le 107 policy RLS sono presenti in entrambi gli ambienti. Cinque definizioni delle policy amministrative Partner differiscono nella forma SQL di espressioni equivalenti (`auth.uid()` e `active`); non è emersa una differenza nel numero di policy.
- Per i vincoli: 17 sono presenti solo in TEST, 9 solo nell'ufficiale e 3 hanno lo stesso nome ma definizione diversa. Alcuni nomi diversi corrispondono alla stessa regola UNIQUE; non vanno duplicati.
- Due trigger sono esclusivi TEST: `nextway_partner_company_enrollment_guard` e `nextway_partner_registration_review_guard`.
- Nove trigger condivisi hanno funzioni associate con corpi diversi. I nomi da sottoporre a confronto funzionale sono: `nextway_guard_ai_member_budget`, `nextway_notify_lead_task`, `nextway_notify_pending_evidence`, `nextway_guard_assigned_lead_update`, `nextway_set_lead_updated_at`, `nextway_apply_lead_qualification_v1`, `nextway_notify_scheduled_branding_post` e `nextway_setter_touch` (usata da due trigger).

**Differenze specifiche da non perdere:**
1. I vincoli `nextway_contact_points_source_url_check` e `nextway_lead_email_contacts_email_valid` hanno escape regex differenti: l'ufficiale presenta la forma corretta a singolo escape; TEST mostra il doppio escape. Il sorgente base `20261219100000_nextway_unified_contact_registry.sql` contiene la forma corretta, ma manca il file autonomo della migration ufficiale `nextway_contact_registry_regex_correction`. La correzione è già presente nell'ufficiale; il runtime TEST va riconciliato.
2. Il vincolo di stato della tabella `nextway_setter_generation_requests` riflette due modelli diversi: TEST `pending/completed`, ufficiale `generating/completed`. Non uniformare le due strutture copiando il vincolo TEST.
3. Il trigger follow-up ufficiale è ancora `AFTER INSERT OR UPDATE`; quello TEST include anche `DELETE` e gestisce i follow-up aperti di tipo call, message, email, meeting, note e task. L'ufficiale non ha ancora questa evoluzione.
4. I trigger di enrollment Partner sono soltanto TEST e devono restare fuori dal primo porting.

### 3.3 Divergenze tra sorgenti repository e database TEST

Il database TEST non coincide completamente con i file SQL attuali del branch:
- Il file `20261202145436_nextway_ai_budget_guard.sql` contiene il lock della riga di configurazione in `nextway_set_ai_monthly_budget`; la funzione live TEST non mostra quel lock, mentre l'ufficiale lo mostra.
- Il file `20261223165513_nextway_ai_member_budget_guard.sql` contiene un advisory lock per serializzare le prenotazioni; la funzione live TEST non lo mostra, mentre l'ufficiale lo mostra.
- Il sorgente del registro contatti contiene la regex corretta; i vincoli live TEST risultano più escapati.
- `nextway_reserve_ai_budget` in TEST include un controllo esplicito `nextway_is_profile_active()`; la versione ufficiale non lo include direttamente. Il percorso workspace dell'ufficiale passa da `nextway_has_workspace_access()`, che controlla il profilo attivo; il ramo legacy senza workspace richiede una revisione mirata prima di dichiarare equivalenza.

Queste differenze dimostrano che non basta confrontare i file con il registro: occorre allineare anche il codice effettivamente installato nel database TEST e preservare le protezioni più forti già presenti nell'ufficiale.

## 4. Edge Functions ufficiali

L'inventario live dell'ufficiale mostra 20 Edge Functions attive. Sono presenti funzioni Gmail Send e Knowledge Source Import che devono essere preservate. Non risultano distribuiti gli endpoint OAuth Meta/Instagram Unified Login, Partner Registration, Feed Preview o il worker LinkedIn di pubblicazione programmata.

Nessuna funzione ufficiale è stata aggiornata. Nessun secret è stato letto o modificato. La presenza di una funzione nel branch non autorizza il deploy.

## 5. Percorso sicuro di integrazione

### Fase A — chiudere le divergenze TEST
1. Riconciliare le due funzioni budget e i due vincoli regex rispetto ai sorgenti.
2. Verificare esplicitamente il controllo profilo attivo nel percorso legacy di prenotazione budget.
3. Completare il test funzionale notifiche follow-up già avviato, riutilizzando eventuali record tecnici esistenti; non creare record artificiali senza consenso.
4. Validare la migration Interaction Opportunity Signals in TEST prima di considerarla parte del pacchetto rilasciabile.

### Fase B — preparare il delta ufficiale, senza replay
1. Conservare le tre migration di allineamento ufficiale già registrate: `nextway_official_core_schema_alignment`, `nextway_official_social_partner_schema`, `nextway_official_profile_fields`.
2. Non riprodurre le 59 migration ufficiali né le 120 migration TEST.
3. Preparare migration ufficiali additive e separate solo per le funzioni mancanti e approvate: contesto bozze Setter, trigger follow-up aggiornato e, dopo validazione, eventuale schema Interaction Opportunity Signals.
4. Mantenere lo schema ufficiale di Setter generation, i campi Knowledge extraction, i vincoli di provenienza e i dati ufficiali.
5. Escludere dal primo porting il dispatcher LinkedIn, il worker, l'enrollment Partner TEST e ogni invio/pubblicazione automatica.

### Fase C — rilascio separato e autorizzato
1. Revisionare SQL, policy, grants, trigger, funzioni e dipendenze in un branch di rilascio dedicato.
2. Eseguire i test su un ambiente di prova isolato e con backup verificato.
3. Solo dopo una nuova autorizzazione esplicita, pianificare separatamente migration ufficiali, deploy Edge Functions, configurazione secrets/OAuth e trasferimento dei soli dati personali approvati.
4. Non trasferire token OAuth, ciphertext, UUID owner, Lead TEST o record tecnici tra ambienti.

## 6. Esito

**RICONCILIAZIONE DOCUMENTALE: COMPLETATA.**  
**EQUIVALENZA COMPLETA TEST/MAIN/OFFICIALE: NON DIMOSTRATA.**  
**MIGRATION/DEPLOY UFFICIALE: NON ESEGUITI.**

Il percorso corretto è un delta ufficiale selettivo, non il replay dei registri. Le differenze di schema e di funzioni sopra elencate sono i gate tecnici da chiudere prima di qualsiasi rilascio.
