# NEXTWAY AI — manifesto configurazione ambiente ufficiale

**Stato: preparazione documentale — NON applicato.**  
Progetto Supabase ufficiale: `obqwbtlltxjfeirstsya`. Origin web canonica già confermata: `https://misura-test-benessere.netlify.app`. Il progetto TEST `kwpnigyjwjmiijaaatzr` resta separato.

Questo manifesto elenca i nomi delle variabili e i gate per gruppo di funzioni. Non contiene valori, non legge secrets e non autorizza configurazioni, OAuth, invii, pubblicazioni, migrazioni o deploy.

## Regole di isolamento

- Ogni Edge Function ufficiale deve usare esclusivamente URL, chiavi e database del progetto Supabase ufficiale.
- Non copiare token OAuth, ciphertext, chiavi di cifratura, stati OAuth, UUID owner, Lead o record da TEST.
- `NEXTWAY_ALLOWED_ORIGINS` deve contenere soltanto `https://misura-test-benessere.netlify.app`; non includere `pages.dev`, deploy preview o localhost.
- Per le funzioni che adottano il selettore ambiente, impostare `NEXTWAY_ENVIRONMENT=production`. In TEST, prima di distribuire sorgenti che adottano il selettore, impostare esplicitamente `NEXTWAY_ENVIRONMENT=test`.
- La origin confermata è quella della web app. L'URL Supabase è un backend e non va inserito nella allowlist browser.
- Le chiavi server e quelle di cifratura devono essere indipendenti tra TEST e official. Mai inserire valori nel repository o in chat.

## Configurazione comune Supabase

| Variabile | Tipo | Regola |
|---|---|---|
| `SUPABASE_URL` | endpoint | URL del progetto official |
| `SUPABASE_PUBLISHABLE_KEY` oppure `SUPABASE_ANON_KEY` | pubblica | Configurare una sola chiave compatibile con il codice distribuito |
| `NEXTWAY_SERVICE_ROLE_KEY` oppure `SUPABASE_SERVICE_ROLE_KEY` oppure `SUPABASE_SECRET_KEYS` | segreta server-side | Usare il contratto della funzione; non esporre al browser |
| `NEXTWAY_ENVIRONMENT` | configurazione | `production` nell'ambiente ufficiale |
| `NEXTWAY_CANONICAL_APP_ORIGIN` | configurazione | `https://misura-test-benessere.netlify.app` |
| `NEXTWAY_ALLOWED_ORIGINS` | configurazione | Solo la origin canonica ufficiale |

## Google / Gmail

| Funzione | Variabili richieste | Stato e gate |
|---|---|---|
| `nextway-gmail-oauth-start` | comuni Supabase; `GOOGLE_OAUTH_CLIENT_ID`; `NEXTWAY_GMAIL_REDIRECT_URI`; `NEXTWAY_ALLOWED_ORIGINS` | **SORGENTE AGGIORNATO, VALIDAZIONE CI SUPERATA**: origin/CORS ora usa modalità production fail-closed; configurare `NEXTWAY_ENVIRONMENT=production`, origin canonica e allowlist ufficiale. Registrare il redirect callback in Google Cloud. |
| `nextway-gmail-oauth-callback` | `SUPABASE_URL`; chiave server; `GOOGLE_OAUTH_CLIENT_ID`; `GOOGLE_OAUTH_CLIENT_SECRET`; `NEXTWAY_GMAIL_REDIRECT_URI`; `NEXTWAY_GMAIL_TOKEN_ENCRYPTION_KEY`; nuova `NEXTWAY_GMAIL_RETURN_URL` | **SORGENTE AGGIORNATO, VALIDAZIONE CI SUPERATA**: il callback usa `NEXTWAY_GMAIL_RETURN_URL` e accetta solo HTTPS con origin canonica/allowlist in produzione. La variabile va configurata prima del deploy; registrare il callback Google esatto. |
| `nextway-gmail-read` | comuni Supabase; `GOOGLE_OAUTH_CLIENT_ID`; `GOOGLE_OAUTH_CLIENT_SECRET`; `NEXTWAY_GMAIL_TOKEN_ENCRYPTION_KEY`; `NEXTWAY_GMAIL_REDIRECT_URI`; `NEXTWAY_ALLOWED_ORIGINS` | **SORGENTE AGGIORNATO, VALIDAZIONE CI SUPERATA**: origin/CORS fail-closed. Mantenere scope Gmail `gmail.readonly`; non abilitare invio o creazione bozze. Chiave cifratura nuova e indipendente. |
| `nextway-gmail-contacts` | comuni Supabase; `NEXTWAY_GMAIL_CONTACTS_WORKSPACE_ID`; `NEXTWAY_ALLOWED_ORIGINS`; `NEXTWAY_ENVIRONMENT` | **SORGENTE AGGIORNATO, CI SUPERATA**: workspace configurato per ambiente; TEST limita a `is_test=true`, official a `is_test=false/null`; Lead sempre owner/workspace-scoped e non archiviati. Configurare il workspace ID corretto in ciascun progetto prima del deploy. |

Valori da configurare separatamente per `NEXTWAY_GMAIL_CONTACTS_WORKSPACE_ID` (non scambiare tra ambienti):
- TEST `kwpnigyjwjmiijaaatzr`: `d110b4c4-8bb9-4283-8539-3167b60ac925` (`nextway-sync-test-20261211`).
- Official `obqwbtlltxjfeirstsya`: `b4b79015-ea09-46f5-9d37-501bd3895cad` (`zinzino-italia`).

**Google callback da registrare:**  
`https://obqwbtlltxjfeirstsya.supabase.co/functions/v1/nextway-gmail-oauth-callback`

Gmail rimane in sola lettura. Le funzioni ufficial-only `nextway-gmail-send-oauth-start` e `nextway-gmail-send-oauth-callback` devono essere preservate senza attivare scope, invio o bozze. Non sovrascriverle con sorgenti TEST e non configurare/avviare il flusso Send in questo passaggio.

## LinkedIn

| Funzione | Variabili richieste | Stato e gate |
|---|---|---|
| `nextway-linkedin-oauth-start` | comuni Supabase; `NEXTWAY_LINKEDIN_CLIENT_ID`; `NEXTWAY_LINKEDIN_REDIRECT_URI`; `NEXTWAY_ALLOWED_ORIGINS` | **SORGENTE AGGIORNATO, VALIDAZIONE CI SUPERATA**: CORS/origin fail-closed. Registrare callback esatto nel prodotto LinkedIn ufficiale. |
| `nextway-linkedin-oauth-callback` | `SUPABASE_URL`; chiave server; `NEXTWAY_LINKEDIN_CLIENT_ID`; `NEXTWAY_LINKEDIN_CLIENT_SECRET`; `NEXTWAY_LINKEDIN_REDIRECT_URI`; `NEXTWAY_LINKEDIN_TOKEN_ENCRYPTION_KEY`; `NEXTWAY_LINKEDIN_RETURN_URL` | **SORGENTE AGGIORNATO, VALIDAZIONE CI SUPERATA**: return URL HTTPS vincolata a origin canonica/allowlist; generare una chiave cifratura indipendente e configurare la return URL ufficiale. |
| `nextway-linkedin-oauth-status` | comuni Supabase; `NEXTWAY_ALLOWED_ORIGINS` | **SORGENTE AGGIORNATO, VALIDAZIONE CI SUPERATA**: CORS/origin fail-closed; la risposta resta priva di token o dati sensibili. |
| `nextway-linkedin-publish` | comuni Supabase; `NEXTWAY_LINKEDIN_TOKEN_ENCRYPTION_KEY`; `NEXTWAY_ALLOWED_ORIGINS` | **BLOCCATA PER ATTIVAZIONE**: origin fail-closed preparata nel sorgente, ma nessuna pubblicazione autorizzata. Ogni pubblicazione richiede autorizzazione esplicita. |
| `nextway-linkedin-schedule` | comuni Supabase; `NEXTWAY_ALLOWED_ORIGINS` | **BLOCCATA PER ATTIVAZIONE**: origin fail-closed preparata nel sorgente; non abilitare programmazione/pubblicazione automatica. |
| `nextway-linkedin-schedule-worker` | `SUPABASE_URL`; chiave server; `NEXTWAY_LINKEDIN_TOKEN_ENCRYPTION_KEY`; firma worker | **ESCLUSA DAL RILASCIO**: non distribuire né attivare il worker; dispatcher resta disabilitato. |

**LinkedIn callback da registrare:**  
`https://obqwbtlltxjfeirstsya.supabase.co/functions/v1/nextway-linkedin-oauth-callback`

Non riutilizzare il token collegato in TEST. Il collegamento ufficiale dovrà essere effettuato dall'account ufficiale tramite OAuth autorizzato; nessun token viene trasferito.

## Meta, Instagram e Partner

Le funzioni Meta/Instagram/Partner hanno già una modalità production fail-closed preparata nel branch. Prima di un eventuale rilascio servono:
- Meta: `NEXTWAY_META_APP_ID`, `NEXTWAY_META_APP_SECRET`, `NEXTWAY_META_LOGIN_CONFIG_ID`, `NEXTWAY_META_REDIRECT_URI`, `NEXTWAY_META_RETURN_URL`, `NEXTWAY_META_TOKEN_ENCRYPTION_KEY`, `NEXTWAY_META_API_VERSION`.
- Instagram Unified: `NEXTWAY_INSTAGRAM_UNIFIED_APP_ID`, `NEXTWAY_INSTAGRAM_UNIFIED_APP_SECRET`, `NEXTWAY_INSTAGRAM_UNIFIED_CONFIG_ID`, `NEXTWAY_INSTAGRAM_UNIFIED_REDIRECT_URI`, `NEXTWAY_INSTAGRAM_UNIFIED_RETURN_URL`, `NEXTWAY_INSTAGRAM_UNIFIED_TOKEN_ENCRYPTION_KEY`, `NEXTWAY_INSTAGRAM_UNIFIED_API_VERSION`.
- Partner Registration: `NEXTWAY_PARTNER_INVITE_REDIRECT_URL`, configurazione Supabase ufficiale, workspace aziendale ufficiale verificato.
- Le chiavi AES-GCM devono essere generate separatamente per official e decodificare esattamente 32 byte.
- Meta/Instagram restano esclusi dal primo porting finché non siano presenti app ufficiali, schema e secrets. Partner Registration resta bloccata finché non siano verificati workspace, gate amministrativi e inviti.

## Ricerca, AI Setter e Knowledge

- Ricerca: `TAVILY_API_KEY` solo se e quando la ricerca esterna ufficiale viene autorizzata. La origin ufficiale deve essere l'unica allowlisted; rimuovere host preview/local statici.
- AI Setter: `OPENAI_API_KEY` e `OPENAI_MODEL` solo dopo approvazione esplicita del budget. Nessuna chiamata provider o generazione in questa fase.
- Knowledge Upload/Ingest: comuni Supabase e chiave server; verificare schema, bucket, ruoli e origin prima del porting. Nessun upload/ingest.
- Workspace Admin e Conversion Provisioning: comuni Supabase; conservare i controlli platform_admin attivo. Nessuna attivazione, invito o provisioning.

## Verifiche statiche Gmail/LinkedIn e isolamento Gmail Contacts

- Gmail OAuth start/read/callback e LinkedIn OAuth start/status/callback/publish/schedule: policy production fail-closed, origin canonica esatta e allowlist; callback validati HTTPS e origin esatta.
- Gmail callback: redirect preview hardcoded rimosso; usa `NEXTWAY_GMAIL_RETURN_URL`.
- Gmail Contacts: sorgente ora richiede `NEXTWAY_GMAIL_CONTACTS_WORKSPACE_ID`, non contiene più l'UUID del workspace TEST e applica filtri diversi per TEST e production. Entrambi gli ambienti richiedono owner, workspace configurato e Lead non archiviato.
- I pattern preview sono ammessi solo se `NEXTWAY_ENVIRONMENT=test` o `development`. Prima di un eventuale deploy TEST, impostare esplicitamente `NEXTWAY_ENVIRONMENT=test` e configurare `NEXTWAY_GMAIL_CONTACTS_WORKSPACE_ID`.
- La CI aggiornata `51329290070` ha superato i test Gmail Contacts, i controlli di integrità SQL del pacchetto Partner e i type-check Deno delle funzioni interessate.
- La presenza dei secrets official non è verificabile tramite i permessi disponibili senza leggerne i valori; resta un gate manuale prima del deploy.

## Stato complessivo

- Origin web ufficiale: **COMPLETATO E VERIFICATO**.
- Inventario dei nomi variabili e callback Google/LinkedIn: **COMPLETATO**.
- Hardening origin Gmail/LinkedIn e return URL Gmail/LinkedIn: **COMPLETATO E VERIFICATO NEL SORGENTE E IN CI**.
- Hardening origin AI Setter, Provisioning, Workspace Admin, Knowledge Upload/Ingest e Search: **COMPLETATO E VERIFICATO NEL SORGENTE E IN CI**.
- Gmail Contacts workspace isolation: **COMPLETATO E VERIFICATO NEL SORGENTE E IN CI**.
- Secrets ufficiali: presenza non verificata; valori non letti.
- OAuth official, migrazioni official, deploy official, trasferimento dati: **NON ESEGUITI**.
- Gmail Send, LinkedIn publish/scheduler, AI provider, ricerca esterna, inviti Partner: **NON ATTIVATI**.

Questo manifesto è una lista di configurazione e gate, non una procedura automatica. Non autorizza l'esecuzione di alcuna attività sull'ambiente ufficiale.


### Esito controlli Gmail/LinkedIn — 23 dicembre 2026

La workflow NEXTWAY static validation sul commit sorgente `42fc523c9866b8e98c71b1b2c438b3c96647b429` ha completato con successo tutti i controlli sostanziali: test origin/Partner, test statici, type-check Deno di Gmail OAuth start/callback/read e LinkedIn OAuth start/callback/status, LinkedIn publish e LinkedIn schedule. Ultimo stato osservato: 138 step completati con successo; resta in esecuzione soltanto lo step automatico di cleanup del runner. Nessuno step di validazione risulta fallito in questa esecuzione.

Run: https://github.com/servellodm-a11y/misura-test-benessere/actions/runs/51326766985

**Stato:** hardening sorgente Gmail/LinkedIn e controlli tecnici **COMPLETATI E VERIFICATI** nel branch di integrazione. Non equivale a deploy: Supabase TEST e official non sono stati modificati da queste modifiche; nessun OAuth, invio, pubblicazione o scheduler è stato attivato. Prima del deploy TEST va impostato `NEXTWAY_ENVIRONMENT=test`; official richiede i secrets e le callback provider propri.


**Aggiornamento finale CI:** la workflow `51326766985` è ora **COMPLETATA — SUCCESS**. Tutti i test e type-check del run sono conclusi con esito positivo.


**CI aggiornata Gmail Contacts + SQL Partner:** COMPLETATA — SUCCESS. Run: https://github.com/servellodm-a11y/misura-test-benessere/actions/runs/51329290070


## Origin hardening funzioni core — 23 dicembre 2026

Nel branch sono state aggiornate le funzioni `nextway-ai-setter`, `nextway-conversion-provisioning`, `nextway-workspace-admin`, `nextway-knowledge-ingest`, `nextway-knowledge-upload` e `nextway-search`.

Tutte adottano una policy production fail-closed: in official accettano solo l'origin HTTPS canonica esattamente presente nella allowlist. Gli host Pages preview sono consentiti solo con `NEXTWAY_ENVIRONMENT=test` o `development`. I fallback statici preview/local sono stati rimossi. Le richieste server-to-server senza header Origin restano ammesse.

Prima del deploy TEST, impostare esplicitamente `NEXTWAY_ENVIRONMENT=test`, `NEXTWAY_CANONICAL_APP_ORIGIN`, `NEXTWAY_ALLOWED_ORIGINS` e i workspace ID specifici per funzione. Official deve usare `NEXTWAY_ENVIRONMENT=production` e la sola origin `https://misura-test-benessere.netlify.app`. Nessun deploy o cambio di configurazione è stato eseguito.


**CI hardening origin funzioni core:** COMPLETATA — SUCCESS, 140 step, 0 fallimenti. Run: https://github.com/servellodm-a11y/misura-test-benessere/actions/runs/51331540985


## Origin hardening funzioni residue — 23 dicembre 2026

Sono state completate nel solo branch di integrazione le policy origin production fail-closed per:
- `nextway-meta-content-preview` (lettura contenuti Meta in sola anteprima, senza salvataggio);
- `nextway-knowledge-source-import` (importazione documenti ufficiali, riservata a platform_admin attivo);
- `nextway-gmail-send-oauth-start` e `nextway-gmail-send-preflight` (flusso Gmail Send mantenuto disabilitato, nessun invio o dispatch).

Le quattro funzioni richiedono `NEXTWAY_CANONICAL_APP_ORIGIN` e `NEXTWAY_ALLOWED_ORIGINS` con corrispondenza esatta in production. Gli host Pages preview sono ammessi solo se `NEXTWAY_ENVIRONMENT=test` o `development`. L'ambiente senza selettore esplicito resta fail-closed.

Il contratto automatico `test-nextway-official-origin-hardening.mjs` ora include queste quattro funzioni; la workflow esegue anche i type-check Deno di Meta Content Preview e Gmail Send OAuth Start. Gmail Send resta escluso dall'attivazione: l'OAuth start dichiara `dispatch_enabled: false`, il preflight non chiama l'API Gmail.

**Esclusioni deliberate:** `nextway-feed-preview` resta facoltativa e non viene inclusa nel primo porting; `nextway-linkedin-schedule-worker` resta disabilitata. Le funzioni Gmail Send official-only sono state preservate, non sostituite con versioni TEST.

Nessun deploy, nessuna migrazione, nessun OAuth, nessun import PDF, nessun invio Gmail, nessuna pubblicazione e nessuna chiamata AI sono stati eseguiti. Le modifiche sono sorgente-only, nel branch di integrazione.

**CI aggiornamento funzioni residue:** workflow push \`51333619818\` COMPLETATA — SUCCESS, 142 step riusciti, 0 fallimenti. Sono passati il contratto di origin hardening, il type-check Deno di Gmail Send OAuth Start e Meta Content Preview; il job messaging ha superato i type-check Gmail Send e il relativo contratto (\`51333634962\` SUCCESS). La validazione pull request della workflow statica era ancora in corso al momento dell'aggiornamento; la run push completa ha comunque verificato i sorgenti del branch.


## Stato esecuzione official — 23 dicembre 2026, 14:00 CET

- Schema official: applicate le migrazioni `nextway_official_core_schema_alignment`, `nextway_official_social_partner_schema` e `nextway_official_profile_fields`. Le 11 tabelle aggiuntive sono presenti con RLS attiva.
- Dati personali: trasferiti profilo professionale e impostazioni Personal Branding al profilo official; 2 Lead preservati; nessun post tecnico, token OAuth o dato Lead TEST trasferito.
- Secrets: **NON VERIFICATI / DA CONFIGURARE MANUALMENTE** nella Dashboard Supabase official. I tool collegati non consentono gestione dei secrets e i valori non devono essere copiati in chat o repository.
- Deploy Edge Functions official: **NON ESEGUITO**. Attendere la configurazione dei secrets e il controllo della matrice release.
- OAuth official: **NON ESEGUITO**. Meta/Instagram e Partner Registration esclusi dal primo porting finché non siano disponibili app e secrets official.
- Merge in `main` e deploy frontend: **NON ESEGUITI**. PR #171 resta draft.
