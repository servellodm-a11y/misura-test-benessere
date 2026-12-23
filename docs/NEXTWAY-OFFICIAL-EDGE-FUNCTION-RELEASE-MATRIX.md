# NEXTWAY AI — matrice rilascio Edge Functions ufficiale

**Stato: preparazione tecnica, NON autorizzata all'esecuzione.**  
Rilevazione sorgenti: 23 dicembre 2026. Branch di riferimento: `feat/nextway-central-home-navigation`.

Questo documento è il registro operativo per il porting delle funzioni condivise dal progetto Supabase TEST al progetto ufficiale. Non contiene valori di segreti. Non autorizza deploy, modifica dei secrets, OAuth, pubblicazione, invio o provisioning.

## Regole non derogabili

1. Ogni funzione ufficiale deve usare esclusivamente URL, chiavi, database, storage e secrets del progetto ufficiale `obqwbtlltxjfeirstsya`. Il progetto TEST `kwpnigyjwjmiijaaatzr` resta separato.
2. Non copiare token OAuth, ciphertext, stati OAuth, ID profilo, UUID Lead o righe tra i progetti.
3. Ogni chiamata utente deve validare il Bearer con `auth.getUser(token)`; le operazioni service-role devono filtrare per l'ID restituito dal token o applicare il controllo `platform_admin` attivo.
4. Non distribuire sorgenti TEST che contengono workspace ID, host preview o redirect TEST hardcoded. Prima occorre una build/configurazione ufficiale esplicita.
5. Le funzioni ufficial-only Gmail Send e Knowledge Source Import sono preservate e non vanno sovrascritte.
6. Il dispatcher LinkedIn resta escluso. Nessun invio o pubblicazione è autorizzato.
7. Le chiamate AI a pagamento restano escluse senza autorizzazione esplicita e senza budget approvato.

## Matrice funzioni condivise

| Funzione | Secrets/variabili rilevate nel sorgente | Prerequisiti e decisione |
|---|---|---|
| `nextway-gmail-oauth-start` | `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` (fallback `SUPABASE_ANON_KEY`), `NEXTWAY_SERVICE_ROLE_KEY` (fallback `SUPABASE_SERVICE_ROLE_KEY`), `GOOGLE_OAUTH_CLIENT_ID`, `NEXTWAY_GMAIL_REDIRECT_URI`, `NEXTWAY_ALLOWED_ORIGINS` | Configurare client OAuth e redirect URI ufficiali; schema `nextway_gmail_oauth_states` presente nell'ufficiale. Il sorgente usa ora `NEXTWAY_ENVIRONMENT` fail-closed, `NEXTWAY_CANONICAL_APP_ORIGIN` e allowlist esatta in produzione; configurare tali variabili nell'ambiente ufficiale. |
| `nextway-gmail-read` | Come sopra + `NEXTWAY_GMAIL_TOKEN_ENCRYPTION_KEY`, `GOOGLE_OAUTH_CLIENT_SECRET` | Schema `nextway_gmail_connections` e `nextway_contact_points` presente. Chiave di cifratura nuova e indipendente in ufficiale; nessun token TEST. Origin/CORS fail-closed nel sorgente; configurare la origin canonica e l'allowlist ufficiale. |
| `nextway-gmail-oauth-callback` | `SUPABASE_URL`, `NEXTWAY_SERVICE_ROLE_KEY`/fallback, `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`, `NEXTWAY_GMAIL_REDIRECT_URI`, `NEXTWAY_GMAIL_RETURN_URL`, `NEXTWAY_GMAIL_TOKEN_ENCRYPTION_KEY` | Il sorgente usa `NEXTWAY_GMAIL_RETURN_URL` e valida HTTPS + origin canonica + allowlist in produzione. Configurare la variabile e registrare il callback Google ufficiale prima del deploy. |
| `nextway-linkedin-oauth-start` | `SUPABASE_URL`, publishable/anon key, service key, `NEXTWAY_LINKEDIN_CLIENT_ID`, `NEXTWAY_LINKEDIN_REDIRECT_URI`, `NEXTWAY_ALLOWED_ORIGINS` | Tabella stati presente; il sorgente usa origin fail-closed in produzione. Registrare redirect ufficiale nel prodotto LinkedIn e configurare le variabili canoniche. |
| `nextway-linkedin-oauth-status` | `SUPABASE_URL`, publishable/anon key, service key, `NEXTWAY_ALLOWED_ORIGINS` | Tabella connessioni presente; il sorgente usa origin fail-closed in produzione. Nessun OAuth necessario per il deploy; status non deve rivelare token. |
| `nextway-linkedin-oauth-callback` | `SUPABASE_URL`, service key, `NEXTWAY_LINKEDIN_CLIENT_ID`, `NEXTWAY_LINKEDIN_CLIENT_SECRET`, `NEXTWAY_LINKEDIN_REDIRECT_URI`, `NEXTWAY_LINKEDIN_TOKEN_ENCRYPTION_KEY`, `NEXTWAY_LINKEDIN_RETURN_URL` | Return URL validata nel sorgente contro HTTPS, origin canonica e allowlist in produzione; chiave cifratura indipendente e configurazione provider restano necessarie. |
| `nextway-linkedin-publish` | `SUPABASE_URL`, publishable/anon key, service key, `NEXTWAY_LINKEDIN_TOKEN_ENCRYPTION_KEY`, `NEXTWAY_ALLOWED_ORIGINS` | Origin fail-closed nel sorgente; nessuna pubblicazione autorizzata. Mantenere feature/dispatcher disabilitati; non eseguire test di pubblicazione. |
| `nextway-linkedin-schedule` | `SUPABASE_URL`, publishable/anon key, service key, `NEXTWAY_ALLOWED_ORIGINS` | Origin fail-closed nel sorgente; nessuna programmazione/pubblicazione automatica autorizzata. Il dispatcher e il worker restano disabilitati. |
| `nextway-ai-setter` | `SUPABASE_URL`, publishable key, `NEXTWAY_ALLOWED_ORIGINS`, `OPENAI_API_KEY`, `OPENAI_MODEL` | **SORGENTE AGGIORNATO, CI SUPERATA**: origin production fail-closed, preview Pages ammesso solo con `NEXTWAY_ENVIRONMENT=test/development`. AI Provider resta bloccato senza budget e autorizzazione esplicita. |
| `nextway-conversion-provisioning` | `SUPABASE_URL`, publishable key, `NEXTWAY_SERVICE_ROLE_KEY` o `SUPABASE_SECRET_KEYS`, `NEXTWAY_ALLOWED_ORIGINS` | Richiede profilo `platform_admin` attivo e RPC `nextway_release_conversion_activation`. **SORGENTE AGGIORNATO, CI IN CORSO**: origin production fail-closed, preview solo in TEST/dev. Mantenere `verify_jwt=false` perché la funzione valida internamente il Bearer; non cambiare senza revisione. Nessun invito/provisioning. |
| `nextway-workspace-admin` | `SUPABASE_URL`, publishable key, service key o `SUPABASE_SECRET_KEYS`, `NEXTWAY_ALLOWED_ORIGINS` | Richiede ruolo `platform_admin` attivo. **SORGENTE AGGIORNATO, CI IN CORSO**: origin production fail-closed; preview solo in TEST/dev. Conservare il controllo `platform_admin` attivo e i test autorizzativi. |
| `nextway-knowledge-ingest` | `SUPABASE_URL`, publishable key, service key o `SUPABASE_SECRET_KEYS`, `NEXTWAY_ALLOWED_ORIGINS` | Richiede workspace/document/chunk schema e ruolo admin. **SORGENTE AGGIORNATO, CI IN CORSO**: origin production fail-closed; preview solo in TEST/dev. Nessun ingest/documento in questa fase. |
| `nextway-knowledge-upload` | `SUPABASE_URL`, publishable key, service key o `SUPABASE_SECRET_KEYS`, `NEXTWAY_ALLOWED_ORIGINS` | Richiede bucket documenti e tabella knowledge. **SORGENTE AGGIORNATO, CI IN CORSO**: origin production fail-closed; preview solo in TEST/dev. Nessun upload. |
| `nextway-gmail-contacts` | `SUPABASE_URL`, publishable/anon key, `NEXTWAY_GMAIL_CONTACTS_WORKSPACE_ID`, `NEXTWAY_ENVIRONMENT`, `NEXTWAY_CANONICAL_APP_ORIGIN`, `NEXTWAY_ALLOWED_ORIGINS` | **SORGENTE AGGIORNATO**: workspace ID esterno configurabile; TEST usa `is_test=true`, official usa `is_test=false/null`; entrambi limitano a owner, workspace configurato e Lead non archiviati. Configurare il workspace ID distinto in ciascun progetto. |
| `nextway-search` | `SUPABASE_URL`, publishable key, service key, `TAVILY_API_KEY`, `NEXTWAY_ALLOWED_ORIGINS` | Richiede RPC prospect/workspace presenti e origin ufficiale. Il sorgente applica origin production fail-closed; preview Pages solo in TEST/dev. La ricerca esterna resta esclusa senza autorizzazione e senza chiave provider. |

## Differenze ambientali da non appiattire

- `nextway-gmail-oauth-callback`: il redirect preview hardcoded è stato rimosso; il callback richiede `NEXTWAY_GMAIL_RETURN_URL` e ne valida l'origin in produzione.
- `nextway-gmail-contacts`: il sorgente non contiene più un UUID workspace hardcoded; richiede `NEXTWAY_GMAIL_CONTACTS_WORKSPACE_ID` specifico per ambiente e applica filtri separati TEST/official. CI aggiornata superata; prima del deploy configurare la variabile con il workspace ufficiale corretto.
- `nextway-ai-setter`, `nextway-conversion-provisioning`, `nextway-workspace-admin`, `nextway-knowledge-ingest`, `nextway-knowledge-upload` e `nextway-search`: contengono allowlist di preview/local hardcoded oltre alla variabile ambientale. Una allowlist ufficiale non deve accettare host TEST.
- Gmail e LinkedIn (start/read/status/publish/schedule): i sorgenti ora adottano `NEXTWAY_ENVIRONMENT` fail-closed, `NEXTWAY_CANONICAL_APP_ORIGIN` e corrispondenza esatta con `NEXTWAY_ALLOWED_ORIGINS` in produzione. I pattern preview sono ammessi solo con ambiente esplicitamente `test`/`development`.
- Le chiavi di cifratura Gmail e LinkedIn devono essere generate separatamente per il progetto ufficiale; non riutilizzare i valori TEST.

## Configurazione ufficiale richiesta prima del deploy

### Origin e redirect
- Origin canonica della web app NEXTWAY AI ufficiale già confermata: `https://misura-test-benessere.netlify.app`.
- Definire `NEXTWAY_ALLOWED_ORIGINS` solo con origin ufficiali confermate; nessun `pages.dev` preview e nessun `localhost`.
- Registrare nel provider Google OAuth il redirect esatto della funzione callback ufficiale.
- Registrare nel provider LinkedIn OAuth il redirect esatto della funzione callback ufficiale.
- Configurare le return URL ufficiali per i callback; validarle contro origin allowlist.

### Secrets separati per progetto
- Google: `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`, `NEXTWAY_GMAIL_REDIRECT_URI`, `NEXTWAY_GMAIL_RETURN_URL`, `NEXTWAY_GMAIL_TOKEN_ENCRYPTION_KEY`. 
- LinkedIn: `NEXTWAY_LINKEDIN_CLIENT_ID`, `NEXTWAY_LINKEDIN_CLIENT_SECRET`, `NEXTWAY_LINKEDIN_REDIRECT_URI`, `NEXTWAY_LINKEDIN_RETURN_URL`, `NEXTWAY_LINKEDIN_TOKEN_ENCRYPTION_KEY`.
- Supabase: `SUPABASE_URL`, publishable/anon key e service-role key secondo il contratto della funzione; mai scambiare valori tra progetti.
- Ricerca: `TAVILY_API_KEY` solo se la ricerca ufficiale viene autorizzata.
- AI Setter: `OPENAI_API_KEY` e `OPENAI_MODEL` solo dopo esplicita approvazione di spesa/credito; non richiesti per preparare il rilascio.

Nessun valore di secret è stato letto o copiato durante questa ricognizione.

## Sequenza di porting proposta

1. Confermare l'origin canonica dell'app ufficiale e le callback Google/LinkedIn.
2. Preparare una variante ufficiale dei sorgenti che elimini tutti gli host preview/local e il redirect Netlify di test; mantenere il ramo TEST invariato fino alla revisione.
3. Configurare `NEXTWAY_GMAIL_CONTACTS_WORKSPACE_ID` in TEST e official con i rispettivi workspace, senza trasferire ID o record tra ambienti.
4. Applicare, solo dopo autorizzazione esplicita, i pacchetti schema ufficiali e controllare RPC, bucket, policy e privilegi.
5. Configurare secrets indipendenti nell'official project; non leggere o esportare valori TEST.
6. Distribuire una funzione alla volta, preservando i flag `verify_jwt` e le funzioni ufficial-only.
7. Eseguire solo test autenticati e non mutativi; nessun OAuth reale, invito, email, messaggio, AI provider o pubblicazione.
8. Trasferire dati solo con un piano separato, mapping dei proprietari tramite sessione ufficiale e consenso esplicito.

## Decisioni di rilascio

- Gmail Send ufficiale: preservare le funzioni `nextway-gmail-send-oauth-start/callback`.
- Knowledge Source Import ufficiale: preservare.
- LinkedIn Schedule Worker: escluso.
- Meta/Instagram OAuth: esclusi dal primo porting operativo finché app ufficiali, redirect, secrets e schema non siano configurati.
- Partner Registration: escluso finché origin e workspace/company requirements ufficiali non siano confermati.
- AI Setter: codice non attivare né invocare senza autorizzazione di spesa.
- Nessun trasferimento dei dati TEST nell'ufficiale in questa fase.

## Gate ancora necessari

Il pacchetto tecnico è pronto per la revisione finale, ma non può essere dichiarato pronto per il deploy finché non sono forniti/confermati:
1. origin canonica dell'app NEXTWAY AI ufficiale;
2. redirect URI Google e LinkedIn effettivamente registrati;
3. disponibilità dei secrets ufficiali (solo conferma di presenza, senza mostrarne i valori);
4. configurare `NEXTWAY_GMAIL_CONTACTS_WORKSPACE_ID` nel progetto ufficiale con il workspace Zinzino Italia già verificato;
5. approvazione esplicita per l'esecuzione delle migrazioni e per ciascun deploy ufficiale.

Fino ad allora lo stato è **PREPARATO — BLOCCATO DAI GATE DI CONFIGURAZIONE/AUTORIZZAZIONE**, non pubblicato e non eseguito.


## Snapshot funzioni live e flag gateway — 23 dicembre 2026

Inventario read-only dei due progetti (24 funzioni TEST, 19 ufficiali). Le versioni sono numeri live al momento del controllo; non sono un'indicazione di compatibilità binaria.

| Funzione | TEST v. / verify_jwt | Ufficiale v. / verify_jwt |
|---|---:|---:|
| `nextway-gmail-oauth-start` | 21 / true | 10 / true |
| `nextway-gmail-read` | 22 / true | 12 / true |
| `nextway-gmail-oauth-callback` | 8 / false | 10 / false |
| `nextway-linkedin-oauth-start` | 26 / true | 8 / true |
| `nextway-linkedin-oauth-status` | 11 / true | 8 / true |
| `nextway-linkedin-oauth-callback` | 31 / false | 8 / false |
| `nextway-linkedin-publish` | 9 / true | 2 / true |
| `nextway-ai-setter` | 16 / true | 29 / true |
| `nextway-conversion-provisioning` | 21 / false | 16 / true |
| `nextway-workspace-admin` | 18 / true | 24 / true |
| `nextway-knowledge-ingest` | 18 / true | 17 / true |
| `nextway-knowledge-upload` | 17 / true | 15 / true |
| `nextway-gmail-contacts` | 20 / true | 10 / true |
| `nextway-search` | 18 / true | 22 / true |
| `nextway-gmail-send-oauth-start` | assente | 9 / true |
| `nextway-gmail-send-oauth-callback` | assente | 9 / false |
| `nextway-knowledge-source-import` | assente | 15 / true |

**Gate di sicurezza:** la differenza `nextway-conversion-provisioning` (TEST `verify_jwt=false`, ufficiale `verify_jwt=true`) è intenzionale da investigare, non da uniformare automaticamente. La funzione ufficiale live è già attiva con gateway JWT obbligatorio; il sorgente TEST usa un flusso self-authenticating. Non sovrascrivere l'ufficiale con il sorgente TEST senza una revisione end-to-end del contratto di autenticazione.

Anche le versioni ufficiali di AI Setter, Workspace Admin, Knowledge Ingest/Upload, Gmail Read/OAuth e Search sono già attive e differiscono dai numeri TEST: non effettuare deploy sostitutivi per il solo fatto che il sorgente TEST è più recente. Il confronto deve restare basato su bundle, schema, secrets e comportamento, non sul numero versione.

Le tre funzioni official-only Gmail Send e Knowledge Source Import sono confermate attive e preservate.


## Origin applicativa ufficiale confermata — 23 dicembre 2026

Conferma fornita dall'utente:

- Pagina app: `https://misura-test-benessere.netlify.app/nextway-ai.html`
- Origin canonica per CORS/allowlist: `https://misura-test-benessere.netlify.app`
- Supabase ufficiale (backend): `https://obqwbtlltxjfeirstsya.supabase.co`

Il dominio Netlify è l'origin browser dell'applicazione; il dominio Supabase è l'endpoint backend e non va inserito in `NEXTWAY_ALLOWED_ORIGINS` come origin frontend. Per le return URL dei callback usare la pagina app solo se il contratto della specifica funzione la richiede. Restano da verificare i redirect registrati presso Google e LinkedIn, la presenza dei secrets ufficiali e il workspace ufficiale Gmail Contacts.

**Gate aggiornato:** origin app ufficiale CONFERMATA. Nessun secret è stato letto o modificato; nessun OAuth, deploy, migrazione o trasferimento dati è stato eseguito. La conferma dell'origin non costituisce autorizzazione al rilascio.


## Workspace ufficiale e callback OAuth — aggiornamento 23 dicembre 2026

### Gmail Contacts

Verifica read-only sul progetto ufficiale: il profilo ufficiale risulta membro attivo del workspace:

- `Zinzino Italia` — key `zinzino-italia`
- ID `b4b79015-ea09-46f5-9d37-501bd3895cad`
- ruolo `workspace_owner`, membership e workspace entrambi `active`.

Il sorgente ora richiede `NEXTWAY_GMAIL_CONTACTS_WORKSPACE_ID`, non contiene l'ID TEST e applica `is_test=true` solo in TEST; in production limita i record a `is_test=false/null`. Il workspace ufficiale `zinzino-italia` è già stato verificato. Prima di un eventuale deploy, configurare la variabile con l'ID del workspace ufficiale nel solo progetto official e il corrispondente ID TEST nel progetto TEST.

### Callback attesi da verificare nei provider

- Google/Gmail callback: `https://obqwbtlltxjfeirstsya.supabase.co/functions/v1/nextway-gmail-oauth-callback`
- LinkedIn callback: `https://obqwbtlltxjfeirstsya.supabase.co/functions/v1/nextway-linkedin-oauth-callback`
- Return URL app: `https://misura-test-benessere.netlify.app/nextway-ai.html`

Gli endpoint sono ricavati dagli slug delle funzioni ufficiali esistenti. La loro registrazione effettiva nelle console Google e LinkedIn non è verificabile tramite il database Supabase; resta da confermare nei rispettivi provider. Nessun flusso OAuth è stato eseguito.

**Gate aggiornati:** origin web ufficiale CONFERMATA; workspace ufficiale Gmail Contacts CONFERMATO; callback provider e presenza dei secrets ufficiali ancora da confermare. Nessun secret è stato letto o modificato, nessun deploy o migration ufficiale eseguito.


## Rilevazione live aggiornata — 23 dicembre 2026, 11:15 CET

Sola lettura tramite Supabase Management tools. Entrambi i progetti risultano `ACTIVE_HEALTHY`, regione `eu-west-1`, PostgreSQL 17.

| Elemento | TEST `kwpnigyjwjmiijaaatzr` | Ufficiale `obqwbtlltxjfeirstsya` |
|---|---:|---:|
| Edge Functions attive | 24 | 19 |
| `nextway-ai-setter` | v16 | v29 |
| `nextway-search` | v18 | v22 |
| `nextway-gmail-contacts` | v20 | v10 |
| `nextway-gmail-read` | v22 | v12 |
| `nextway-gmail-oauth-start` | v21 | v10 |
| `nextway-gmail-oauth-callback` | v8 | v10 |
| `nextway-linkedin-oauth-start` | v26 | v8 |
| `nextway-linkedin-oauth-callback` | v31 | v8 |
| `nextway-linkedin-oauth-status` | v11 | v8 |
| `nextway-linkedin-publish` | v9 | v2 |
| `nextway-linkedin-schedule` | v9 | v1 |
| `nextway-workspace-admin` | v18 | v24 |
| `nextway-conversion-provisioning` | v21 | v16 |
| `nextway-knowledge-ingest` | v18 | v17 |
| `nextway-knowledge-upload` | v17 | v15 |

I numeri di versione sono locali al singolo progetto: non sono confrontabili come prova di equivalenza del codice. La verifica del bundle/source e dei parametri di configurazione resta necessaria per ogni singola funzione prima del porting. Questa rilevazione non ha modificato o invocato funzioni.

### Avvisi Security Advisor rilevati

Controllo `security` con severità minima `warning` completato su entrambi i progetti:

- **TEST:** 2 funzioni `SECURITY DEFINER` eseguibili da `anon` (`nextway_guard_partner_company_enrollment()`, `nextway_guard_partner_registration_review()`); 29 funzioni `SECURITY DEFINER` eseguibili da `authenticated`; protezione password compromesse disabilitata.
- **Ufficiale:** nessuna funzione `SECURITY DEFINER` eseguibile da `anon` segnalata dal controllo; 28 funzioni `SECURITY DEFINER` eseguibili da `authenticated`; protezione password compromesse disabilitata.

Il lint segnala la raggiungibilità SQL/RPC, non dimostra da solo che ogni funzione sia sfruttabile: molte RPC possono essere intenzionalmente esposte e devono applicare controlli interni di identità, ownership e ruolo. Prima del rilascio occorre classificare le funzioni per contratto e verificare i controlli; non revocare in blocco gli EXECUTE, perché potrebbe interrompere funzioni applicative e trigger. Le due funzioni TEST accessibili ad `anon` sono state esaminate il 23 dicembre 2026: entrambe restituiscono `trigger`, hanno un solo trigger ciascuna e non costituiscono endpoint RPC applicativi. In TEST è stata applicata la migrazione `20261223120000_restrict_partner_guard_trigger_execute`: revocato `EXECUTE` a `PUBLIC`, `anon` e `authenticated`, mantenuto a `service_role`. Verifica successiva: `anon_can_execute=false`, `authenticated_can_execute=false`, `service_role_can_execute=true`; entrambi i trigger risultano ancora presenti. Il Security Advisor non segnala più funzioni `SECURITY DEFINER` eseguibili da `anon` in TEST. La modifica è solo TEST; nessun intervento sull'ambiente ufficiale.

La protezione contro password compromesse è una configurazione Auth di progetto e risulta disabilitata in entrambi gli ambienti. Valutare e abilitare separatamente secondo la policy di accesso, dopo aver verificato gli effetti per gli utenti esistenti.

### Limiti di verifica delle credenziali

Gli strumenti collegati consentono di leggere progetti, funzioni e advisory, ma non espongono un'operazione autorizzata per elencare o leggere i valori dei Supabase Edge Function Secrets. I valori dei segreti non sono stati richiesti, letti, copiati o modificati. La verifica di presenza/rotazione di ciascuna variabile resta un passaggio da svolgere nella sezione Edge Function Secrets del progetto ufficiale, senza condividere i valori in chat o nel repository.


### Inventario consolidato delle variabili da verificare nell'ambiente ufficiale

Nomi individuati nei sorgenti della matrice (la necessità effettiva dipende dalla funzione e dal percorso attivato; i fallback non vanno configurati come duplicati senza motivo):

**Supabase e autorizzazione**
- `SUPABASE_URL`
- una chiave pubblica compatibile: `SUPABASE_PUBLISHABLE_KEY` oppure fallback legacy `SUPABASE_ANON_KEY`
- chiave server secondo il contratto della funzione: `SUPABASE_SECRET_KEYS` oppure `NEXTWAY_SERVICE_ROLE_KEY` / fallback legacy `SUPABASE_SERVICE_ROLE_KEY`

**Google / Gmail**
- `GOOGLE_OAUTH_CLIENT_ID`
- `GOOGLE_OAUTH_CLIENT_SECRET`
- `NEXTWAY_GMAIL_REDIRECT_URI`
- `NEXTWAY_GMAIL_TOKEN_ENCRYPTION_KEY`

**LinkedIn**
- `NEXTWAY_LINKEDIN_CLIENT_ID`
- `NEXTWAY_LINKEDIN_CLIENT_SECRET`
- `NEXTWAY_LINKEDIN_REDIRECT_URI`
- `NEXTWAY_LINKEDIN_RETURN_URL`
- `NEXTWAY_LINKEDIN_TOKEN_ENCRYPTION_KEY)

**Origini e servizi di ricerca / AI**
- `NEXTWAY_ALLOWED_ORIGINS`
- `TAVILY_API_KEY`
- `OPENAI_API_KEY`
- `OPENAI_MODEL`

Non inserire i valori nel repository o in chat. Le chiavi di cifratura e i client secret devono essere specifici dell'ambiente ufficiale. La presenza di `OPENAI_API_KEY` non autorizza chiamate AI o spesa: il Setter resta senza generazione finché non viene autorizzato esplicitamente e il budget è approvato. Analogamente, `TAVILY_API_KEY` non autorizza ricerche esterne automatiche.


### Esito triage mirato RPC autenticate — 23 dicembre 2026

Sono state esaminate le funzioni autenticate a maggior impatto su manutenzione, Setter e scritture CRM. Il controllo statico ha evidenziato guardie da rafforzare per richiedere un profilo attivo:
- `nextway_prune_lead_creation_requests()`: il controllo `platform_admin` ora richiede anche `profiles.active = true` (migrazione `20261223121500_require_active_admin_for_lead_request_prune`).
- `nextway_prune_setter_generation_requests()` e `nextway_prune_workspace_setter_generation_requests()`: prima il controllo richiedeva `platform_admin` ma non verificava `profiles.active`. Ora entrambe richiedono un amministratore attivo.
- `nextway_save_ai_analysis()` e `nextway_confirm_lead_manual_review()`: ora entrambe richiedono un profilo attivo prima di modificare analisi, punteggi o qualificazione Lead.

Migrazione `20261223123000_require_active_profiles_for_admin_maintenance_and_crm_writes` applicata e verificata in TEST. Le quattro funzioni restano eseguibili da `authenticated` e non da `anon`; i controlli di ownership/ruolo esistenti sono stati mantenuti. Nessuna funzione è stata invocata durante la verifica e nessun record è stato creato, aggiornato o cancellato. Le tabelle di richieste Setter e analisi AI risultavano vuote al controllo. Nessuna modifica all'ambiente ufficiale.

Il controllo statico non sostituisce la revisione completa delle altre RPC autenticate. Le funzioni che leggono dati workspace o gestiscono generazione/budget devono mantenere i controlli dedicati di membership, ownership, idempotenza e prenotazione; non è stata eseguita alcuna revoca massiva.


### Hardening RPC Setter, budget e acquisizione CRM — 23 dicembre 2026

Ulteriori controlli mirati hanno individuato percorsi legacy nei quali l'ownership della conversazione/Lead era verificata, ma lo stato attivo del profilo non veniva controllato in modo esplicito prima dell'operazione o del replay idempotente. Sono state rafforzate in TEST otto RPC:
- `nextway_begin_setter_generation()`, `nextway_complete_setter_generation()`, `nextway_store_setter_generation_output()` e `nextway_reserve_ai_budget()`: controllo esplicito del profilo attivo anche per conversazioni legacy senza workspace;
- `nextway_get_workspace_commercial_config()` e `nextway_create_lead_conversion_request()`: controllo esplicito del profilo attivo prima della lettura della configurazione e della creazione della richiesta;
- `nextway_create_lead_with_conversation_idempotent_v2()` e `nextway_create_lead_with_conversation_commercial_v4()`: controllo esplicito del profilo attivo anche nei percorsi di replay idempotente.

Migrazioni applicate in TEST e presenti nel ramo:
- `20261223130000_require_active_profiles_for_setter_budget_rpcs`
- `20261223131500_require_active_profiles_for_workspace_config_and_conversion`
- `20261223133000_require_active_profiles_for_idempotent_lead_rpcs`

Verifica SQL successiva: tutte e otto le funzioni mantengono `EXECUTE` per `authenticated`, non per `anon`, e contengono il controllo `nextway_is_profile_active()`. Nessuna RPC è stata invocata; nessuna generazione AI, prenotazione budget, creazione Lead, conversione o invio è stato eseguito.

Il Security Advisor continua a riportare 27 funzioni `SECURITY DEFINER` eseguibili da `authenticated`: è un avviso di esposizione RPC, non una prova automatica di vulnerabilità. Le funzioni applicative intenzionalmente invocabili restano esposte ai soli utenti autenticati e devono essere valutate sui rispettivi controlli interni. Non sono state revocate in blocco. La segnalazione relativa alle funzioni eseguibili da `anon` resta assente dopo l'hardening delle due guardie trigger-only.


### RPC di supporto, rate limit e contabilizzazione AI — 23 dicembre 2026

- `nextway_consume_api_rate_limit(text, integer)`: profilo attivo obbligatorio prima di aggiornare `nextway_api_rate_limits`; migration TEST `20261223140000_require_active_profiles_for_api_rate_limit`; EXECUTE authenticated, non anon.
- `nextway_record_ai_usage(uuid, integer, integer, integer)`: finalizzazione di un tentativo già prenotato; ownership dell'evento, row lock, validazione dei token e idempotenza. Non bloccare la contabilizzazione per profilo disattivato dopo l'autorizzazione iniziale, per evitare prenotazioni/costi sospesi. Nessuna chiamata provider.
- `nextway_has_workspace_access(uuid, text[])`: helper con verifica profilo attivo, membership e workspace attivi e ruolo consentito.
- `nextway_can_manage_workspace(uuid)`: helper che delega al precedente limitando i ruoli a owner/admin.
- `nextway_create_lead_with_conversation_commercial_v3(...)`: wrapper legacy senza EXECUTE diretto per authenticated/anon; delega alla v2 idempotente con guard profilo attivo.

Verifica in TEST: rate-limit function mantiene SECURITY DEFINER e search_path esplicito; authenticated=true, anon=false; controllo profilo attivo presente. Nessuna RPC invocata e nessun contatore/record AI modificato.


## Revisione finale pacchetti SQL e funzioni TEST-only — 23 dicembre 2026

### Pacchetto `NEXTWAY-OFFICIAL-SCHEMA-ALIGNMENT.sql`

Esito della revisione statica: **struttura coerente, preparato ma non eseguibile senza autorizzazione**.

- Le tre tabelle Meta OAuth hanno RLS attiva, nessuna policy per `anon` o `authenticated`, privilegi revocati a `PUBLIC/anon/authenticated` e accesso `service_role` soltanto. I token sono memorizzati nei campi ciphertext + IV.
- `nextway_notifications` ha RLS owner-only; gli utenti autenticati possono leggere solo le proprie notifiche e aggiornare esclusivamente `read_at`. Nessun inserimento diretto concesso al client.
- Le funzioni `SECURITY DEFINER` dei trigger hanno `search_path` esplicito e EXECUTE revocato a `PUBLIC/anon/authenticated`; vengono invocate dai trigger, non esposte come RPC client.
- Le colonne professionali aggiunte hanno default vuoto e NOT NULL, senza copiare valori personali o record.
- La modifica `lead_id DROP NOT NULL` è necessaria per la coda di revisione evidenze prima dell'associazione manuale; resta una modifica funzionale dello schema ufficiale e va applicata insieme alla versione applicativa compatibile.
- Il pacchetto rimuove un vecchio trigger evidenze denominato `nextway_public_evidence_notification` e una vecchia funzione `nextway_notify_new_public_evidence()` per evitare duplicati. La ricognizione read-only sull'ufficiale ha trovato solo il trigger esistente `nextway_lead_evidence_review_reset` sulla tabella evidenze e non ha trovato la vecchia funzione: la rimozione prevista non tocca trigger ufficiali esistenti.
- Le altre tabelle core hanno trigger preesistenti di guardia profilo attivo e aggiornamento; il pacchetto non li rimuove.

### Pacchetto `NEXTWAY-OFFICIAL-SOCIAL-PARTNER-SCHEMA.sql`

Esito della revisione statica: **RLS e privilegi coerenti con il modello amministrativo; attivazione rinviata**.

- Le tre tabelle Instagram OAuth sono server-only: RLS attiva, privilegi revocati a `PUBLIC/anon/authenticated`, accesso `service_role` soltanto. I token sono ciphertext + IV.
- Le tre tabelle Partner Registration hanno RLS attiva. Le policy client richiedono un profilo `platform_admin` attivo; le richieste sono leggibili e aggiornabili solo dall'amministrazione. Il token del link viene conservato come hash SHA-256, non in chiaro.
- La RPC `nextway_release_partner_registration_activation(uuid,uuid)` è riservata a `service_role`, verifica il ruolo JWT e ha EXECUTE revocato agli altri ruoli.
- Il pacchetto non contiene inserimenti di dati o account. Non trasferisce richieste, link, partner o token.
- Prima dell'esecuzione va mantenuto l'ordine: pacchetto base (tabelle profili/workspace e schema notifiche) e poi pacchetto social/partner; entrambi restano fuori da `supabase/migrations` finché non autorizzati.

### Funzioni TEST-only: esito e prerequisiti

| Funzione | Esito revisione | Condizioni prima di un eventuale porting |
|---|---|---|
| `nextway-meta-oauth-start` | **ESCLUSA DAL PRIMO PORTING** | Richiede app Meta ufficiale, config Login for Business, redirect esatto, secrets indipendenti e tre tabelle Meta. Il sorgente ora distingue `NEXTWAY_ENVIRONMENT=production`: in produzione richiede `NEXTWAY_CANONICAL_APP_ORIGIN` e corrispondenza esatta con `NEXTWAY_ALLOWED_ORIGINS`; i pattern preview restano ammessi solo fuori produzione. |
| `nextway-meta-oauth-status` | **ESCLUSA DAL PRIMO PORTING** | Dipende dalle tabelle Meta e service key ufficiale; restituisce metadati asset, non token. Usa lo stesso controllo origin esatto in produzione; i dati restituiti restano metadati asset, non token. |
| `nextway-meta-oauth-callback` | **ESCLUSA DAL PRIMO PORTING** | Richiede App ID/Secret, redirect, chiave AES-GCM da 32 byte e return URL ufficiale. Il sorgente ora vincola in modalità production la return URL all'origin canonica e alla allowlist esatta; in TEST conserva la configurazione preview. Il callback salva token cifrati e sincronizza gli asset autorizzati. |
| `nextway-instagram-unified-oauth-start` | **ESCLUSA DAL PRIMO PORTING** | Richiede app/config ID, redirect URI e tre tabelle Instagram; il sorgente ora applica il controllo esatto dell'origin canonica in produzione e conserva i pattern preview solo in TEST. |
| `nextway-instagram-unified-oauth-status` | **ESCLUSA DAL PRIMO PORTING** | Dipende dalle tabelle Instagram e service key ufficiale; nessun token viene restituito al client. |
| `nextway-instagram-unified-oauth-callback` | **ESCLUSA DAL PRIMO PORTING** | Richiede App ID/Secret, config ID, redirect, chiave AES-GCM da 32 byte e return URL ufficiale. Il sorgente ora vincola la return URL all'origin canonica e alla allowlist esatta in produzione. Salva token cifrati e sincronizza gli account professionali assegnati. |
| `nextway-partner-registration` | **BLOCCATA PER PORTING** | Richiede tre tabelle Partner, tabella requisiti aziendali, workspace Zinzino ufficiale e verifica amministrativa. Il sorgente ora richiede in modalità production `NEXTWAY_CANONICAL_APP_ORIGIN` presente anche in `NEXTWAY_ALLOWED_ORIGINS`, senza wildcard né fallback preview. La raccolta pubblica `submit_registration` applica un limite atomico di 5 richieste ogni 15 minuti per link, tramite RPC service-role-only. Restano da configurare workspace Zinzino ufficiale e verifica amministrativa. L'azione `activate_approved` invia inviti email reali; `create_test_partner` crea account sintetici ma resta limitata al progetto TEST. L'azione `activate_approved` invia inviti email reali; `create_test_partner` crea account sintetici ma è protetta da un controllo che la limita al progetto TEST. Non distribuire né invocare in ufficiale finché non esistono gate espliciti per inviti, provisioning e verifica esterna del codice partner. |
| `nextway-feed-preview` | **OPZIONALE, NON NECESSARIA AL PRIMO PASSAGGIO** | Anteprima RSS/Atom in sola lettura, con validazione URL, redirect upstream bloccati, limiti dimensione/tempo e controllo workspace. Richiede origin ufficiale e RPC workspace; non crea Lead né invoca AI. |
| `nextway-linkedin-schedule-worker` | **ESCLUSA — DISPATCHER DISABILITATO** | Il worker può pubblicare post LinkedIn se riceve firma valida e trova post dovuti. Non distribuire/attivare nell'ufficiale; mantenere dispatcher disabilitato e nessuna pianificazione automatica. |

### Gate tecnici conclusivi

1. **Non eseguire ora i due pacchetti SQL** e non distribuire funzioni TEST-only: la presente revisione è documentale e read-only.
2. Per Meta e Instagram predisporre una variante ufficiale con allowlist esatta, return URL vincolata all'origin canonica, redirect registrati nel provider e secrets/chiavi di cifratura nuovi. Nessun valore TEST deve essere copiato.
3. Per Partner Registration rimuovere il wildcard Pages preview e il fallback TEST; separare chiaramente la fase di raccolta richiesta dalla fase che invia email o crea utenti. L'attivazione resta un'azione amministrativa esplicita, mai automatica.
4. Feed Preview può essere portato in una fase successiva solo se richiesto; non è un prerequisito del nucleo NEXTWAY.
5. Il worker LinkedIn resta escluso. Le funzioni ufficial-only Gmail Send e Knowledge Source Import restano intatte.
6. Nessun OAuth è stato avviato; nessun invito/email, account Partner, contenuto LinkedIn, ricerca feed o pubblicazione è stato creato/eseguito.

**Conclusione:** i due pacchetti SQL hanno superato la revisione statica dei privilegi e delle policy; sono pronti per un passaggio autorizzativo, non per l'esecuzione automatica. Le funzioni Meta/Instagram sono portabili solo dopo configurazione ufficiale e hardening delle URL; Partner Registration richiede correzioni di origin e gate per inviti/provisioning; Feed Preview è opzionale; LinkedIn worker è escluso.


### Sorgente aggiuntivo nel ramo: `nextway-meta-content-preview`

La ricognizione Git ha individuato anche il sorgente `nextway-meta-content-preview`, non incluso nella prima tabella. La verifica read-only dell'inventario Edge Functions TEST ha confermato che questo slug **non è distribuito**. È codice preparatorio nel branch, non una delle 24 funzioni live; non va conteggiato né portato automaticamente.

- **Classificazione: OPZIONALE, NON PORTARE NEL PRIMO RILASCIO.**
- Legge in sola lettura fino a 25 contenuti da una Pagina Facebook o da un account Instagram professionale già collegato; non pubblica, non salva i risultati e non modifica Lead.
- Richiede le tabelle Meta, `NEXTWAY_META_APP_SECRET`, `NEXTWAY_META_TOKEN_ENCRYPTION_KEY`, service key e origin.
- Usa una regex che ammette host preview Pages e un origin Netlify statico: prima di un eventuale porting deve usare esclusivamente l'origin ufficiale esatta.
- La lettura è owner-scoped e il token è decifrato solo lato server; l'asset ID è verificato prima della chiamata Graph API.

### Ulteriore cautela Partner Registration

L'azione pubblica `submit_registration` usa il token ad alta entropia del link, verifica scadenza/revoca e duplicati e ora consuma un rate limit atomico di 5 richieste ogni 15 minuti per link. Il contatore è conservato in una tabella server-only e aggiornato da una RPC non eseguibile da anon/authenticated. Restano i gate per workspace ufficiale, verifica partner, inviti email reali e provisioning account.


### Hardening sorgenti per modalità ufficiale — 23 dicembre 2026

**Implementato nel branch TEST, non distribuito:** le quattro funzioni OAuth Meta/Instagram di start/status e i due callback ora supportano una modalità esplicita `NEXTWAY_ENVIRONMENT=production`.

Il comportamento è fail-closed: se `NEXTWAY_ENVIRONMENT` è assente o diverso da `test`/`development`, si applica il controllo production. Solo con `NEXTWAY_ENVIRONMENT=test` (ambiente TEST) o `development` sono ammessi i pattern preview.

In produzione:
- `NEXTWAY_CANONICAL_APP_ORIGIN` deve essere valorizzata con l'origin HTTPS ufficiale;
- `NEXTWAY_ALLOWED_ORIGINS` deve includere esattamente quell'origin;
- start/status rifiutano qualsiasi origin diversa, inclusi host Pages preview;
- i callback Meta e Instagram reindirizzano soltanto se la return URL ha origin esattamente uguale alla canonica e presente nella allowlist;
- i pattern preview sono applicabili solo quando la modalità non è production.

Per Partner Registration vale lo stesso vincolo di origin esatta in produzione, senza fallback preview. Il ramo TEST conserva il comportamento preview per non interrompere i collaudi.

**Rate limit Partner:** il pacchetto SQL Social/Partner è stato esteso con la tabella server-only `nextway_partner_registration_rate_limits` e la RPC `nextway_consume_partner_registration_rate_limit(text,integer,integer)`. La funzione Edge applica 5 tentativi per link ogni 900 secondi; il contatore usa upsert atomico e la RPC è eseguibile soltanto da `service_role`. Nessun rate limit è stato consumato perché la funzione non è stata invocata.

**Variabili di configurazione da predisporre nell'ambiente ufficiale (valori mai copiati da TEST):**

| Area | Variabili richieste |
|---|---|
| Origin comune | `NEXTWAY_ENVIRONMENT=production` (facoltativa perché il default è fail-closed), `NEXTWAY_CANONICAL_APP_ORIGIN`, `NEXTWAY_ALLOWED_ORIGINS` (solo origin canonica). Nell'ambiente TEST che distribuisce questi sorgenti va impostato esplicitamente `NEXTWAY_ENVIRONMENT=test`. |
| Meta | `NEXTWAY_META_APP_ID`, `NEXTWAY_META_APP_SECRET`, `NEXTWAY_META_LOGIN_CONFIG_ID`, `NEXTWAY_META_REDIRECT_URI`, `NEXTWAY_META_RETURN_URL`, `NEXTWAY_META_TOKEN_ENCRYPTION_KEY`, `NEXTWAY_META_API_VERSION` |
| Instagram Unified | `NEXTWAY_INSTAGRAM_UNIFIED_APP_ID`, `NEXTWAY_INSTAGRAM_UNIFIED_APP_SECRET`, `NEXTWAY_INSTAGRAM_UNIFIED_CONFIG_ID`, `NEXTWAY_INSTAGRAM_UNIFIED_REDIRECT_URI`, `NEXTWAY_INSTAGRAM_UNIFIED_RETURN_URL`, `NEXTWAY_INSTAGRAM_UNIFIED_TOKEN_ENCRYPTION_KEY`, `NEXTWAY_INSTAGRAM_UNIFIED_API_VERSION` |
| Partner | `NEXTWAY_PARTNER_INVITE_REDIRECT_URL` (origin ufficiale), Supabase URL/publishable key/service key ufficiali |

Le chiavi AES-GCM Meta e Instagram devono essere generate indipendentemente nell'ambiente ufficiale, ciascuna di 32 byte; non riutilizzare chiavi TEST. Gli URI callback devono essere registrati nelle rispettive console Meta e corrispondere esattamente ai valori server-side. Nessun segreto o valore di configurazione è stato letto o trasferito.

**Test automatici aggiunti:** `scripts/test-nextway-official-origin-hardening.mjs`, richiamato dalla workflow statica insieme ai type-check Deno delle tre funzioni Instagram e di Partner Registration. Il test copre la modalità production, la chiusura dei wildcard preview, le return URL, il rate limit, i privilegi SQL, la correttezza del regex SHA-256 nel pacchetto SQL e l'isolamento Gmail Contacts per ambiente.


## Snapshot schema e registri aggiornato — 23 dicembre 2026, 13:10 CET

Ricognizione read-only dei cataloghi live:
- Tabelle public: TEST **56**, official **45**. Differenza: **11** tabelle presenti in TEST e assenti in official.
- Prerequisiti del primo porting: **11** tabelle mancanti nell'official rispetto allo schema richiesto dal pacchetto (10 assenti in official rispetto a TEST, più `nextway_partner_registration_rate_limits`, ora presente in TEST ma ancora assente in official). `nextway_notifications`; 3 tabelle Meta OAuth; 3 tabelle Instagram Unified OAuth; `nextway_workspace_company_requirements`; `nextway_partner_registration_links`; `nextway_partner_registration_requests`.
- Una tabella aggiuntiva `nextway_linkedin_dispatch_settings` è legata al dispatcher/worker LinkedIn. È esclusa dal primo rilascio perché worker e dispatcher restano disabilitati.
- `nextway_partner_registration_rate_limits` è stata creata e verificata in TEST con la migrazione `20261223125012_nextway_partner_registration_rate_limit`; resta assente in official e va creata lì soltanto durante il rilascio autorizzato.
- `nextway_lead_public_evidence.lead_id`: nullable in TEST, NOT NULL in official; il pacchetto base contiene l'adeguamento e l'indice parziale per evidenze non ancora associate.
- Migration registry: TEST **108**, official **45**. Nessuna versione numerica coincide tra i due registri, perché TEST include baseline e riparazioni con versioni/nomi diversi. Il delta non è una lista di migrazioni da riprodurre: vietata l'applicazione massiva; usare solo i due pacchetti SQL preparati e una revisione per oggetto.
- Edge Functions: TEST **24**, official **19**. TEST-only: Meta/Instagram OAuth, Partner Registration, Feed Preview, LinkedIn Schedule Worker. Official-only: Gmail Send start/callback e Knowledge Source Import, da preservare; `hyper-api` è estranea a NEXTWAY.

**Correzione necessaria al pacchetto Social/Partner:** durante il controllo è stato rilevato un difetto di integrità nel blocco SQL del rate limit (regex SHA-256 incompleto e frammenti duplicati dopo il primo COMMIT). Il file è stato ricostruito in forma pulita: 7 CREATE TABLE, un BEGIN/COMMIT, regex SHA-256 completo e RPC service_role-only. La correzione è nel branch; non è stata eseguita su alcun database. La CI aggiornata ha superato il nuovo test prima di considerare il pacchetto validato.

**Gate aggiornati:** origin ufficiale e workspace Zinzino Italia confermati; secrets e callback provider non verificati; configurazione `NEXTWAY_GMAIL_CONTACTS_WORKSPACE_ID` non applicata; schema official non modificato. Il primo rilascio non include Meta/Instagram/Partner, Gmail Send, LinkedIn publish/worker, Feed Preview o AI a pagamento.


**Esito CI aggiornato:** `51329928145` — **COMPLETATA / SUCCESS**. Test statico dei due pacchetti schema official, hardening origin Gmail/LinkedIn/Meta/Instagram, workspace scoping Gmail Contacts e type-check Deno delle funzioni modificate.  
Run: https://github.com/servellodm-a11y/misura-test-benessere/actions/runs/51329928145


## Hardening origin delle funzioni core — 23 dicembre 2026

Aggiornati nel branch:
- `nextway-ai-setter`
- `nextway-conversion-provisioning`
- `nextway-workspace-admin`
- `nextway-knowledge-ingest`
- `nextway-knowledge-upload`
- `nextway-search`

Tutte adottano ora la stessa policy fail-closed:
- in produzione l'origin browser è ammessa solo se HTTPS, uguale a `NEXTWAY_CANONICAL_APP_ORIGIN` e presente in `NEXTWAY_ALLOWED_ORIGINS`;
- se la modalità non è esplicitamente `test` o `development`, si applica production;
- host Pages preview ammessi solo nei due ambienti non produttivi espliciti;
- rimossi i fallback e gli host Pages/local hardcoded dai sorgenti aggiornati;
- richieste server-to-server senza header Origin continuano a essere ammesse, mentre le richieste browser non canoniche vengono rifiutate.

La CI è stata estesa per verificare tutte e sei le funzioni. **Nessun deploy** è stato eseguito: prima del deploy TEST impostare `NEXTWAY_ENVIRONMENT=test`, origin/allowlist e variabili workspace; l'ambiente official richiede la propria configurazione production.


**CI hardening origin funzioni core:** COMPLETATA — SUCCESS, 140 step, 0 fallimenti. Run: https://github.com/servellodm-a11y/misura-test-benessere/actions/runs/51331540985
