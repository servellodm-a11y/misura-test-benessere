# NEXTWAY — ricognizione operativa e blocchi di collaudo

Data: 16 dicembre 2026  
Branch di lavoro: `fix/nextway-messaging-empty-state-20261216`  
Ambito: inventario iniziale repository, PR #153 e confronto read-only dei progetti Supabase.

## 1. Decisione operativa

La priorità è rendere verificabile il flusso commerciale essenziale prima di aggiungere altri canali. Non iniziare nuove integrazioni social. Conservare il percorso manuale di preparazione/copia del messaggio e approvazione umana; nessun invio automatico.

## 2. Stato Git e rilascio

- PR #153 `Fix NEXTWAY messaging CRM empty-state crash`: aperta, draft, non merged.
- Base della PR: `main@640df0c7cc376905c54f926a6485ce46b82fda2c`.
- La correzione UI aggiunge la scheda `cards[8]` della coda persistente alla colonna centrale dell'inbox.
- La funzione `Copia testo` è collocata nel rendering dei job e resta disponibile solo per bozze programmate/in pausa con testo; non invia messaggi.
- Commit di lavoro più recente al momento dell'aggiornamento: `448357a4aa72e7ab99f1d679b8946258860b7b37`.
- Nessun merge, deploy di produzione o modifica al database di produzione effettuati in questa ricognizione.

## 3. CI osservata

Sul commit `5161cf71859f32f283db30108aa621bf33350069` entrambi i workflow fallivano:
- `NEXTWAY static validation`: il test UI/preview falliva.
- `NEXTWAY messaging contract`: il test UI/preview falliva.

Sul commit `d848af26932eb898577a6221760f9c43fe3bfd87`:
- `NEXTWAY messaging contract`: SUCCESS.
- `NEXTWAY static validation`: falliva allo step `Test NEXTWAY public runtime config bootstrap`, perché il test generale continuava a richiedere Preview visual-only mentre la configurazione della PR era stata cambiata per collegarla al database test.

Decisione correttiva: mantenere Preview senza backend fino a quando il database test non sarà riconciliato e collaudabile. Il commit `691b49f` aveva riallineato il test al contratto visual-only, ma il file di configurazione non era stato effettivamente aggiornato e il workflow statico è quindi fallito ancora. La configurazione Preview è stata poi corretta nel commit `448357a` a `environment: 'blocked'`, con URL e chiave vuoti. I workflow per `448357a` non risultano ancora disponibili; il contratto è coerente nei file riletti, ma la CI resta DA VERIFICARE.

## 4. Stato Supabase — confronto read-only

Progetti:
- Produzione: `nextway-platform` / `obqwbtlltxjfeirstsya`, stato ACTIVE_HEALTHY.
- Test: `nextway-test` / `kwpnigyjwjmiijaaatzr`, stato ACTIVE_HEALTHY.

Il progetto test non è un clone strutturale completo della produzione:
- Il registro migrazioni test contiene una baseline sintetica, migrazioni con timestamp di bootstrap e riparazioni manuali del 16 dicembre.
- La produzione ha una cronologia differente e più recente per i moduli Gmail e registro contatti.
- Nel test sono presenti le tabelle pubbliche `nextway_gmail_connections`, `nextway_gmail_oauth_states`, `nextway_lead_email_contacts` e `nextway_contact_points`; alcune sono state create con riparazioni manuali.
- La produzione contiene inoltre lo schema privato `nextway_private` con `gmail_accounts`, `gmail_approvals`, `gmail_send_attempts`, `gmail_send_credentials` e `gmail_send_oauth_states`. Queste tabelle non risultano nel progetto test.
- Le Edge Functions elencate nel progetto test sono 6; la produzione ne elenca 14, incluse le funzioni Gmail. Non assumere che il test abbia tutte le funzioni runtime richieste.
- Le colonne delle tabelle pubbliche Gmail/contact confrontate risultano allineate nei campi esaminati; questo non certifica vincoli, indici, RLS, funzioni, trigger, grants o comportamento runtime.

Conclusione: il progetto test è un ambiente parziale, non uno staging completo. Non collegare la Preview al progetto test finché non è completata una riconciliazione delle dipendenze e dei componenti effettivamente necessari al flusso MVP.

## 5. Componenti applicativi presenti nel repository

Il repository contiene pagine e moduli separati per:
- ricerca e acquisizione prospect;
- gestione Lead, evidenze pubbliche e memoria identità;
- CRM, attività e follow-up;
- AI Setter e Knowledge Base;
- configurazione commerciale/workspace;
- Centro comunicazioni, persistenza, adapter e moduli Gmail;
- amministrazione e gestione workspace.

La presenza di codice e test statici non prova che ogni percorso sia operativo nel browser o che le Edge Functions e le migrazioni corrispondenti siano attive nel progetto corretto.

## 6. Sequenza di lavoro vincolante

1. Stabilizzare PR #153: attendere e verificare CI; mantenere Preview visual-only; non fare merge o deploy senza autorizzazione specifica.
2. Ricostruire una matrice delle dipendenze per il flusso MVP: ricerca → Lead → evidenze → revisione → CRM → bozza messaggio → copia manuale → attività/follow-up.
3. Riconciliare il database test con le sole strutture richieste da quel flusso, distinguendo migrazioni repository, migrazioni effettivamente registrate e riparazioni manuali. Nessuna applicazione automatica di migrazioni.
4. Verificare le Edge Functions necessarie e le relative versioni/configurazioni, senza esporre o modificare secrets.
5. Solo dopo i punti precedenti, abilitare la Preview sul database test e fare un collaudo browser end-to-end con Lead sintetico e nessun invio.
6. Valutare Gmail e gli altri canali solo dopo il completamento del flusso manuale; social fuori dal perimetro corrente.

## 7. Vincoli

- Nessun credito/token AI.
- Nessun servizio a pagamento senza approvazione.
- Nessun dato di produzione copiato nello staging.
- Nessuna modifica al DB produzione, nessun invio reale, nessun OAuth Gmail send.
- Nessun merge o deploy di produzione senza nuova autorizzazione specifica.
- Non dichiarare una funzione completata sulla sola base di test statici o codice presente.


## 9. Verifica approfondita database e funzioni runtime (16 dicembre)

### CI PR #153
Sul commit `78c4b5fb217734df85928647c0e7249cf5414e2c` entrambi i workflow risultano completati con esito SUCCESS:
- `NEXTWAY messaging contract`
- `NEXTWAY static validation`

La PR è ancora aperta, draft e non merged.

### Differenze strutturali rilevate (query SQL read-only)
| Indicatore | Test | Produzione |
|---|---:|---:|
| Tabelle public | 38 | 38 |
| Tabelle nextway_private | 0 | 5 |
| Funzioni public/private | 69 | 78 |
| Tabelle con RLS | 38 | 43 |
| Policy RLS | 74 | 76 |
| Edge Functions NEXTWAY/altre elencate | 6 | 14 |

Le tabelle pubbliche esaminate sono presenti in entrambi i progetti. La differenza principale è nelle funzioni, nei trigger, nello schema privato e nelle versioni delle Edge Functions.

### Blocco specifico del flusso di acquisizione
- `nextway-search` in test è versione 2 (SHA `f4356a63...`); in produzione è versione 17 (SHA `4fbf5c4a...`).
- Il file `supabase/functions/nextway-search/index.ts` nel repository contiene la chiamata a `nextway_sync_prospect_contact_points`; la versione installata in test non la contiene.
- La funzione `nextway_sync_prospect_contact_points(uuid,uuid,uuid)` non esiste nel test.
- In produzione esistono anche `nextway_link_acquired_contact_points()` e il relativo trigger `nextway_link_acquired_contact_points` sulla tabella `nextway_prospect_identity_archive`; nel test mancano entrambi.
- Conseguenza: il test non rappresenta il comportamento corrente dell'archiviazione/sincronizzazione dei recapiti. Aggiornare solo la Edge Function nel test causerebbe errori RPC; prima vanno riallineati schema, funzione e trigger.

### Ulteriori differenze di sicurezza
- Produzione dispone di `nextway_guard_inactive_profile_write()` e del trigger `nextway_active_profile_write_guard` su tabelle operative (Lead, attività, conversazioni, messaggi, follow-up, workspace membership, ecc.).
- Nel test tale funzione e i trigger corrispondenti non risultano presenti.
- La migrazione repository `20261203114549_nextway_registration_approval.sql` contiene questa protezione e altre policy di sicurezza; il registro migrazioni test non la riporta, mentre produzione la riporta.
- Il test ha una funzione `nextway_is_profile_active()` creata come prerequisito manuale, ma questo non equivale alla migrazione completa di approvazione/guardie.

### Registro contatti: drift causato dalla riparazione manuale
- La tabella `nextway_contact_points` nel test ha colonne, indici e policy sostanzialmente allineati alla produzione nei controlli eseguiti.
- Il test usa il vincolo FK composto chiamato `nextway_contact_points_owner_lead_fk`; la migrazione ufficiale repository controlla invece il nome `nextway_contact_points_lead_owner_fk`. Applicare la migrazione senza normalizzare questo nome aggiungerebbe una seconda FK equivalente.
- Il test ha anche un nome diverso per il check del parent. La tabella non è quindi una copia perfetta della migrazione ufficiale.
- Il registro migrazioni test contiene riparazioni manuali `nextway_test_*` non versionate come migrazioni repository.

### Conteggi dati (solo aggregati, nessun dato personale letto o copiato)
- Test: 1 Lead, 1 identità archivio, 0 contatti nel registro, 0 conversazioni/coda messaggi.
- Produzione: 2 Lead, 9 identità archivio, 12 contatti nel registro, 0 conversazioni/coda messaggi.
- Nessun dato di produzione è stato copiato nel test.

### Migrazioni da riconciliare prima di abilitare lo staging
1. Applicare al solo progetto test la migrazione repository di approvazione/guardie `20261203114549_nextway_registration_approval.sql`, dopo revisione delle precondizioni.
2. Riconciliare il registro contatti test con la migrazione ufficiale `20261219100000_nextway_unified_contact_registry.sql`, correggendo il nome del vincolo preesistente prima di eseguirla; verificare poi funzione di sync, trigger, policy e indici.
3. Applicare/validare la backfill del registro contatti soltanto su dati sintetici o dati test già presenti; mai copiare i record produzione.
4. Solo dopo le verifiche DB, aggiornare nel progetto test la Edge Function `nextway-search` alla versione del repository e verificare la presenza delle variabili server richieste senza mostrarne i valori.
5. Le 8 funzioni Edge mancanti non sono tutte necessarie al flusso MVP manuale; Gmail e AI Setter restano fuori dal collaudo senza costi/crediti. Non distribuire funzioni non necessarie.

**Gate di autorizzazione:** le migrazioni sopra sono state soltanto analizzate. Non sono state applicate in questa fase. La migrazione di approvazione contiene una nota esplicita di non applicazione senza autorizzazione separata; richiede quindi conferma prima di qualsiasi modifica al database test.


## 10. Riallineamento eseguito su nextway-test (16 dicembre)

Autorizzazione utente ricevuta per intervenire esclusivamente sul progetto isolato `nextway-test`. Nessuna modifica a produzione.

### Modifiche DB applicate e verificate
- Applicata integralmente la migrazione repository `20261203114549_nextway_registration_approval.sql` (protezione account inattivi, helper autorizzazione, trigger di blocco scritture e policy owner/workspace).
- Applicata la migrazione repository `20261219100000_nextway_unified_contact_registry.sql`.
- Prima della migrazione registro contatti, rinominati i due vincoli creati dalla riparazione manuale (`nextway_contact_points_identity_or_lead` e `nextway_contact_points_owner_lead_fk`) con i nomi canonici. Evitata così una FK composta duplicata.
- Rimosse tre policy duplicate create dal primo intervento parziale di riallineamento, mantenendo quelle canoniche della migrazione ufficiale.
- Verificato: 15 trigger di protezione account; funzione `nextway_guard_inactive_profile_write()`; funzione `nextway_sync_prospect_contact_points(uuid,uuid,uuid)`; trigger `nextway_link_acquired_contact_points`; 4 policy del registro; 5 indici e 13 vincoli, con nomi coincidenti con produzione.
- Il registro test contiene 0 righe; la tabella legacy email contiene 0 righe; l'archivio test ha 1 identità e nessuna identità con recapiti pubblici. Backfill non eseguito perché non ci sono record da migrare.
- Le migrazioni applicate sono state registrate nel ledger Supabase; per la migrazione account sono presenti sia il primo record di intervento parziale sia il record di riconciliazione integrale. La seconda esecuzione ha applicato il file ufficiale completo e lo stato finale è stato verificato.

### Edge Function
- Distribuita su `nextway-test` la funzione `nextway-search` dal repository `main`, versione 3, con `verify_jwt=true`.
- SHA sorgente repository: `cac5e4b7b838405533ed5d4f7030a871909a078f`.
- File condiviso `_shared/prospect-data-quality.mjs` incluso nel deploy.
- La versione installata contiene la chiamata alla nuova sincronizzazione recapiti.
- Nessuna ricerca Tavily è stata eseguita; nessun credito/consumo provider è stato generato da questa distribuzione.

### Differenze ancora fuori perimetro MVP manuale
- Il progetto test non ha lo schema `nextway_private` e non ha le 7 funzioni Gmail-send e 1 funzione AI-analysis mancanti rispetto alla produzione. Gmail send e funzioni AI restano fuori dal collaudo corrente.
- Restano 20 colonne mancanti rispetto a produzione, concentrate in Knowledge Base, attività e generazione Setter; 3 colonne specifiche test-only sulla tabella `nextway_setter_generation_requests`.
- Le 3 differenze di policy rilevate dopo la prima applicazione sono state rimosse; confronto successivo delle policy public: nessuna policy produzione mancante.
- Advisor Supabase sul test rilevano warning di sicurezza/performance: 8 tabelle con RLS senza policy, 27 funzioni SECURITY DEFINER eseguibili da authenticated, policy permissive multiple e un indice duplicato. Non modificati in questa fase: richiedono revisione separata perché possono coinvolgere moduli e accessi fuori dal flusso MVP.


### Collaudo SQL transazionale del flusso CRM (16 dicembre)
Eseguiti sul solo progetto `nextway-test`, con il contesto dell'utente/workspace di test. Le prove che modificavano dati sono state eseguite dentro transazioni esplicitamente annullate:
- **PASS** — accesso CRM: lookup autenticato della fonte del Lead esistente, una corrispondenza restituita.
- **PASS** — memoria prospect: RPC `nextway_merge_prospect_identity` ha risolto l'URL/fingerprint di prova sull'identità già esistente. Modifiche annullate.
- **PASS** — creazione CRM idempotente: la prima richiesta ha creato Lead + conversazione nella transazione; la ripetizione con la stessa chiave ha restituito gli stessi ID (`idempotent_replay=true`). Intera transazione annullata: nessun Lead/conversazione aggiunti.
- **PASS** — revisione manuale: RPC `nextway_confirm_lead_manual_review` ha restituito la conferma attesa per il Lead di test già verificato e qualificato. Transazione annullata.
- **PASS** — acquisizione centrale: RPC `nextway_mark_prospect_identity_acquired` ha collegato il Lead e l'identità già corrispondenti. Transazione annullata.
- **PASS** — protezione account inattivo: simulata disattivazione temporanea del profilo e tentativo di aggiornamento del Lead; il trigger ha rifiutato la scrittura con SQLSTATE `42501`. Transazione annullata.
- **PASS** — sincronizzazione recapiti: test precedente della RPC eseguito, 0 recapiti processati (nessun recapito presente nel fixture).

Verifica finale dei conteggi: 1 Lead, 1 identità archivio, 0 conversazioni, 0 richieste di creazione, 0 recapiti nel registro, 0 contatti email legacy. Nessun record sintetico è rimasto nel database. L'identità presente risulta già associata al Lead esistente (`archive_status=acquired`).

### Cosa resta non verificato
- La Edge Function `nextway-search` non è stata chiamata via HTTP con JWT utente. Non è stato disponibile un contesto browser autenticato; la Preview resta bloccata per scelta di sicurezza.
- Non è stato possibile verificare la presenza dei secrets Supabase Edge Function tramite gli strumenti connessi. Nessun secret è stato letto, modificato o richiesto.
- La ricerca Tavily è rimasta deliberatamente esclusa: ogni query reale consuma un'unità provider.
- I test SQL transazionali verificano le RPC e le policy database, ma non sostituiscono un collaudo browser end-to-end.

### Limiti della verifica runtime
- Non è stato possibile verificare la presenza dei secrets Edge Function tramite gli strumenti disponibili. Il codice cerca `NEXTWAY_SERVICE_ROLE_KEY` per scritture centrali e `TAVILY_API_KEY` per ricerche esterne.
- Test SQL transazionale della RPC di sincronizzazione recapiti: PASS, esecuzione con identità/workspace di test, 0 recapiti processati; transazione annullata dopo il test.
- La Edge Function è distribuita ma non è stata invocata con una sessione utente autenticata; quindi il comportamento HTTP/runtime resta da verificare.
- La Preview Netlify rimane intenzionalmente `environment: 'blocked'`; nessun browser E2E autenticato eseguito.
- Non è stata invocata la ricerca Tavily e non è stata consumata alcuna unità di ricerca.

## 8. Stato sintetico

| Area | Stato |
|---|---|
| Diagnosi PR #153 e causa dei test falliti | COMPLETATO E VERIFICATO |
| Correzione del contratto Preview visual-only sul branch | ESEGUITA, CI DA VERIFICARE |
| Correzione UI coda e copia manuale | ESEGUITA, browser E2E DA VERIFICARE |
| Database test come staging completo | BLOCCATO / DA RICONCILIARE |
| Flusso commerciale end-to-end browser | DA COMPLETARE |
| Integrazioni social | SOSPESE, NON INIZIARE |
| Produzione | NON MODIFICATA |

## 9. Audit compatibilità frontend NEXTWAY con Supabase TEST (16 dicembre)

È stata letta la pagina `nextway-ai.html` del branch PR #153 e i moduli JS caricati dalla pagina. Sono stati confrontati i campi effettivamente richiesti dal frontend con le colonne presenti in `nextway-test`. Verifica in sola lettura: nessun dato o schema modificato.

### Incompatibilità concrete rilevate
- **Profilo personale:** `nextway-cloud.js` legge e salva `website_url` su `nextway_personal_profile`; nel database TEST la colonna non esiste. La migrazione repository che la aggiunge è `20261218100000_nextway_public_website_profile.sql` (data successiva al collaudo). La pagina di profilo personale non è quindi compatibile con lo schema TEST attuale.
- **Timeline attività CRM:** `nextway-cloud.js` e `nextway-messaging-crm.js` selezionano `source_system` e `source_external_id` da `nextway_lead_activities`; tali colonne non esistono nel database TEST. La migrazione repository che le aggiunge è `20261217100000_nextway_gmail_crm_activity_import.sql`. Anche se l'import Gmail resta escluso, la selezione dei campi può far fallire la lettura delle attività CRM.
- Le tabelle principali usate dal modulo CRM/messaggistica risultano presenti in TEST: `nextway_leads`, `nextway_setter_conversations`, `nextway_lead_activities`, `nextway_messaging_events`, `nextway_messaging_authorizations`, `nextway_messaging_sequences`, `nextway_messaging_jobs`, `nextway_messaging_audit` e `nextway_workspaces`.
- Le RPC principali del flusso Lead/CRM sono presenti in TEST: `nextway_list_accessible_workspaces`, `nextway_confirm_lead_manual_review`, `nextway_create_lead_with_conversation_idempotent_v2` e `nextway_create_lead_conversion_request`.

### Decisione operativa
- **Non** collegare ancora la Preview a Supabase TEST e non dichiarare completato il collaudo browser.
- **Non** applicare migrazioni Gmail o altre migrazioni future senza una specifica autorizzazione: il collaudo richiesto esclude Gmail e invii reali.
- Prima del collegamento Preview occorre rendere il frontend compatibile con lo schema TEST per i campi opzionali non presenti, oppure autorizzare e applicare le sole migrazioni strettamente necessarie dopo averne verificato dipendenze e impatto. La scelta più prudente per il perimetro MVP manuale è rendere opzionali i campi usati soltanto per il profilo web e l'idempotenza dell'import Gmail, senza attivare Gmail.
- La disponibilità di una sessione browser autenticata resta un prerequisito distinto: gli strumenti correnti non forniscono un browser E2E autenticato.

| Verifica | Esito |
|---|---|
| Lettura pagina e moduli JS della Preview | COMPLETATO E VERIFICATO (analisi sorgente) |
| Confronto colonne frontend / TEST | COMPLETATO E VERIFICATO (sola lettura) |
| Compatibilità profilo personale | BLOCCATA: manca `website_url` |
| Compatibilità timeline CRM | BLOCCATA: mancano `source_system`, `source_external_id` |
| Collegamento Preview a TEST | NON ESEGUITO, correttamente bloccato |
| Browser E2E autenticato | DA COMPLETARE |

## 10. Compatibilità frontend con schema TEST — correzione (16 dicembre)

Sono stati aggiornati i moduli frontend sul branch PR #153, senza migrazioni o scritture database:
- `nextway-cloud.js`: lettura profilo con fallback quando `website_url` non esiste; salvataggio dei campi supportati. Se il sito web è valorizzato ma la colonna manca, il salvataggio viene interrotto con messaggio esplicito, evitando di dichiarare salvato un dato che andrebbe perso.
- `nextway-cloud.js`: lettura attività CRM e riepiloghi con fallback senza `source_system` / `source_external_id`; creazione attività manuali compatibile con lo schema legacy.
- Importazione Gmail con riferimento esterno: resta esplicitamente non disponibile in TEST se mancano le colonne, senza degradare a una nota manuale e senza creare record parziali.
- `nextway-messaging-crm.js`: snapshot conversazioni/attività con fallback sulle colonne legacy; i campi Gmail assenti vengono normalizzati a null.

### Verifiche automatiche
- **PASS** — NEXTWAY static validation, commit `b9c81c1b4c95f14d5b96cba786086106a22fc286`.
- **PASS** — NEXTWAY messaging contract, commit `b9c81c1b4c95f14d5b96cba786086106a22fc286`.
- **PASS** — Netlify Deploy Preview generata dal branch PR #153.

### Limiti ancora presenti
- La Preview continua a usare intenzionalmente la configurazione `environment: 'blocked'`: non è stata collegata al progetto TEST e non è stata avviata una sessione autenticata.
- Nessun test browser end-to-end è stato eseguito; la build pronta non prova il comportamento nel browser.
- Nessuna migrazione ulteriore, nessun accesso Gmail, nessun invio, nessuna ricerca esterna, nessun secret modificato.
- Le differenze di schema relative a Knowledge Base e generazione AI Setter restano fuori dal collaudo CRM manuale.

| Verifica | Stato |
|---|---|
| Fallback profilo e attività CRM nel codice | ESEGUITO |
| Test statici e contratto messaggistica sul commit finale | COMPLETATO E VERIFICATO |
| Build Preview Netlify | COMPLETATO E VERIFICATO |
| Collegamento Preview al progetto TEST | BLOCCATO intenzionalmente in attesa di sessione/account di test |
| Collaudo browser autenticato | DA COMPLETARE |

## 11. Preview collegata al progetto TEST (16 dicembre)

La configurazione pubblica del branch PR #153 è stata aggiornata:
- Host Preview Netlify e Preview Cloudflare → progetto Supabase `nextway-test` (`kwpnigyjwjmiijaaatzr`), usando esclusivamente la publishable key del progetto TEST.
- Dominio di produzione → progetto `nextway-platform`, configurazione invariata.
- La Preview ignora sempre configurazioni Supabase salvate nel localStorage e rende URL/chiave non modificabili dalla pagina.
- La chiave inserita è una publishable key browser, non una service-role key né un secret.
- Nessun dato personale è stato copiato fra progetti.

### Test automatici dopo l'isolamento Preview
- **PASS** — NEXTWAY static validation, commit `4ca47aa1ad5c23e241ae5c53eff961692725c2ad`.
- **PASS** — NEXTWAY messaging contract, commit `4ca47aa1ad5c23e241ae5c53eff961692725c2ad`.
- Il primo run dopo il cambio di configurazione aveva rilevato un test legacy che si aspettava la Preview bloccata; le asserzioni sono state aggiornate per verificare il collegamento al solo progetto TEST. I run successivi sul commit finale sono PASS.
- **PASS** — Netlify Deploy Preview pronta: `https://deploy-preview-153--misura-test-benessere.netlify.app/nextway-ai.html`.

### Collaudo ancora necessario
La Preview ora è collegata al backend TEST, ma non è stata effettuata una sessione autenticata nel browser. Per completare il collaudo serve l'accesso con un account esistente nel progetto TEST. Le credenziali produzione non sono condivise con il progetto TEST e non vanno inviate in chat. Non è stato eseguito alcun accesso per conto dell'utente.

| Verifica | Stato |
|---|---|
| Frontend compatibile con le colonne mancanti del CRM manuale | COMPLETATO E VERIFICATO (test automatici) |
| Preview collegata esclusivamente a Supabase TEST | COMPLETATO E VERIFICATO (configurazione sorgente e build) |
| Produzione separata e invariata | COMPLETATO E VERIFICATO (configurazione sorgente) |
| Accesso autenticato in Preview | DA COMPLETARE |
| Collaudo browser CRM/coda con account TEST | DA COMPLETARE |
| Merge e deploy produzione | NON ESEGUITI |
