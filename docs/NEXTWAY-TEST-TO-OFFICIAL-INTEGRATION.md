# NEXTWAY — Preparazione integrazione TEST → ambiente ufficiale

**Stato:** documento operativo di preparazione. Non autorizza merge in `main`, deploy, migrazioni su produzione, trasferimenti dati o attivazione di provider.

## 1. Sorgenti e ambienti

| Elemento | TEST | Ufficiale |
|---|---|---|
| Account NEXTWAY | `mimmo.servello@gmail.com` | `servello.dm@gmail.com` |
| Supabase project ref | `kwpnigyjwjmiijaaatzr` | `obqwbtlltxjfeirstsya` |
| Branch codice | `feat/nextway-central-home-navigation` | `main` |
| Uso | sviluppo e verifica | ambiente ufficiale |

La configurazione runtime deve mantenere la regola già presente: preview Cloudflare/Netlify → Supabase TEST; dominio ufficiale → Supabase ufficiale. Non copiare chiavi private o token OAuth nel repository.

## 2. Punto di partenza del pacchetto TEST

- Branch TEST: `feat/nextway-central-home-navigation`
- Head al momento dell'aggiornamento inventario: `cca48b06a224a17760741892f0d0e86d0389346c`
- PR #171 resta draft e punta al branch precedente #170; la catena di PR #162–#171 è una sequenza di branch dipendenti. Non tentare di integrare una singola PR intermedia in produzione.
- Il branch TEST contiene le integrazioni operative fino alla PR #192, inclusi notifiche, Dashboard, analisi/ricerca collegate all'archivio, deep link CRM, Centro comunicazioni e agenda.

## 2A. Inventario tecnico rilevato (sola lettura, 23/12/2026)

### Git

- Il confronto `main...feat/nextway-central-home-navigation` restituisce **386 commit avanti e 1 indietro**, stato `diverged`.
- L'unico commit presente su `main` e non sul branch TEST è `9b438f2136836b66c1d50998d23e79ed3bff0472`. Modifica soltanto `scripts/test-nextway-search-archive-bridge.mjs` ed è figlio di `688c74343af213c37144a60ffd8f848f6f55fac4`.
- Non effettuare merge o cherry-pick automatico di questo commit: è un aggiornamento di test isolato e non costituisce una dipendenza funzionale del pacchetto NEXTWAY.
- Il branch TEST include la PR #193 (questo documento). Per un eventuale pacchetto di integrazione usare un branch dedicato e una revisione esplicita del diff; non modificare direttamente `main`.

### Migrazioni Supabase

- Registro Supabase TEST: **108 migrazioni applicate** (snapshot 23/12/2026).
- Registro Supabase ufficiale: **45 migrazioni applicate** (snapshot 23/12/2026).
- La differenza numerica è **63**, ma non equivale a 63 migrazioni da applicare: il confronto delle versioni mostra **zero versioni numeriche condivise**. TEST contiene baseline, riparazioni e migrazioni con timestamp/nome differenti; l'equivalenza va valutata per oggetto SQL e dipendenze.
- Le due liste sono state lette integralmente. Non è ancora stata dimostrata l'equivalenza SQL tra tutte le coppie con nomi differenti: serve una mappatura per contenuto e dipendenze, non un confronto testuale del solo nome.
- Nel TEST risultano inoltre le migrazioni recenti per Meta/Instagram OAuth, profilo professionale centrale, notifiche, eventi operativi, refresh notifiche, evidenze in revisione e deduplicazione. L'ufficiale non mostra corrispondenti voci con gli stessi nomi/versioni.
- **Esito:** nessuna migrazione da applicare ora. Preparare una matrice SQL per singola migrazione e classificare ogni elemento come già presente/equivalente, da portare, TEST-only o da sostituire con una migrazione di riconciliazione. Non applicare in blocco la differenza numerica di 63.

### Confronto dei file SQL nel repository

Confronto diretto della cartella `supabase/migrations` tra il branch TEST e `main`:

- Branch TEST: **93 file SQL**.
- `main`: **84 file SQL**.
- **9 file presenti soltanto nel branch TEST**.
- **0 file presenti soltanto in `main`**.
- **0 file comuni con contenuto differente** (SHA Git identico per i file con lo stesso nome).

I 9 file SQL aggiuntivi in TEST sono:

| Migrazione TEST-only | Ambito | Stato |
|---|---|---|
| `20261221100000_nextway_workspace_public_evidence_inbox.sql` | Evidenze pubbliche in ingresso, prima dell'associazione manuale a un Lead | Presente e applicata in TEST |
| `20261221150000_nextway_meta_page_instagram_oauth.sql` | Strutture OAuth Meta/Instagram, token e asset protetti | Presente e applicata in TEST |
| `20261222120000_nextway_personal_branding_professional_profile_contacts.sql` | Recapiti professionali in Personal Branding | Presente e applicata in TEST |
| `20261222153000_nextway_central_professional_profile_contacts.sql` | Città e recapiti nel profilo centrale | Presente e applicata in TEST |
| `20261222160000_nextway_central_notifications.sql` | Tabella e infrastruttura notifiche centrali | Presente e applicata in TEST |
| `20261222170000_nextway_notification_operational_events.sql` | Notifiche da attività CRM e promemoria editoriali reali | Presente e applicata in TEST |
| `20261222173000_nextway_refresh_operational_notifications.sql` | Aggiornamento della notifica quando cambia l'attività sorgente | Presente e applicata in TEST |
| `20261222180000_nextway_evidence_review_notification.sql` | Notifica per nuova evidenza da verificare | Presente e applicata in TEST |
| `20261223090000_deduplicate_evidence_notifications.sql` | Rimozione del trigger duplicato sulle evidenze | Presente e applicata in TEST |

**Interpretazione:** questi 9 file costituiscono la differenza SQL effettiva tra i due branch Git. Non dimostrano, da soli, che tutte le strutture siano assenti dal database ufficiale: il registro ufficiale contiene migrazioni con timestamp e nomi differenti. Prima di un eventuale passaggio occorre controllare le strutture e le policy già presenti nell'ufficiale e preparare migrazioni di riconciliazione solo per le differenze reali. Nessuno di questi 9 file è stato applicato all'ufficiale.

### Riconciliazione SQL basata sullo schema reale dei due database

Controllo read-only eseguito direttamente su TEST e ufficiale il 23/12/2026, limitato alle tabelle e alle colonne coinvolte nelle 9 migrazioni TEST-only.

| Ambito | TEST | Ufficiale | Decisione tecnica |
|---|---|---|---|
| Evidenze pubbliche: tabella, colonne e policy workspace | Presenti | Presenti | La base esiste già in entrambi. |
| Evidenze pubbliche: `lead_id` nullable | Sì | No | Nell'ufficiale serve la modifica mirata `ALTER COLUMN lead_id DROP NOT NULL`, con indice parziale per evidenze non assegnate. |
| Meta OAuth: `nextway_meta_oauth_states`, `nextway_meta_connections`, `nextway_meta_assets` | Presenti | Assenti | Le tre tabelle protette server-only sono mancanti nell'ufficiale; porting subordinato a revisione app Meta, secrets, redirect e origin. |
| Personal Branding: 8 colonne professionali | Presenti | Assenti | Aggiungere le colonne con default non nullo, senza riscrivere le righe già presenti. |
| Profilo centrale: città, telefono, WhatsApp | Presenti | Assenti | Aggiungere le 3 colonne con default vuoto; non copiare valori personali dal TEST in questa fase. |
| Notifiche centrali | Tabella presente | Tabella assente | Infrastruttura notifiche mancante nell'ufficiale. |
| Dipendenze notifiche | Setter messages, conversion requests, lead activities, branding posts presenti | Tutte presenti | Le tabelle sorgenti richieste dai trigger sono disponibili nell'ufficiale. |
| Trigger attività CRM e calendario editoriale | Presenti | Assenti | Da introdurre insieme al sistema notifiche. |
| Trigger evidenza in revisione | Presente | Assente | Da introdurre una sola volta; evitare il vecchio trigger duplicato `nextway_public_evidence_notification`. |

**Conclusione per le migrazioni:**

1. `20261221100000_nextway_workspace_public_evidence_inbox.sql`: differenza reale e isolata; tabella/policy già esistono nell'ufficiale, ma `lead_id` è ancora NOT NULL. Porting SQL limitato all'alter e all'indice.
2. `20261221150000_nextway_meta_page_instagram_oauth.sql`: le tre tabelle non esistono nell'ufficiale. La migrazione è candidata al porting, ma solo dopo la revisione dei callback, secrets e origin ufficiali.
3. `20261222120000_nextway_personal_branding_professional_profile_contacts.sql` e `20261222153000_nextway_central_professional_profile_contacts.sql`: colonne mancanti nell'ufficiale; aggiunte additive, non richiedono trasferimento dei dati TEST.
4. `20261222160000_nextway_central_notifications.sql`, `20261222170000_nextway_notification_operational_events.sql`, `20261222173000_nextway_refresh_operational_notifications.sql`, `20261222180000_nextway_evidence_review_notification.sql`, `20261223090000_deduplicate_evidence_notifications.sql`: il sistema notifiche non esiste nell'ufficiale. Il porting dovrà usare una sequenza consolidata: tabella con vincolo finale `source_table`, policy owner-only, funzione emitter aggiornata con upsert, trigger per setter/conversione/attività/editoriale/evidenze e un solo trigger per evidenza pending. Non copiare il trigger duplicato poi eliminato dalla migrazione di deduplicazione.

**Importante:** queste sono differenze strutturali confermate, non un'autorizzazione a modificare il database ufficiale. Nessuna migrazione è stata applicata all'ufficiale. Prima del passaggio sarà necessaria una migrazione di integrazione consolidata, idempotente e separata dal registro TEST, seguita da test su un ambiente di prova dedicato. Il profilo e le impostazioni personali resteranno fuori dal trasferimento automatico.

### Supabase Edge Functions

Snapshot aggiornato 23/12/2026, letto direttamente dai due progetti:

| Voce | TEST | Ufficiale |
|---|---:|---:|
| Funzioni attive | 24 | 19 |
| Slug presenti in entrambi | 15 | 15 |
| Slug solo in TEST | 9 | — |
| Slug solo nell'ufficiale | — | 4 |
| Hash identici tra gli slug comuni | 0 | 0 |

**Solo TEST (9):** `nextway-linkedin-schedule-worker`, `nextway-instagram-unified-oauth-status`, `nextway-instagram-unified-oauth-callback`, `nextway-meta-oauth-callback`, `nextway-partner-registration`, `nextway-instagram-unified-oauth-start`, `nextway-meta-oauth-status`, `nextway-feed-preview`, `nextway-meta-oauth-start`.

**Solo ufficiale (4):** `nextway-knowledge-source-import`, `nextway-gmail-send-oauth-callback`, `hyper-api`, `nextway-gmail-send-oauth-start`.

**Presenti in entrambi, ma con codice/hash differenti (15):** `nextway-gmail-oauth-start`, `nextway-linkedin-oauth-status`, `nextway-linkedin-schedule`, `nextway-linkedin-oauth-callback`, `nextway-gmail-contacts`, `nextway-conversion-provisioning`, `nextway-ai-setter`, `nextway-search`, `nextway-knowledge-upload`, `nextway-gmail-read`, `nextway-gmail-oauth-callback`, `nextway-linkedin-publish`, `nextway-linkedin-oauth-start`, `nextway-knowledge-ingest`, `nextway-workspace-admin`.

**Confronto delle sorgenti recuperabili:**

- Contenuto `index.ts` identico nei due progetti, nonostante hash/versioni di deployment differenti: `nextway-linkedin-oauth-status`, `nextway-linkedin-oauth-callback`, `nextway-search`, `nextway-linkedin-publish`, `nextway-linkedin-oauth-start` (**5 funzioni**).
- Contenuto diverso: `nextway-gmail-oauth-start`, `nextway-linkedin-schedule`, `nextway-gmail-contacts`, `nextway-conversion-provisioning`, `nextway-ai-setter`, `nextway-gmail-read`, `nextway-gmail-oauth-callback`, `nextway-knowledge-ingest`, `nextway-workspace-admin`, `nextway-knowledge-upload` (**10 funzioni**).
- `nextway-knowledge-upload`: al primo tentativo il recupero ufficiale era fallito; un secondo tentativo ha restituito entrambe le sorgenti e ha confermato che sono differenti. Stato ora **CONFRONTATO**.

Sono state inoltre aperte le sorgenti delle funzioni Meta/Instagram in TEST e delle due funzioni Gmail send e knowledge-source-import nell'ufficiale. Le funzioni Gmail send ufficiali sono effettivamente presenti e configurate come OAuth di autorizzazione Gmail; non vanno sovrascritte né attivate nel TEST senza una decisione separata. Il codice Meta/Instagram TEST include allowlist per preview e fallback all'origine pubblica: in un futuro ambiente ufficiale andranno controllati e adattati gli origin e i redirect, non copiati alla cieca.

### Allineamento tra sorgenti Git e funzioni realmente distribuite

È stato confrontato anche il file `supabase/functions/<slug>/index.ts` nel branch Git TEST con il bundle effettivamente distribuito in entrambi i progetti Supabase. Il risultato impedisce di assumere che il codice nel repository sia già quello attivo nel database TEST.

| Funzione condivisa | File nel branch Git | Bundle TEST | Bundle ufficiale |
|---|---|---|---|
| `nextway-gmail-oauth-start` | Uguale a TEST | Uguale al branch | Diverso |
| `nextway-linkedin-oauth-status` | Uguale a entrambi | Uguale | Uguale |
| `nextway-linkedin-schedule` | Uguale all'ufficiale | Diverso | Uguale al branch |
| `nextway-linkedin-oauth-callback` | Uguale a entrambi | Uguale | Uguale |
| `nextway-gmail-contacts` | Diverso da entrambi | Diverso | Diverso |
| `nextway-conversion-provisioning` | Uguale all'ufficiale | Diverso | Uguale al branch |
| `nextway-ai-setter` | Uguale all'ufficiale | Diverso | Uguale al branch |
| `nextway-search` | Diverso da entrambi | TEST e ufficiale uguali | TEST e ufficiale uguali |
| `nextway-gmail-read` | Uguale a TEST | Uguale al branch | Diverso |
| `nextway-gmail-oauth-callback` | Uguale a TEST | Uguale al branch | Diverso |
| `nextway-linkedin-publish` | Uguale a entrambi | Uguale | Uguale |
| `nextway-linkedin-oauth-start` | Uguale a entrambi | Uguale | Uguale |
| `nextway-knowledge-ingest` | Uguale all'ufficiale | Diverso | Uguale al branch |
| `nextway-workspace-admin` | Uguale all'ufficiale | Diverso | Uguale al branch |
| `nextway-knowledge-upload` | Confronto bundle non stabile al momento del recupero | — | — |

**Conseguenza operativa:** il branch Git TEST contiene già alcune sorgenti che corrispondono al bundle ufficiale ma non al bundle attualmente distribuito in Supabase TEST. Altre sorgenti Git sono diverse da entrambi i bundle. Prima di ogni distribuzione TEST va quindi verificata la corrispondenza tra file, bundle, migrazioni e secrets; non si deve distribuire automaticamente tutto il branch né dedurre l'ambiente di destinazione dal solo nome del branch.

**Priorità di allineamento in TEST, senza attivare operazioni esterne:**

1. `nextway-ai-setter`: il branch contiene il controllo account attivo e il recupero delle evidenze pubbliche verificate; il bundle TEST distribuito non li contiene. Prima di distribuirlo occorre verificare la configurazione di budget e provider e mantenere il controllo di esclusione dei record tecnici.
2. `nextway-workspace-admin`: il branch contiene azioni amministrative presenti nell'ufficiale ma assenti dal bundle TEST; prima di distribuire vanno verificati ruolo, account attivo, conferma email e protezioni contro la sospensione dell'ultimo amministratore.
3. `nextway-knowledge-ingest`: branch e ufficiale condividono la logica di indicizzazione; il bundle TEST distribuito è più vecchio. Verificare dipendenze e segreti prima di aggiornare.
4. `nextway-linkedin-schedule`: il branch usa upsert idempotente mentre il bundle TEST distribuito usa insert. Il dispatcher resta disabilitato; nessun invio.
5. `nextway-gmail-contacts` e `nextway-search`: le sorgenti Git sono varianti distinte; non distribuirle finché non è chiarito il perimetro di workspace e l'esclusione dei record reali/di test.

Non è stata eseguita alcuna distribuzione Edge Function. Nessun token, secret o valore di configurazione è stato letto o modificato.

### Differenze rilevanti nelle funzioni condivise

Un controllo mirato delle funzioni più sensibili ha rilevato:

| Funzione | Versione TEST / ufficiale | Differenza osservata | Decisione |
|---|---:|---|---|
| `nextway-ai-setter` | 15 / 29 | La sorgente ufficiale contiene un riferimento a `nextway_lead_public_evidence` assente nella sorgente TEST. | Non sovrascrivere l'ufficiale: verificare la dipendenza dalla struttura evidenze prima di qualsiasi porting. |
| `nextway-workspace-admin` | 17 / 24 | Sorgenti diverse; nessuna equivalenza dimostrata. | Preservare la versione ufficiale fino al confronto completo di autorizzazioni e operazioni workspace. |
| `nextway-conversion-provisioning` | 21 / 16 | Sorgenti diverse e versioni non allineate. | Non distribuire la versione TEST sull'ufficiale senza confronto di provisioning, policy e dipendenze DB. |
| `nextway-gmail-read` | 22 / 12 | La versione TEST fa riferimento anche a `NEXTWAY_GMAIL_REDIRECT_URI`; il riferimento non compare nella versione ufficiale. | Mantenere separati OAuth e secrets; verificare la configurazione prima di allineare. |
| `nextway-linkedin-schedule` | 8 / 1 | Sorgenti diverse; il worker di pubblicazione è solo TEST. | Non attivare scheduler/worker e non trasferire la pianificazione automatica senza autorizzazione. |

Queste osservazioni sono indicatori di dipendenza, non un'approvazione del porting. La versione ufficiale di AI Setter e Workspace Admin può includere logiche non ancora presenti in TEST; la versione TEST può invece contenere correzioni successive. Prima di scegliere quale sorgente mantenere serve un confronto funzionale riga-per-riga e delle relative migrazioni/RLS. Nessuna funzione è stata aggiornata.

### Esito del confronto funzionale mirato delle 10 sorgenti differenti

Il confronto delle sorgenti è stato completato anche per `nextway-knowledge-upload`. Sono emerse differenze operative importanti:

| Funzione | Differenza concreta osservata | Decisione |
|---|---|---|
| `nextway-gmail-contacts` | TEST limita lettura e modifica ai Lead `is_test=true` di un workspace TEST specifico. L'ufficiale opera sui Lead non archiviati dell'utente senza quel filtro di workspace. | **Non sostituire**: le due versioni sono deliberatamente legate ad ambienti e insiemi di dati diversi. |
| `nextway-ai-setter` | La versione ufficiale contiene un controllo account attivo aggiuntivo e recupera evidenze pubbliche associate al Lead; la versione TEST non include questo recupero. | Portare la logica di evidenze in TEST solo dopo verifica di compatibilità con il flusso di revisione e le policy; preservare il controllo account attivo. |
| `nextway-workspace-admin` | L'ufficiale include operazioni amministrative per attivare/disattivare profili e listare account in attesa; la versione TEST non mostra tali azioni. L'ufficiale include inoltre più campi del catalogo materiali. | **Preservare le azioni amministrative ufficiali**; portare in TEST solo le aggiunte compatibili, senza rimuovere azioni esistenti. |
| `nextway-knowledge-ingest` | Entrambe le sorgenti includono la creazione dei chunk e la pulizia del documento se l'indicizzazione fallisce. La differenza rilevata è il fallback della chiave server tramite `SUPABASE_SECRET_KEYS`, presente in TEST ma non nell'ufficiale. | La logica di indicizzazione è allineata nel punto controllato; mantenere separata la configurazione delle chiavi server. |
| `nextway-knowledge-upload` | Entrambe caricano nel bucket e invocano ingest; differiscono nel supporto delle chiavi server gestite e nella configurazione di servizio. | Confrontare secrets e compatibilità Storage/ingest; non copiare il bundle TEST in produzione. |
| `nextway-gmail-oauth-start` | TEST accetta anche il fallback `SUPABASE_SERVICE_ROLE_KEY` e segnala in modo dettagliato le configurazioni mancanti; ufficiale richiede `NEXTWAY_SERVICE_ROLE_KEY`. | Mantenere i secrets specifici dell'ambiente; nessuna modifica automatica. |
| `nextway-gmail-read` | TEST ha fallback per la chiave service e messaggi diagnostici più dettagliati; entrambi usano la chiave di cifratura Gmail. | Preservare configurazione ufficiale e confrontare solo le correzioni di robustezza, senza esporre secrets. |
| `nextway-gmail-oauth-callback` | TEST accetta fallback server key; ufficiale usa `NEXTWAY_SERVICE_ROLE_KEY` e un redirect di ritorno configurato con default pubblico. | Non modificare callback/redirect senza verifica dell'URL ufficiale e dei secrets OAuth. |
| `nextway-conversion-provisioning` | TEST supporta il recupero della chiave service da `SUPABASE_SECRET_KEYS`; ufficiale usa `NEXTWAY_SERVICE_ROLE_KEY`. | Differenza di configurazione runtime; non trasferire secrets o cambiare il codice ufficiale in questa fase. |
| `nextway-linkedin-schedule` | TEST usa upsert con chiave di idempotenza; ufficiale usa insert. Il worker di invio programmato è presente soltanto in TEST. | Mantenere il dispatcher disattivato; prima di un futuro allineamento verificare schema idempotenza e prevenzione duplicati. |

**Sintesi:** alcune differenze sono specifiche dell'ambiente (Gmail Contacts e secrets); altre sono funzionalità amministrative o di knowledge presenti solo nell'ufficiale e non devono andare perse. Non è corretto scegliere globalmente TEST o ufficiale come sorgente per tutte le funzioni. L'integrazione dovrà essere selettiva, funzione per funzione.

### Classificazione funzionale delle funzioni esclusive

| Funzione | Ambiente | Classificazione / decisione |
|---|---|---|
| `nextway-meta-oauth-start`, `nextway-meta-oauth-callback`, `nextway-meta-oauth-status` | Solo TEST | Collegamento Meta; verificare app, redirect, origin e secrets ufficiali prima di un futuro porting. |
| `nextway-instagram-unified-oauth-start`, `nextway-instagram-unified-oauth-callback`, `nextway-instagram-unified-oauth-status` | Solo TEST | Collegamento Instagram Unified Login; verificare config ID, redirect, origin e secrets ufficiali prima di un futuro porting. |
| `nextway-partner-registration` | Solo TEST | Registrazione partner; il codice contiene un origin predefinito legato a una preview TEST. Non trasferire senza adattare e verificare la allowlist ufficiale. |
| `nextway-feed-preview` | Solo TEST | Anteprima feed pubblici; funzione accessoria di ricerca, non va abilitata automaticamente nell'ufficiale. |
| `nextway-linkedin-schedule-worker` | Solo TEST | Worker che gestisce pubblicazioni LinkedIn programmate. Deve restare disattivato; nessun dispatcher o pubblicazione durante l'integrazione. |
| `nextway-gmail-send-oauth-start`, `nextway-gmail-send-oauth-callback` | Solo ufficiale | OAuth per autorizzazione Gmail send. Preservare; nessun invio viene attivato o portato in TEST senza approvazione separata. |
| `nextway-knowledge-source-import` | Solo ufficiale | Importazione di fonti nella knowledge base, con estrazione PDF. Preservare e confrontare con l'attuale flusso di knowledge upload/ingest prima di eventuali modifiche. |
| `hyper-api` | Solo ufficiale | Funzione template di esempio Supabase (risposta “Hello … admin”), non risulta parte delle funzioni NEXTWAY. Non includere nel pacchetto NEXTWAY. |

**Esito:** inventario e confronto dei contenuti recuperabili completati. Il confronto delle sorgenti è stato completato per tutti i 15 slug condivisi; resta da completare la valutazione funzionale e di dipendenze per le 10 sorgenti differenti. Nessuna funzione distribuita o modificata nell'ufficiale. Non distribuire in blocco le funzioni TEST e preservare le funzioni ufficiali esclusive.

## 3. Sequenza obbligatoria prima dell'ambiente ufficiale

1. **Congelare il riferimento TEST:** registrare SHA del branch e non integrare ulteriori modifiche durante il trasferimento.
2. **Preparare un branch d'integrazione separato da `main`:** portare il pacchetto TEST in tale branch e risolvere eventuali conflitti. Nessuna modifica diretta a `main`.
3. **Rivedere la catena completa #162–#171:** mantenere l'ordine delle dipendenze; verificare che non entrino commit estranei al pacchetto NEXTWAY.
4. **Confrontare le migrazioni:** usare l'inventario della sezione 2A. Riconciliare nomi, versioni, contenuto e dipendenze; classificare le riparazioni TEST-only. Applicare soltanto migrazioni realmente mancanti, dopo revisione SQL e backup. Non dedurre che tutte le migrazioni TEST siano da applicare.
5. **Verificare configurazione Supabase ufficiale:** URL e publishable key pubbliche corrette; RLS attiva; policy e grants; Edge Functions secondo l'inventario della sezione 2A; secrets server-side; bucket/storage; cron/dispatcher. Non sovrascrivere funzioni ufficiali già presenti senza confronto sorgente-per-sorgente. Non copiare il database TEST né i record di test.
6. **Riconfigurare OAuth per l'ambiente ufficiale:** callback URL, redirect allowlist, client ID/secret e permessi Gmail/LinkedIn/Meta. I token TEST non si trasferiscono e non vanno riutilizzati.
7. **Mappare gli account:** autenticare separatamente `servello.dm@gmail.com`; non copiare UUID o sessioni dell'account TEST. Ricreare/associare i dati del profilo e Personal Branding al proprietario ufficiale con una procedura esplicita e controllata.
8. **Trasferire solo configurazioni approvate:** profilo professionale, Personal Branding, campagne e bozze pertinenti. Escludere record tecnici, Lead di test, notifiche, token, sessioni e dati personali non autorizzati. Non importare Lead reali senza approvazione specifica.
9. **Mantenere disattivati i dispatcher:** nessun invio Gmail, messaggio, pubblicazione LinkedIn/Meta o automazione esterna durante il passaggio.
10. **Test finale in ambiente ufficiale non pubblicato:** login dell'account ufficiale, lettura profilo, isolamento account, navigazione, RLS e funzioni in sola lettura. Fermarsi prima di attivare provider o pubblicare.

## 4. Funzioni deliberatamente non attivate

- Gmail resta in sola lettura. Il trasporto di invio Gmail è esplicitamente non implementato/disabilitato.
- I messaggi multicanale vengono preparati/registrati, non trasmessi.
- Il dispatcher di pubblicazione LinkedIn programmata resta disattivato in TEST.
- Facebook personale è manuale; Meta non deve pubblicare senza autorizzazione.
- Nessuna funzione AI deve essere attivata se comporta costi/crediti non approvati.

Questi elementi non sono da considerare difetti da aggirare durante l'integrazione: sono barriere intenzionali. L'eventuale attivazione futura richiede una decisione separata e specifica.

## 5. Criteri di completamento dell'integrazione

- [ ] Branch d'integrazione separato da `main`, con diff revisionato.
- [ ] Inventario migrazioni TEST/ufficiale confrontato e piano SQL approvato.
- [ ] Secrets e OAuth ufficiali configurati senza riuso di token TEST.
- [ ] Account ufficiale autenticato e distinto dall'account TEST.
- [ ] Dati profilo/Personal Branding trasferiti con mappatura owner verificata.
- [ ] RLS e isolamento account confermati.
- [ ] Dispatcher, invii e pubblicazioni ancora disattivati.
- [ ] Nessun merge in `main` e nessun deploy pubblico senza autorizzazione esplicita.

## 6. Vincoli

Questo documento è una checklist, non un'autorizzazione. Qualsiasi operazione su Supabase ufficiale, account ufficiale, dati reali, OAuth, provider esterni, `main` o produzione deve essere eseguita soltanto nella fase autorizzata. Fino ad allora, il lavoro resta confinato a TEST.


## Allineamento Edge Functions TEST — 23 dicembre 2026

Interventi completati esclusivamente sul progetto Supabase TEST `kwpnigyjwjmiijaaatzr`:

- `nextway-ai-setter`: versione attiva 16. Il bundle distribuito coincide byte per byte con `supabase/functions/nextway-ai-setter/index.ts` del ramo TEST. JWT obbligatorio. L'aggiornamento non ha invocato il provider AI né generato bozze.
- `nextway-workspace-admin`: versione attiva 18. Bundle distribuito identico al ramo TEST. Conservato il controllo su profilo `platform_admin` attivo e aggiunto il fallback compatibile tra `SUPABASE_SECRET_KEYS` e `NEXTWAY_SERVICE_ROLE_KEY`. Conservata anche l'origine preview già presente nella versione TEST precedente.
- `nextway-linkedin-schedule`: versione attiva 9. Allineato al sorgente TEST con chiave idempotente deterministica per proprietario/data/contenuto; inserimento singolo e risposta HTTP 409 in caso di duplicato. JWT obbligatorio. L'endpoint registra la programmazione solo dopo le due conferme esplicite; worker/dispatcher restano disabilitati e non è stata programmata né pubblicata alcuna comunicazione.
- `nextway-gmail-contacts`: versione attiva 20. Bundle distribuito identico al ramo TEST. Le letture e le operazioni sui recapiti sono vincolate al workspace TEST `d110b4c4-8bb9-4283-8539-3167b60ac925`, a `is_test = true`, al proprietario autenticato e a Lead non archiviati. JWT obbligatorio. Nessun messaggio Gmail viene inviato.

Verifica conclusiva: i tre bundle attivi sono identici ai rispettivi file sorgente del ramo TEST; tutti mantengono `verify_jwt = true`.

### Divergenze mantenute intenzionalmente in sospeso

- `nextway-linkedin-schedule`: la divergenza tra `upsert` e `insert` è stata risolta distribuendo in TEST il sorgente aggiornato con chiave deterministica e gestione esplicita del conflitto. Worker e dispatcher restano disabilitati.
- `nextway-search`: il sorgente Git non coincide con i bundle distribuiti. Non distribuire senza prima ricostruire la differenza funzionale e i limiti di ricerca del workspace TEST.
- `nextway-conversion-provisioning`, `nextway-gmail-read`, `nextway-gmail-oauth-callback`, `nextway-knowledge-ingest`, `nextway-knowledge-upload`: mantenere la distinzione tra secret/configurazione TEST e ufficiale; nessuna sostituzione automatica.
- Nessuna Edge Function è stata distribuita nel progetto ufficiale. Nessuna migrazione o dato personale è stato trasferito.


### Ulteriore allineamento Edge Functions TEST — 23 dicembre 2026

- `nextway-search`: versione attiva 18. Distribuiti anche i due moduli relativi alla provenienza dei campi e alla qualità dei dati. I tre file attivi coincidono con i sorgenti del ramo TEST. JWT obbligatorio. Nessuna ricerca è stata lanciata e nessun prospect è stato acquisito.
- `nextway-knowledge-ingest`: versione attiva 18. Sorgente TEST distribuito con fallback `SUPABASE_SECRET_KEYS` / `NEXTWAY_SERVICE_ROLE_KEY`. JWT obbligatorio. Mantenuti controlli di autorizzazione, workspace, lingua, hash e stato di approvazione.
- `nextway-knowledge-upload`: versione attiva 17. Sorgente TEST distribuito con fallback delle chiavi e passaggio dei metadati estesi previsti dal flusso di ingestione (tipologia materiale, ambito evidenza, DOI, autori, data, prodotto/ingrediente, pubblico e mercato). JWT obbligatorio. Non è stato caricato alcun documento; il bucket non è stato modificato.
- `nextway-conversion-provisioning`: versione attiva 21 già protetta da autenticazione Bearer e verifica server-side del profilo `platform_admin` attivo; JWT gateway resta disattivato come richiesto dal flusso self-authenticating. Il sorgente Git è stato riallineato al bundle TEST esistente, inclusi fallback delle chiavi, origine preview e gestione sicura dell'invito. Nessuna richiesta di conversione è stata attivata e nessun invito è stato inviato.
- `nextway-gmail-read` versione 22 e `nextway-gmail-oauth-callback` versione 8: già identiche ai rispettivi sorgenti Git TEST; nessun redeploy necessario. Il callback conserva l'autenticazione gestita internamente e non è stata avviata alcuna procedura OAuth.

Le funzioni di ricerca, ingestione e upload sono ora allineate al ramo TEST. Il provisioning è allineato al bundle attivo e al repository. Non sono state eseguite operazioni di ricerca, upload, invito, OAuth, lettura Gmail o invio Gmail durante l'allineamento.


### Chiusura allineamento sorgenti condivisi e funzioni TEST-only — 23 dicembre 2026

- `nextway-gmail-oauth-start` v21, `nextway-linkedin-oauth-status` v11, `nextway-linkedin-oauth-callback` v31, `nextway-linkedin-publish` v9 e `nextway-linkedin-oauth-start` v26: bundle attivi TEST identici ai sorgenti del ramo; nessun redeploy necessario.
- `nextway-gmail-contacts` v20, `nextway-ai-setter` v16, `nextway-workspace-admin` v18 e `nextway-linkedin-schedule` v9: già riallineate e verificate nelle sezioni precedenti.
- `nextway-search` v18: index e moduli ausiliari coincidono con il ramo TEST.
- `nextway-feed-preview` v4: index e modulo `syndication-feed.mjs` coincidono con i sorgenti del ramo TEST.
- `nextway-meta-oauth-start` v5: il bundle attivo TEST usa Facebook Login for Business tramite `NEXTWAY_META_LOGIN_CONFIG_ID`; il sorgente Git precedente non lo rappresentava. Il sorgente Git è stato aggiornato al bundle attivo, senza redeploy, preservando la configurazione Meta già verificata in TEST.
- `nextway-meta-oauth-status` v4 e `nextway-meta-oauth-callback` v4: bundle attivi identici ai sorgenti del ramo TEST.
- `nextway-linkedin-schedule-worker` v8: sorgente identico al ramo TEST. L'endpoint worker risulta distribuito/ACTIVE ma la funzione RPC di claim restituisce il blocco `dispatch_disabled_or_no_due_posts` quando il dispatcher è disabilitato o non vi sono contenuti in scadenza. Non è stato invocato, né è stata pubblicata alcuna comunicazione.

### Elementi ancora da completare prima dell'integrazione ufficiale

- I sorgenti repository di `nextway-instagram-unified-oauth-start` v4, `nextway-instagram-unified-oauth-status` v4, `nextway-instagram-unified-oauth-callback` v5 e `nextway-partner-registration` v23 sono stati recuperati dai bundle TEST attivi e aggiunti al ramo TEST, senza redeploy. Per l'eventuale porting ufficiale restano da adattare e verificare origini, app Meta, redirect e segreti. `nextway-partner-registration` conserva un'origine preview predefinita e richiede una revisione esplicita dell'allowlist prima di qualsiasi distribuzione ufficiale.
- La funzione `nextway-linkedin-schedule-worker` è presente in TEST ma non va abilitata nel flusso ufficiale finché non sarà autorizzata esplicitamente la pubblicazione programmata.
- Nessun OAuth Meta/Instagram è stato avviato durante questa attività; nessun dato, token, Lead o contenuto è stato trasferito.


### Pacchetto SQL consolidato per lo schema ufficiale — preparato, NON eseguito

Creato `docs/sql/NEXTWAY-OFFICIAL-SCHEMA-ALIGNMENT.sql` (commit `257b6ddbc8f`) come pacchetto unico e transazionale per:
- rendere nullable `nextway_lead_public_evidence.lead_id` e aggiungere l'indice della coda evidenze non assegnate;
- creare le tre tabelle Meta OAuth con RLS e accesso solo server-side;
- aggiungere i campi professionali a Personal Branding e Profilo centrale;
- creare lo stream notifiche con policy owner-only, funzioni SECURITY DEFINER e trigger per evidenze, messaggi Setter, richieste conversione, attività CRM e promemoria editoriali;
- mantenere un solo trigger per le evidenze in revisione ed evitare notifiche duplicate.

Il file è in `docs/sql`, non in `supabase/migrations`, per evitare che la CLI tenti di riprodurre in blocco le migrazioni specifiche TEST sull'ambiente ufficiale. Contiene intestazione esplicita di non esecuzione e transazione `BEGIN/COMMIT`. **Non è stato eseguito su TEST né su produzione**; va sottoposto a revisione tecnica e usato solo dopo autorizzazione esplicita per l'ambiente ufficiale. Non contiene trasferimenti di dati personali o backfill.


### Funzioni presenti solo nell'ambiente ufficiale — preservazione obbligatoria

Inventario live dell'ambiente ufficiale `obqwbtlltxjfeirstsya`:
- `nextway-gmail-send-oauth-start` v9, `verify_jwt=true`.
- `nextway-gmail-send-oauth-callback` v9, `verify_jwt=false`.
- `nextway-knowledge-source-import` v15, `verify_jwt=true`.
- `hyper-api` v17, `verify_jwt=true`.

Queste quattro funzioni sono ufficial-only e devono essere preservate durante qualsiasi futura integrazione. In particolare, le due funzioni Gmail Send non vanno sovrascritte con le versioni TEST di Gmail Read/OAuth: appartengono a un flusso distinto. Il loro stato attivo non autorizza l'invio di messaggi; nessun invio o OAuth è stato eseguito in questa attività. Le versioni e i flag gateway sono stati inventariati in sola lettura; nessun deploy o modifica è stato eseguito nell'ambiente ufficiale.

### Matrice porting TEST → ufficiale

- **Meta/Instagram OAuth** (`nextway-meta-oauth-start/status/callback`, `nextway-instagram-unified-oauth-start/status/callback`): richiede app Meta ufficiale, Login for Business config, redirect URI ufficiale, allowlist origini e segreti distinti; mantenere discovery-only finché non viene autorizzata la pubblicazione.
- **Partner Registration**: prima del porting sostituire/validare l'origine preview predefinita con l'origin allowlist ufficiale e verificare separatamente il flusso inviti. Nessun invito è stato creato o spedito.
- **Feed Preview**: funzione opzionale; portare solo se il modulo di ricerca ufficiale la richiede e dopo verifica delle dipendenze condivise.
- **LinkedIn Schedule Worker**: non attivare nell'ambiente ufficiale. L'eventuale porting richiede autorizzazione esplicita alla pubblicazione programmata, configurazione chiavi di firma/cifratura e test in modalità non pubblicante.
- **Gmail Send ufficiale**: preservare le funzioni ufficial-only; nessun cambiamento a permessi o flusso di invio.

Non sono stati letti o esportati valori di segreti. Non sono stati eseguiti deploy, OAuth, inviti, importazioni, invii Gmail o pubblicazioni.


### Variabili di configurazione richieste per il porting OAuth e dei flussi controllati

Nomi ricavati dai sorgenti TEST; sono riportati solo i nomi delle variabili, mai i relativi valori:

- **Meta OAuth Start/Status**: `NEXTWAY_ALLOWED_ORIGINS`, `NEXTWAY_META_APP_ID`, `NEXTWAY_META_LOGIN_CONFIG_ID`, `NEXTWAY_META_REDIRECT_URI`, `NEXTWAY_META_API_VERSION`, URL e chiavi Supabase lato server.
- **Meta OAuth Callback**: `NEXTWAY_META_APP_ID`, `NEXTWAY_META_APP_SECRET`, `NEXTWAY_META_REDIRECT_URI`, `NEXTWAY_META_RETURN_URL`, `NEXTWAY_META_TOKEN_ENCRYPTION_KEY`, URL e chiave server Supabase.
- **Instagram Unified OAuth Start/Status**: `NEXTWAY_ALLOWED_ORIGINS`, `NEXTWAY_INSTAGRAM_UNIFIED_APP_ID`, `NEXTWAY_INSTAGRAM_UNIFIED_CONFIG_ID`, `NEXTWAY_INSTAGRAM_UNIFIED_REDIRECT_URI`, `NEXTWAY_INSTAGRAM_UNIFIED_API_VERSION`, URL e chiavi Supabase lato server.
- **Instagram Unified OAuth Callback**: `NEXTWAY_INSTAGRAM_UNIFIED_APP_ID`, `NEXTWAY_INSTAGRAM_UNIFIED_APP_SECRET`, `NEXTWAY_INSTAGRAM_UNIFIED_CONFIG_ID`, `NEXTWAY_INSTAGRAM_UNIFIED_REDIRECT_URI`, `NEXTWAY_INSTAGRAM_UNIFIED_RETURN_URL`, `NEXTWAY_INSTAGRAM_UNIFIED_TOKEN_ENCRYPTION_KEY`, URL e chiave server Supabase.
- **Partner Registration**: `NEXTWAY_ALLOWED_ORIGINS`, `NEXTWAY_PARTNER_INVITE_REDIRECT_URL`, URL e chiavi Supabase lato server. Il sorgente TEST contiene un origin preview predefinito da rimuovere/adattare prima del porting.
- **LinkedIn Schedule Worker**: `NEXTWAY_LINKEDIN_TOKEN_ENCRYPTION_KEY`, chiave di firma del dispatcher letta dal flusso di claim e chiave server Supabase. Non configurare/abilitare il worker ufficiale in questa fase.

Prima del porting occorre creare valori distinti per l'ambiente ufficiale, aggiornare le callback URI nella console Meta/LinkedIn e limitare `NEXTWAY_ALLOWED_ORIGINS` ai soli domini ufficiali. Le chiavi di cifratura e i segreti OAuth non vanno copiati da TEST. Il presente inventario non legge né modifica i valori dei segreti.


### Sequenza controllata per la futura integrazione ufficiale — non avviata

Questa è la sequenza operativa da seguire quando verrà autorizzato il passaggio. Nessun punto qui sotto è stato eseguito sull'ambiente ufficiale.

**Fase A — congelamento e protezione**
1. Confermare il branch TEST e il commit da integrare; acquisire un backup/snapshot del database ufficiale.
2. Verificare che gli account restino distinti: TEST mimmo.servello@gmail.com, ufficiale servello.dm@gmail.com.
3. Conservare senza sovrascrittura le quattro funzioni ufficial-only e i relativi segreti.
4. Escludere dispatcher, LinkedIn worker e qualsiasi invio/pubblicazione automatica.

**Fase B — schema database**
1. Riesaminare il pacchetto docs/sql/NEXTWAY-OFFICIAL-SCHEMA-ALIGNMENT.sql rispetto allo schema live e alla versione SQL effettivamente approvata.
2. Applicarlo solo al progetto ufficiale dopo autorizzazione esplicita, in una finestra controllata e con backup disponibile.
3. Verificare soltanto struttura, policy RLS, privilegi e trigger; nessun backfill o trasferimento di righe TEST.
4. Non applicare in blocco le migrazioni TEST e non alterare la cronologia Supabase ufficiale con migrazioni retrodatate.

**Fase C — Edge Functions**
1. Portare prima le funzioni condivise la cui sorgente TEST è stata allineata e le cui differenze ambientali sono state risolte.
2. Per ogni funzione controllare dipendenze condivise, verify_jwt, origini autorizzate e nomi dei segreti prima del deploy.
3. Portare Meta/Instagram solo dopo aver creato e verificato l'app Meta ufficiale, le callback e le chiavi ufficiali.
4. Portare Partner Registration solo dopo aver eliminato il fallback all'origin preview e validato l'allowlist ufficiale.
5. Non portare/abilitare il LinkedIn Schedule Worker; preservare Gmail Send, Knowledge Source Import e Hyper API ufficiali.

**Fase D — configurazione e dati personali**
1. Configurare separatamente i segreti OAuth, le chiavi di cifratura e gli URL ufficiali; non copiare valori da TEST.
2. Mantenere separati i profili dei due account. Trasferire eventuali impostazioni del profilo/Personal Branding solo con un'operazione esplicita, mappata sul profilo ufficiale e approvata dall'utente.
3. Non copiare Lead, conversazioni, evidenze, campagne, bozze o token durante l'allineamento dello schema.

**Fase E — test di accettazione non pubblicanti**
1. Login ufficiale e lettura owner-scoped del profilo.
2. Lettura notifiche e verifica RLS per proprietario/non proprietario.
3. Verifica di una singola navigazione per ogni deep link operativo, senza creare Lead o inviare messaggi.
4. Verifica connessioni OAuth solo se autorizzata; altrimenti mantenere gli stati scollegati.
5. Confermare che Gmail Send, social publish e dispatcher restino non attivati.

**Condizione di arresto:** se una funzione richiede un segreto non configurato, un permesso aggiuntivo, una spesa AI, una migrazione distruttiva o una pubblicazione/invio, interrompere quella fase e richiedere autorizzazione. La preparazione tecnica non costituisce consenso all'esecuzione.


### Verifica dipendenze live e isolamento degli account — 23 dicembre 2026

Verifica read-only eseguita direttamente sui cataloghi dei due progetti Supabase. Non sono state lette credenziali, token o contenuti dei Lead.

**Dipendenze delle funzioni TEST-only**

| Funzione | Tabelle / RPC rilevate nel sorgente | Esito rispetto allo schema ufficiale live |
|---|---|---|
| Meta OAuth Start/Status/Callback | `profiles`, `nextway_meta_oauth_states`, `nextway_meta_connections`, `nextway_meta_assets` | Le tre tabelle Meta non esistono ancora nell'ufficiale. Il pacchetto SQL preparato copre queste tabelle; serve applicazione autorizzata prima del deploy. |
| Instagram Unified OAuth Start/Status/Callback | `profiles`, `nextway_instagram_unified_oauth_states`, `nextway_instagram_unified_connections`, `nextway_instagram_unified_assets` | Le tre tabelle Instagram non esistono nell'ufficiale e non sono incluse nel pacchetto SQL attuale. Porting BLOCCATO finché non viene preparata e revisionata la relativa estensione schema. |
| Partner Registration | `profiles`, `nextway_workspaces`, `nextway_workspace_company_requirements`, `nextway_partner_registration_links`, `nextway_partner_registration_requests`, `nextway_workspace_memberships`, `partner_details`; RPC `nextway_release_partner_registration_activation` | Nell'ufficiale risultano assenti `nextway_workspace_company_requirements`, `nextway_partner_registration_links` e `nextway_partner_registration_requests`. La presenza e la firma della RPC devono essere verificate prima di ogni porting. Porting BLOCCATO. |
| Feed Preview | `profiles`; RPC `nextway_has_workspace_access` | Dipendenza tabellare minima presente; verificare la RPC e il workspace effettivo prima di un eventuale deploy. Funzione opzionale, non necessaria al passaggio iniziale. |
| LinkedIn Schedule Worker | `nextway_linkedin_connections`; RPC `nextway_linkedin_claim_due_posts`, `nextway_linkedin_finish_scheduled_post` | Tabelle principali presenti; non portare né attivare il worker ufficiale. La pubblicazione programmata resta esclusa. |

**Riscontro schema ufficiale live**

Sono presenti nell'ufficiale: `profiles`, `nextway_leads`, `nextway_personal_profile`, `nextway_personal_branding_posts`, `nextway_workspace_memberships`, `nextway_workspaces`, `nextway_linkedin_connections`, `nextway_linkedin_scheduled_posts`, `nextway_setter_conversations` e `nextway_lead_activities`.

Sono assenti nell'ufficiale: le tre tabelle Meta, le tre tabelle Instagram Unified, le tre tabelle Partner Registration indicate nella matrice e `nextway_notifications`. Quest'ultima è già prevista dal pacchetto SQL consolidato. L'assenza di tabelle non va risolta distribuendo direttamente le funzioni: prima occorre una migrazione completa, revisionata e autorizzata.

**Isolamento account: riscontro dei profili live**

La verifica ha confermato che gli identificativi UUID dei profili non sono trasferibili tra progetti e che la stessa email può avere UUID diversi:
- Nel progetto TEST, `mimmo.servello@gmail.com` è associato al profilo `affe0493-41c8-469a-bca0-d359a6d1b51a`; il profilo TEST ha 3 Lead, 1 record Profilo personale e 1 bozza Personal Branding.
- Nel progetto TEST esiste anche un profilo `servello.dm@gmail.com` con UUID `de51c8ca-feeb-4662-947b-f4e244ccb960`; questo non è l'identificativo da riutilizzare nell'altro progetto.
- Nel progetto ufficiale, `servello.dm@gmail.com` è associato al profilo live `0c15585e-aa21-4ec3-917d-25f4ac0a5ae6`; sono presenti 2 Lead e 1 record Profilo personale.

Questi conteggi sono solo inventario, non autorizzano né implicano trasferimenti. I due database restano separati. In qualsiasi futura importazione consentita, il proprietario di destinazione deve essere risolto nel progetto ufficiale tramite la sessione/account ufficiale e il relativo `auth.uid()`, mai copiando `owner_profile_id` dal TEST. Le righe di TEST non vanno sovrascritte o unite ai dati ufficiali; in particolare i 2 Lead ufficiali già presenti devono essere preservati.

**Regole tecniche obbligatorie per le funzioni condivise**

1. Ogni Edge Function deve usare esclusivamente `SUPABASE_URL` e chiavi del proprio progetto; nessuna URL o chiave TEST può essere riutilizzata nel deploy ufficiale.
2. Le operazioni con privilegi elevati devono risolvere l'utente dal Bearer token validato e vincolare ogni lettura/scrittura a `owner_profile_id = auth.user.id` o al controllo di ruolo previsto dalla funzione. Non accettare un owner id fornito dal client come prova di autorizzazione.
3. I segreti OAuth, le chiavi AES-GCM di cifratura token, le allowlist CORS e i redirect URI devono essere distinti per progetto. Non copiare token o ciphertext da TEST a ufficiale.
4. Le funzioni ufficial-only Gmail Send e Knowledge Source Import devono essere preservate; le funzioni TEST non possono sostituirle per somiglianza di nome o area.
5. Il deploy delle funzioni è subordinato alla presenza di tutte le tabelle/RPC dipendenti, alla verifica di `verify_jwt`, alle origini autorizzate e alla compatibilità delle chiavi server.

**Decisione di porting aggiornata**

- Meta OAuth: preparazione schema necessaria; deploy non autorizzato.
- Instagram Unified OAuth: BLOCCATO, schema assente e pacchetto SQL da estendere.
- Partner Registration: BLOCCATO, dipendenze DB assenti e allowlist preview da rimuovere.
- Feed Preview: opzionale, non incluso nel primo rilascio.
- LinkedIn Schedule Worker: escluso e non attivare.
- Funzioni Gmail Send ufficiali: preservare senza modifiche.
- Dati personali, Lead, conversazioni, evidenze, campagne, bozze, token: nessun trasferimento in questa fase.


### Estensione schema ufficiale per Instagram Unified e Partner Registration — preparata, NON eseguita

Creato il file aggiuntivo `docs/sql/NEXTWAY-OFFICIAL-SOCIAL-PARTNER-SCHEMA.sql`, basato su cataloghi, colonne, vincoli, policy RLS e definizioni RPC lette nel progetto TEST il 23 dicembre 2026.

Contiene:
- le tre tabelle Instagram Unified OAuth (state hash, connessione con token cifrato, asset professionali), con RLS attiva e accesso esclusivamente `service_role`;
- `nextway_workspace_company_requirements`, con policy per soli `platform_admin` attivi;
- `nextway_partner_registration_links`, che conserva solo l'hash del token d'invito e consente operazioni Data API ai soli amministratori attivi;
- `nextway_partner_registration_requests`, con email normalizzata, stati controllati e lettura/aggiornamento limitati agli amministratori attivi;
- RPC `nextway_release_partner_registration_activation(uuid,uuid)`, con controllo del ruolo JWT `service_role` e privilegio EXECUTE esclusivo al servizio.

La tabella ufficiale `partner_details` esiste già e contiene le colonne base necessarie al collegamento partner; non viene ricreata né modificata da questo pacchetto. Anche `profiles`, `nextway_workspaces` e `nextway_workspace_memberships` sono già presenti nell'ufficiale.

**Non eseguito in TEST o nell'ambiente ufficiale.** È un pacchetto DDL preparato per revisione; non crea link, richieste, token o account. Deve essere valutato insieme a `NEXTWAY-OFFICIAL-SCHEMA-ALIGNMENT.sql`, in particolare per la coerenza di privilegi, policy e dipendenze condivise, prima di qualsiasi esecuzione autorizzata.

La matrice di porting resta:
- Instagram Unified: schema ora preparato, ma deploy funzione ancora subordinato a revisione e configurazione Meta ufficiale.
- Partner Registration: schema ora preparato; deploy ancora bloccato finché non viene rimossa l'origine preview predefinita e verificata l'allowlist ufficiale.
- Nessun OAuth, invito o provisioning è stato eseguito.


### Compatibilità delle tabelle evento del pacchetto base — verifica live ufficiale

Verificata in sola lettura la presenza nell'ufficiale delle tabelle richieste dai trigger del pacchetto base:
`nextway_lead_public_evidence`, `nextway_setter_messages`, `nextway_lead_conversion_requests`, `nextway_lead_activities` e `nextway_personal_branding_posts`.

Verificata anche la presenza delle colonne usate dai trigger:
- evidenze: `id`, `workspace_id`, `lead_id`, `created_by`, `captured_at`, `review_status`;
- Setter: `id`, `owner_profile_id`, `direction`;
- conversioni: `id`, `owner_profile_id`, `status`;
- attività CRM: `id`, `owner_profile_id`, `activity_type`, `next_action_at`, `next_action_status`;
- Personal Branding: `id`, `owner_profile_id`, `status`, `scheduled_at`.

Nota: nell'ufficiale `nextway_lead_public_evidence.lead_id` è ancora NOT NULL; il pacchetto base prevede di renderlo nullable per consentire la coda di revisione prima dell'associazione manuale. Questa modifica resta non eseguita e richiede backup e approvazione esplicita.

Questa verifica riduce il rischio di trigger che puntano a tabelle/colonne inesistenti, ma non equivale a un'esecuzione di prova del DDL e non autorizza il rilascio.


### Matrice finale Edge Functions condivise — 23 dicembre 2026

Creato il documento operativo `docs/NEXTWAY-OFFICIAL-EDGE-FUNCTION-RELEASE-MATRIX.md`. Contiene per ciascuna funzione condivisa: variabili ambientali (nomi, mai valori), tabelle/RPC, prerequisiti, differenze TEST/ufficiale e decisione di porting.

La revisione ha identificato blocchi specifici che impediscono il deploy diretto dei sorgenti TEST:
- callback Gmail con return URL hardcoded su un deploy preview Netlify;
- Gmail Contacts limitata al workspace TEST e a `is_test=true`;
- allowlist CORS con host preview/local hardcoded in AI Setter, Conversion Provisioning, Workspace Admin, Knowledge Ingest, Knowledge Upload e Search;
- origin Netlify statico usato come fallback da altre funzioni, da confermare e non assumere come web app ufficiale.

Il documento definisce la configurazione ufficiale richiesta, i segreti indipendenti per progetto, la sequenza di porting e i gate che restano necessari. Nessun valore secret è stato letto.

**Decisione:** nessun deploy ufficiale finché non sono confermati l'origin canonica della web app ufficiale, i redirect Google/LinkedIn, la presenza dei secrets ufficiali e il workspace ufficiale per Gmail Contacts. Le funzioni ufficial-only Gmail Send e Knowledge Source Import sono da preservare; LinkedIn worker e invocazioni AI restano esclusi.

Link: `docs/NEXTWAY-OFFICIAL-EDGE-FUNCTION-RELEASE-MATRIX.md`.


### Origin web ufficiale confermata dall'utente — 23 dicembre 2026

L'utente ha confermato come URL di accesso all'app NEXTWAY AI ufficiale:

- URL applicazione: `https://misura-test-benessere.netlify.app/nextway-ai.html`
- Origin web canonica: `https://misura-test-benessere.netlify.app` (solo schema + host + porta; il path `/nextway-ai.html` identifica la pagina di accesso).
- Supabase ufficiale: `https://obqwbtlltxjfeirstsya.supabase.co` — backend/database, non URL del browser.
- Account ufficiale: `servello.dm@gmail.com`.

Questa conferma chiude il gate relativo all'origin web. Non implica che callback OAuth Google/LinkedIn, secrets, workspace Gmail Contacts o schema siano già configurati/verificati. Le allowlist e le return URL dovranno usare l'origin sopra, con il path applicativo solo dove richiesto dal contratto di callback. Il dominio TEST e i preview `pages.dev` restano separati.

**Stato:** origin ufficiale confermata; nessuna modifica runtime, secret, OAuth, migrazione, deploy o trasferimento dati è stata eseguita. Le approvazioni operative per il rilascio ufficiale restano necessarie.


### Workspace ufficiale di destinazione per Gmail Contacts — confermato in sola lettura

Interrogazione read-only del progetto Supabase ufficiale `obqwbtlltxjfeirstsya`, usando l'UUID del profilo ufficiale già verificato, ha restituito una membership attiva:

- Workspace: `Zinzino Italia`
- Workspace key: `zinzino-italia`
- Workspace ID: `b4b79015-ea09-46f5-9d37-501bd3895cad`
- Ruolo: `workspace_owner`
- Membership: `active`
- Workspace: `active`

Questo identifica il workspace ufficiale esistente per il successivo adattamento di Gmail Contacts. Non va riutilizzato l'ID del workspace TEST. Il sorgente TEST di Gmail Contacts non è portabile invariato: la variante ufficiale dovrà usare il workspace sopra e mantenere il filtro owner/account e lo stato non archiviato, senza limitarsi a cambiare l'ID hardcoded.

**Stato:** workspace ufficiale identificato e verificato in sola lettura. Nessuna riga, membership o Lead è stata modificata.

### Callback OAuth ufficiali attese — da confermare nei provider

Sulla base degli slug delle Edge Functions già presenti nell'ufficiale e del relativo project URL, gli endpoint callback da registrare/verificare sono:

- Google/Gmail: `https://obqwbtlltxjfeirstsya.supabase.co/functions/v1/nextway-gmail-oauth-callback`
- LinkedIn: `https://obqwbtlltxjfeirstsya.supabase.co/functions/v1/nextway-linkedin-oauth-callback`
- Return URL applicativa: `https://misura-test-benessere.netlify.app/nextway-ai.html`

Questi sono gli URI attesi lato applicazione, non una prova che siano già registrati nella console Google Cloud o LinkedIn Developer. La registrazione/controllo presso i provider resta un gate esterno; non sono stati avviati flussi OAuth.


## Runbook operativo di rilascio

La sequenza esecutiva controllata, i gate di autorizzazione, le verifiche finali e le procedure di rollback sono raccolti nel documento dedicato:

- `docs/NEXTWAY-OFFICIAL-RELEASE-RUNBOOK.md`
- [Apri il Runbook di rilascio ufficiale](NEXTWAY-OFFICIAL-RELEASE-RUNBOOK.md)

Il runbook è documentazione preparatoria: non autorizza deploy, migrazioni ufficiali, configurazioni OAuth o trasferimenti dati.


## Triage conclusivo RPC supporto e chiusura controlli TEST — 23 dicembre 2026

La classificazione delle RPC di supporto è registrata nel runbook e nella matrice Edge Functions. Esito sintetico:
- rate limit: profilo attivo richiesto prima di consumare quote; migration TEST `20261223140000_require_active_profiles_for_api_rate_limit` applicata e riletta;
- registrazione consumi AI: resta consentita per finalizzare soltanto il tentativo già prenotato e appartenente all'utente autenticato, così da contabilizzare l'uso già autorizzato; non avvia AI e non prenota budget;
- helper workspace: controllano profilo attivo, membership/workspace attivi e ruolo; helper di gestione delega all'helper di accesso con ruoli più restrittivi;
- wrapper commerciale v3: nessun EXECUTE diretto per authenticated/anon, delega alla v2 con guard profilo attivo.

La verifica finale in TEST ha confermato grants authenticated/anon e search_path della funzione rate-limit, presenza della nuova migrazione nel registro, nessuna invocazione RPC e nessuna modifica a record, budget, token o provider. I 27 warning Security Advisor per funzioni SECURITY DEFINER accessibili ad authenticated non sono stati dichiarati risolti: richiedono triage puntuale ulteriore, senza revoche in blocco.

Il pacchetto di integrazione resta **PREPARATO IN TEST — NON RILASCIATO**. Nessuna migrazione, funzione, configurazione, dato o account dell'ambiente ufficiale è stato modificato. Merge in main, deploy, OAuth, pubblicazione e trasferimento dati restano bloccati fino ad autorizzazione specifica.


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


### Preparazione hardening ufficiale Meta, Instagram e Partner — 23 dicembre 2026

Nel branch di integrazione TEST sono stati aggiornati i sorgenti (non distribuiti) per supportare una modalità di produzione esplicita:
- Il comportamento è fail-closed: se `NEXTWAY_ENVIRONMENT` è assente o diverso da `test`/`development`, si applicano le regole production. Nel progetto TEST che distribuisce questi sorgenti va impostato esplicitamente `NEXTWAY_ENVIRONMENT=test`.
- In production `NEXTWAY_CANONICAL_APP_ORIGIN` deve essere presente in `NEXTWAY_ALLOWED_ORIGINS` con corrispondenza esatta; nessun wildcard Pages preview è accettato.
- I callback OAuth Meta e Instagram vincolano la return URL all'origin canonica e alla allowlist.
- Partner Registration usa origin esatta in produzione e non accetta fallback preview.
- La registrazione pubblica Partner ha un limite atomico di 5 richieste ogni 15 minuti per link. Il contatore è server-only e la RPC rate-limit è riservata a `service_role`.

Il pacchetto SQL Social/Partner contiene 7 tabelle e la RPC di consumo rate-limit riservata al servizio. Il pacchetto completo non è stato eseguito in blocco: in TEST la sola dipendenza rate-limit è stata applicata con la migrazione dedicata `20261223125012_nextway_partner_registration_rate_limit`; in official non è stata eseguita alcuna modifica.

Le variabili ufficiali richieste (origin canonica, App ID/Secret/config/redirect/return Meta e Instagram, chiavi AES-GCM indipendenti, redirect inviti Partner e credenziali Supabase ufficiali) sono documentate nella matrice Edge Functions. Non sono stati copiati valori o segreti TEST. La workflow statica include test dedicato e type-check delle funzioni interessate.

**Stato:** sorgenti e pacchetto preparati nel branch TEST; deploy TEST invariato; nessuna modifica al progetto official, nessun OAuth, invito email, creazione account, pubblicazione o trasferimento dati.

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


### Riconciliazione live aggiornata — 23 dicembre 2026, 13:10 CET

L'ultimo inventario read-only rileva:
- Tabelle public: TEST 56, official 45.
- Undici tabelle necessarie al porting preparato: dieci assenti in official rispetto a TEST e `nextway_partner_registration_rate_limits`, ora presente in TEST dopo la migrazione `20261223125012_nextway_partner_registration_rate_limit` ma ancora assente in official: `nextway_notifications`; `nextway_meta_oauth_states`, `nextway_meta_connections`, `nextway_meta_assets`; `nextway_instagram_unified_oauth_states`, `nextway_instagram_unified_connections`, `nextway_instagram_unified_assets`; `nextway_workspace_company_requirements`, `nextway_partner_registration_links`, `nextway_partner_registration_requests`.
- Undicesima differenza: `nextway_linkedin_dispatch_settings`, presente solo in TEST e legata al dispatcher/worker LinkedIn. È esclusa dal primo rilascio, perché worker e dispatcher restano disabilitati.
- `nextway_partner_registration_rate_limits` è presente in TEST con RLS attiva e RPC `nextway_consume_partner_registration_rate_limit(text,integer,integer)` riservata a `service_role`; resta assente in official. Il pacchetto Social/Partner include la definizione necessaria per il rilascio ufficiale.
- Migration registry: TEST 108, official 45; **zero versioni numeriche condivise**. Le due cronologie sono registrate con baseline, timestamp e nomi differenti. Non è corretto trattare il delta 63 come migrazioni da applicare: la riconciliazione deve essere oggetto-per-oggetto, non replay della storia TEST.
- Edge Functions: TEST 24, official 19. Le funzioni official-only Gmail Send start/callback e Knowledge Source Import vanno preservate; `hyper-api` non appartiene a NEXTWAY. Le funzioni TEST-only Meta/Instagram/Partner, Feed Preview e LinkedIn Schedule Worker non entrano nel primo rilascio.

### Correzione pacchetto SQL Social/Partner

Durante il controllo di integrità è stato trovato un difetto nel blocco del rate limit: due regex SHA-256 erano incomplete e il file conteneva frammenti duplicati dopo il primo `COMMIT`. Il pacchetto è stato ricostruito in forma pulita e verificata staticamente: 7 CREATE TABLE, un solo BEGIN/COMMIT, controllo hash SHA-256 completo, RPC rate-limit service_role-only. Nessuna esecuzione su TEST o official.

### Gmail Contacts — separazione dei workspace

Il sorgente nel branch è stato aggiornato per richiedere `NEXTWAY_GMAIL_CONTACTS_WORKSPACE_ID` e non contiene più l'UUID del workspace TEST. In modalità TEST seleziona esclusivamente `is_test=true`; in production esclusivamente `is_test=false/null`. Entrambi i percorsi richiedono proprietario autenticato, workspace configurato e Lead non archiviati. Il workspace ufficiale Zinzino Italia è stato verificato in sola lettura; la variabile non è stata impostata e il deploy non è stato eseguito.

**Stato:** correzioni sorgente e pacchetti nel branch; CI `51329928145` **COMPLETATA — SUCCESS**, inclusi test di integrità di entrambi i pacchetti SQL, isolamento Gmail Contacts e type-check Deno. Nessuna modifica ai database, nessun secret letto o copiato, nessun OAuth/invio/pubblicazione, nessun trasferimento dati.

Run: https://github.com/servellodm-a11y/misura-test-benessere/actions/runs/51329928145


### Hardening origin funzioni core — 23 dicembre 2026

Nel branch sono state aggiornate sei funzioni che mantenevano host preview/local statici: `nextway-ai-setter`, `nextway-conversion-provisioning`, `nextway-workspace-admin`, `nextway-knowledge-ingest`, `nextway-knowledge-upload` e `nextway-search`.

La policy ora è fail-closed: in produzione si accetta esclusivamente l'origin HTTPS canonica esattamente presente nella allowlist; gli host Pages preview sono ammessi solo se `NEXTWAY_ENVIRONMENT=test` o `development`. I fallback statici e gli host preview/local hardcoded sono stati rimossi. Le richieste server-to-server senza header Origin restano ammesse. Il test statico copre le sei funzioni; la CI aggiornata è in esecuzione.

Nessuna funzione è stata distribuita. Prima del deploy TEST va configurato esplicitamente `NEXTWAY_ENVIRONMENT=test`, origin/allowlist e le variabili specifiche. Official richiede la propria configurazione production.


**CI hardening origin funzioni core:** COMPLETATA — SUCCESS, 140 step, 0 fallimenti. Run: https://github.com/servellodm-a11y/misura-test-benessere/actions/runs/51331540985
