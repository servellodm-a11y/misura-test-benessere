# NEXTWAY AI — Runbook di rilascio TEST → ambiente ufficiale

**Stato:** documento operativo preparatorio. **NON ESEGUIRE** le attività che modificano l'ambiente ufficiale senza autorizzazione esplicita.
**Ambienti:** TEST Supabase `kwpnigyjwjmiijaaatzr`; ufficiale Supabase `obqwbtlltxjfeirstsya`.
**Applicazione ufficiale:** `https://misura-test-benessere.netlify.app/nextway-ai.html`
**Origin ufficiale:** `https://misura-test-benessere.netlify.app`
**Account TEST:** `mimmo.servello@gmail.com`
**Account ufficiale:** `servello.dm@gmail.com`
**Workspace ufficiale verificato:** Zinzino Italia, key `zinzino-italia`, ID `b4b79015-ea09-46f5-9d37-501bd3895cad`, membership `workspace_owner / active`.

## 1. Regole inderogabili

- TEST e ufficiale sono ambienti distinti: URL, chiavi, OAuth secrets, token, utenti e dati non sono intercambiabili.
- Non copiare gli UUID owner di TEST nell'ufficiale. Il proprietario ufficiale deve essere risolto dalla sessione ufficiale autenticata (`auth.uid()`).
- Non sovrascrivere i 2 Lead già presenti nell'account ufficiale. Nessun trasferimento dei 3 Lead TEST o dei contenuti Personal Branding è autorizzato da questo runbook.
- Non abilitare invio Gmail, generazione AI a pagamento, dispatcher/worker LinkedIn, pubblicazione social o automazioni di conversione durante il rilascio.
- Non eseguire SQL di schema, deploy di Edge Functions, modifiche provider OAuth o trasferimenti dati senza approvazione esplicita per la fase ufficiale.
- Nessun merge verso `main`, deploy Netlify/Cloudflare ufficiale o pubblicazione è autorizzato dal presente documento.

## 2. Artefatti di rilascio già preparati

| Artefatto | Percorso | Stato |
|---|---|---|
| Piano di integrazione e differenze ambienti | `docs/NEXTWAY-TEST-TO-OFFICIAL-INTEGRATION.md` | Preparato e aggiornato |
| Riconciliazione read-only dei ledger migrazioni | `docs/NEXTWAY-MIGRATION-RECONCILIATION-2026-12-28.md` | Preparata; matrice oggetto-per-oggetto ancora da completare |
| Matrice file branch / ledger TEST / ufficiale | `docs/NEXTWAY-MIGRATION-LEDGER-MATRIX-2026-12-28.md` | Preparata per corrispondenza nominale; equivalenza SQL da verificare |
| Matrice Edge Functions | `docs/NEXTWAY-OFFICIAL-EDGE-FUNCTION-RELEASE-MATRIX.md` | Preparata e aggiornata |
| Schema base ufficiale | `docs/sql/NEXTWAY-OFFICIAL-SCHEMA-ALIGNMENT.sql` | Preparato, NON eseguito |
| Schema social e partner | `docs/sql/NEXTWAY-OFFICIAL-SOCIAL-PARTNER-SCHEMA.sql` | Preparato, NON eseguito |
| Runbook presente | `docs/NEXTWAY-OFFICIAL-RELEASE-RUNBOOK.md` | Preparato, NON eseguito |

I due file SQL sono pacchetti di riferimento da revisionare. Non sono migrazioni automatiche e non devono essere copiati nella cartella `supabase/migrations` né lanciati in blocco senza confronto finale con lo schema ufficiale aggiornato.

## 3. Sequenza di rilascio controllato

### Gate 0 — Autorizzazione e congelamento

Prima di qualsiasi modifica ufficiale:
1. Ottenere autorizzazione esplicita per la specifica finestra di rilascio e per ciascuna classe di modifica (schema, funzioni, OAuth, dati, frontend).
2. Registrare commit TEST di riferimento e stato delle configurazioni ufficiali.
3. Fare backup/esportazione verificabile dello schema e dei dati interessati; verificare la procedura di ripristino.
4. Confermare che nessuna attività di invio, pubblicazione o dispatch sia in coda o abilitata.

**Stop:** se manca autorizzazione, backup verificato o identificazione certa dell'ambiente, non procedere.

### Gate 1 — Schema database

1. Confrontare i due pacchetti SQL con lo schema ufficiale corrente, tabella per tabella e policy per policy.
2. Verificare in particolare la compatibilità di `nextway_lead_public_evidence.lead_id` (nell'ufficiale era NOT NULL) e gli impatti sulle funzioni che associano evidenze.
3. Applicare prima lo schema base, poi lo schema Social/Partner solo se le relative funzioni sono incluse nel rilascio.
4. Eseguire ogni pacchetto in transazione e verificare esito, RLS, grants, indici, trigger e funzioni. Registrare il risultato e lo snapshot successivo.
5. Non inserire righe di test nell'account ufficiale.

**Stop:** qualsiasi errore SQL, dipendenza non risolta, policy più permissiva o differenza non spiegata interrompe il rilascio.

### Gate 2 — Edge Functions e segreti

1. Usare la matrice `NEXTWAY-OFFICIAL-EDGE-FUNCTION-RELEASE-MATRIX.md` come inventario, non come comando di deploy.
2. Per ogni funzione condivisa, distribuire solo il sorgente TEST approvato dopo aver verificato compatibilità con schema ufficiale, variabili d'ambiente, origin, autenticazione e comportamento specifico dell'ambiente.
3. Non sostituire le funzioni ufficiali esclusive senza decisione esplicita: `nextway-knowledge-source-import`, `nextway-gmail-send-oauth-start`, `nextway-gmail-send-oauth-callback` e `hyper-api` devono essere preservate o escluse consapevolmente.
4. Le funzioni Gmail Contacts devono usare il workspace ufficiale Zinzino Italia e lo scope dell'owner ufficiale; non portare il filtro del workspace TEST o `is_test=true` nell'ambiente ufficiale.
5. Mantenere `nextway-conversion-provisioning` con il suo flusso di autenticazione interno: `verify_jwt=false` è intenzionale nel bundle verificato; non cambiarlo senza revisione del protocollo.
6. Mantenere le callback OAuth self-authenticating con la configurazione gateway prevista. Non attivare worker/dispatcher LinkedIn.
7. Configurare i segreti direttamente nell'ambiente ufficiale, senza copiarne i valori da TEST. Non inserire mai segreti nel repository o nei log.

**Stop:** segreto mancante, origin non autorizzata, funzione non compatibile, JWT/gateway non coerente o test di sicurezza non superato.

### Gate 3 — Provider OAuth e origin

Origin e return URL ufficiali previste:
- App return URL: `https://misura-test-benessere.netlify.app/nextway-ai.html`
- Google/Gmail callback: `https://obqwbtlltxjfeirstsya.supabase.co/functions/v1/nextway-gmail-oauth-callback`
- LinkedIn callback: `https://obqwbtlltxjfeirstsya.supabase.co/functions/v1/nextway-linkedin-oauth-callback`

Questi endpoint sono ricavati dagli slug delle funzioni ufficiali; la loro presenza nelle console provider non è stata verificata. Prima del rilascio:
1. Verificare nelle console Google Cloud e LinkedIn Developer gli URI di redirect esatti, gli scope, le app e i client ID destinati all'ambiente ufficiale.
2. Verificare l'eventuale configurazione Meta/Facebook e Instagram separatamente; non riutilizzare automaticamente l'app/config TEST.
3. Verificare le allowlist CORS/origin e le return URL delle funzioni, inclusi i percorsi di errore.
4. Eseguire OAuth solo dopo approvazione, con l'account ufficiale e senza abilitare permessi di pubblicazione/invio non richiesti.

### Gate 4 — Dati e separazione account

1. Accedere all'app ufficiale con `servello.dm@gmail.com` e ricavare il profilo proprietario dalla sessione autenticata; non riutilizzare l'UUID del profilo TEST.
2. Preservare i 2 Lead già esistenti nell'account ufficiale.
3. Preparare una mappa di trasferimento separata per ogni entità autorizzata (profilo, impostazioni Personal Branding, campagne, bozze, evidenze, conversazioni, attività), con ID sorgente, ID destinazione, owner e regole di deduplicazione.
4. Escludere dati tecnici di test e contenuti di prova; non trasferire token OAuth o credenziali.
5. Eseguire un trasferimento solo con autorizzazione specifica, in modalità idempotente e con conteggi prima/dopo. Nessun trasferimento è incluso nel rilascio tecnico di questo runbook.

### Gate 5 — Frontend ufficiale

1. Verificare il commit e l'artefatto frontend TEST da promuovere.
2. Controllare che la configurazione ufficiale punti esclusivamente a `https://obqwbtlltxjfeirstsya.supabase.co` e all'origin Netlify ufficiale.
3. Verificare che non siano inclusi endpoint, chiavi pubbliche, redirect o workspace TEST.
4. Preparare il rilascio Netlify come operazione separata e con rollback disponibile.
5. Pubblicare solo dopo autorizzazione esplicita specifica. La semplice preparazione non autorizza il deploy.

### Gate 6 — Test finali indispensabili

Eseguire una sola verifica mirata per ciascun blocco dopo il relativo rilascio:
- accesso account ufficiale e profilo corretto;
- workspace Zinzino Italia e isolamento owner;
- lettura dashboard/CRM e navigazione tra aree;
- notifiche operative e apertura del record corretto;
- evidenze e revisione con permessi corretti;
- Personal Branding: lettura/salvataggio bozza senza pubblicazione;
- AI Setter: controlli di identità e autorizzazione; nessuna generazione provider senza consenso;
- Gmail: sola lettura se autorizzata; invio disabilitato;
- LinkedIn/Meta/Instagram: connessione e stato permessi, senza pubblicare;
- assenza di accesso incrociato ai dati TEST.

Registrare per ciascuna prova: ambiente, account, data, esito e riferimento tecnico. Non ripetere test già superati in assenza di una modifica che ne cambi il comportamento.

### Ulteriore hardening Setter, budget e acquisizione CRM — 23 dicembre 2026

Migrazioni TEST aggiuntive:
- `20261223130000_require_active_profiles_for_setter_budget_rpcs`
- `20261223131500_require_active_profiles_for_workspace_config_and_conversion`
- `20261223133000_require_active_profiles_for_idempotent_lead_rpcs`

Otto RPC ora richiedono esplicitamente un profilo attivo: avvio/completamento/salvataggio generazione Setter, prenotazione budget, lettura configurazione commerciale workspace, creazione richiesta conversione, acquisizione Lead idempotente v2 e acquisizione commerciale v4 (incluso replay). La verifica ha confermato il mantenimento dell'accesso authenticated e l'assenza di accesso anonimo. Nessuna funzione è stata invocata e nessun dato è stato creato o modificato.

Il Security Advisor mostra ancora 27 warning per RPC `SECURITY DEFINER` accessibili a utenti autenticati. Non si procede con revoche indiscriminate: i controlli devono essere valutati per funzione e mantenuti compatibili con i flussi applicativi. Le due segnalazioni anonime precedenti non risultano più presenti.

### Aggiornamento triage RPC TEST — 23 dicembre 2026

Oltre alla chiusura delle due funzioni trigger-only, sono state rafforzate quattro RPC autenticate:
- tutte e tre le funzioni di pulizia richieste Lead/Setter ora richiedono `platform_admin` attivo (`nextway_prune_lead_creation_requests()`, `nextway_prune_setter_generation_requests()`, `nextway_prune_workspace_setter_generation_requests()`);
- `nextway_save_ai_analysis()` e `nextway_confirm_lead_manual_review()` richiedono un profilo attivo prima delle scritture CRM.

Migrazione `20261223123000_require_active_profiles_for_admin_maintenance_and_crm_writes` applicata e verificata in TEST. Gli EXECUTE esistenti sono rimasti invariati; nessuna RPC è stata invocata e nessun record è stato modificato. La revisione delle restanti RPC autenticate continua in modo selettivo, senza revoche in blocco.
 
## 4. Rollback

- **Database:** ripristinare il backup o applicare una migrazione compensativa revisionata. Non improvvisare `DROP` o cancellazioni di dati.
- **Edge Functions:** conservare versione precedente e configurazione dei segreti; ripristinare la versione precedente se il test mirato fallisce.
- **OAuth:** revocare/disabilitare la nuova configurazione o il client coinvolto senza eliminare connessioni o token preesistenti non pertinenti.
- **Frontend:** ripristinare l'ultimo deploy Netlify stabile.
- **Dati:** usare il registro di mapping per annullare solo gli inserimenti creati dal trasferimento autorizzato; non sovrascrivere dati preesistenti.

Ogni rollback deve essere registrato e verificato prima di riprendere il rilascio.

## 5. Stato attuale e blocchi residui

**Preparato:** sorgenti TEST allineati alle versioni TEST verificate per le funzioni già censite; inventario delle differenze; due pacchetti SQL; origin ufficiale e workspace ufficiale identificati; sequenza di rilascio e rollback documentati.

**Da completare prima di un rilascio ufficiale:** revisione finale dei pacchetti SQL sullo schema corrente; verifica dei secrets e delle console OAuth ufficiali; decisione sulle funzioni TEST-only da portare; approvazione e pianificazione dell'eventuale trasferimento dati; autorizzazione esplicita al deploy frontend/backend.

**Non eseguito:** SQL ufficiale, deploy Edge Functions ufficiali, configurazione provider, OAuth ufficiale, trasferimento dati, merge verso `main`, deploy Netlify, invio Gmail, generazione AI, pubblicazione social e attivazione dispatcher.

## 6. Criterio di chiusura

Il passaggio è completabile solo quando tutti i gate applicabili risultano superati, i dati dei due account restano separati, i servizi di invio/pubblicazione restano disabilitati salvo autorizzazione dedicata e il rollback è disponibile. La preparazione documentale non equivale a rilascio o pubblicazione.


## 7. Ultima rilevazione tecnica — 23 dicembre 2026, 11:15 CET

I due progetti Supabase risultano raggiungibili e `ACTIVE_HEALTHY`. TEST espone 24 Edge Functions attive; l'ufficiale 19. Le versioni attive e gli avvisi Security Advisor sono registrati nella [matrice Edge Functions](NEXTWAY-OFFICIAL-EDGE-FUNCTION-RELEASE-MATRIX.md).

**Gate di sicurezza da chiudere prima del rilascio:**
- **COMPLETATO IN TEST:** le funzioni `nextway_guard_partner_company_enrollment()` e `nextway_guard_partner_registration_review()` sono trigger-only (`RETURNS trigger`), ciascuna collegata a un solo trigger. Migrazione `20261223120000_restrict_partner_guard_trigger_execute` applicata e verificata: accesso diretto revocato a `PUBLIC`/`anon`/`authenticated`, mantenuto a `service_role`; i due trigger restano presenti. Nessuna modifica nell'ambiente ufficiale.
- classificare le RPC `SECURITY DEFINER` accessibili ad `authenticated` in entrambi i progetti, distinguendo quelle intenzionalmente pubbliche da quelle che richiedono revoca o spostamento in schema non esposto; verificare ownership, ruolo e controlli interni;
- valutare la protezione Auth contro password compromesse, attualmente disabilitata in entrambi i progetti;
- verificare presenza e correttezza dei secrets direttamente nella dashboard Supabase ufficiale. I valori non sono disponibili tramite gli strumenti collegati e non devono essere copiati in chat o repository.

Questi avvisi sono stati rilevati in sola lettura. Non sono state modificate policy, grants, funzioni, impostazioni Auth o secrets. Il rilascio ufficiale resta fermo finché i gate applicabili non siano stati valutati e approvati.


### Chiusura triage RPC supporto, rate limit e contabilizzazione AI — 23 dicembre 2026

Classificazione completata in TEST con lettura delle definizioni SQL, dei privilegi e dei percorsi di delega:

| RPC | Classificazione | Controlli / decisione |
|---|---|---|
| `nextway_consume_api_rate_limit(text, integer)` | RPC applicativa autenticata, con scrittura del contatore | Migrazione `20261223140000_require_active_profiles_for_api_rate_limit` applicata in TEST: richiede ora profilo attivo prima di consumare quote; conserva limiti per scope/unità, finestra di 60 secondi e EXECUTE solo authenticated. |
| `nextway_record_ai_usage(uuid, integer, integer, integer)` | Finalizzazione della contabilizzazione di un tentativo AI già prenotato | Mantiene autenticazione, ownership dell'evento, lock della riga, validazione dei limiti token e idempotenza per evento già settled. Non aggiunto un blocco sul profilo attivo: una disattivazione intervenuta dopo una chiamata AI autorizzata non deve impedire la registrazione del costo effettivo e lasciare una prenotazione aperta. Non avvia provider AI e non prenota budget. |
| `nextway_has_workspace_access(uuid, text[])` | Helper di autorizzazione workspace | Verifica auth.uid, profilo attivo, stato attivo di membership/workspace e ruolo ammesso; EXECUTE authenticated, non anon. |
| `nextway_can_manage_workspace(uuid)` | Helper di autorizzazione amministrativa workspace | Delega a `nextway_has_workspace_access` con soli ruoli owner/admin: eredita i controlli di profilo e membership attivi. Non duplicare guardie. |
| `nextway_create_lead_with_conversation_commercial_v3(...)` | Wrapper legacy interno | Non ha EXECUTE per authenticated né anon; delega alla v2 idempotente che controlla profilo attivo. Non è un endpoint RPC pubblico. |

Verifica read-only successiva alla migrazione: rate limit resta SECURITY DEFINER con search_path esplicito, EXECUTE authenticated=true e anon=false; la definizione contiene il controllo `nextway_is_profile_active()`. Nessuna RPC è stata invocata, nessun contatore è stato consumato, nessun evento AI è stato finalizzato e nessun provider è stato chiamato.

La migrazione è presente nel ramo TEST: `supabase/migrations/20261223140000_require_active_profiles_for_api_rate_limit.sql`. Nessuna modifica all'ambiente ufficiale.

### Controlli finali del pacchetto di integrazione — 23 dicembre 2026

- **COMPLETATO E VERIFICATO IN TEST:** migration registry include la migrazione rate-limit appena applicata; i grants e il corpo della funzione sono stati riletti dopo l'applicazione.
- **COMPLETATO E VERIFICATO:** i pacchetti SQL ufficiali base e Social/Partner restano documentazione preparatoria fuori da `supabase/migrations`; nessuna esecuzione su official.
- **COMPLETATO E VERIFICATO:** account owner TEST e official restano distinti; nessun UUID owner TEST riutilizzato per official; nessun trasferimento eseguito.
- **COMPLETATO E VERIFICATO:** nessuna funzione AI/provider, ricerca esterna, Gmail send, OAuth, pubblicazione social o dispatcher è stata invocata durante questi controlli.
- **BLOCCATO PER SCELTA:** merge in `main`, deploy ufficiale, migrazioni official, configurazione OAuth/secrets e trasferimento dati richiedono i rispettivi gate e autorizzazioni specifiche.

La classificazione selettiva qui registrata riguarda le RPC di supporto richieste e non equivale a dichiarare risolti tutti i warning Security Advisor (27 warning authenticated già rilevati). Questi restano da valutare per funzione, senza revoche massive.


### Chiusura triage SECURITY DEFINER e ricognizione schema ufficiale — 23 dicembre 2026

**TEST — triage dei 27 warning authenticated:** rilevazione catalogo completa: 27 funzioni SECURITY DEFINER eseguibili da `authenticated`; 0 eseguibili da `anon`; 0 prive di `search_path` esplicito. La classificazione per famiglie è:
- Setter e budget: claim, completamento e recupero output con profilo attivo, owner della richiesta, conversazione e membership; prenotazione budget con profilo attivo, claim valido, workspace coerente e governance; lettura governance e output temporaneo con accesso workspace/owner.
- CRM e conversione: creazione idempotente e percorso commerciale con profilo attivo e verifica identità; richiesta conversione con owner/workspace e profilo attivo; revisione manuale e analisi con profilo attivo e ownership o ruolo admin; annullamento conversione riservato a platform_admin attivo.
- Workspace e consultazione: helper accesso controlla profilo attivo, membership e workspace attivi; helper gestione limita a owner/admin; elenco workspace e clienti/match CRM applicano profilo attivo o delegano all'helper.
- Amministrazione AI: lettura/modifica budget e cleanup sono riservati a platform_admin attivo.
- Rate limit: profilo attivo richiesto prima di consumare quote.
- Contabilizzazione AI: `nextway_record_ai_usage` finalizza solo l'evento prenotato dall'owner autenticato, con lock, limiti token e idempotenza; non aggiungere un gate profilo attivo che impedisca di contabilizzare una chiamata già autorizzata dopo una disattivazione.

Esito: i 27 avvisi sono warning di esposizione delle RPC al ruolo autenticato, non evidenza di esecuzione anonima. Non è giustificata una revoca in blocco. Resta separato il warning Auth `auth_leaked_password_protection`: protezione password compromesse disabilitata; richiede decisione e intervento nel pannello Auth, non modificato in questo lavoro.

**Schema ufficiale — verifica catalogo read-only:** presenti le tabelle core e le colonne operative necessarie per attività CRM, conversioni, evidenze, Setter, profilo e Personal Branding. Restano assenti 10 tabelle di primo porting preparate nei pacchetti SQL:
- notifiche: `nextway_notifications`;
- Meta OAuth: `nextway_meta_oauth_states`, `nextway_meta_connections`, `nextway_meta_assets`;
- Instagram Unified OAuth: `nextway_instagram_unified_oauth_states`, `nextway_instagram_unified_connections`, `nextway_instagram_unified_assets`;
- Partner Registration: `nextway_workspace_company_requirements`, `nextway_partner_registration_links`, `nextway_partner_registration_requests`.

La colonna ufficiale `nextway_lead_public_evidence.lead_id` è ancora NOT NULL; il pacchetto base prevede di renderla nullable e creare un indice parziale per la coda evidenze non ancora associate. Le colonne professionali di Personal Branding e le colonne chiave di attività/bozze sono già presenti.

**Validazione statica pacchetti:** il pacchetto base contiene 4 CREATE TABLE (3 Meta + notifiche), l'ALTER evidenze e le funzioni/trigger relativi; il pacchetto Social/Partner contiene 7 CREATE TABLE (3 Instagram + 3 Partner + rate limit) e due RPC service_role-only. Entrambi sono transazionali e non contengono caricamenti di righe utente, token, richieste o notifiche. Restano in `docs/sql`, fuori dalle migrazioni eseguibili automaticamente.

**Stato:** ricognizione schema ufficiale COMPLETATA E VERIFICATA in sola lettura. Nessuna migrazione o configurazione è stata applicata all'ufficiale. I due pacchetti richiedono ancora revisione e approvazione specifica prima dell'esecuzione.


### Hardening modalità produzione OAuth e Partner Registration — 23 dicembre 2026

Nel branch TEST sono state preparate modifiche sorgente, non distribuite, per impedire che il porting ufficiale erediti gli accessi preview:
- Il comportamento è fail-closed: se `NEXTWAY_ENVIRONMENT` è assente o diverso da `test`/`development`, si applicano le regole production. Nell'ambiente TEST che distribuisce questi sorgenti va impostato esplicitamente `NEXTWAY_ENVIRONMENT=test`.
- Le funzioni Meta/Instagram start e status richiedono in modalità production una origin esatta presente in `NEXTWAY_ALLOWED_ORIGINS` e uguale a `NEXTWAY_CANONICAL_APP_ORIGIN`; i pattern Pages preview sono disabilitati.
- I callback Meta/Instagram accettano la return URL soltanto se HTTPS, con origin identica a `NEXTWAY_CANONICAL_APP_ORIGIN` e presente nella allowlist.
- Partner Registration applica lo stesso controllo esatto; nessun fallback preview è consentito in production.
- `submit_registration` applica 5 tentativi per link ogni 900 secondi tramite contatore atomico server-only e RPC con EXECUTE esclusivo a `service_role`.
- Il pacchetto SQL Social/Partner ora comprende 7 tabelle (3 Instagram, 3 Partner, 1 rate limit) e 2 RPC service-role-only.

Configurazione official richiesta: `NEXTWAY_ENVIRONMENT=production` (facoltativa perché il default è fail-closed), `NEXTWAY_CANONICAL_APP_ORIGIN`, `NEXTWAY_ALLOWED_ORIGINS` con la sola origin ufficiale; variabili Meta e Instagram App ID/Secret/Config ID/Redirect URI/Return URL/API version e chiavi AES-GCM indipendenti da 32 byte; `NEXTWAY_PARTNER_INVITE_REDIRECT_URL` con destinazione ufficiale. Supabase URL, publishable key e service key devono appartenere al progetto ufficiale. I valori non sono stati letti o copiati da TEST.

La workflow statica ora include il test `scripts/test-nextway-official-origin-hardening.mjs` e type-check Deno per le tre funzioni Instagram e Partner Registration. Il porting resta bloccato fino a configurazione provider, segreti ufficiali e autorizzazione di rilascio. Nessun deploy, migrazione, OAuth, invito o provisioning è stato eseguito.


### Manifesto configurazione ambiente ufficiale — 23 dicembre 2026

È stato aggiunto `docs/NEXTWAY-OFFICIAL-ENVIRONMENT-MANIFEST.md` con il registro delle variabili per Supabase, Google/Gmail, LinkedIn, Meta/Instagram, Partner, Ricerca e AI Setter, senza valori di secrets. Il documento riporta i callback ufficiali Google e LinkedIn, l'origin web ufficiale già confermata e i gate per ogni gruppo.

La ricognizione ha evidenziato che Gmail e LinkedIn richiedono ancora hardening delle origin/CORS prima del porting: alcuni sorgenti conservano fallback Netlify e wildcard preview. Il callback Gmail contiene ancora una return URL preview hardcoded, quindi resta bloccato fino alla sua sostituzione con una variabile configurabile e validata. Gmail Send official-only è preservato e non viene attivato; LinkedIn publish e worker restano disabilitati.

**Stato:** manifesto documentale COMPLETATO E VERIFICATO nel branch TEST. Nessun secret è stato letto, copiato o modificato; nessun OAuth, invio, pubblicazione, deploy, migrazione o trasferimento è stato eseguito. Le correzioni sorgente Gmail/LinkedIn sono ancora DA COMPLETARE e non vengono dichiarate concluse.


### Hardening Gmail e LinkedIn per l'ambiente ufficiale — 23 dicembre 2026

Nel branch di integrazione sono stati aggiornati i sorgenti di `nextway-gmail-oauth-start`, `nextway-gmail-read`, `nextway-linkedin-oauth-start`, `nextway-linkedin-oauth-status`, `nextway-linkedin-publish` e `nextway-linkedin-schedule`:
- fuori da `NEXTWAY_ENVIRONMENT=test/development`, l'origine browser è accettata soltanto se coincide esattamente con `NEXTWAY_CANONICAL_APP_ORIGIN` ed è presente in `NEXTWAY_ALLOWED_ORIGINS`;
- gli host preview sono ammessi soltanto in modalità esplicitamente non-production;
- sono stati rimossi i fallback Netlify hardcoded dalle risposte CORS.

I callback Gmail e LinkedIn ora validano le rispettive return URL contro HTTPS, origin canonica e allowlist in produzione. Gmail usa la nuova variabile `NEXTWAY_GMAIL_RETURN_URL`; il redirect fisso a deploy preview è stato eliminato. In TEST, prima di distribuire questi sorgenti, va impostato esplicitamente `NEXTWAY_ENVIRONMENT=test` e va configurata una return URL preview autorizzata.

Il test statico `scripts/test-nextway-official-origin-hardening.mjs` è stato esteso a tutti questi contratti; la workflow include il type-check Deno anche per LinkedIn Schedule. La prima esecuzione ha rilevato un'asserzione del test troppo restrittiva, corretta nel test stesso; la nuova esecuzione sul commit più recente è in attesa/validazione.

**Stato:** sorgenti aggiornati nel branch, deploy TEST non eseguito. Non dichiarare ancora il collaudo completato finché GitHub Actions non termina con esito positivo. Nessun secret è stato letto o modificato; nessun OAuth, invio, pubblicazione, scheduler, migrazione o deploy official è stato eseguito.


### Esito controlli Gmail/LinkedIn — 23 dicembre 2026

La workflow NEXTWAY static validation sul commit sorgente `42fc523c9866b8e98c71b1b2c438b3c96647b429` ha completato con successo tutti i controlli sostanziali: test origin/Partner, test statici, type-check Deno di Gmail OAuth start/callback/read e LinkedIn OAuth start/callback/status, LinkedIn publish e LinkedIn schedule. Ultimo stato osservato: 138 step completati con successo; resta in esecuzione soltanto lo step automatico di cleanup del runner. Nessuno step di validazione risulta fallito in questa esecuzione.

Run: https://github.com/servellodm-a11y/misura-test-benessere/actions/runs/51326766985

**Stato:** hardening sorgente Gmail/LinkedIn e controlli tecnici **COMPLETATI E VERIFICATI** nel branch di integrazione. Non equivale a deploy: Supabase TEST e official non sono stati modificati da queste modifiche; nessun OAuth, invio, pubblicazione o scheduler è stato attivato. Prima del deploy TEST va impostato `NEXTWAY_ENVIRONMENT=test`; official richiede i secrets e le callback provider propri.


**Aggiornamento finale CI:** la workflow `51326766985` è ora **COMPLETATA — SUCCESS**. Tutti i test e type-check del run sono conclusi con esito positivo.


## Inventario di rilascio aggiornato — 23 dicembre 2026, 13:10 CET

**Schema live (sola lettura):**
- Tabelle public: TEST 56, official 45.
- Undici tabelle necessarie al porting preparato: dieci assenti in official rispetto a TEST e `nextway_partner_registration_rate_limits`, ora presente in TEST dopo la migrazione `20261223125012_nextway_partner_registration_rate_limit` ma ancora assente in official: `nextway_notifications`; 3 tabelle Meta OAuth; 3 tabelle Instagram Unified OAuth; `nextway_workspace_company_requirements`; `nextway_partner_registration_links`; `nextway_partner_registration_requests`.
- `nextway_linkedin_dispatch_settings` è l'undicesima differenza, esclusa dal primo rilascio perché worker/dispatcher LinkedIn restano disabilitati.
- `nextway_partner_registration_rate_limits` è presente in TEST con RLS attiva e RPC service_role-only; resta assente in official e dovrà essere creata durante il rilascio autorizzato.
- `nextway_lead_public_evidence.lead_id` è nullable in TEST e NOT NULL in official; il pacchetto base contiene la correzione di schema e l'indice parziale.

**Migration registry:** TEST 108, official 45; zero versioni numeriche condivise. La differenza riflette cronologie registrate con baseline e timestamp differenti, non una sequenza da replicare. Non applicare le 63 migrazioni di differenza: riconciliare gli oggetti per schema e dipendenze.

**Edge Functions:** TEST 24, official 19. Preservare le funzioni official-only Gmail Send e Knowledge Source Import; `hyper-api` è estranea a NEXTWAY. Escludere dal primo rilascio le funzioni TEST-only Meta/Instagram/Partner, Feed Preview e LinkedIn Schedule Worker.

**Gmail Contacts:** il sorgente nel branch richiede `NEXTWAY_GMAIL_CONTACTS_WORKSPACE_ID`, non contiene più un UUID workspace hardcoded, limita TEST a `is_test=true` e official a `is_test=false/null`, sempre per owner/workspace e Lead non archiviati. Il workspace ufficiale Zinzino Italia è verificato; la variabile non è stata impostata e il deploy non è stato eseguito.

**Correzione SQL:** il pacchetto Social/Partner è stato ricostruito dopo il rilevamento di regex SHA-256 incomplete e frammenti duplicati oltre il primo COMMIT. Ora contiene 7 CREATE TABLE, un solo BEGIN/COMMIT, regex completa e RPC rate-limit service_role-only. La correzione SQL Social/Partner e i controlli aggiuntivi del pacchetto base sono **COMPLETATI E VERIFICATI** dalla CI `51329928145` (SUCCESS). Nessuna esecuzione DB.

Run: https://github.com/servellodm-a11y/misura-test-benessere/actions/runs/51329928145

**Gate residui indispensabili:** confermare la presenza dei secrets official senza leggerne i valori; registrare/verificare i callback Google/LinkedIn; configurare le variabili ufficiali; ottenere autorizzazione esplicita per ogni migrazione e deploy. La CI aggiornata è completata con esito positivo; restano soltanto i gate di configurazione provider, secrets e autorizzazione. Nessuna di queste attività è stata eseguita sull'official.


## Hardening origin funzioni core — 23 dicembre 2026

Sei funzioni core sono state aggiornate nel branch di integrazione: AI Setter, Conversion Provisioning, Workspace Admin, Knowledge Ingest, Knowledge Upload e Search. Ora applicano origin production fail-closed, accettano preview Pages solo in modalità TEST/development esplicita e non contengono fallback statici Pages/local. La CI `51331540985` ha verificato il contratto su tutte e sei le funzioni: 140 step completati, nessun fallimento, inclusi i type-check Deno.

Questo intervento non modifica il comportamento di autenticazione, autorizzazione, budget, provisioning o scrittura dati. Non sono state invocate funzioni, eseguite ricerche, caricati documenti o generate bozze. Nessun deploy TEST/official. Configurare `NEXTWAY_ENVIRONMENT=test` prima di distribuire in TEST; in official usare solo l'origin canonica e allowlist ufficiale.


**CI hardening origin funzioni core:** COMPLETATA — SUCCESS, 140 step, 0 fallimenti. Run: https://github.com/servellodm-a11y/misura-test-benessere/actions/runs/51331540985


## Funzioni residue — hardening origin

Il branch include ora origin production fail-closed anche per Meta Content Preview, Knowledge Source Import e le funzioni Gmail Send OAuth Start / Preflight. Il contratto statico include tutte e quattro; la CI esegue i type-check Deno per Meta Content Preview e Gmail Send OAuth Start. La Knowledge Source Import resta platform_admin-only. Gmail Send resta disabilitato: nessuna API Gmail viene chiamata dal preflight e non è stata avviata alcuna autorizzazione.

Feed Preview resta fuori dal primo porting; LinkedIn Schedule Worker resta disabilitato. Le funzioni official-only Gmail Send sono state preservate. Nessuna funzione è stata distribuita in questo intervento.

**CI aggiornamento funzioni residue:** workflow push \`51333619818\` COMPLETATA — SUCCESS, 142 step riusciti, 0 fallimenti. Sono passati il contratto di origin hardening, il type-check Deno di Gmail Send OAuth Start e Meta Content Preview; il job messaging ha superato i type-check Gmail Send e il relativo contratto (\`51333634962\` SUCCESS). La validazione pull request della workflow statica era ancora in corso al momento dell'aggiornamento; la run push completa ha comunque verificato i sorgenti del branch.


## 8. Stato esecuzione effettiva — 23 dicembre 2026, 14:00 CET

Questa sezione aggiorna e prevale sulle indicazioni preparatorie precedenti.

### Schema ufficiale
- **COMPLETATO E VERIFICATO:** migrazione `nextway_official_core_schema_alignment` applicata al progetto `obqwbtlltxjfeirstsya`.
- **COMPLETATO E VERIFICATO:** migrazione `nextway_official_social_partner_schema` applicata al progetto `obqwbtlltxjfeirstsya`.
- **COMPLETATO E VERIFICATO:** migrazione `nextway_official_profile_fields` applicata per allineare i campi professionali mancanti di `nextway_personal_profile`.
- Tutte le 11 tabelle aggiuntive censite risultano presenti; RLS attiva su tutte.
- Le tre migrazioni sono registrate nel migration registry ufficiale.
- Nessuna riga di test, token OAuth o richiesta di registrazione è stata inserita.

### Dati personali
- **COMPLETATO E VERIFICATO:** dati professionali di `nextway_personal_profile` e impostazioni `nextway_personal_branding_settings` trasferiti dall'account TEST al profilo ufficiale autenticato identificato da `servello.dm@gmail.com`.
- L'aggiornamento ha mantenuto i dati di contatto già presenti nell'ufficiale e ha popolato i campi professionali mancanti.
- **Verifica successiva:** 2 Lead ufficiali, 1 profilo personale, 1 scheda Personal Branding, 0 post Personal Branding trasferiti.
- La bozza tecnica TEST programmata non è stata trasferita. Nessun Lead TEST, token, credenziale o dato di connessione è stato trasferito.

### Codice e rilascio
- PR #171 è stata retargettata da un branch intermedio a `main`, mantenuta in draft e non unita.
- Head attuale al momento della registrazione: `d2aed105cda825984b966fb0f30cd3c3b72c295f`.
- La validazione statica push su tale commit è SUCCESS; la validazione pull request deve essere ricontrollata dopo il cambio di base.
- Nessuna Edge Function è stata distribuita nell'ambiente ufficiale.
- Nessun deploy frontend/Netlify, merge, OAuth, invio Gmail, pubblicazione social o worker è stato eseguito.

### Blocco operativo residuo
- I tool collegati non espongono un'azione per impostare o leggere i secrets Edge Functions. I secrets official devono essere configurati dal proprietario in Supabase Dashboard, senza copiare valori da TEST e senza inserirli in chat o repository.
- Prima del deploy delle 15 funzioni condivise occorre completare la configurazione dei secrets richiesti dalla matrice, verificare origin canonica e allowlist official, quindi distribuire solo i bundle compatibili.
- Le funzioni TEST-only Meta/Instagram e Partner Registration non fanno parte del primo porting; il worker LinkedIn resta escluso e Gmail Send resta disabilitato.
- La PR resta draft e non va unita finché il gate secrets, la compatibilità Edge Functions e la strategia di deploy frontend senza pubblicazione non sono superati.
