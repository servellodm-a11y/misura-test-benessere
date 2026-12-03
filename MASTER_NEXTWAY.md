## INVENTARIO MULTILINGUA DEL REPOSITORY — 18 NOVEMBRE 2026

### Perimetro e metodo
- Ispezionati in sola lettura i seed Zinzino, i moduli browser di configurazione, il frontend CRM/Setter, le Edge Functions AI Setter/ricerca/Knowledge Base e le migrazioni workspace/Knowledge Base presenti su `main`.
- Fonti principali e blob osservati:
  - `docs/companies/zinzino/workspace-commercial-settings.json` — `f7d61738ba5cb76189093350dca3a3ce7eaf57d4`.
  - `docs/companies/zinzino/commercial-base.v1.json` — `4bf2b577ea7f7f25e19b9daef1abdda7d79f9112`.
  - `nextway-workspace-commercial-config.js` — `5503633f1393d6f66e73e2eb8a827ba4b79e0b04`.
  - `nextway-setter.js` — `1018db6c90399f474d15fb9e8b09b418aa34c79a`.
  - `supabase/functions/nextway-ai-setter/index.ts` — `4757e6c46bc4e54088d4f8cc66c221b27ee1a00f`.
  - `supabase/functions/nextway-search/index.ts` — `182a75a90c137ba8b1e275543d6b2acdff9911de`.
  - `supabase/functions/nextway-knowledge-ingest/index.ts` — `abbec98eb97dd2c4e0bbb00f88fdc2b76b1f590a`.
  - `supabase/functions/nextway-knowledge-upload/index.ts` — `505406880ae308264370b1b7405691752de55453`.
  - `supabase/migrations/20261111190000_nextway_multi_workspace_foundation.sql` — `a048ad1546538da8b80e4dfa8f228f7c1aebb496`.
  - `supabase/migrations/20261111170000_nextway_knowledge_base.sql` — `889983d215c0dadc0eacac30ff0e91d77731f1da`.
  - `supabase/migrations/20261116140000_nextway_workspace_commercial_config.sql` — `d85f22f55122cfb1ccb0d76b423e0752c20c57f1`.
- Inventario del repository, non test runtime: i risultati descrivono il codice presente su GitHub `main`; non dimostrano che tutte le Edge Functions siano deployate né che il sito live esegua questi blob.

### Elementi già presenti
1. **Seed ricerca IT/EN — PARZIALMENTE PRONTO**
   - `workspace-commercial-settings.json` contiene due rami di query, `it` ed `en`, per tutti e nove i segmenti commerciali.
   - Sono presenti 5 voci per segmento e lingua: 45 query IT e 45 query EN. Il normalizzatore `nextway-workspace-commercial-config.js` legge entrambi i rami e rifiuta la configurazione se mancano query IT o EN o criteri per un segmento.
   - Questo dimostra la disponibilità strutturale di query di ricerca in entrambe le lingue, non la qualità linguistica/semantica di ogni query né la capacità di tutta la ricerca di operare in EN.
2. **Metadati workspace — PARZIALI**
   - La fondazione workspace prevede `market_country` e `language_code`, con default `it` e validazione del formato lingua.
   - Non è presente nel DDL esaminato un campo dedicato `supported_languages`, né campi dedicati `locale`, `timezone` o `currency` sulla tabella workspace.
   - La RPC di lettura configurazione commerciale restituisce `market_country` e `language_code`; non espone una lista di lingue abilitate.
3. **Base commerciale Zinzino — ITALIANA**
   - `commercial-base.v1.json` identifica il mercato IT, lingua `it`, valuta EUR e fuso `Europe/Rome`.
   - Il seed contiene alcuni riferimenti a fonti originali in inglese e riepiloghi/annotazioni in italiano; non costituisce un catalogo commerciale completo bilingue. La lingua principale della base resta `it`.
   - `nextway-company-config.js` definisce Zinzino con paese Italia e lingua `it`; i suoi termini e modificatori commerciali sono prevalentemente italiani.
4. **AI Setter — NON ANCORA MULTILINGUE CONFIGURABILE**
   - Il payload di contesto include dati prospect, obiettivo, percorso commerciale, criteri, istruzioni approvate e storico; nel codice esaminato non viene passato un campo esplicito `requested_language` o una preferenza lingua del contatto/workspace.
   - Le istruzioni di sistema sono scritte in italiano e non definiscono una regola esplicita per la lingua di risposta. Lo storico può contenere messaggi in più lingue, ma non è un controllo deterministico della lingua desiderata.
   - Il modulo frontend `nextway-setter.js` non contiene, nell'inventario effettuato, una selezione/persistenza esplicita della lingua della conversazione.
5. **Knowledge Base — SOLO ITALIANO NELLA V1**
   - La migrazione iniziale impone `language_code = 'it'` sulla tabella documenti.
   - La ricerca SQL usa la configurazione linguistica PostgreSQL `italian` sia per indicizzazione sia per query; il parametro `p_language_code` filtra i documenti, ma non rende multilingue il motore full-text.
   - `nextway-knowledge-ingest` rifiuta ogni lingua diversa da `it`; `nextway-knowledge-upload` applica lo stesso vincolo.
   - Il manifest Knowledge Zinzino registra `language_code: it`. L'importazione di contenuti EN non è quindi abilitata dal flusso corrente.
6. **Ricerca prospect — SUPPORTO EN PARZIALE**
   - Le query seed IT/EN vengono normalizzate e mantenute separate dal modulo di configurazione commerciale.
   - La Edge Function `nextway-search` usa in più punti normalizzazione `toLocaleLowerCase('it')`; l'inventario non ha rilevato una scelta dinamica della locale. Ciò non impedisce necessariamente query inglesi, ma non rappresenta una gestione completa delle convenzioni linguistiche.
7. **UI e amministrazione — ITALIANO**
   - Le interfacce HTML/JS CRM, Setter e amministrazione esaminate contengono etichette, messaggi e flussi scritti direttamente in italiano.
   - Non è stato individuato in questo perimetro un catalogo centralizzato di traduzioni UI o un selettore lingua globale.

### Valutazione complessiva
- **Italiano:** lingua attuale principale del prodotto e della configurazione Zinzino.
- **Inglese:** presente nei seed di ricerca (45 query) e in alcune fonti originali; non risulta una seconda lingua end-to-end per UI, AI Setter e Knowledge Base.
- **Altre lingue:** non risultano ancora supportate dal flusso applicativo esaminato.
- **Conclusione:** NEXTWAY possiede alcuni mattoni predisposti per IT/EN, ma allo stato del repository non può essere dichiarata una piattaforma operativa multilingue. Il limite più netto è la Knowledge Base, esplicitamente vincolata all'italiano; seguono UI e AI Setter senza gestione lingua esplicita.

### Sequenza tecnica raccomandata — da realizzare separatamente
1. Definire un contratto locale comune: `language_code`, `supported_languages`, lingua preferita utente/contatto, `market_country`, `locale`, `timezone` e `currency`, riutilizzando i campi già esistenti e senza duplicarli.
2. Rendere la Knowledge Base capace di memorizzare lingue supportate e di indicizzare/ricercare secondo configurazioni linguistiche corrette; non basta togliere il vincolo `it` se il parser full-text resta italiano.
3. Passare la lingua richiesta in modo esplicito al Setter e definire priorità e fallback; aggiungere test IT/EN, cambio lingua e storico misto.
4. Separare i cataloghi UI e tradurre progressivamente CRM, Setter, dashboard e amministrazione.
5. Rendere la ricerca prospect sensibile alla lingua selezionata senza alterare il mercato/workspace e testare le query EN.
6. Aggiungere test automatici per Unicode, formattazione locale, fallback e isolamento documentale per mercato e workspace.
7. Solo dopo i test statici e la revisione di sicurezza, pianificare eventuali migrazioni e deploy separati con autorizzazione.

### Stato e limiti
- Inventario repository: **COMPLETATO E VERIFICATO** per i file e i blob sopra elencati.
- Supporto IT/EN end-to-end: **DA COMPLETARE**.
- Nessun file applicativo, migrazione SQL, database, Edge Function live, segreto, configurazione o deploy è stato modificato in questo compito; viene registrato soltanto questo inventario nel MASTER.
- Non sono stati eseguiti test runtime o collaudi con utenti; non è stata verificata la lingua delle versioni live delle funzioni.

### Registro cronologico
- 18-11-2026 — inventariato il supporto multilingue presente nel repository: query IT/EN nel seed, workspace language_code, limiti Knowledge Base solo IT, AI Setter senza lingua richiesta esplicita, UI italiana e ricerca con normalizzazione italiana. Solo MASTER aggiornato.

---

## REQUISITO ARCHITETTURALE — PIATTAFORMA MULTILINGUE (18 NOVEMBRE 2026)

### Decisione e obiettivo
- NEXTWAY deve essere progettata come piattaforma multilingue e multi-mercato, non come prodotto esclusivamente italiano da tradurre in seguito.
- Lingue iniziali richieste: italiano (`it`) e inglese (`en`). L'architettura deve consentire l'aggiunta progressiva di altre lingue (ad esempio spagnolo, francese, tedesco e portoghese) senza duplicare la piattaforma o riscrivere la logica applicativa.
- Questa è una decisione/requisito architetturale registrato. Non costituisce prova che tutte le interfacce, Edge Functions, prompt, documenti e flussi siano già multilingue end-to-end.
- Il workspace Zinzino Italia mantiene italiano come lingua predefinita iniziale; l'inglese deve essere disponibile come seconda lingua supportata quando il relativo contenuto e le traduzioni saranno pronti.

### Separazione obbligatoria: lingua, mercato e impostazioni locali
- La lingua dell'interfaccia o della conversazione non deve determinare automaticamente il mercato commerciale.
- Mantenere concetti distinti:
  - `language_code`: lingua di UI, contenuti e comunicazione (codice BCP 47 ove necessario; es. `it`, `en`, `en-GB`).
  - `market_country`: paese/mercato cui si applicano prezzi, disponibilità, condizioni commerciali e regole locali (es. `IT`, `GB`).
  - `locale`: convenzioni di formattazione di date, numeri e importi (es. `it-IT`, `en-GB`).
  - `timezone`: fuso orario IANA, indipendente da lingua e paese.
  - `currency`: valuta ISO 4217, determinata dal mercato/configurazione commerciale, non dalla lingua.
- Non usare un singolo campo lingua per rappresentare paese, valuta, fuso orario o piano commerciale.

### Modello di preferenze e fallback
- Prevedere, dove pertinente e dopo verifica dello schema esistente:
  - lingua preferita dell'utente/profilo;
  - lingua preferita del contatto/prospect;
  - lingua predefinita e insieme delle lingue abilitate del workspace;
  - lingua e mercato associati a documenti e contenuti Knowledge.
- Priorità linguistica AI Setter: scelta esplicita nella conversazione > preferenza dichiarata del contatto > preferenza utente/operatore quando applicabile > lingua predefinita del workspace.
- Se una lingua non è abilitata o non esiste una versione affidabile del contenuto richiesto, usare il fallback dichiarato del workspace e non simulare una traduzione ufficiale.
- L'operatore deve poter vedere e, quando autorizzato, correggere la lingua assegnata. Non dedurre stabilmente la preferenza linguistica da una singola frase o dal paese del contatto.

### Ambiti funzionali da rendere multilingue
1. Interfacce e navigazione: stringhe UI esternalizzate in cataloghi di traduzione; evitare testi utente codificati direttamente nei componenti.
2. CRM: conservare la lingua preferita del contatto separata dal mercato e dai dati anagrafici; filtri e ricerca non devono confondere lingue differenti.
3. AI Setter: produrre bozze e risposte nella lingua scelta secondo la priorità sopra; mantenere coerenti lingua della conversazione, lingua del prospect e lingua dei contenuti usati.
4. Knowledge Base: associare lingua originale, eventuale lingua tradotta, mercato applicabile, versione e provenienza; filtrare per workspace + mercato + lingua. Un documento non deve diventare valido per un altro mercato solo perché tradotto.
5. Configurazione commerciale: prezzi, kit, promozioni, requisiti, piani compensi e regole devono essere versionati per mercato e validità temporale. La traduzione linguistica non modifica né sostituisce la regola ufficiale del mercato.
6. Ricerca prospect e contenuti generati: supportare query, parole chiave, template e output nella lingua selezionata; preservare i vincoli di mercato e workspace.
7. Amministrazione e audit: rendere leggibili gli stati e i messaggi amministrativi nella lingua dell'operatore, conservando valori tecnici/codici stabili nei dati.

### Regole di integrità commerciale e documentale
- Nessuna traduzione automatica può trasformare condizioni commerciali di un paese in condizioni di un altro paese.
- Per piani compensi, prezzi, condizioni cliente/partner, promozioni, policy e documenti regolatori: usare la versione ufficiale valida per il mercato e la data; registrare fonte, versione, data di efficacia e stato di revisione.
- Se è disponibile solo una traduzione di lavoro, etichettarla chiaramente come tale e non presentarla come documento ufficiale.
- I contenuti generati dall'AI devono rispettare la lingua richiesta, ma non possono inventare prezzi, requisiti, vantaggi o regole assenti dalla Knowledge Base approvata.

### Criteri di accettazione prima di dichiarare il supporto multilingue completo
- UI verificata in italiano e inglese, senza stringhe essenziali non tradotte o overflow bloccanti.
- Preferenze lingua utente, contatto e workspace persistite e applicate correttamente, con fallback testato.
- AI Setter testato in entrambe le lingue, inclusi cambio lingua durante la conversazione, messaggio in lingua diversa, fallback e mantenimento del contesto.
- Knowledge retrieval verificato con documenti di lingue e mercati differenti: nessuna contaminazione tra workspace o mercati; preferenza per la lingua corretta e fallback esplicito.
- Configurazioni commerciali, valute, date e numeri testati per mercati diversi senza dedurre il mercato dalla lingua.
- Edge Functions, RPC, log e audit verificati con payload multilingue e codifica Unicode; nessuna perdita di accenti o caratteri non latini.
- Aggiunta di una nuova lingua dimostrata tramite cataloghi/contenuti/configurazione, senza fork del codice o duplicazione del workspace.

### Stato al momento della registrazione
- Requisito e decisione architetturale: **COMPLETATO E VERIFICATO come decisione documentale**.
- Configurazione seed Zinzino attualmente nota: lingua predefinita italiana (`it`); la disponibilità effettiva di contenuti inglesi e il campo delle lingue abilitate non sono stati verificati in questo aggiornamento.
- Supporto end-to-end italiano/inglese: **DA COMPLETARE / DA VERIFICARE**. Non dichiararlo già operativo sulla sola base dei campi `language_code` o `market_country`.
- Supporto a ulteriori lingue: **REQUISITO ARCHITETTURALE**, non ancora certificato.
- Nessuna modifica a codice applicativo, database, Edge Functions, deploy, impostazioni, segreti o configurazioni eseguita per questo compito.

### Prossimi passi tecnici (sola ispezione prima di qualsiasi modifica)
1. Inventariare nel repository i campi lingua/mercato già presenti in workspace, profili, Lead, documenti Knowledge e configurazioni commerciali; evitare colonne duplicate.
2. Verificare i seed Zinzino italiano/inglese e i cataloghi di traduzione realmente presenti.
3. Mappare i punti in cui UI, AI Setter, ricerca e Knowledge scelgono la lingua e identificare le lacune.
4. Proporre eventuali modifiche minime e compatibili solo dopo aver completato l'inventario; nessuna migrazione o deploy implicito.

### Registro cronologico
- 18-11-2026 — formalizzato il requisito multilingue (italiano e inglese iniziali, estensibilità futura) e le regole di separazione lingua/mercato/locale/valuta/fuso orario. Aggiornato esclusivamente MASTER_NEXTWAY.md; nessun intervento runtime.
 
---

## CONTROLLO DI CONTINUITÀ — 11 NOVEMBRE 2026, ORE 19:28 (Europe/Rome)

### Repository, branch e fonti verificate
- Recuperato MASTER_NEXTWAY.md da GitHub main prima della modifica: blob SHA di partenza 1395b5d0eda3dddad29af821bfa67b6b1c6d638e; 2.041 righe.
- HEAD main osservato: 320539aedbed030134bb873a1b613dc9b225a0a6 (11-11-2026 18:26:07 UTC / 19:26:07 Europe/Rome), commit documentale "Clarify latest GitHub Actions status in MASTER NEXTWAY".
- Commit recenti esaminati: 320539a (chiarimento CI), babccac (aggiornamento MASTER precedente), 1b0169a (chiarimento HEAD osservato), ce50ed3 (diagnostica CRM e prerequisiti), 34ff512 (risultato preflight workspace/Storage), 6e57c60 (validazione migrazioni workspace), 589aca6 (revisione sicurezza workspace) e 82d22a8 (rimozione policy di scrittura diretta ridondante sui messaggi Setter).
- Albero Git ricorsivo del branch main recuperato senza troncamento. Sono presenti i file applicativi HTML/JS, gli script di test, le migrazioni SQL, le diagnostiche read-only e le sei Edge Functions: nextway-ai-setter, nextway-conversion-provisioning, nextway-knowledge-ingest, nextway-knowledge-upload, nextway-search e nextway-workspace-admin.
- File bundle CRM effettivamente presente: supabase/deploy/nextway_crm_apply.sql, 839 righe, blob SHA d66771eba180fc7174618ab25a285b8489130a62. Contiene la sequenza delle migrazioni 008–014. La versione caricata dall'utente nella conversazione è stata esaminata separatamente; non è stata dichiarata una comparazione binaria tra i due file.
- File della migrazione idempotenza 011 recuperato direttamente da main: supabase/migrations/20261110001100_nextway_lead_creation_idempotency.sql, blob SHA db17834699909be71c084aad56f64885c5656867. La funzione nextway_prune_lead_creation_requests usa delimitatori PL/pgSQL bilanciati as $$ ... $$.
- Correzione di accuratezza rispetto alla nota precedente delle 19:25: l'affermazione che la migrazione 011 nel branch corrente abbia delimitatori non validi non è confermata dalla versione ora recuperata; il sorgente attuale è sintatticamente delimitato con $$ ... $$. La precedente segnalazione va considerata superata per questo blob. Non è stata eseguita una compilazione PostgreSQL runtime.
- Workflow .github/workflows/nextway-static-validation.yml recuperato; il workflow copre i test statici di sicurezza, SQL, workspace e UI e i controlli Deno elencati più sotto.

### CI — ultimo risultato disponibile
- Elenco GitHub Actions del branch main: ultima run disponibile #229, ID 43060090578, SUCCESS sul commit 82d22a8d429eb67f33255931034d010a053a9c5d. La run ha un job validate completato con successo.
- Step verificati nella run #229: validazione audit; contratto sicurezza conversion provisioning; contratti Edge Functions; SQL rate-limit/idempotenza; Knowledge Base; Knowledge Ingest e Upload; multi-workspace; workspace admin; associazione dati; membership; RLS workspace-scoped; Setter generation workspace; Lead creation workspace-aware; selettore workspace UI; node --check di nextway-setter.js; cinque deno check per AI Setter, Knowledge Ingest, Knowledge Upload, conversion provisioning e workspace admin.
- Run #228 (ID 43059995637) FAILURE; la correzione successiva della policy è inclusa nel commit 82d22a8 e la run #229 è SUCCESS. Le run #227–#220 risultano fallite nella cronologia esaminata.
- I commit successivi alla run #229 sono documentali; non risulta una run CI più recente nell'elenco controllato. La CI non applica migrazioni e non certifica il comportamento runtime del database Supabase.

### Revisione statica del bundle CRM e decisione di sicurezza
- Il bundle supabase/deploy/nextway_crm_apply.sql è transazionale (BEGIN/COMMIT) e include controlli iniziali di dipendenza. Contiene DROP CONSTRAINT, DROP TRIGGER e DROP POLICY seguiti dalla ricreazione degli oggetti, oltre a CREATE OR REPLACE FUNCTION e modifiche GRANT/REVOKE. Sono modifiche strutturali che spiegano l'avviso generico di Supabase.
- Nel bundle non sono presenti comandi DROP TABLE o TRUNCATE né DELETE diretti sulle righe delle tabelle Lead, clients o partner_details.
- È presente un DELETE dentro la funzione nextway_prune_lead_creation_requests(): elimina soltanto chiavi idempotenti più vecchie di 30 giorni, è una funzione manuale e verifica il ruolo platform_admin. La definizione della funzione durante l'applicazione non esegue quel DELETE.
- La tabella attività prevista dalla migrazione 012 usa una FK verso nextway_leads con ON DELETE CASCADE: una futura cancellazione fisica di un Lead eliminerebbe anche le attività collegate. Il trigger audit è progettato per registrare l'evento DELETE; ciò non equivale a un divieto di cancellazione fisica.
- La revisione statica non dimostra che tutte le dipendenze live siano soddisfatte né sostituisce backup, preflight e test PostgreSQL. Non autorizza da sola l'applicazione del bundle.

### Supabase, Edge Functions e integrazioni — stato e limiti
- Ultimo preflight workspace/Storage riportato dall'utente e già registrato nel MASTER: read_only=true; quattro tabelle workspace assenti; bucket nextway-knowledge assente con zero oggetti; tabelle metadata storage.buckets e storage.objects presenti; nessuna policy Storage con i nomi previsti. È uno snapshot fornito dall'utente, non una nuova lettura live di questo controllo.
- Restano valide le evidenze CRM precedenti registrate nel MASTER: nextway_leads presente con RLS attiva e policy owner/platform_admin; le tabelle attività e conversion requests risultavano assenti nella verifica live allora eseguita. Non è stato interrogato nuovamente il database.
- Le migrazioni Knowledge Base, Storage, workspace, membership, RLS, Setter generation, Lead creation e conversion provisioning sono presenti nel repository, ma restano candidate/non applicate secondo gli ultimi risultati operativi documentati. Nessun deploy di Edge Function è stato verificato in questa sessione.
- nextway-conversion-provisioning/index.ts è presente nel repository. Il sorgente prevede verifica del token e del ruolo platform_admin, uso server-side di service-role, claim/finalize/release delle richieste e invito Auth idempotente per i partner. La migrazione 20261111001500_nextway_conversion_provisioning.sql versiona le RPC di provisioning. La presenza dei file e il passaggio del test statico non provano che funzione, secrets o RPC siano deployati e configurati nel progetto live.
- Frontend Netlify e progetto Supabase restano integrazioni architetturali documentate; nessun accesso diretto Supabase/Netlify è disponibile in questo controllo. Nessun deploy o modifica live è stato eseguito.

### Procedura backup richiesta prima dell'applicazione CRM — aggiornamento conversazione
- L'utente ha caricato e chiesto di valutare il bundle SQL 008–014 dopo l'avviso "destructive operations" di Supabase; dopo la revisione ha autorizzato a procedere con la preparazione in sicurezza. Non ha autorizzato una cancellazione o una modifica non revisionata dei dati.
- È stato concordato di produrre prima un backup/esportazione verificabile del database. In questa sessione non è stato creato né verificato alcun backup e il bundle SQL non è stato eseguito.
- Sul Mac dell'utente: supabase --version ha restituito command not found; brew --version ha restituito command not found; il tentativo dello script Homebrew ha risposto "Homebrew on macOS is only supported on Apple Silicon processors!"; uname -m ha restituito x86_64, quindi l'ambiente è Intel. I risultati sono stati forniti dall'utente.
- La verifica di node -v e npm -v è ancora in attesa. Non presumere che Node.js/npm siano installati. Il percorso di installazione CLI/backup resta BLOCCATO finché non è disponibile un metodo compatibile con Mac Intel e non viene verificato un file di esportazione recuperabile.
- Non è stato eseguito alcun comando SQL sul database in conseguenza di questa procedura; nessun dato, schema, account, Edge Function, deploy Netlify o configurazione è stato modificato.

### Matrice di stato aggiornata
- Repository main, MASTER e file sorgente esaminati: COMPLETATO E VERIFICATO.
- CI statica run #229: COMPLETATO E VERIFICATO per gli step elencati; non è un test runtime Supabase.
- Preflight workspace/Storage: COMPLETATO E VERIFICATO per lo snapshot read-only fornito dall'utente; non ricontrollato in questo run.
- Schema CRM live, prerequisiti 008–014 e firme RPC: DA COMPLETARE con il risultato della diagnostica prerequisiti già versionata; non dedurre lo stato dalla sola presenza delle migrazioni.
- Revisione statica bundle CRM 008–014: COMPLETATO E VERIFICATO limitatamente al testo recuperato; applicazione su Supabase: BLOCCATO fino a backup e preflight live.
- Installazione CLI e backup database: BLOCCATO sul Mac Intel fino alla verifica Node/npm e alla disponibilità di un percorso di esportazione funzionante.
- Applicazione migrazioni CRM e workspace: BLOCCATO fino a backup verificato, preflight live aggiornato e sequenza di applicazione controllata.
- Edge Functions: COMPLETATO E VERIFICATO quanto alla presenza dei sorgenti nel repository e ai type-check CI per cinque funzioni; deploy live DA COMPLETARE/da verificare.
- Netlify: DA COMPLETARE per la verifica del deploy; resta valido il blocco operativo fino al 4 dicembre 2026 già registrato nel MASTER.

### Prossimi passi
1. Ottenere dall'utente l'esito di node -v e npm -v sul Mac Intel; scegliere un metodo CLI/pg_dump compatibile senza esporre credenziali.
2. Produrre un'esportazione locale e verificare che il file esista e sia leggibile prima di qualsiasi migrazione.
3. Riesaminare i prerequisiti live CRM con la diagnostica read-only già presente; non ripetere controlli workspace/Storage già completati salvo cambiamenti.
4. Applicare solo le migrazioni autorizzate, una per volta, verificando ogni risultato; poi eseguire le diagnostiche post-deploy e i test runtime previsti. Non eseguire il bundle 008–014 in blocco sulla base della sola revisione statica.

### Registro cronologico del MASTER
- 11-11-2026, 19:28 Europe/Rome — aggiornati HEAD/blob SHA, cronologia commit, inventario dei sorgenti, CI #229 e stato della procedura di backup; corretta la nota non più valida sul delimitatore della migrazione 011. Modificato esclusivamente MASTER_NEXTWAY.md.

---

## CONTROLLO DI CONTINUITÀ — 11 NOVEMBRE 2026, ORE 19:25 (Europe/Rome)

### Repository e fonti controllate
- Recuperato il presente MASTER da GitHub main prima della modifica; blob SHA di partenza: 50b7cd82bf780b7fdbe982a0d26312efbf3144bd.
- Esaminati i commit recenti. HEAD più recente osservato: 1b0169ad468e4d20b495b4d0b1b4fdde185fdb08 (modifica documentale che chiarisce che il commit 34ff512f3fb6868db37b0a0d5e8e5c7ddf029eeb era l'HEAD osservato prima del precedente aggiornamento MASTER). Il commit immediatamente precedente ce50ed3248251c61e666ce060ae31dc899bb08a4 registra il precedente aggiornamento CRM del MASTER.
- Recuperato nuovamente da GitHub il file supabase/diagnostics/nextway_crm_prerequisites_readonly.sql: presente nel branch main, blob SHA 832d328fd84b0694f7e324866a2db4927ab83dd2; commit di creazione b0034232809b124a1afcbfe352777ba34b0ac6e1.
- Il contenuto della diagnostica prerequisiti è stato verificato come query SELECT/metadata in sola lettura. Non risulta, nelle informazioni disponibili a questo controllo, un nuovo risultato di esecuzione Supabase successivo a quello della diagnostica CRM live già riportato nella sezione precedente.

### Stato tecnico e limiti di questo controllo
- Resta valido l'ultimo risultato live fornito dall'utente: public.nextway_leads presente con RLS attivo e quattro policy owner/platform_admin; public.nextway_lead_activities e public.nextway_lead_conversion_requests assenti al momento della query. Non è stata ripetuta la query sul database.
- La diagnostica prerequisiti deve ancora restituire il JSON su colonne archived_*, vincoli di stato, tabella idempotenza e firme RPC. Fino a quel risultato non si può stabilire l'ordine sicuro delle migrazioni.
- La migrazione 20261110001100_nextway_lead_creation_idempotency.sql resta da correggere prima dell'applicazione: nel repository il blocco della funzione di pulizia presenta delimitatori PL/pgSQL non validi (as $ e $;). Va anche verificata la compatibilità della RPC sottostante prima di considerare applicabile la migrazione.
- Nessun connettore Supabase o Netlify è disponibile in questo controllo; nessuna interrogazione diretta del database o deploy è stata eseguita. Consultato l'elenco GitHub Actions: risultano 229 run complessive; l'ultima è la #229, SUCCESS sul commit 82d22a8d429eb67f33255931034d010a053a9c5d (https://github.com/servellodm-a11y/misura-test-benessere/actions/runs/43060090578); la precedente #228 è FAILURE. Non risultano run successive nell'elenco controllato. La CI #229 resta una validazione statica e di type-check, non un test runtime PostgreSQL.
- Questa esecuzione ha modificato esclusivamente il documento MASTER. Nessun codice applicativo, database, dato, impostazione, segreto o configurazione è stato modificato.

### Stato componenti e prossimo passo
- Repository e continuità documentale: COMPLETATO E VERIFICATO per i file e i commit effettivamente recuperati.
- Diagnostica prerequisiti CRM: COMPLETATO E VERIFICATO quanto a presenza e contenuto nel repository; DA COMPLETARE quanto all'esecuzione in Supabase e alla lettura del risultato.
- Schema live delle colonne archive, vincoli status, tabella idempotenza e RPC: DA COMPLETARE.
- Tabelle attività e conversioni: DA COMPLETARE (assenti nell'ultima verifica live disponibile).
- Applicazione migrazioni CRM: BLOCCATO fino al risultato della diagnostica, alla correzione della migrazione 011 e alla validazione delle dipendenze.
- Prossimo passo operativo preciso: eseguire supabase/diagnostics/nextway_crm_prerequisites_readonly.sql in Supabase SQL Editor e acquisire il JSON completo; quindi definire e verificare la sequenza di migrazioni, senza applicazioni in blocco.

### Registro cronologico del MASTER
- 11-11-2026, 19:25 Europe/Rome — aggiunto il controllo di continuità del repository, l'HEAD GitHub osservato, la verifica di presenza/SHA della diagnostica prerequisiti e lo stato operativo aggiornato. Modifica esclusivamente documentale.

---

## AGGIORNAMENTO OPERATIVO — 11 NOVEMBRE 2026 (diagnostica CRM live e prerequisiti migrazioni)

### Fonti e perimetro della verifica
- Branch GitHub `main` letto direttamente prima di questo aggiornamento documentale; HEAD osservato: `34ff512f3fb6868db37b0a0d5e8e5c7ddf029eeb` (commit “Record successful workspace and storage live preflight”). Il successivo commit di aggiornamento del presente MASTER è riportato nel resoconto della sessione.
- I file diagnostici CRM `supabase/diagnostics/nextway_crm_live_status_readonly.sql` e `supabase/diagnostics/nextway_crm_prerequisites_readonly.sql` risultano presenti nel branch `main`; contenuto recuperato da GitHub.
- Non è disponibile nella sessione un connettore Supabase né Netlify. I risultati live qui sotto sono quelli restituiti dall'utente dopo l'esecuzione in Supabase SQL Editor; non sono un accesso diretto dell'assistente al progetto.
- Questa attività ha modificato soltanto questo documento. Nessun codice applicativo, database, deploy, impostazione o segreto è stato modificato.

### Diagnostica CRM live — risultato fornito dall'utente
La query `nextway_crm_live_status_readonly.sql` è stata corretta dopo l'errore PostgreSQL `42P01`: il primo script interrogava `supabase_migrations.schema_migrations`, relazione non disponibile nel contesto SQL. La versione corretta non interroga più lo storico; verifica la disponibilità tramite `to_regclass` e restituisce lo stato delle tabelle/policy.

Risultato JSON ricevuto:
- `public.nextway_leads`: **presente**; RLS **attivo**; FORCE RLS **non attivo**.
- Policy per ruolo `authenticated`: SELECT, INSERT, UPDATE e DELETE presenti. Le espressioni consentono il proprietario (`owner_profile_id = auth.uid()`) oppure un profilo con ruolo `platform_admin`. Per INSERT il controllo è in `WITH CHECK`; per UPDATE sono presenti sia `USING` sia `WITH CHECK`.
- `public.nextway_lead_activities`: **assente** al momento della query.
- `public.nextway_lead_conversion_requests`: **assente** al momento della query.
- `supabase_migrations.schema_migrations`: non disponibile nel contesto verificato. Non è quindi possibile dedurre da questa diagnostica quali versioni di migrazione risultino registrate; l'assenza di tale tabella non dimostra da sola che una specifica migrazione sia stata o non sia stata applicata.
- Il risultato è stato fornito dall'utente l'11 novembre 2026; non sono stati letti o modificati record applicativi.

### File diagnostici e migrazioni correlate
- Diagnostica live corretta: `supabase/diagnostics/nextway_crm_live_status_readonly.sql` — https://github.com/servellodm-a11y/misura-test-benessere/blob/main/supabase/diagnostics/nextway_crm_live_status_readonly.sql
- Nuova diagnostica prerequisiti: `supabase/diagnostics/nextway_crm_prerequisites_readonly.sql` — https://github.com/servellodm-a11y/misura-test-benessere/blob/main/supabase/diagnostics/nextway_crm_prerequisites_readonly.sql. Restituisce un unico JSON su colonne di archiviazione, vincoli di stato, tabelle correlate (attività, conversioni, idempotenza) e firme delle RPC. **Non risulta ancora eseguita dall'utente** in questa sessione.
- Revisione statica dei file SQL presenti nel repository:
  - `20261110000800_nextway_leads_soft_archive.sql`: aggiunge `archived_at`, `archived_by`, `archive_reason`, vincolo, indici e trigger.
  - `20261110001200_nextway_lead_activities.sql`: crea la tabella delle attività e le policy owner/admin.
  - `20261110001300_nextway_lead_lifecycle.sql`: estende il vincolo degli stati Lead, incluso `In valutazione`.
  - `20261110001400_nextway_lead_conversion_requests.sql`: crea le richieste di conversione; dipende dai campi di archiviazione e dallo stato `In valutazione`.
  - `20261110001100_nextway_lead_creation_idempotency.sql`: crea la tabella e la RPC idempotente. Nella copia attualmente esaminata, il corpo della funzione `nextway_prune_lead_creation_requests()` usa il delimitatore singolo `as $` / `$;` anziché una coppia di delimitatori PostgreSQL validi `$$`; correggere e sottoporre a validazione statica prima di proporre l'applicazione.
- Le assenze live delle tabelle attività e conversioni sono evidenze dirette; non provano da sole lo stato delle migrazioni 008, 011 o 013. Per questi prerequisiti occorre il risultato della nuova diagnostica.

### Stato aggiornato
- Lead core e policy owner/admin: **COMPLETATO E VERIFICATO** limitatamente a esistenza tabella, RLS e quattro policy restituite dalla query dell'utente.
- FORCE RLS su `nextway_leads`: **NON ATTIVO**; non è stato classificato come difetto senza una specifica necessità architetturale.
- Tabella attività Lead: **DA COMPLETARE** (assente nella verifica live).
- Tabella richieste conversione: **DA COMPLETARE** (assente nella verifica live).
- Colonne archive e vincolo degli stati live: **DA VERIFICARE** con la diagnostica prerequisiti.
- Tabella idempotenza Lead e firma RPC sottostante: **DA VERIFICARE** con la diagnostica prerequisiti.
- Migrazioni 008–014: **NON AUTORIZZATE ALL'APPLICAZIONE** finché non siano verificati prerequisiti, corretto il delimitatore della migrazione 011 e preparato un ordine controllato.
- Deploy Netlify, deploy Edge Functions e test runtime PostgreSQL: **NON VERIFICATI**; nessuna attività di deploy eseguita.

### CI e cronologia recente
- La run GitHub Actions #229 (`43060090578`) è stata riletta: **SUCCESS**. Sono passati i controlli statici NEXTWAY, contratti di sicurezza delle Edge Functions e delle RPC, Knowledge Base, workspace/membership/RLS, Lead creation workspace-aware, AI Setter workspace selector, `node --check nextway-setter.js` e cinque `deno check` delle Edge Functions.
- La run #222 (`43059792643`) era fallita perché un test statico richiedeva la policy `nextway_setter_messages_workspace_manage`, successivamente rimossa per mantenere la scrittura dei messaggi tramite RPC protetta. La correzione è stata verificata dalla run #229.
- La CI resta una validazione statica e di type-check: non applica le migrazioni e non prova RLS o funzioni contro il database live. Il dettaglio della revisione workspace/storage e del preflight già eseguito resta nel registro cronologico più sotto.

### Registro cronologico del MASTER
- 11-11-2026 — aggiunti risultato della diagnostica CRM live fornito dall'utente, correzione dell'errore `42P01`, riferimenti ai due file diagnostici, dipendenze delle migrazioni 008–014, anomalia statica del delimitatore nella migrazione 011, stato dei componenti e prossimo passo. Aggiornamento esclusivamente documentale.

### Prossimo passo operativo preciso
1. Eseguire in Supabase SQL Editor `supabase/diagnostics/nextway_crm_prerequisites_readonly.sql` e conservare il JSON completo.
2. Sulla base del risultato, verificare campi `archived_*`, vincolo status, tabella `nextway_lead_creation_requests` e firma di `nextway_create_lead_with_conversation`.
3. Correggere in un intervento separato la migrazione 011 e far passare la CI prima di qualsiasi applicazione.
4. Solo dopo il preflight, preparare una sequenza di migrazioni dipendente dallo schema effettivo. Non applicare in blocco né presumere che la migrazione history sia disponibile.

---

# MASTER NEXTWAY

## AGGIORNAMENTO OPERATIVO — 10 NOVEMBRE 2026 (CRM conversioni assistite e stato validazione)

- Aggiunto nel CRM un flusso di conversione assistita Lead → cliente/partner: richiesta collegata al proprietario del Lead, sponsor proposto uguale al proprietario, invio alla coda di revisione `platform_admin` e nessuna creazione automatica di account o profili.
- Versionati la migrazione `20261110001400_nextway_lead_conversion_requests.sql`, l'API cloud, la UI del Lead, la coda amministrativa e la diagnostica read-only `nextway_conversion_schema_readonly.sql`. La migrazione non risulta applicata a Supabase.
- La revisione è progettata come decisione amministrativa singola e immutabile; la UI richiede un motivo per il rifiuto. La migrazione deve ancora essere corretta: il body della funzione trigger usa il delimitatore `as $ ... $;` invece di `as $ ... $;`; non applicare la migrazione in questo stato. Inoltre il vincolo del motivo di rifiuto è verificato nel client, ma non è imposto dal database.
- GitHub Actions run #100 (`42811158172`) è **FAILURE**: il validatore statico cerca una vecchia espressione `if(!safeHttpUrl(x.url))` che non corrisponde più alla UI corrente, che usa `sourceUrl=safeHttpUrl(x.url)`. Il job si interrompe prima del type-check Deno, che risulta skipped. Il codice applicativo non è stato modificato in questa attività documentale.
- In questa sessione non è disponibile un connettore Supabase: schema live, policy effettive, applicazione della migrazione, deploy e secrets non sono stati interrogati. Nessun deploy o cambiamento database è stato eseguito.

## AGGIORNAMENTO OPERATIVO PRECEDENTE — 10 NOVEMBRE 2026 (integrazione frontend AI Setter)

- Aggiunto `nextway-setter.js`: interfaccia AI Setter con creazione prospect/conversazione tramite RPC `nextway_create_lead_with_conversation`, selezione conversazioni esistenti e generazione di bozze.
- Aggiornato `nextway-cloud.js`: espone al modulo Setter il client Supabase autenticato e la configurazione già esistente, senza duplicare login o memorizzare password.
- Aggiornato `nextway-ai.html`: carica il nuovo modulo e aggiunge il collegamento alla sezione AI Setter.
- La UI chiama l'endpoint precedentemente indicato dall'utente: `/functions/v1/rapid-function`. L'endpoint effettivo deve ancora essere confermato con un test live; non è stato effettuato alcun deploy manuale della Edge Function.
- La bozza viene mostrata e copiata; non esiste invio automatico né pulsante di invio.
- Modifiche salvate su GitHub `main`. Deploy Netlify e test end-to-end non ancora verificati.
- Prossimo passo: verificare deploy Netlify, login, RPC, endpoint AI Setter e salvataggio della bozza con una conversazione di test controllata. Non ripetere verifiche generiche di RLS già effettuate.


Ultimo aggiornamento: 11 novembre 2026
Repository: https://github.com/servellodm-a11y/misura-test-benessere
Branch di riferimento: main
Scopo: punto unico di continuità del progetto. Questo documento distingue sempre ciò che è stato letto nel repository, ciò che è stato riferito nelle conversazioni e ciò che resta da verificare nell'ambiente operativo.

## 1. Regole di lavoro

- Procedere in sequenza: concluso un compito, avviare il successivo senza chiedere un'autorizzazione per ogni passaggio ordinario.
- Non ripetere verifiche già svolte se non sono necessarie per una decisione o per un rischio concreto.
- Non chiedere all'utente dati già presenti nel contesto.
- Non dichiarare completati deploy, test, configurazioni o modifiche senza riscontro.
- Distinguere: **COMPLETATO E VERIFICATO**, **ESEGUITO MA NON VERIFICATO**, **DA COMPLETARE**, **BLOCCATO**.
- Nessuna modifica distruttiva a database, account, configurazioni o dati senza una verifica preventiva e, se irreversibile o con impatto esterno, conferma esplicita.
- Mai inserire nel repository credenziali, token, chiavi segrete o service-role key.

## 2. Obiettivo e principi architetturali

NEXTWAY è una piattaforma modulare, multiutente e multi-settore. La prima applicazione operativa supporta l'attività Zinzino; il nucleo deve restare indipendente dal marchio e consentire futuri moduli aziendali.

L'assistente si chiama **NEXTWAY AI Assistant**. L'AI Setter lavora in modalità assistita: prepara ricerche, analisi e bozze; approvazione e invio restano sotto controllo umano. Non deve inviare messaggi autonomamente.

Principi:
- un profilo unico per persona, con interessi e opportunità separati per settore;
- separazione dei dati per proprietario/partner;
- controllo centrale del ruolo `platform_admin`;
- fonti approvate e tracciabili per le risposte AI;
- protezione dei dati personali, minimizzazione e gestione di finalità/consensi;
- nessuna diagnosi, prescrizione o promessa di risultato sanitario/economico;
- nessuna service-role key nel browser.

## 3. Repository e pubblicazione

- Repository: `servellodm-a11y/misura-test-benessere`
- Branch predefinito verificato: `main`
- Repository pubblico; permessi GitHub disponibili alla connessione corrente: admin/maintain/push.
- Frontend Netlify noto: `https://misura-test-benessere.netlify.app` (deploy da GitHub, riferimento conversazionale; lo stato del deploy live non è stato verificato in questo aggiornamento).
- File principali presenti nel repository:
  - `index.html`
  - `nextway-ai.html`
  - `nextway-cloud.js`
  - `nextway-dashboard.html`
  - `nextway-ricerca.html`
  - `nextway-motore-ricerca.html`
  - `nextway-analisi.html`
  - `NEXTWAY-CLOUD-SETUP.md`
  - `docs/NEXTWAY-AI-ASSISTANT-ARCHITETTURA.md`
  - `supabase/nextway_leads.sql`
  - `supabase/migrations/20261105000100_nextway_ai_assistant_foundation.sql`
  - `supabase/diagnostics/nextway_schema_audit.sql`
  - `supabase/functions/nextway-search/index.ts`

## 4. Stack e ambiente

- Frontend: HTML/CSS/JavaScript statico.
- Hosting: Netlify.
- Backend/database/auth: Supabase.
- Supabase project ref riferito nel lavoro: `obqwbtlltxjfeirstsya`; progetto indicato come `nextway-platform`.
- Supabase piano Free (riferito dall'utente; stato piano non ricontrollato in questo aggiornamento).
- Ricerca web prevista: Tavily tramite Edge Function `nextway-search`.
- Integrazione AI: OpenAI prevista per AI Setter; disponibilità/configurazione effettiva delle chiavi e del modello non verificata.
- WhatsApp Business Platform: architettura prevista, non risulta ancora attivata secondo la specifica architetturale del 5 novembre 2026.

## 5. Modello utenti e autorizzazioni

Ruoli previsti/ricordati:
- `platform_admin`
- `director`
- `team_leader`
- `sponsor`
- `partner`

Requisito funzionale: ogni partner deve vedere e gestire solo i propri lead/clienti, secondo le policy; l'amministratore di piattaforma deve poter gestire l'intera organizzazione. Non presumere che director/team_leader/sponsor abbiano accesso trasversale: deve essere definito e verificato esplicitamente.

Profilo amministratore riportato nel lavoro:
- UUID: `0c15585e-aa21-4ec3-917d-25f4ac0a5ae6`
- ruolo: `platform_admin`
Questo identificativo è un dato tecnico interno, non una credenziale.

## 6. Database Supabase: stato noto

### Tabelle iniziali (contesto conversazionale)
- `profiles`
- `partner_details`
- `clients`

La tabella `clients` è stata descritta con 11 colonne, incluse identità, `partner_profile_id`, fonte, stato e timestamp. `partner_details` include sponsor, lato team e lingua. `profiles` contiene i profili/ruoli. RLS risultava attiva sulle tre tabelle iniziali secondo verifiche precedenti riferite nelle conversazioni; lo stato live non è stato interrogato in questo aggiornamento.

### Lead
- `public.nextway_leads`: SQL di migrazione presente in `supabase/nextway_leads.sql`.
- Il README descrive RLS e isolamento per `owner_profile_id = auth.uid()`, con accesso completo `platform_admin`.
- Il README segnala che la migrazione prepara la tabella e che i test con due partner e un admin sono necessari.
- Nella conversazione del 10 novembre l'utente ha confermato che non ci sono lead né conversazioni per il profilo admin. Le query eseguite avevano restituito zero righe su `nextway_leads` e `nextway_setter_conversations`. Non ripetere queste query senza una ragione tecnica concreta.

### AI Setter: conversazioni e messaggi
- `nextway_setter_messages`: campi verificati in conversazione: `conversation_id`, `owner_profile_id`, `direction`, `content`, `message_type`, `ai_generated`, `approved_by`, `sent_at`, `created_at`.
- `nextway_setter_conversations`: tabella interrogata nella sessione del 10 novembre; nessuna conversazione presente per il profilo admin.
- RPC `public.nextway_create_lead_with_conversation(...)`: creazione SQL riferita il 9 novembre con esito editor SQL “Success. No rows returned”; definizione e funzionamento live non recuperati in questo aggiornamento. Stato: **ESEGUITO MA NON VERIFICATO**.

### Migrazione fondazione AI
Nel repository esiste `supabase/migrations/20261105000100_nextway_ai_assistant_foundation.sql`, che propone tabelle `nw_contacts`, `nw_contact_channels`, `nw_opportunity_modules`, `nw_contact_interests`, `nw_contact_skills`, `nw_contact_opportunities`, `nw_consent_records`, `nw_conversations`, `nw_messages`, `nw_knowledge_sources`, `nw_handoffs`.
La migrazione si definisce draft/additiva e abilita RLS senza concedere accesso ai client browser. Il documento architetturale dice di verificare schema e RLS prima di eseguirla. **Non risulta provato che questa migrazione sia stata eseguita sul progetto Supabase live. Non eseguirla automaticamente.**

## 7. Edge Functions e servizi

### `nextway-search`
- Codice presente nel repository: `supabase/functions/nextway-search/index.ts`.
- Il documento `NEXTWAY-CLOUD-SETUP.md` descrive chiamata autenticata, ricerca Tavily, sincronizzazione e lettura dei lead.
- Setup documentato: secret `TAVILY_API_KEY`, `NEXTWAY_ALLOWED_ORIGINS=https://misura-test-benessere.netlify.app`, runtime `SUPABASE_URL` e chiave pubblicabile/anon.
- Il documento segnala che sincronizzazione automatica degli aggiornamenti e cancellazione bidirezionale non sono implementate.
- Deploy/configurazione live e test reale non verificati in questo aggiornamento.

### `nextway-ai-setter` e `hyper-api`
- Pubblicazione di queste funzioni è stata riferita nelle conversazioni.
- Il codice della funzione `nextway-ai-setter` è stato condiviso in chat e usa `@supabase/supabase-js@2`; obiettivi: `first_contact`, `follow_up`, `reply`, `presentation`, `appointment`.
- Flusso progettato: autenticazione JWT, validazione, lettura lead e ultime 20 righe, generazione AI, salvataggio bozza.
- Nessun invio autonomo.
- Il codice completo non è stato verificato nel repository in questo aggiornamento. Endpoint effettivi citati in precedenza (`rapid-function`, `rapid-function2`) non devono essere confusi con il nome visualizzato: recuperare l'URL effettivo dal deploy/configurazione prima di usarlo.
- Dashboard con invocazioni zero era stata riportata: significa che non risultavano chiamate, non che la funzione sia stata testata con successo.
- API key e modello OpenAI configurati non verificati.

## 8. Frontend e sincronizzazione cloud

Il documento `NEXTWAY-CLOUD-SETUP.md` afferma che:
- `nextway-ai.html`, `nextway-ricerca.html` e `nextway-motore-ricerca.html` caricano `nextway-cloud.js`;
- il modulo prevede URL Supabase e publishable key, login email/password, chiamata autenticata a `nextway-search`, sincronizzazione dei lead locali e lettura dei lead consentiti da RLS;
- URL e publishable key sono salvati in localStorage; la password non viene salvata;
- gli aggiornamenti dei record già sincronizzati e la cancellazione bidirezionale non sono ancora sincronizzati automaticamente.
Il documento riferisce una verifica sintattica JavaScript delle tre pagine e del modulo; non prova il deploy Netlify o il funzionamento end-to-end.

## 9. Diagnostica e sicurezza

- È presente `supabase/diagnostics/nextway_schema_audit.sql`: query dichiarata read-only che restituisce colonne, RLS, policy e foreign key dello schema public.
- Ultimo commit GitHub visibile al 10 novembre: `f30f1f03933a3cf8b73e49aa3dd4dcc6df60d250`, messaggio “Add read-only Supabase schema audit query”, datato 5 novembre 2026.
- Commit precedenti visibili includono schema iniziale AI Assistant, architettura iniziale, hardening parsing secret e documentazione cloud.
- Verifiche conversazionali del 9 novembre hanno riguardato policy RLS di `nextway_leads`; l'utente ha confermato esito positivo dei controlli mostrati. Non estendere tale esito ad altre tabelle o a test multiutente non effettuati.
- Il test di isolamento effettivo richiede account distinti (almeno due partner e un platform_admin); non è ancora documentato come completato.

## 10. Registro operativo sintetico

| Data | Operazione | Esito / stato |
|---|---|---|
| 05-11-2026 | Commit architettura e schema iniziale NEXTWAY AI Assistant | Presente nel repository |
| 05-11-2026 | Modulo frontend cloud e documentazione setup | Presenti nel repository; end-to-end non dimostrato |
| 05-11-2026 | Migrazione fondazione AI Assistant | File presente; esecuzione live non verificata |
| 05-11-2026 | Query diagnostica read-only schema | File presente nel repository |
| 09-11-2026 | Policy RLS lead e RPC creazione lead/conversazione | Verifiche e creazione riferite in chat; RPC da verificare |
| 10-11-2026 | Query lead e conversazioni per profilo admin | Zero righe; assenza record confermata dall'utente |
| 10-11-2026 | Creazione del presente MASTER | Da confermare dopo il commit e la rilettura GitHub |

## 11. Stato per componente

| Componente | Stato |
|---|---|
| Repository GitHub e branch main | **COMPLETATO E VERIFICATO** |
| Documentazione architettura iniziale | **COMPLETATO E VERIFICATO** (file nel repository) |
| Frontend NEXTWAY | **ESEGUITO MA NON VERIFICATO** end-to-end |
| Modulo `nextway-cloud.js` | **ESEGUITO MA NON VERIFICATO** end-to-end |
| SQL `nextway_leads.sql` | **PRESENTE NEL REPOSITORY**; applicazione live da verificare se necessaria |
| Migrazione `nw_*` | **DA COMPLETARE** solo dopo audit e decisione |
| Edge Function `nextway-search` | **PRESENTE NEL REPOSITORY**; deploy/configurazione/test live da verificare |
| Edge Function `nextway-ai-setter` | **SORGENTE VERSIONATO** nel repository; deploy e configurazione live non verificati |
| Tabelle lead/conversazioni | **NESSUN RECORD** per il profilo admin nelle query del 10 novembre |
| RPC creazione lead/conversazione | **ESEGUITO MA NON VERIFICATO** |
| Test RLS con due partner e admin | **DA COMPLETARE** |
| WhatsApp Business Platform | **DA COMPLETARE**; non risulta attivata |
| Flusso conversione assistita Lead → cliente/partner | **ESEGUITO MA NON VERIFICATO** nel runtime; sorgenti presenti, migrazione non applicata e CI fallita |
| Diagnostica read-only conversione | **COMPLETATO E VERIFICATO** come file nel repository; esecuzione su Supabase non verificata |
| Validazione GitHub Actions | **BLOCCATO** da asserzione statica non allineata alla UI; type-check Deno saltato nel run più recente |
| MASTER NEXTWAY | **COMPLETATO E VERIFICATO** dopo aggiornamento e rilettura GitHub |

## 12. Prossimo percorso operativo

1. Correggere il validatore statico: sostituire l'asserzione obsoleta sull'URL con un controllo coerente con `sourceUrl=safeHttpUrl(x.url)` e con il rendering sicuro attuale.
2. Correggere la migrazione `20261110001400_nextway_lead_conversion_requests.sql`: usare un delimitatore PostgreSQL valido `$ ... $` per la funzione trigger e imporre anche lato database il motivo obbligatorio quando `status='rejected'`.
3. Rilanciare GitHub Actions e verificare che passino sia `Validate NEXTWAY audit` sia `Type-check AI Setter Edge Function`; non considerare superato il controllo finché il run non è `success`.
4. Eseguire in Supabase la diagnostica read-only `supabase/diagnostics/nextway_conversion_schema_readonly.sql` e verificare schema, foreign key, indici, RLS, policy e grants effettivi.
5. Confrontare la migrazione corretta con lo schema live e applicarla solo in un intervento separato, controllato e autorizzato; questa attività documentale non modifica il database.
6. Testare il flusso con partner proprietario e `platform_admin`: richiesta valida, duplicato Lead/email, Lead archiviato o fuori fase, rifiuto con motivo, rifiuto senza motivo via API, revisione ripetuta e nuova richiesta dopo rifiuto.
7. Verificare che la revisione `ready_for_activation` non crei ancora account Auth, `profiles`, `partner_details` o `clients`; progettare l'attivazione come processo separato con controlli idempotenti.
8. Riprendere i test AI Setter: confronto sorgente live/endpoint, schema e RLS conversazioni/messaggi, generazione e salvataggio bozza; poi collegamento frontend. Nessun invio automatico.

## 13. Limiti di questa fotografia

Questa versione è stata compilata confrontando i file accessibili nel repository GitHub e il contesto conversazionale disponibile al 10 novembre 2026. Non è una scansione live completa di Supabase, Netlify, OpenAI, Tavily o Meta. Le informazioni conversazionali sono esplicitamente indicate come tali. Aggiornare lo stato solo dopo nuove evidenze.


## 14. Integrazione AI Setter — confronto repository/conversazioni (10 novembre 2026)

Recupero dalla conversazione del 9 novembre:
- La funzione è elencata in Supabase con nome `nextway-ai-setter`, ma l'endpoint effettivo mostrato all'utente era `/functions/v1/rapid-function`. Non chiamarla usando il nome visualizzato finché l'URL reale non è verificato.
- Metodo previsto: POST/OPTIONS; autenticazione Bearer JWT tramite `supabase.auth.getUser`.
- Variabili riportate come presenti dall'utente: `OPENAI_API_KEY`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`. `OPENAI_MODEL` risultava assente e il codice ricordato usava default `gpt-4o-mini`. Stato attuale dei secrets non interrogato.
- Il codice ricordato usa OpenAI Responses API e le tabelle `nextway_setter_conversations`, `nextway_leads`, `nextway_setter_messages`; recupera le ultime 20 comunicazioni.
- Output JSON previsto: `message`, `strategy`, `objective`, `tone`, `next_step`; obiettivi ammessi `first_contact`, `follow_up`, `reply`, `presentation`, `appointment`.
- Output finale include `sent:false` e `approved:false`; salva esclusivamente una bozza. Nessun invio automatico.

Confronto con il repository:
- La directory `supabase/functions` contiene solo `nextway-search`; non contiene `nextway-ai-setter`.
- La ricerca dei riferimenti `nextway-ai-setter`, `nextway_setter_conversations` e `nextway_create_lead_with_conversation` nel codice indicizzato del repository non ha restituito risultati.
- `nextway-cloud.js` chiama `/functions/v1/nextway-search`; non contiene un collegamento alla funzione AI Setter.
- Quindi la funzione AI Setter è stata riferita come pubblicata in Supabase, ma il suo codice non è versionato nel repository consultato e l'integrazione dal frontend non risulta implementata in questo file.

Stato aggiornato:
- Funzione AI Setter in Supabase: **ESEGUITO MA NON VERIFICATO** (esistenza riferita, codice/endpoint live non interrogati).
- Codice versionato AI Setter: **COMPLETATO E VERIFICATO** come copia del sorgente fornito dall'utente il 10 novembre; non equivale a verifica della versione live.
- Collegamento frontend al generatore di bozze: **DA COMPLETARE**.
- Secrets: **RIFERITI DALL'UTENTE, NON VERIFICATI LIVE**.
- Il 10 novembre l'utente ha fornito il codice completo. È stato salvato in `supabase/functions/nextway-ai-setter/index.ts` e documentato in `supabase/functions/nextway-ai-setter/README.md`. Il codice archiviato è quello ricevuto, non è stato dichiarato identico al deploy live.
- Prossimo intervento: verificare il sorgente live, l'endpoint effettivo, lo schema e le policy delle tabelle conversazioni/messaggi. Non cambiare endpoint e non effettuare deploy senza verifica.


## 15. Audit codice frontend/cloud e Edge Function ricerca (10 novembre 2026)

### `nextway-search` nel repository
- File `supabase/functions/nextway-search/index.ts` presente e letto integralmente.
- Endpoint documentato: `POST /functions/v1/nextway-search`.
- Verifica origine tramite `NEXTWAY_ALLOWED_ORIGINS`; gestione preflight OPTIONS; accetta solo POST.
- Richiede Bearer token, valida l'utente con `supabase.auth.getUser(token)).
- Richiede `SUPABASE_URL`, una publishable/anon key e `TAVILY_API_KEY`; supporta anche `SUPABASE_PUBLISHABLE_KEYS`.
- Limita a 1–5 query, 400 caratteri per query e 1–10 risultati; chiama Tavily basic e restituisce risultati senza inserire lead.
- Nessuna service-role key usata nel codice letto.
- README funzione specifica test obbligatori: utente autenticato, query singola/multipla, token scaduto e origine non autorizzata.
- La presenza del codice nel repository non dimostra che la funzione sia distribuita o configurata live.

### Coerenza sincronizzazione Lead
- Confrontati i campi del payload di `nextway-cloud.js` con la definizione in `supabase/nextway_leads.sql`.
- Tutti i campi del payload esaminati risultano dichiarati nello schema SQL: `owner_profile_id`, `display_name`, `profession`, `company_brand`, `location`, `category`, `partner_type`, `discovery_mode`, `public_signal`, `source_name`, `source_url`, `public_evidence`, `verified_at`, `identity_check`, `qualification`, i cinque punteggi, `status`, `notes`.
- Questo è un controllo statico repository-to-repository, non un test di inserimento sul database live.
- Le pagine `nextway-ai.html`, `nextway-ricerca.html` e `nextway-motore-ricerca.html` includono lo script Supabase JS e `/nextway-cloud.js`.- Nota UI da rivedere: `nextway-ai.html` contiene ancora un avviso che descrive l'archivio come solo locale e non sincronizzato tra dispositivi, mentre il modulo cloud offre configurazione, login, sincronizzazione e lettura cloud. La sincronizzazione resta manuale e non completa per aggiornamenti/cancellazioni. Non modificato in questo passaggio.

### Blocco recupero codice AI Setter
- Gli strumenti collegati disponibili in questa sessione consentono lettura/scrittura GitHub, ma non espongono un connettore Supabase per leggere il codice pubblicato, i secrets o l'URL reale della Edge Function.
- Il repository non contiene `supabase/functions/nextway-ai-setter/index.ts`; non è stato possibile recuperare il codice live da Supabase attraverso le connessioni disponibili.
- Non creare un duplicato o una versione ricostruita da ricordi: potrebbe divergere dalla funzione attualmente pubblicata.
- Azione minima richiesta all'utente per sbloccare il passo: in Supabase aprire Edge Functions, selezionare `nextway-ai-setter` e copiare qui il contenuto completo di `index.ts` (non copiare né condividere secrets o valori delle chiavi). Se il pannello mostra solo l'endpoint, riportare anche il nome/URL visualizzato, oscurando eventuali token.
- Una volta ricevuto il codice, confrontarlo con la logica attesa, versionarlo nel repository e aggiornare la documentazione. Nessuna modifica alla funzione live prima della revisione.

Stato di questo audit:
- Lettura statica del codice `nextway-search`: **COMPLETATO E VERIFICATO**.
- Coerenza dei campi sync con SQL nel repository: **COMPLETATO E VERIFICATO** (solo statica).
- Test end-to-end Supabase/Netlify: **DA COMPLETARE**.
- Recupero sorgente live `nextway-ai-setter`: **BLOCCATO** dall'assenza di accesso Supabase nella sessione.


## 16. Sorgente AI Setter ricevuto e versionato (10 novembre 2026)

### File aggiunti al repository
- `supabase/functions/nextway-ai-setter/index.ts`: copia integrale del codice incollato dall'utente in chat.
- `supabase/functions/nextway-ai-setter/README.md`: contratto richiesta/risposta, variabili d'ambiente, flusso previsto, controlli pre-deploy e limiti noti.
- Commit di aggiunta sorgente: `849f52eb089026909071b23c660b97f675ef90be`.
- Commit di documentazione: `c972006ecad48456b3c13ff8d834d08ddbe092f5`.

### Revisione statica iniziale del codice ricevuto
Aspetti positivi:
- Autenticazione Supabase tramite Bearer JWT e `auth.getUser(token)`.
- Uso del client Supabase con il JWT dell'utente; non è presente una service-role key.
- Lettura di conversazione, prospect e storico tramite RLS.
- Recupero massimo delle ultime 20 comunicazioni.
- Generazione strutturata tramite OpenAI Responses API e schema JSON.
- Inserimento come bozza con `direction: "outgoing"`, `ai_generated: true`, `approved_by: null`, `sent_at: null`.
- Risposta esplicita `sent: false` e `approved: false`; nessuna chiamata di invio esterno nel codice.

Rilievi da risolvere/verificare:
1. CORS attualmente consente `Access-Control-Allow-Origin: *`; restringere agli origin NEXTWAY previsti, coerentemente con la funzione `nextway-search`.
2. Non è presente rate limiting applicativo; valutare limiti per utente e per finestra temporale per contenere abuso e costi OpenAI.
3. Non sono imposti limiti espliciti alla dimensione del body e ai campi testuali di lead/storico inseriti nel contesto.
4. Non viene controllato lo stato della conversazione prima della generazione; definire il comportamento per conversazioni chiuse/archiviate.
5. Le policy RLS e lo schema effettivo di `nextway_setter_conversations` e `nextway_setter_messages` non sono presenti nei file SQL recuperati in questo audit: non si può certificare che SELECT/INSERT funzionino né che l'ownership sia coerente.
6. Non è stato verificato che la policy INSERT impedisca di associare un messaggio a un proprietario non autorizzato, mantenendo l'eccezione amministratore solo dove voluta.
7. Il codice intercetta lo stato OpenAI `incomplete` e l'assenza di output; gli errori del provider vengono ricondotti a 500 generico. Da testare anche refusal, timeout e risposte non conformi.

### Stato e limiti
- Sorgente ricevuto e salvato nel repository: **COMPLETATO E VERIFICATO** (copia del testo ricevuto).
- README e istruzioni operative: **COMPLETATO E VERIFICATO** (file aggiunto).
- Identità tra sorgente archiviato e versione distribuita su Supabase: **DA VERIFICARE**.
- Endpoint effettivo: **DA VERIFICARE**; non usare un URL dedotto dal nome funzione.
- Schema e policy RLS conversazioni/messaggi: **DA VERIFICARE**.
- Deploy, secrets e test live: **NON ESEGUITI**.
- Integrazione dal frontend NEXTWAY: **DA COMPLETARE** solo dopo verifica del backend e dell'endpoint.

### Prossimo percorso
1. Recuperare dal pannello Supabase il sorgente live e confrontarlo con il file archiviato.
2. Recuperare/verificare schema, foreign key e policy RLS delle due tabelle conversazioni e messaggi.
3. Correggere il codice in un'unica revisione controllata dopo aver chiarito i rilievi; non fare patch ripetitive non testate.
4. Testare generazione e salvataggio bozza con account autorizzato, account partner diverso, token scaduto e conversazione non accessibile.
5. Solo dopo, collegare il frontend e testare approvazione manuale; mantenere disabilitato qualsiasi invio automatico.


## 17. Controllo ciclo di vita Lead e sincronizzazione (10 novembre 2026)

### Esiti dell'audit statico
- Il file `supabase/nextway_leads.sql` definisce RLS per SELECT/INSERT/UPDATE/DELETE: il proprietario gestisce i propri Lead; `platform_admin` può gestire tutti i Lead.
- La policy UPDATE usa sia `USING` sia `WITH CHECK`: un partner non può trasferire il Lead cambiando `owner_profile_id`, perché il nuovo proprietario deve restare l'utente autenticato. L'amministratore può effettuare un trasferimento.
- L'indice univoco impedisce URL duplicati per lo stesso proprietario, normalizzati con `lower(btrim(source_url))`.
- Il frontend sincronizzava solo nuovi record e saltava quelli già dotati di `cloud_id`: le modifiche successive restavano locali.
- La cancellazione dal browser rimuove soltanto la copia locale; non cancella il record Supabase.
- La lettura cloud rispetta RLS, ma il merge locale non è ancora una sincronizzazione conflitti-aware tra dispositivi.
- La RPC `nextway_create_lead_with_conversation` non risulta presente nelle migrazioni versionate: la sua definizione effettiva e le policy delle tabelle conversazioni devono essere verificate nel progetto Supabase prima di certificare il flusso completo Lead+conversazione.

### Modifiche apportate al repository
- Migrazione `supabase/migrations/20261110000800_nextway_leads_soft_archive.sql`: aggiunge `archived_at`, `archived_by`, `archive_reason`, indici per Lead attivi/archiviati e trigger per valorizzare/azzerare i metadati di archiviazione. Non cancella fisicamente i record.
- `nextway-cloud.js`: la sincronizzazione aggiorna i record già collegati tramite `cloud_id` e inserisce quelli nuovi. Gli aggiornamenti non cambiano `owner_profile_id`; RLS resta il controllo effettivo sull'autorizzazione.
- Piano di collaudo aggiornato con test per Partner A, Partner B, platform_admin, archiviazione, ripristino, duplicati, conflitti e cancellazione locale/cloud.

### Limiti e stato
- Audit statico schema RLS Lead: **COMPLETATO**; le policy nel file SQL sono coerenti con proprietà individuale e amministratore.
- Sincronizzazione push di nuovi Lead e aggiornamento record collegati: **CODICE AGGIORNATO**, non testato contro Supabase live.
- Archiviazione logica: **MIGRAZIONE PREPARATA**, non applicata a Supabase e non ancora esposta da un comando UI dedicato.
- Ripristino, conflitti multi-dispositivo e sincronizzazione offline: **DA IMPLEMENTARE/TESTARE**.
- Cancellazione cloud: non eseguita dal pulsante locale; resta distinta dalla cancellazione fisica amministrativa.
- RPC Lead/conversazione e isolamento RLS conversazioni: **DA VERIFICARE LIVE**.
- Nessun deploy Netlify o Supabase effettuato in questo controllo.

### Prossimi controlli
1. Verificare la definizione live della RPC `nextway_create_lead_with_conversation` e la coerenza dei campi/foreign key.
2. Preparare UI esplicita per archiviazione/ripristino e indicatore di sincronizzazione, senza confondere cancellazione locale e cloud.
3. Definire risoluzione conflitti tra modifiche provenienti da dispositivi diversi.
4. Eseguire i test RLS con account distinti Partner A, Partner B e platform_admin dopo applicazione controllata delle migrazioni.


## 18. Gestione UI archiviazione e ripristino Lead (10 novembre 2026)

- `nextway-cloud.js` espone ora `archiveLead(cloudId, reason)` e `restoreLead(cloudId)` tramite sessione Supabase autenticata. Le operazioni aggiornano `archived_at` e `archive_reason`; `archived_by` resta gestito dal trigger database della migrazione 008.
- `nextway-ai.html` aggiunge filtro Lead attivi/archiviati/tutti e comando Archivia/Ripristina. Il comando è disponibile solo per record con `cloud_id`: un Lead solo locale deve essere sincronizzato prima. La UI non esegue cancellazioni fisiche cloud.
- Il pull aggiorna lo stato di archiviazione dei record locali già collegati, senza sovrascrivere gli altri campi modificati localmente. Non è ancora una risoluzione generale dei conflitti multi-dispositivo.
- I conteggi principali escludono gli archiviati e il filtro predefinito mostra i Lead attivi.
- Stato: **CODICE COMMITTATO NEL REPOSITORY**; **NON PUBBLICATO SU NETLIFY**; dipende dalla migrazione 008 non ancora applicata e da test Supabase live non eseguiti. Non considerare archiviazione/ripristino operativi in produzione finché prerequisiti e test non sono completati.


## 19. Sincronizzazione con rilevamento conflitti (10 novembre 2026)

- `nextway-cloud.js` conserva per ogni Lead collegato la versione cloud `cloud_updated_at` e lo stato locale `local_dirty`.
- Il push aggiorna un record esistente solo se il record è marcato come modificato localmente e la versione `updated_at` coincide con quella letta in precedenza. L'UPDATE usa quindi un controllo ottimistico atomico (`WHERE id = ... AND updated_at = ...`). Se nessuna riga viene restituita, il record viene segnalato come conflitto e non viene sovrascritto.
- Il pull aggiorna i campi cloud dei record locali solo quando non risultano modifiche locali pendenti e la versione di base è disponibile. Se il cloud è cambiato mentre esistono modifiche locali, il record viene marcato con `_sync_conflict` e i dati locali restano intatti.
- I Lead creati o modificati tramite il modulo principale e i cambi di stato vengono marcati `local_dirty`. Le operazioni di archiviazione/ripristino registrano la nuova versione `updated_at` restituita da Supabase.
- I record legacy collegati ma privi di versione cloud di base non vengono aggiornati alla cieca: richiedono revisione, perché non è possibile stabilire se la copia locale sia più recente.
- Limite deliberato: non è ancora presente una schermata di risoluzione guidata per scegliere tra versione locale e cloud; il sistema rileva e conserva il conflitto, ma non applica una scelta automatica.
- Stato: **CODICE COMMITTATO NEL REPOSITORY**; nessun deploy o test runtime effettuato. I test richiedono migrazioni e ambiente Supabase attivo.


## 20. Risoluzione guidata conflitti Lead (10 novembre 2026)

- nextway-cloud.js espone getLeadForConflict(cloudId) per leggere la versione cloud corrente e resolveLeadConflict(cloudId, expectedRemoteUpdatedAt, localRecord) per applicare la scelta locale con UPDATE condizionale su id e updated_at.
- La risoluzione locale è compare-and-swap: se il timestamp cloud è cambiato dopo il confronto, l'UPDATE non restituisce righe e la scelta viene rifiutata senza sovrascrivere il nuovo dato.
- nextway-ai.html aggiunge il confronto affiancato dei campi locali e cloud e due azioni esplicite: conservare la versione cloud oppure conservare quella locale e aggiornarla sul cloud.
- La scelta cloud sostituisce la copia locale con la versione appena letta e azzera local_dirty e _sync_conflict. La scelta locale aggiorna il cloud solo dopo conferma e verifica atomica della versione.
- Se il cloud cambia nuovamente durante la risoluzione, il sistema mostra l'errore e mantiene aperto il conflitto; l'utente può aggiornare il confronto e decidere di nuovo.
- Il confronto mostra valori dei campi principali, evidenziando in grassetto i valori divergenti. La decisione resta manuale; nessuna strategia last-write-wins.

### Stato e limiti
- UI e API di risoluzione: CODICE COMMITTATO NEL REPOSITORY.
- Controllo ottimistico finale sull'UPDATE: IMPLEMENTATO NEL CODICE, non ancora verificato su Supabase live.
- Test runtime con due dispositivi, race condition e ruoli distinti: DA ESEGUIRE.
- Deploy Netlify e Supabase: NON ESEGUITI. Netlify resta in attesa del ripristino crediti del 4 dicembre 2026.
- La funzione locale/cloud non deve essere considerata operativa in produzione fino ad applicazione delle migrazioni richieste, deploy e collaudo autenticato.


## 21. Cronologia e tracciabilità modifiche Lead (10 novembre 2026)

- Aggiunta la migrazione `20261110000900_nextway_lead_audit_trail.sql` che crea `nextway_lead_audit_logs`.
- Un trigger AFTER INSERT/UPDATE/DELETE su `nextway_leads` registra azione, timestamp, actor_profile_id, proprietario del Lead al momento dell'evento, campi modificati e snapshot precedente/successivo.
- Gli eventi UPDATE vengono registrati solo se cambia almeno un campo diverso da `updated_at`; le modifiche automatiche del solo timestamp non generano rumore.
- La tabella audit non ha FK verso il Lead: una cancellazione fisica del Lead non cancella la cronologia. actor_profile_id usa ON DELETE SET NULL per conservare l'evento anche se un profilo viene eliminato.
- RLS è abilitata. La lettura è consentita al proprietario storico del Lead o a platform_admin; agli utenti authenticated viene concesso SELECT, nessuna policy di scrittura è prevista. Scrittura esclusiva tramite trigger SECURITY DEFINER con search_path fisso; EXECUTE della funzione trigger è revocato.
- `nextway-cloud.js` espone getLeadHistory(cloudId), con query autenticata e limite massimo 50 eventi per Lead.
- `nextway-ai.html` mostra il pannello Cronologia modifiche nelle schede Lead sincronizzate: data/ora, attore (UUID profilo), azione e valori precedenti/successivi dei campi modificati. I dati audit sono inseriti nel DOM con textContent, non con HTML interpretato.

### Stato e limiti
- Migrazione, API e UI: COMMITTATE NEL REPOSITORY.
- Cronologia retroattiva: NON DISPONIBILE. Gli eventi iniziano solo dopo l'applicazione della migrazione e l'attivazione del trigger.
- Identità dell'attore: per ora viene mostrato l'UUID del profilo. Nome leggibile da profili da aggiungere solo dopo verifica certa dello schema profiles live.
- Consultazione: massimo 50 eventi per Lead; paginazione/filtri avanzati non implementati.
- Test runtime RLS, trigger, insert/update/delete e conservazione dopo cancellazione: DA ESEGUIRE su Supabase.
- Migrazione NON applicata; nessun deploy Supabase o Netlify eseguito. Netlify resta in attesa del 4 dicembre 2026.


## 22. Registro attività dell’organizzazione (10 novembre 2026)

- `nextway-cloud.js` aggiunge la vista **Registro attività organizzazione** alla Connessione centrale.
- Il pannello è visibile solo dopo autenticazione e verifica del ruolo `platform_admin` leggendo il profilo corrente. La funzione `getOrganizationActivity()` ripete il controllo del ruolo prima di ogni lettura: la sola visibilità UI non è considerata un controllo di sicurezza.
- La query legge `nextway_lead_audit_logs` e seleziona esclusivamente ID Lead, proprietario, attore, azione, campi modificati, timestamp e nome pubblico del Lead estratto dagli snapshot. Non scarica gli snapshot completi, le note o le evidenze.
- Filtri disponibili: data iniziale, data finale, tipo operazione (INSERT/UPDATE/DELETE) e UUID del profilo proprietario. Ordinamento cronologico decrescente e paginazione a blocchi di 100 eventi.
- Le operazioni di archiviazione/ripristino, quando la migrazione 008 sarà applicata, risultano nel registro come UPDATE con i campi di archiviazione modificati. La risoluzione di un conflitto compare come UPDATE del Lead: non viene inventato un evento separato di conflitto risolto.
- Per i Lead eliminati il nome viene recuperato dallo snapshot precedente; se non disponibile, viene mostrato un identificativo descrittivo neutro.
- I nomi leggibili di partner e operatori sono stati aggiunti successivamente: la risoluzione usa `profiles.full_name` e `partner_details.first_name/last_name`; i dettagli sono documentati nella sezione 25.
- Tutti i contenuti dinamici vengono inseriti con `textContent`; nessuno snapshot o contenuto audit viene interpretato come HTML.

### Stato e limiti

- API, pannello amministrativo e filtri: **COMMITTATI NEL REPOSITORY**.
- Verifica sintattica JavaScript del file `nextway-cloud.js`: SUPERATA dopo l’ultima correzione.
- Query PostgREST, autorizzazioni RLS, visibilità del ruolo, paginazione e resa UI: **DA TESTARE SU SUPABASE**.
- La vista dipende dalla migrazione `20261110000900_nextway_lead_audit_trail.sql`, che non risulta applicata al database live.
- Nessun deploy Netlify o Supabase eseguito. Netlify resta in attesa del ripristino dei crediti il 4 dicembre 2026.


## 23. Minimizzazione degli snapshot audit (10 novembre 2026)

- Nuova migrazione `20261110001000_nextway_audit_data_minimization.sql` sostituisce la funzione trigger `nextway_capture_lead_audit()` mantenendo il trigger esistente.
- I nuovi snapshot INSERT/UPDATE/DELETE escludono i valori di `notes` e `public_evidence`. I nomi dei campi restano in `changed_fields`, così si continua a sapere che un campo è stato modificato senza conservare il suo contenuto nel registro.
- Per rilevare le modifiche UPDATE, il confronto avviene sui record completi in memoria della funzione trigger; vengono persistiti soltanto gli snapshot minimizzati.
- La UI Cronologia Lead mostra un messaggio di valore omesso per questi due campi.
- **Importante:** la migrazione non modifica gli eventi storici già registrati. Gli snapshot precedenti alla migrazione 010 possono ancora contenere quei valori. La loro eventuale redazione richiede una decisione separata e una migrazione esplicitamente approvata.
- Ordine migrazioni: prima `20261110000900_nextway_lead_audit_trail.sql`, poi `20261110001000_nextway_audit_data_minimization.sql`.
- Stato: codice e documentazione nel repository; migrazione non applicata su Supabase; test SQL non eseguiti.


## 24. Controlli statici automatici (10 novembre 2026)

- Aggiunto `scripts/validate-nextway-audit.mjs`, senza dipendenze esterne: controlla parsing JavaScript di `nextway-cloud.js` e degli script inline di `nextway-ai.html`, struttura essenziale della migrazione audit, accesso amministrativo, paginazione e minimizzazione dei nuovi snapshot.
- Aggiunto workflow `.github/workflows/nextway-static-validation.yml`, attivato da modifiche rilevanti su `main` e pull request.
- Il workflow usa Node.js 22 e permessi GitHub in sola lettura (`contents: read`).
- Stato: script e workflow committati; esecuzione GitHub Actions non ancora osservata. I controlli statici eseguiti in questa sessione sono separati dall'esito futuro del workflow.
- Questi controlli non sostituiscono test SQL/Postgres, RLS, Supabase Auth, PostgREST o test browser.

- Prima esecuzione GitHub Actions sul commit `b512b7450da927e04cad12c64d572d0d9ad2711b`: **SUCCESS**; job `validate` e step `Validate NEXTWAY audit` completati senza errori. Questo conferma i soli controlli statici definiti nello script.

- Dopo l'ultima revisione della migrazione 010, GitHub Actions ha eseguito nuovamente il workflow sul commit `d96906a5ba07312e5af1ad9ee97bc27d23e2e14a`: **SUCCESS** (job `validate`).

## 25. Diagnostica schema identità profili (10 novembre 2026)

- Eseguita dall'utente nel SQL Editor Supabase la diagnostica read-only su `information_schema.columns` e sui vincoli FK di `profiles` e `partner_details`.
- Schema verificato: `profiles` contiene `id`, `full_name`, `email`, `role`, `sponsor_id`, `team_leg`, `active`, `created_at`, `updated_at`. `partner_details` contiene `profile_id`, `first_name`, `last_name`, `phone`, `language`, `sponsor_profile_id`, `team_side`, `status`, `created_at`, `updated_at`.
- Relazioni FK verificate: `partner_details.profile_id -> profiles.id`; `partner_details.sponsor_profile_id -> profiles.id`; `profiles.sponsor_id -> profiles.id`.
- Aggiornato `nextway-cloud.js`: il Registro attività organizzazione raccoglie gli ID proprietario e operatore presenti nella pagina di eventi, prova a risolvere i nomi tramite `profiles.full_name` e poi tramite `partner_details.first_name/last_name`, e mostra i nomi al posto degli UUID. Se una lettura dei profili non è autorizzata o un nome non è disponibile, il registro usa un fallback neutro e continua a visualizzare gli eventi. L'ID proprietario resta disponibile come filtro facoltativo.
- La risoluzione dei nomi usa query separate e limitate agli ID effettivamente presenti negli eventi caricati; non recupera email né numeri telefonici.
- Commit codice: `0fd2e88bd95bff97a0640e30d9d830d9af851942`.
- Stato: schema verificato dall'output SQL condiviso dall'utente; codice committato nel repository. Test PostgREST/RLS e browser live ancora da eseguire. Nessun deploy Netlify o Supabase eseguito. Netlify resta in attesa del ripristino dei crediti il 4 dicembre 2026.


## 26. Validazione della risoluzione identità nel registro (10 novembre 2026)

- Esteso `scripts/validate-nextway-audit.mjs` per controllare che la UI usi esclusivamente i campi anagrafici verificati: `profiles.id/full_name` e `partner_details.profile_id/first_name/last_name`.
- I controlli verificano anche l'associazione dei nomi a proprietario e operatore, i fallback quando il nome non è disponibile, il controllo `platform_admin` e l'assenza di selezione di email e telefono nelle query anagrafiche.
- Commit del validatore: `a60517b1d2186e35bbce323c8b73793833dd8b50`.
- GitHub Actions run `42801788640`: **SUCCESS**, job `validate` completato.
- Questo esito conferma parsing e controlli statici; non prova che le query PostgREST siano autorizzate dalle policy RLS live o che la UI funzioni in browser.
- Nessuna migrazione applicata e nessun deploy eseguito.


## 27. Normalizzazione dei nomi nel registro (10 novembre 2026)

- Normalizzato `profiles.full_name` con `trim()` prima di inserirlo nella mappa dei nomi: stringhe vuote o composte da spazi non vengono visualizzate come nomi validi.
- La risoluzione da `partner_details.first_name/last_name` resta prioritaria quando entrambi i campi producono un nome, perché viene applicata dopo il fallback `profiles.full_name`.
- Le query anagrafiche continuano a essere non bloccanti: eventuali errori di lettura non interrompono il registro e producono il fallback neutro.
- Validatore aggiornato per controllare normalizzazione, comportamento non bloccante e fallback.
- Commit codice: `ef431cfdcf10a6c8498b66fe15296ae4db2ee8f1`.
- Commit validatore: `3c7f9027bcb6c17d5a2a5bb177eb68fe71a67c4d`.
- GitHub Actions run `42801908730`: **SUCCESS**, job `validate` e step `Validate NEXTWAY audit` superati.
- Test live PostgREST/RLS e browser ancora da eseguire dopo disponibilità del deploy; nessuna migrazione o pubblicazione eseguita.


## 28. Controlli automatici API archiviazione logica Lead (10 novembre 2026)

- Esteso `scripts/validate-nextway-audit.mjs` per verificare l'API frontend `archiveLead`/`restoreLead`, il timestamp di archiviazione, la cancellazione dei metadati al ripristino, il limite di 500 caratteri per il motivo e i campi restituiti.
- Aggiunti al piano di collaudo i test live per archiviazione, ripristino, audit UPDATE, autorizzazioni owner/admin e assenza di DELETE fisico.
- Commit validatore: `f5a93644d5ac97e5e14787fe3414fd2a7c41f737`.
- Commit piano di test: `886cff668f51f136a8149a1d22b38b51822b27ab`.
- Workflow GitHub Actions run `42802356565`: avviato; esito da verificare.
- Nessuna migrazione applicata e nessun deploy eseguito. I test live restano subordinati a un ambiente Supabase di test e all'applicazione autorizzata delle migrazioni.


## 29. Rifinitura del flusso amministrativo Lead (10 novembre 2026)

- La cronologia del singolo Lead risolve ora il nome dell’operatore tramite i campi verificati di `profiles` e `partner_details`, con fallback neutro e query limitate agli ID presenti negli eventi.
- L’annullamento del prompt del motivo interrompe l’archiviazione: non viene più interpretato come conferma con motivo vuoto.
- Il comando di rimozione dall’archivio locale è stato rinominato **Rimuovi copia locale** e chiarisce che non elimina il record cloud né la cronologia; una sincronizzazione successiva può reimportare il record cloud.
- Il validatore statico controlla questi comportamenti insieme ai controlli esistenti su audit, identità e archiviazione.
- Stato: modifiche committate su GitHub; test statici automatici da verificare dopo il push. Nessuna migrazione Supabase, nessun deploy e nessun test runtime eseguiti.

- Rifinita la scheda Lead: quando il record è archiviato, mostra chiaramente data/ora e motivo dell’archiviazione; se il motivo è assente usa un fallback neutro. Il controllo è incluso nel validatore statico.


## 29. Gestione Lead — protezione sincronizzazione e archivio leggibile (10 novembre 2026)

- La scheda Lead archiviata mostra data e motivo dell'archiviazione.
- Archiviazione/ripristino impediti quando esistono modifiche locali non sincronizzate o un conflitto aperto; evita di marcare come sincronizzati dati non salvati sul cloud.
- Il motivo è limitato a 500 caratteri anche nell'interfaccia; l'utente può annullare la richiesta senza eseguire l'archiviazione.- Rimossa l'assegnazione impropria local_dirty=false dopo la modifica di archiviazione: la funzione non deve nascondere modifiche locali pendenti.
- La cronologia per Lead mostra già il nome dell'operatore dai campi profiles e partner_details; aggiunto controllo statico per questa risoluzione.
- Stato: codice e documentazione salvati su GitHub; validazione GitHub Actions da eseguire. Nessun deploy Netlify e nessuna migrazione Supabase.


## 30. Concorrenza sicura su archiviazione e ripristino (10 novembre 2026)

- Le operazioni di archiviazione/ripristino richiedono la versione cloud aggiornata del Lead.
- UPDATE condizionato su id + updated_at: se il record è stato modificato nel frattempo da un'altra sessione, nessuna modifica viene applicata e la UI chiede di ricaricare.
- Il timestamp viene passato dalla scheda Lead a entrambe le operazioni; il validatore statico controlla l'intero percorso.
- Stato: sorgenti e documentazione salvati su GitHub; GitHub Actions run 42803042485 = SUCCESS sul commit daae610. Validazione solo statica; nessun deploy Netlify e nessuna migrazione Supabase.


## 31. Controllo statico delle autorizzazioni audit e trigger soft-archive (10 novembre 2026)

- Validatore esteso alla policy SELECT dell'audit: proprietario storico o platform_admin.
- Verificata staticamente l'assenza di policy dirette INSERT/UPDATE/DELETE sull'audit e la concessione SELECT ai soli utenti autenticati.
- Verificati staticamente i trigger soft-archive: autenticazione obbligatoria, archived_by = auth.uid(), pulizia dei metadati al ripristino e revoca EXECUTE della funzione trigger.
- Questi controlli non sono test runtime: le migrazioni 008-010 restano da applicare e collaudare su Supabase con profili distinti.

- Validazione statica sezione 31: GitHub Actions run 42803134517 = SUCCESS (commit 4355756). Non equivale a test RLS o SQL runtime.


## 32. Matrice autorizzazioni Lead per ruolo (10 novembre 2026)

### Regole effettivamente presenti nel sorgente SQL

| Ruolo | Visualizza Lead | Crea Lead | Modifica Lead | Archivia / ripristina | Eliminazione fisica | Cronologia audit |
|---|---|---|---|---|---|---|
| platform_admin | Tutti | Tutti | Tutti | Tutti | Tutti | Tutta l'organizzazione |
| director | Solo propri | Solo propri | Solo propri | Solo propri | Solo propri | Solo eventi dei propri Lead |
| team_leader | Solo propri | Solo propri | Solo propri | Solo propri | Solo propri | Solo eventi dei propri Lead |
| sponsor | Solo propri | Solo propri | Solo propri | Solo propri | Solo propri | Solo eventi dei propri Lead |
| partner | Solo propri | Solo propri | Solo propri | Solo propri | Solo propri | Solo eventi dei propri Lead |

### Interpretazione e limiti

- Le policy RLS presenti in `supabase/nextway_leads.sql` autorizzano SELECT, INSERT, UPDATE e DELETE se `owner_profile_id = auth.uid()`, oppure se il profilo autenticato ha ruolo `platform_admin`.
- Nelle policy Lead non esistono eccezioni per `director`, `team_leader` o `sponsor`: il loro ruolo organizzativo non amplia la visibilità sui Lead di altri profili.
- Archiviazione e ripristino sono UPDATE del record e quindi seguono la stessa regola di proprietà, oltre al controllo di concorrenza `updated_at`.
- L'audit è leggibile dal proprietario storico del Lead o da `platform_admin`; non sono previste scritture dirette da parte del client.
- La cancellazione fisica è consentita dalla policy al proprietario e all'amministratore, ma il flusso ordinario deve preferire l'archiviazione logica.
- Questa matrice descrive le policy nel repository. Non certifica che ogni migrazione sia applicata sul progetto Supabase live né che i test multiutente siano stati eseguiti.
- I permessi delle tabelle conversazioni e messaggi non vengono dedotti da questa matrice: il loro schema/policy effettivo richiede un audit separato.
- Nessun accesso gerarchico di director/team_leader/sponsor va aggiunto prima di una decisione funzionale esplicita e di policy RLS dedicate.

Il validatore statico controlla ora la presenza dei quattro ambiti RLS e l'assenza di privilegi speciali impliciti per i ruoli organizzativi non amministrativi.


## 33. Diagnostica permessi AI Setter (10 novembre 2026)

- Preparata `supabase/diagnostics/nextway_setter_permissions_readonly.sql`, query read-only che rileva colonne, stato RLS/FORCE RLS, policy USING/WITH CHECK, grants, foreign key, firme/SECURITY DEFINER/privilegi EXECUTE delle RPC AI Setter e indici delle tabelle conversazioni, messaggi e tabelle di servizio `nextway_setter_generation_requests` / `nextway_api_rate_limits`.
- La diagnostica non legge record applicativi e non modifica schema, dati o permessi.
- I permessi delle conversazioni e dei messaggi restano non certificati finché non viene esaminato l'output del progetto Supabase live. Non dedurre i permessi dalla matrice Lead.

## 34. AI Setter — retry sicuro dopo creazione prospect (10 novembre 2026)

- Corretto `nextway-setter.js`: dopo che la RPC ha creato il Lead e la conversazione, l'ID conversazione viene conservato prima di avviare il caricamento e la generazione AI.
- Se caricamento o generazione falliscono, il pulsante passa a un'azione di retry che riutilizza la conversazione già creata; non richiama la RPC di creazione e quindi evita duplicati causati da un nuovo invio del modulo.
- Il modulo viene azzerato subito dopo la creazione confermata, non dopo la generazione AI: in caso di errore l'utente non rischia di reinviare gli stessi dati come nuovo prospect.
- Il selettore delle conversazioni esclude quelle con stato `closed` o `archived`, che l'Edge Function rifiuta comunque per nuove generazioni.
- Esteso `scripts/validate-nextway-audit.mjs` per includere il parsing JavaScript di `nextway-setter.js` e controlli statici sui percorsi di retry e sull'esclusione delle conversazioni chiuse.
- Commit frontend: `bbc582a7ff350fffd5c3c908513a698b89cff7e0`.
- Commit validatore: `3182aeaa0b574d7ba06a36106cbf3c76359278ed`.
- GitHub Actions run `42803941984`: **SUCCESS**, job `validate`, step `Validate NEXTWAY audit`.
- Questo esito certifica parsing e controlli statici, non il comportamento runtime del browser, RPC o Supabase live.
- Nessuna migrazione applicata; nessun deploy Netlify o Supabase eseguito.

## 35. Verifica endpoint Edge Function AI Setter — discrepanza da risolvere

- Il frontend versionato in `nextway-setter.js` usa attualmente `ENDPOINT = '/functions/v1/nextway-ai-setter'`.
- Nelle precedenti verifiche della dashboard Supabase era stato riferito l'endpoint effettivo `/functions/v1/rapid-function`, mentre `nextway-ai-setter` era il nome mostrato della funzione. Non è disponibile una verifica live aggiornata che dimostri che l'URL sia stato rinominato o che esista un alias.
- Non modificare automaticamente il frontend verso `rapid-function` e non dichiarare funzionante l'integrazione: il nome visualizzato e l'URL invocabile devono essere confrontati con il valore esatto mostrato da Supabase nella scheda della funzione.
- Stato: **BLOCCATO DA CONFERMA ENDPOINT LIVE**. Il test GitHub statico non verifica la raggiungibilità dell'Edge Function.
- Nessun deploy Supabase eseguito.

## 36. AI Setter — recupero della conversazione dopo reload (10 novembre 2026)

- Il contesto del prospect appena creato non resta più soltanto in una variabile JavaScript: `nextway-setter.js` salva in `sessionStorage` l'ID della conversazione e l'obiettivo della bozza.
- Al ricaricamento della pagina il sistema ripristina ID e obiettivo, preseleziona la conversazione e propone il retry senza richiamare la RPC di creazione.
- La chiave di sessione viene rimossa soltanto dopo la generazione completata; se il tentativo fallisce, il contesto resta disponibile per riprovare.
- Il valore recuperato viene validato come UUID e l'obiettivo viene accettato solo se appartiene alla lista prevista.
- Commit frontend: `6cc702d6078eed6ba198b75c28f463023607eeee`.
- Commit validatore: `a4b0ba4ec6c41709a325023890f6d07e09bbf232`.
- GitHub Actions run `42804560636`, commit `1f4a6c79c120cbf8e760d7f53900c3e0c6cc7e80`: **SUCCESS**; job `validate` e step `Validate NEXTWAY audit` superati. Il controllo statico non sostituisce il test runtime di refresh/sessionStorage e la verifica Supabase live.
- Limite residuo: la protezione copre il caso in cui il browser abbia ricevuto l'ID dalla RPC; non rende idempotente la RPC di creazione in caso di timeout ambiguo prima che il client riceva la risposta. Non aggiungere idempotenza DB senza migrazione approvata.

## 37. AI Setter — minimizzazione dei dati inviati al provider AI (10 novembre 2026)

- La Edge Function `supabase/functions/nextway-ai-setter/index.ts` ora costruisce il contesto AI tramite allowlist esplicita, senza fare spread dell'intero record Lead.
- Le note libere (`nextway_leads.notes`) non vengono più lette dalla query usata per la generazione e non vengono inviate al provider.
- Email, URL e sequenze numeriche compatibili con recapiti telefonici vengono sostituite prima dell'invio al provider; la sanitizzazione è applicata a evidenza pubblica, campi testuali del prospect, obiettivo e storico messaggi.
- I limiti di lunghezza sono espliciti per campo; il testo dello storico viene limitato a 1.500 caratteri per messaggio e l'evidenza pubblica a 2.000.
- Il workflow GitHub ora si attiva anche sulle modifiche a `supabase/functions/nextway-ai-setter/**`.
- Commit Edge Function: `91f09c0cd8dcb95e5b6964fa7c33442c1cc2409c`.
- Commit validatore: `2bc2f15890d81f3fb2ccdb29ac0b566dc73fe4cf`.
- Commit workflow: `9b94928aa2e306b928d356e9dd648bf3bf95b6ef`.
- GitHub Actions run `42805023373`, commit `e87081095b48939099abcb43d681c3eaa8c1a4f1`: **SUCCESS**; job `validate`, step `Validate NEXTWAY audit` e nuovo step `Type-check AI Setter Edge Function` superati con Deno 2.
- La validazione è statica: non è un test Deno runtime né una verifica della chiamata effettiva a OpenAI. La modifica Edge Function è salvata su GitHub ma non è stata distribuita su Supabase.
- Nota di conformità: la sanitizzazione riduce l'invio accidentale di recapiti evidenti, ma non garantisce anonimizzazione completa né sostituisce informativa, base giuridica e valutazione GDPR del trattamento.


## 38. Idempotenza transazionale creazione Lead/conversazione (10 novembre 2026)

- Preparata la migrazione `supabase/migrations/20261110001100_nextway_lead_creation_idempotency.sql`.
- La nuova RPC `nextway_create_lead_with_conversation_idempotent` riceve `request_id` UUID e fingerprint SHA-256 del payload; la chiave è univoca per `owner_profile_id`.
- La tabella `nextway_lead_creation_requests` conserva soltanto proprietario, chiave, hash, risposta con ID Lead/conversazione e timestamp: non conserva il payload personale.
- La tabella usa RLS owner-scoped. La RPC è `SECURITY INVOKER`, con `search_path` fissato e privilegi EXECUTE revocati a `public`/ `anon`, concessi ad `authenticated`.
- La funzione registra la chiave, richiama la RPC esistente `nextway_create_lead_with_conversation` nella stessa transazione e salva la risposta. Richieste ripetute con la stessa chiave e lo stesso hash ricevono la risposta originaria; una chiave riutilizzata con hash diverso viene rifiutata. Errori o risposte incomplete provocano rollback, inclusa la prenotazione della chiave.
- `nextway-setter.js` conserva prima della chiamata di rete la chiave, il fingerprint e il payload nella sessione della scheda. Se non riceve risposta, ripete esattamente la richiesta originale; il modulo viene ripristinato al reload. La memoria viene rimossa soltanto dopo una risposta di creazione confermata.
- Il payload viene serializzato nel browser e il suo SHA-256 è calcolato con Web Crypto. Se sessionStorage o Web Crypto non sono disponibili, la chiamata non viene inviata senza protezione idempotente.
- Commit migrazione: `df95e3e53ffa96e50bc8a745a9359f0b67fa6bf4` (successiva correzione rollback `c4e13e8a95ae9c847d7b466165006911454d9f6c`).
- Commit frontend: `7eaf8cd2d20aff0c2e1cdead2a6f1f5065ebcd73`.
- Commit validatore: `5adf96007802fe1337647e9ff0bde707eef276af`.
- Commit workflow: `4ebc44be7f16014895904a7f8e0ecf7f7db296e5`.
- GitHub Actions run `42805580487` e run finale `42805604904`: **SUCCESS**; job `validate`, validazione statica Node e type-check Deno superati. Run finale: https://github.com/servellodm-a11y/misura-test-benessere/actions/runs/42805604904.
- La migrazione è solo preparata nel repository: non applicata su Supabase. Il wrapper presuppone che la RPC live a 7 parametri `nextway_create_lead_with_conversation` esista con la firma e il comportamento già verificati; la diagnostica read-only è stata estesa per controllare la nuova RPC e la nuova tabella dopo l'eventuale applicazione.
- Prima dell'applicazione live restano necessari: verifica della firma RPC sottostante, revisione SQL sul progetto, test con due chiamate concorrenti e stesso/differente payload, test RLS con due utenti e test di errore/rollback.
- Nessun deploy Supabase o Netlify eseguito; nessuna migrazione applicata.


## 39. Hardening finale idempotenza e isolamento sessione (10 novembre 2026)

- La richiesta Lead sospesa in `sessionStorage` è associata al profilo autenticato che l'ha avviata. Dopo un cambio account, NEXTWAY non ripristina il payload personale nel modulo e impedisce il retry dal profilo diverso.
- Anche l'ID della conversazione sospesa dopo una creazione confermata è associato al profilo proprietario; il retry viene bloccato se l'utente autenticato non coincide.
- Corretto il recupero in cui, dopo una risposta RPC ricevuta, restassero temporaneamente sia l'ID conversazione sia la chiave della richiesta: il completamento del retry cancella entrambi gli stati locali.
- Aggiunta alla migrazione 011 la funzione manuale admin-only `nextway_prune_lead_creation_requests()`, che elimina le chiavi più vecchie di 30 giorni. Non è stato creato alcun job automatico.
- La diagnostica read-only include anche la nuova RPC di pulizia e la tabella `nextway_lead_creation_requests` in tutte le sezioni: colonne, RLS, policy, grants e indici. Ultimi commit diagnostica: `01e823d5680e7469333db7a13aaec4c46c752be2` (tabelle di servizio in tutte le sezioni) e `7823f47f9847c5c9fda944a4ab5f6bf24aa3a9b9` (numero argomenti, default e tipo restituito delle RPC).
- Commit cleanup SQL: `69a0ef1ff1a3cee6cdc7eff956ca542a5862c6c0`; diagnostica: `d77acb2dee269bee3c20a6b01f434667040099e9`.
- Commit frontend profilo conversazione: `d717f99c98a285c9b7923eb49f1469827cd1f5b7`; validatore finale: `1e39155596a89093a07a153f74ff227546bcb3c7`.
- GitHub Actions run `42806035763`: **SUCCESS**; validazione statica Node e type-check Deno superati.
- Nessuna migrazione applicata e nessun deploy Supabase/Netlify eseguito. I test runtime, SQL, RLS multiutente e concorrenza restano da svolgere dopo autorizzazione e verifica della RPC sottostante.


## 40. Validazione rigorosa URL esterni (10 novembre 2026)

- Aggiunto `safeHttpUrl` nella UI Lead e nella connessione centrale: accetta soltanto URL assoluti HTTP/HTTPS con hostname e senza credenziali incorporate.
- La UI Lead applica la validazione in inserimento manuale e import CSV; i record storici non validi non ricevono un collegamento attivo nella visualizzazione.
- La ricerca web assistita scarta i risultati privi di URL valido prima di renderizzare il collegamento o trasferire la fonte nel modulo Lead.
- Il validatore statico verifica la presenza e l'uso della validazione nei due frontend.
- Commit UI Lead: `5b3212de459718c0fd2e8ed7e6e2aabb2a6e3465` e correzione rendering `47f413fa26aee03f22aceff2b9a2075f3795b27c`; connessione/ricerca: `483c908a381ea28453b9799ecbd70c28cbed736f`; validatore: `e5901c59cbcb3b3e4ebaf24affd73ce824bc557e`.
- GitHub Actions run `42806931080`: **SUCCESS**, validazione statica Node e type-check Deno superati anche dopo la correzione finale che rimuove completamente il collegamento per gli URL storici non validi. Run: https://github.com/servellodm-a11y/misura-test-benessere/actions/runs/42806931080.
- Nessun dato preesistente modificato; nessuna migrazione applicata; nessun deploy Supabase o Netlify eseguito.

## 41. Isolamento dell'archivio Lead locale per account (10 novembre 2026)

- L'archivio locale non viene più letto/scritto con una chiave browser globale condivisa: la chiave è `nextway_ai_records_v1:<profile UUID>`.
- L'area Lead parte vuota fino all'autenticazione. Creazione, importazione, ripristino e cancellazione richiedono un profilo autenticato.
- Login, ripristino sessione e cambi di stato Supabase attivano l'archivio del profilo corrente. Logout o sessione assente svuotano i dati dalla memoria della pagina e ripuliscono i risultati/registro visibili.
- Sincronizzazione e caricamento cloud usano esclusivamente la chiave locale derivata dall'ID del profilo autenticato; i Lead nuovi ricevono comunque `owner_profile_id = auth.uid()`. RLS resta il controllo server-side.
- Il vecchio archivio globale `nextway_ai_records_v1` non viene letto, sovrascritto o cancellato. Rimane conservato ma isolato: non viene assegnato automaticamente al primo utente che effettua login, perché il browser non può dimostrarne il proprietario.
- Commit: UI `4d65326eb3df2777f9eedb5b9dc782a2dd4948f9`; cloud/sync `33615b41f9d10f554069cf05d2a2eac3afcd83a6`; listener auth `65f219f8e15247f69f55d49d099c0453eb484e8f`; pulizia pannelli su cambio account `aff12877e82ffddfd27f84a29df6d7f76f1b477b`; reset sessione al cambio configurazione Supabase `74931324e1dff829cf3210f3a88207687a00ab26`; validatore `8688654a3ccc3d7f40ab3c6f219b398f1ab4b83e` e controllo cambio account `d051575d840f790cf2c777240ff6047348d2116b`.
- GitHub Actions run `42807466889`: **SUCCESS**, validazione statica Node e type-check Deno superati. Run successiva `42807634403`: **SUCCESS**, include anche i controlli statici sullo svuotamento della UI al cambio account. Ultimo controllo dopo reset configurazione Supabase: run `42807685905`: **SUCCESS**, validazione statica Node e type-check Deno superati. Link: https://github.com/servellodm-a11y/misura-test-benessere/actions/runs/42807685905.
- Test browser ancora necessari: due account sullo stesso browser, logout/login, cambio account senza refresh, sessione scaduta, import/backup, sync/pull, e conservazione dell'archivio legacy.
- Nessuna migrazione Supabase, nessun deploy Supabase o Netlify.

## 42. Minimizzazione dei log AI Setter (10 novembre 2026)

- I log della Edge Function non stampano più oggetti di errore Supabase completi, corpi di errore OpenAI o eccezioni complete, che potrebbero contenere dettagli della richiesta o dati contestuali.
- Aggiunta `logSafeFailure`: registra soltanto codice errore e status numerico, quando presenti.
- Gli errori OpenAI registrano soltanto lo status HTTP; il catch generale registra un messaggio fisso senza contenuto dell'eccezione.
- Le risposte HTTP al client restano generiche e non espongono dettagli interni.
- Commit Edge Function `67cc1253f5fab12af16e7917560269d0ca19651f`; validatore `482781a8dc2d0377d51d371875c4a5a223c22ad1`.
- GitHub Actions run `42807835076`: **SUCCESS**, validazione statica Node e type-check Deno superati. https://github.com/servellodm-a11y/misura-test-benessere/actions/runs/42807835076.
- La verifica è statica/type-check; nessuna chiamata runtime a OpenAI o Supabase eseguita. Nessun deploy Supabase/Netlify.


## 43. NEXTWAY CRM – modifica Lead e ordinamento operativo (10 novembre 2026)

- Aggiunto il flusso di modifica dei Lead esistenti nel modulo nextway-ai.html: il pulsante apre il modulo con i dati correnti; il salvataggio aggiorna il record locale esistente senza generare un nuovo ID o duplicare il Lead.
- La modifica conserva i metadati di sincronizzazione (cloud_id, cloud_updated_at e proprietario implicito nella sessione) e imposta local_dirty=true, così il normale comando di sincronizzazione applica l'UPDATE condizionato dalla versione cloud. Se il record remoto è cambiato, la logica esistente rileva il conflitto e non sovrascrive silenziosamente.
- Il flusso impedisce la modifica di Lead archiviati o in conflitto; il pulsante resta disabilitato in questi casi. Sono presenti annullamento modifica e controllo duplicati URL che esclude il record in corso di modifica.
- Le regole di qualificazione restano applicate anche durante la modifica: identità confermata e punteggio minimo 50 per lo stato "Qualificato".
- Aggiunto ordinamento archivio per punteggio, data più recente, data meno recente e nome A-Z, mantenendo attivi i filtri già presenti.
- Commit UI modifica Lead: 86d9b06de85d38c94dcd3579061cc012268a6014; ordinamento: 1d48f8eee4c88ba6a3dc9414ea04bf79fd5d2cb1.
- Commit validatore modifica: b3e99c286f4bd1a75dc17b7ddaafecd6947b2f9d; ordinamento: 726f2d145ad7c36afff8280f5845debe343d1a19.
- Il workflow statico è configurato per avviarsi sui cambiamenti di nextway-ai.html e del validatore. Non dichiaro ancora superato il run generato da questi ultimi commit: lo stato del run non è stato recuperato in questa sessione.
- Test browser/runtime e verifica effettiva della sincronizzazione restano da completare. Nessuna migrazione Supabase e nessun deploy Netlify eseguiti.


## 44. NEXTWAY CRM – ricerca estesa e filtri di qualificazione (10 novembre 2026)

- Estesa la ricerca testuale ai campi nome, professione, azienda/brand, località, fonte, URL, evidenza pubblica e note.
- Aggiunti filtri indipendenti per esito di prequalificazione e profilo partner, combinabili con categoria, stato, archivio e ordinamento.
- La ricerca usa normalizzazione locale della stringa in italiano; i filtri operano sui valori strutturati già presenti nel Lead, senza richiedere nuove colonne Supabase.
- Commit UI: a65f24ebc44ee3cfe6891bfda72aa14e7016a34a.
- Commit validatore: 3bfa2b371f26bb470696876741e08a4a41f8aad8.
- Controlli statici dedicati aggiunti; lo stato CI del nuovo commit non è stato ancora confermato in questa sessione. Nessun deploy o migrazione.


## 45. NEXTWAY CRM – sincronizzazione cloud con paginazione completa (10 novembre 2026)

- La funzione pullCloud non si ferma più ai primi 1.000 Lead: recupera i record autorizzati in pagine da 1.000 con range Supabase, fino all'ultima pagina.
- Mantiene invariati i controlli per proprietario tramite RLS, gestione dei record locali dirty, rilevamento conflitti e merge senza sovrascrivere modifiche locali.
- La paginazione usa ordinamento stabile secondario per ID, così record con lo stesso timestamp non dipendono da un ordinamento ambiguo tra pagine.
- Commit cloud iniziale: 5f1b05ddd61105f4992be4743b8b291c1391af62; stabilizzazione ordinamento: deac2d1883db9b2fbcfd6cf7a80523344389e8e3.
- Commit validatore: c098b17de97d5722dfd26b5d31d1172c96a1e649; controllo ordinamento stabile: d1f91719811459325be2f46e1a5c72fb031c4b70.
- Controllo statico dedicato aggiunto; il run CI non è ancora stato confermato in questa sessione. Nessun deploy o migrazione.


## 46. NEXTWAY CRM – registro interazioni e follow-up (10 novembre 2026)

- Aggiunta la migrazione additiva `20261110001200_nextway_lead_activities.sql` per il registro delle attività collegate ai Lead: telefonata, messaggio, email, incontro, nota e attività.
- Ogni evento conserva oggetto, dettagli, data/ora, autore e prossima azione facoltativa. Le prossime azioni hanno stato aperto/completato/annullato.
- RLS verifica il proprietario effettivo del Lead collegato oppure il ruolo platform_admin; l'autore è sempre l'utente autenticato. I client possono leggere/inserire e aggiornare esclusivamente lo stato del follow-up; nessun grant DELETE. La tabella non espone i dati agli account anonimi.
- `nextway-cloud.js` espone API per leggere, inserire e completare/annullare follow-up; recupera il proprietario dal record Lead lato server prima dell'inserimento.
- `nextway-ai.html` aggiunge il pannello Attività e follow-up in ogni scheda Lead sincronizzata: registra contatti e note, mostra gli ultimi 100 eventi e permette di completare/annullare promemoria aperti. I Lead locali non sincronizzati e quelli archiviati non possono ricevere attività.
- La UI usa textContent per i contenuti inseriti dagli utenti; i dettagli non vengono inseriti come HTML.
- Commit migrazione iniziale: 56c63be3fbecc039f51ced195ff0c6d255048e7d; correzione ambito RLS: 0cdb56387da92c30b78c09b7af5ab23b7ddb065a.
- Commit API cloud: 20f906e17114f4450cfea0aa8d21a130ae0b9b28; UI attività: b2c313acb5dcfd87680e77650da9d6065d185153; validatore: 760fa1ed8ad9d67cdd7e7956e81ac3735baceed1.
- Migrazione non applicata su Supabase. Il modulo attività richiede l'applicazione della migrazione prima dell'uso cloud. Test runtime e run CI ancora da confermare; nessun deploy Netlify.

- Correzione UI successiva: i Lead archiviati mantengono consultabile il registro attività, mentre il pulsante di registrazione resta disabilitato. Commit UI: f14736c1912f68f524e19eee8340d6056236fe72; controllo statico aggiuntivo: a12df0dc2edc5c613500e1bcaea23386a7ec77a2.
- Il repository non ha restituito workflow run né commit status per l'ultimo commit del validatore: CI non confermata. Non dichiarare superati i test statici fino a un esito effettivo.


## 47. NEXTWAY CRM – coda centralizzata dei follow-up (10 novembre 2026)

- Aggiunta API cloud `getOpenLeadActivities(limit=100)`: legge le prossime azioni aperte, con data scadenza crescente, limite massimo 100 e join sul nome del Lead. RLS protegge i dati e non viene introdotto accesso trasversale ai partner.
- Aggiunto in Gestione Lead il comando "Carica prossimi follow-up": mostra le azioni aperte, evidenzia quelle scadute, consente di aprire la scheda del Lead e completare il follow-up.
- La navigazione verso il Lead rimuove filtri incompatibili solo quando il Lead non è già visibile; non modifica i dati del record.
- Commit API: f7a47b3cd537c1e583e13d0ed28b19821071ceb1; UI iniziale: d52bb4a6be55d29739a7789a224ec191130a411e; correzione navigazione: 2d621cc496ac25739e1eb966a9ddd8501ea479eb; validatore: d0ba03a12984dbd150ade024bed952a47a67ca90.
- Dipendenza: migrazione 20261110001200 non applicata; coda e registro attività cloud diventano disponibili dopo l'applicazione della migrazione. CI e test runtime non confermati.

- Ultima rifinitura coda: il comando Apri Lead rimuove i filtri che impedivano la visualizzazione e apre il pannello attività; commit UI d52bb4a6be55d29739a7789a224ec191130a411e e 2d621cc496ac25739e1eb966a9ddd8501ea479eb. Ultimo validatore coda: d0ba03a12984dbd150ade024bed952a47a67ca90.


## 48. Robustezza apertura Lead dalla coda follow-up (10 novembre 2026)

- Risolto il caso in cui un follow-up è presente nel cloud ma il Lead collegato non è ancora nella cache locale del browser.
- `nextway-cloud.js` espone `getLeadById(cloudId)`, che recupera un singolo Lead tramite sessione autenticata e RLS Supabase, restituendo il record normalizzato e la versione cloud.
- Il pulsante "Apri Lead" recupera il Lead solo se manca dalla cache, lo inserisce nell'archivio locale associato al profilo e lo mostra rimuovendo i filtri UI incompatibili. Non sovrascrive record locali già presenti o modifiche locali non sincronizzate.
- Commit API: 812378019f9d7751c7c2c92385349b988695a5a3; UI: f6c2f8d270aa06c52bc6103c193efa24527c3dcb; validatore: b5771aaf00bed9bc018792583217044e880223d6.
- Test runtime non eseguiti; migrazione 012 non applicata e deploy Netlify non effettuato.

- Rifinitura coda follow-up: riepilogo conteggi per attività scadute, in scadenza oggi ed entro 7 giorni; tipi di contatto tradotti in italiano. Commit UI: 153bc556e9a681b97a792b44168bf3a540da75da; validatore: 28c0850a4b5b5e0c5092db29b79a20a8fac16eb6.


## 49. Ciclo di vita commerciale dei Lead (10 novembre 2026)

- Esteso lo stato CRM da quattro a nove fasi: Da verificare, Verificato, Contattato, In follow-up, In valutazione, Convertito cliente, Convertito partner, Non interessato, Escluso.
- Nuova migrazione `20261110001300_nextway_lead_lifecycle.sql`: aggiorna il vincolo CHECK sul campo `status`, mantenendo validi tutti i valori precedenti. Non cambia i record esistenti e non crea automaticamente righe in `clients` o `profiles`.
- UI: filtro per tutte le fasi; selettore stato per ogni Lead; riepilogo dei Lead contattati, in follow-up, in valutazione e convertiti.
- Sync e import: whitelist estesa alle nove fasi, così gli stati non vengono degradati a "Da verificare" durante sincronizzazione/importazione.
- Commit migrazione: d38d7ce53fd7259b331ec057b5de60dfc1eb958d; UI: 89c2e9dc338b3b8f6a42a1e73a7eb7bf8b91cbaa; sync: edded501faf1e852b8992232c4d336b1b409154e; validatore: a09a1f9a3f722fcca126f54f5730788dc5a4bf56.
- Migrazione non applicata live; test runtime non eseguiti; deploy Netlify non effettuato.


## 50. NEXTWAY CRM — conversione assistita Lead → cliente/partner e stato CI (10 novembre 2026)
### Modifiche effettivamente presenti nel repository

- Migrazione: `supabase/migrations/20261110001400_nextway_lead_conversion_requests.sql`.
- Diagnostica read-only: `supabase/diagnostics/nextway_conversion_schema_readonly.sql`.
- API cloud: `nextway-cloud.js`.
- UI Lead e coda amministrativa: `nextway-ai.html`.
- Validatore: `scripts/validate-nextway-audit.mjs`.
- Workflow: `.github/workflows/nextway-static-validation.yml`.

### Funzionamento implementato nel codice

- Un Lead può avviare una richiesta solo se è sincronizzato nel cloud, non è archiviato, non è in conflitto e si trova nello stato `In valutazione`.
- La richiesta distingue `customer` e `partner`; richiede nome ed email e accetta un telefono facoltativo.
- L'API recupera il Lead autenticato tramite Supabase, imposta `owner_profile_id` dal record cloud, imposta `sponsor_profile_id` uguale al proprietario e registra `created_by` come utente autenticato.
- La tabella `nextway_lead_conversion_requests` prevede: `id`, `lead_id`, `owner_profile_id`, `sponsor_profile_id`, `created_by`, `conversion_type`, `full_name`, `email`, `phone`, `status`, `review_notes`, `reviewed_by`, `reviewed_at`, `created_at`, `updated_at`.
- Gli stati previsti sono `pending`, `ready_for_activation`, `rejected`. Indici parziali univoci impediscono richieste attive duplicate per lo stesso Lead o per la stessa email normalizzata.
- RLS nel file SQL: SELECT per proprietario o `platform_admin`; INSERT per il proprietario autenticato del Lead o `platform_admin`, con controllo su proprietà, sponsor, Lead non archiviato e stato `In valutazione`; UPDATE riservato a `platform_admin`. Non è concesso DELETE.
- La coda amministrativa carica fino a 100 richieste pendenti. La revisione può impostare `ready_for_activation` o `rejected`; il codice client richiede una motivazione per il rifiuto.
- Le richieste respinte possono essere ripresentate; una richiesta pendente o pronta blocca un'altra richiesta attiva sullo stesso Lead/email.
- Il trigger di revisione intende rendere la decisione singola e i dati originari immutabili.
- Il flusso **non** crea account Auth, `profiles`, `partner_details` o `clients`: `ready_for_activation` significa soltanto “pronta per un processo separato”, non attivazione completata.

### Commit rilevanti esaminati

- Migrazione iniziale: `d7767d65b7ff96f7fb040631e263d03d180463bd`.
- API cloud: `0bf4aa44082dad3bd42c1776bcdef7722937366b`.
- UI richiesta: `9a083d64c6405f79259f2f0ee2307bf2bca24e4b`.
- Coda amministrativa: `71852ab13904fd53be08cf73650a49d08c6dcde1`.
- Vincolo fase `In valutazione`: `4df52ba3cfdb63aeb42ae1856bc10c55cd2057be`.
- Ripresentazione dopo rifiuto: `168956b7224c95817025f2531b3731ea40f996b5`.
- Validatore del flusso: `51c23531a2fdd072fd42b813998053d54bfbd087`.
- Motivo obbligatorio nel client: `033347fa452efd32d1f583df08ce8843cbde2898`.
- Revisione amministrativa singola/immutabile: `85eb4cb7487a403ad794467f42176644880e2cdb`.
- Controlli statici aggiuntivi: `7c80651f1b2ab906848f1e69084456dab5ab2d9d` e `7e1b5d4a3c0cd9c17036d3c0117b77b8ee0e12d9`.
- Diagnostica read-only: `1e6bedae92927a8bcf8935bf04ce55ec12667766`.

### Rilievi tecnici emersi dalla lettura statica

1. **Blocco sintattico potenziale nella migrazione:** in `nextway_guard_conversion_request_review()` il file contiene `as $` e chiude con `$;`. Il delimitatore dollar-quoted PostgreSQL deve essere valido (per esempio `$$ ... $$;`). La migrazione non deve essere applicata prima della correzione.
2. **Motivo del rifiuto non imposto dal database:** il frontend rifiuta una motivazione vuota, ma il trigger SQL non verifica che `review_notes` sia valorizzato quando lo stato diventa `rejected`. Un aggiornamento diretto autenticato potrebbe aggirare il controllo client. Aggiungere il controllo nel trigger o in un vincolo SQL.
3. **Validatore statico non allineato alla UI:** `scripts/validate-nextway-audit.mjs` richiede ancora la stringa `if(!safeHttpUrl(x.url))`; la UI corrente calcola `sourceUrl=safeHttpUrl(x.url)` e usa il risultato per mostrare un link sicuro oppure il testo “Fonte non valida”. L'asserzione fallisce anche se la logica UI attuale usa la funzione di validazione.
4. Nel run #100 il job si è fermato allo step `Validate NEXTWAY audit`; gli step `Setup Deno` e `Type-check AI Setter Edge Function` sono stati saltati. Non è quindi disponibile un esito positivo del type-check in quel run.

### Evidenze CI e stato live

- Ultimo run osservato: GitHub Actions run `42811158172`, run #100, commit `7e1b5d4a3c0cd9c17036d3c0117b77b8ee0e12d9`, conclusione **failure**.
- Errore esatto: asserzione del validatore non soddisfatta su `/if\(!safeHttpUrl\(x\.url\)\)/`; Node 22 ha terminato `Validate NEXTWAY audit` con exit code 1.
- Anche il run #99 (`42811145876`) risulta failure nello stesso step. La lista dei 12 run più recenti mostrava i run #92–#100 tutti con conclusione failure; il log dettagliato è stato letto per il run #100.
- La presenza dei file e dei commit su GitHub è verificata. La migrazione non risulta applicata da alcuna evidenza disponibile; non sono stati eseguiti test runtime di inserimento/revisione.
- La sessione non espone un connettore Supabase: non sono stati interrogati schema, policy, grants o stato effettivo della migrazione sul progetto live. Nessun deploy Supabase/Netlify è stato eseguito da questa attività.

### Stato per componente

| Componente | Stato |
|---|---|
| Codice UI/API conversione assistita nel repository | **COMPLETATO E VERIFICATO** come presenza dei file e lettura statica; runtime non testato |
| Migrazione SQL 014 | **BLOCCATO**: delimitatore della funzione da correggere; non applicata |
| RLS/policy conversion requests | **ESEGUITO MA NON VERIFICATO**: definite nel file SQL, non confrontate con Supabase live |
| Diagnostica conversione read-only | **COMPLETATO E VERIFICATO** come file presente; non eseguita su Supabase |
| Motivo obbligatorio di rifiuto | **DA COMPLETARE** lato database; attualmente verificato solo dal client |
| Validazione GitHub Actions | **BLOCCATO** da asserzione statica obsoleta; type-check Deno saltato nel run #100 |
| Attivazione effettiva cliente/partner | **DA COMPLETARE**; deliberatamente non implementata dal flusso di richiesta |
| Deploy Supabase e Netlify | **NON VERIFICATI**; nessun deploy eseguito in questa attività |

### Registro del MASTER

- 10-11-2026: recuperata la versione corrente di `MASTER_NEXTWAY.md` dal branch `main` prima dell'aggiornamento.
- 10-11-2026: esaminati gli ultimi commit GitHub, i file di migrazione/API/UI/diagnostica/validatore/workflow e il run Actions #100.
- 10-11-2026: aggiunta questa sezione; nessun codice applicativo, database o configurazione modificati.
- 10-11-2026: dopo il commit `0ef734b4c55c8699449c11dfeaff4069e4c8f5a4`, il MASTER è stato recuperato nuovamente da GitHub; sezione 50, sezione 12 aggiornata, tabella stati e sezioni storiche 48–49 risultano presenti. Blob SHA verificato: `64150e29368f4397fb62147082b0f43a916a4cc1`.

## 51. Ripristino validazione CI e correzione guardia conversione (11 novembre 2026)

### Modifiche effettivamente eseguite nel repository

- Corretta la funzione trigger public.nextway_guard_conversion_request_review() nella migrazione supabase/migrations/20261110001400_nextway_lead_conversion_requests.sql: il corpo PL/pgSQL ora usa il delimitatore dollar-quoted valido $$ ... $$.
- Aggiunto un controllo lato database: una richiesta portata allo stato rejected deve avere review_notes non nullo e non vuoto dopo btrim. Il controllo non dipende più soltanto dalla UI/client.
- Aggiornato scripts/validate-nextway-audit.mjs affinché verifichi il codice effettivo attuale, senza aspettarsi vecchie espressioni o controlli spostati nel markup HTML.
- Riallineati i controlli relativi a URL sorgente validati, ordinamento alfabetico, filtri qualificazione/profilo, API attività e follow-up, query dei follow-up aperti, markup dei pulsanti e contatori del funnel.
- Nessuna modifica a nextway-ai.html, nextway-cloud.js, nextway-setter.js o alla Edge Function in questa sessione; sono stati aggiornati soltanto la migrazione 014 e il validatore.

### Commit rilevanti dell'11 novembre

- Migrazione SQL e guardia rifiuto: f498edecbab69359864b893f4f958c974e5f7d1d.
- Riallineamento iniziale validatore: 7d0e2a90b73cc4856ae6f7b5445e79b251f34279.
- Correzioni successive delle asserzioni obsolete del validatore: 2ad46d9c08111a4b82ef074431bf919d63df4424, a89e8886e14d96e0a200dd6f1749bf78e64413d8, 816f04092df8ac8e81be33200abba90839620395, 1ccd4d1eed3b84df3b3095e1a81d9d6b707fe3b2, 5b939730c84bbd5e727ad3410a6940784f67ff5d, 9813de3581ca4ebd760254350ffe98f5340c71b7, 38119691227cf411b424a108863faae7d1c17a85.
- Ultimo commit verificato: 38119691227cf411b424a108863faae7d1c17a85.

### Evidenze di validazione

- GitHub Actions run #109: SUCCESS — https://github.com/servellodm-a11y/misura-test-benessere/actions/runs/42970531105.
- Step Validate NEXTWAY audit: success.
- Step Type-check AI Setter Edge Function con Deno: success.
- I run #101–#108 sono falliti durante il riallineamento, facendo emergere ulteriori asserzioni obsolete nel validatore. Il run #109, sul commit finale indicato sopra, ha superato entrambi gli step.
- Questo risultato certifica i controlli statici Node e il type-check Deno; non equivale a test runtime del flusso conversione né a verifica della migrazione su Supabase live.

### Stato aggiornato per componente

| Componente | Stato aggiornato |
|---|---|
| Migrazione SQL 014: sintassi trigger e motivo obbligatorio del rifiuto | COMPLETATO E VERIFICATO mediante lettura del file aggiornato e validazione statica CI; non applicata su Supabase |
| Validatore statico NEXTWAY | COMPLETATO E VERIFICATO dal run #109 |
| Edge Function AI Setter: type-check Deno | COMPLETATO E VERIFICATO dal run #109; nessun test runtime |
| RLS/policy conversion requests | ESEGUITO MA NON VERIFICATO su Supabase live |
| UI/API conversione assistita | COMPLETATO E VERIFICATO come presenza e controlli statici nel repository; runtime non testato |
| Migrazione 014 su progetto Supabase | DA COMPLETARE dopo revisione/applicazione controllata |
| Test runtime di richiesta, revisione e rifiuto | DA COMPLETARE |
| Attivazione effettiva cliente/partner | DA COMPLETARE; resta un processo separato e non viene creato automaticamente |
| Deploy Supabase e Netlify | DA COMPLETARE; nessun deploy eseguito in questa sessione |

### Fonti e limiti

- Fonte primaria esaminata: branch main del repository servellodm-a11y/misura-test-benessere.
- Esaminati la migrazione 014, il validatore, il workflow e i log del run #109.
- La sessione non espone un connettore Supabase operativo: non sono stati letti schema, policy, grants, migrazioni applicate o record del progetto live.
- Non sono stati eseguiti test browser/runtime, migrazioni, deploy o modifiche alle impostazioni.
- Nessuna credenziale, chiave o token è stato inserito nel MASTER.

### Prossimo passo operativo preciso

Prima di applicare la migrazione 014, verificare con accesso read-only su Supabase lo stato reale delle migrazioni 008–014 e le policy/grants della tabella conversion requests; quindi pianificare l'applicazione controllata e i test con un account proprietario e un account platform_admin. Non procedere con attivazioni cliente/partner finché questa fase non è verificata.

### Registro del MASTER

- 11-11-2026: recuperata la versione corrente del MASTER dal branch main prima della modifica.
- 11-11-2026: aggiunta la sezione 51 per registrare le correzioni effettive a migrazione/validatore e l'esito positivo del run #109.
- 11-11-2026: nessun codice applicativo ulteriore, database live, impostazione o configurazione modificati durante l'aggiornamento documentale.
- 11-11-2026: verifica post-salvataggio da eseguire recuperando nuovamente il file da GitHub.


## 52. Preparazione operatività NEXTWAY CRM e correzioni sincronizzazione (11 novembre 2026)

### Correzioni effettivamente salvate e verificate su GitHub

- Migrazione `supabase/migrations/20261110001100_nextway_lead_creation_idempotency.sql`: corretti entrambi i delimitatori della funzione `nextway_prune_lead_creation_requests()`, che prima presentavano `as $` e `$;`. Il file è stato recuperato nuovamente dal branch `main`; controllo testuale: zero aperture `as $\ndeclare` incomplete, due aperture `as $$\ndeclare` valide e chiusura `$$;` presente.
- `nextway-cloud.js`: corretta la whitelist di `syncLocal()`. Prima accettava soltanto quattro stati storici e poteva riportare a `Da verificare` un Lead che avesse uno stato del ciclo commerciale avanzato. Ora conserva tutti e nove gli stati: Da verificare, Verificato, Contattato, In follow-up, In valutazione, Convertito cliente, Convertito partner, Non interessato, Escluso.
- `scripts/validate-nextway-audit.mjs`: aggiunta un'asserzione specifica sulla whitelist di sincronizzazione, per intercettare una regressione anche se gli stati sono presenti altrove nel file cloud.
- File di distribuzione `supabase/deploy/nextway_crm_apply.sql`: creato bundle transazionale che include le migrazioni 008, 009, 010, 011, 012, 013 e 014 nell'ordine corretto. Include precondizioni sulla tabella Lead, profili e firma della RPC esistente, oltre a controlli strutturali prima del commit. Include la migrazione 009 audit e la 010 minimizzazione dati, non soltanto le tre tabelle CRM mancanti.
- Il bundle è stato recuperato nuovamente da GitHub e verificato: contiene tutte e sette le migrazioni, `begin;` e `commit;`.

### Commit

- Correzione delimitatori SQL migrazione 011: `7fd8c0243d7815403810b2f909fe9a550737b98c`.
- Correzione stati nella sincronizzazione cloud: `f7a43daf1c0c3df037e75dad3ef263d4316ded8f`.
- Guardia di regressione nel validatore: `c4d0923c7bcab9c7cdeb06fc141de5ec03a54fc0`.
- Bundle SQL transazionale CRM: `7d2f7cfa963e81fc6585c91cf2efe2daf907248e`.

### Stato operativo

| Componente | Stato |
|---|---|
| Correzione sintassi migrazione 011 | COMPLETATO E VERIFICATO nel file GitHub |
| Conservazione dei nove stati durante sync | COMPLETATO E VERIFICATO nel file GitHub |
| Asserzione anti-regressione | COMPLETATO E VERIFICATO nel file GitHub |
| Bundle SQL 008–014 | COMPLETATO E VERIFICATO nel repository; non ancora eseguito |
| Migrazioni 008–014 su Supabase live | DA COMPLETARE: nessuna esecuzione DB effettuata |
| Test runtime con account partner e platform_admin | DA COMPLETARE |
| Deploy Netlify | DA COMPLETARE; nessun deploy eseguito |
| CI per i nuovi commit | NON VERIFICATA: il connettore GitHub non ha restituito status associati ai nuovi commit; non dichiarare successo CI |

### Azione necessaria per rendere operativo il CRM

- Aprire il file `supabase/deploy/nextway_crm_apply.sql` nel repository.
- Copiare tutto il contenuto nel SQL Editor del progetto Supabase NEXTWAY corretto ed eseguire una sola volta.
- Il blocco è transazionale: se una precondizione o una migrazione fallisce, la transazione deve essere annullata; non proseguire con deploy frontend finché non è stato verificato il risultato.
- Dopo l'esecuzione, ripetere la diagnostica read-only `supabase/diagnostics/nextway_crm_prerequisites_readonly.sql` e `supabase/diagnostics/nextway_crm_live_status_readonly.sql`. Le tabelle attività, creazione idempotente e conversione devono risultare presenti; devono essere presenti le colonne archive e il vincolo dei nove stati; RLS e policy devono essere ricontrollati.
- Solo dopo la conferma live, passare ai test funzionali: creazione Lead, sincronizzazione, modifica concorrente/conflitto, archiviazione/ripristino, attività e follow-up, richiesta conversione, revisione admin e rifiuto con motivazione.
- Il flusso di conversione continua a non creare automaticamente utenti Auth, profili, clienti o partner: l'attivazione effettiva resta una fase distinta.

### Registro

- 11-11-2026: recuperati i file correnti e i rispettivi SHA prima delle modifiche.
- 11-11-2026: correzioni e bundle salvati su GitHub e verificati con nuovo recupero dei file.
- 11-11-2026: nessuna modifica eseguita su Supabase live e nessun deploy Netlify.


## 53. Applicazione migrazioni CRM live e verifica grants (11 novembre 2026)

### Backup pre-migrazione
- Creato sul Mac dell'utente il dump PostgreSQL custom `NEXTWAY_PRE_MIGRAZIONI_20261111.dump` nella cartella privata `~/Desktop/NEXTWAY_BACKUP`.
- `pg_dump` terminato con codice 0; `pg_restore --list` ha letto correttamente l'archivio e l'utente ha confermato `VERIFICA BACKUP: SUPERATA`.
- Il dump include dati e schemi PostgreSQL, compresi auth, storage e vault accessibili al ruolo usato. È sensibile e va conservato privatamente. Non è stato eseguito un restore di prova e il dump non sostituisce il backup delle configurazioni/secrets esterni al database.

### Applicazione Supabase
- L'utente ha eseguito nel SQL Editor il bundle `supabase/deploy/nextway_crm_apply.sql`, contenente le migrazioni 008–014 in una transazione.
- Risposta Supabase: `Success. No rows returned`; nessun errore riportato.
- Diagnostica read-only `nextway_crm_live_status_readonly.sql`: `nextway_leads` presente, RLS attivo, quattro policy owner/admin presenti; tabelle `nextway_lead_activities` e `nextway_lead_conversion_requests` presenti.
- Diagnostica read-only `nextway_crm_prerequisites_readonly.sql`: presenti le tre tabelle correlate (attività, richieste creazione idempotente, richieste conversione); vincolo CHECK con tutti i nove stati Lead; colonne `archived_at`, `archived_by`, `archive_reason` e `owner_profile_id` presenti; RPC ordinaria e wrapper idempotente presenti.
- La tabella di tracking migrazioni non è disponibile nel progetto/ruolo interrogato; la verifica è stata condotta sullo stato effettivo di tabelle, colonne, vincoli, policy e funzioni.

### Verifica e correzione grants
- Diagnostica sicurezza: RLS attivo sulle tre tabelle correlate. I permessi UPDATE a livello colonna per attività e conversioni risultano presenti; i controlli table-level UPDATE false sono coerenti con i grants limitati alle sole colonne autorizzate.
- Individuati due grants eccessivi: DELETE su `nextway_lead_creation_requests` per `authenticated` e EXECUTE anonimo sulla vecchia RPC `nextway_create_lead_with_conversation`. La RPC vecchia richiede comunque `auth.uid()`, ma il grant anonimo era superfluo.
- L'utente ha eseguito i REVOKE e il GRANT mirati nel SQL Editor; risposta: `Success. No rows returned`.
- Verifica read-only successiva: `creation_requests_authenticated_delete=false`, `creation_requests_anon_delete=false`, `old_function_anon_execute=false`, `old_function_authenticated_execute=true`, `idempotent_function_anon_execute=false`, `idempotent_function_authenticated_execute=true`. Tutti i valori coincidono con quelli attesi.
- Non sono stati cancellati Lead o dati applicativi durante queste verifiche.

### Stato aggiornato
| Componente | Stato |
|---|---|
| Backup pre-migrazione | COMPLETATO E VERIFICATO come archivio leggibile; restore non provato |
| Migrazioni CRM 008–014 su Supabase live | ESEGUITE con esito SQL positivo e strutture verificate |
| Tabelle, colonne archivio, nove stati e RPC | COMPLETATO E VERIFICATO tramite diagnostiche read-only |
| RLS e policy owner/admin su Lead | COMPLETATO E VERIFICATO tramite diagnostica read-only |
| Grants DELETE/EXECUTE anonimi corretti | COMPLETATO E VERIFICATO tramite query read-only |
| Test funzionali end-to-end CRM | DA COMPLETARE |
| Isolamento multiutente partner/admin | DA COMPLETARE |
| Deploy Netlify e verifica UI live | DA COMPLETARE; nessun deploy dichiarato |
| Operatività CRM in produzione | NON ANCORA CERTIFICATA: mancano test funzionali e verifica UI |

### Prossimo passo
- Passare ai test funzionali controllati con un utente autenticato e record di test esplicitamente identificabili: creazione Lead e conversazione, sincronizzazione, attività/follow-up, archiviazione e ripristino, richiesta di conversione e revisione amministrativa. Evitare cancellazioni fisiche e non usare Lead reali.
- Prima di creare record di test nel progetto live, ottenere conferma esplicita dell'utente sul fatto che possiamo creare record temporanei di test. Dopo i test, valutare deploy Netlify e prova UI; non dichiarare il CRM operativo prima di questi riscontri.

### Registro
- 11-11-2026: bundle CRM 008–014 eseguito dall'utente su Supabase; esito positivo.
- 11-11-2026: diagnostiche strutturali e sicurezza eseguite e risultati ricevuti.
- 11-11-2026: grants eccessivi revocati; verifica successiva superata.
- 11-11-2026: aggiornamento documentale; nessun deploy Netlify e nessun test funzionale eseguiti.


### Appendice operativa — test funzionale transazionale predisposto (11 novembre 2026)

- Creato `supabase/diagnostics/nextway_crm_functional_smoke_test.sql` per eseguire un test controllato con il ruolo `authenticated` e il profilo `platform_admin` già verificato.
- Il test copre: creazione Lead e conversazione tramite RPC idempotente; replay della stessa richiesta senza duplicazione; creazione attività e completamento follow-up; archiviazione e ripristino; creazione e revisione amministrativa della richiesta conversione; presenza dell'audit con esclusione di `notes` e `public_evidence` dagli snapshot.
- La procedura è racchiusa in `BEGIN ... ROLLBACK`: i record temporanei e gli eventi audit generati vengono annullati al termine. Usa soltanto dati fittizi e un indirizzo `example.invalid`; non attiva account o clienti.
- File salvato e recuperato nuovamente da GitHub. Commit: `008c7424fae3a0993e8e5c30953705e360db0b5d`.
- Nota storica: al momento della predisposizione dell'appendice il test non era ancora stato eseguito. L'esito effettivo, ricevuto successivamente dall'utente (6/6 superati con rollback OK), è registrato nella sezione “Esito test funzionale CRM — 11 novembre 2026” qui sotto.


### Esito test funzionale CRM — 11 novembre 2026
- L'utente ha eseguito lo smoke test transazionale aggiornato su Supabase SQL Editor.
- Risultato restituito: `ESITO=SUPERATO`, `TEST_TOTALI=6`, `TEST_SUPERATI=6`, `ROLLBACK=OK - DATI DI TEST ANNULLATI`.
- Verifiche superate: idempotenza; attività e follow-up; richiesta di conversione; audit e minimizzazione; revisione amministrativa; archiviazione e ripristino.
- Il risultato conferma il superamento dei sei test funzionali inclusi nello smoke test. Non certifica ancora isolamento multiutente, interfaccia web, deploy Netlify o operatività complessiva in produzione.
- La precedente indicazione “test funzionali end-to-end da completare” è superata limitatamente ai sei casi sopra elencati. Restano da verificare isolamento multiutente partner/admin e flusso UI live.
- Nessun dato di test è rimasto nel database: il rollback è stato confermato dall'output.


### Preparazione isolamento partner / amministratore — 11 novembre 2026
- Esaminato il piano pre-rilascio e le policy CRM documentate: il modello atteso è accesso del partner ai soli record con owner_profile_id = auth.uid(); accesso trasversale riservato a platform_admin solo dove esplicitamente previsto dalle policy RLS.
- Non viene attribuita visibilità automatica a sponsor, team leader o director. Le relative regole gerarchiche restano da definire e verificare separatamente.
- Creato supabase/diagnostics/nextway_crm_isolation_audit_readonly.sql: audit in sola lettura di RLS, policy e privilegi sulle tabelle Lead, attività, richieste, audit, profili e dettagli partner.
- Lo script legge esclusivamente metadati PostgreSQL: non legge record CRM e non modifica dati, schema, policy, ruoli o grants.
- File recuperato nuovamente da GitHub e contenuto verificato. Blob SHA: ab3b832ab4ca990fa58ec1fb027acac737d390f7.
- Commit di creazione file: e01f97db09a761486710e28f2fa64572b0095474.
- Stato: script preparato, NON ancora eseguito su Supabase. Nessun test di isolamento multiutente è dichiarato superato.
- Per il test funzionale effettivo serviranno due identità partner distinte e l'identità platform_admin, con verifica di lettura, modifica e accesso ai dati correlati sotto sessioni separate. Nessun record reale sarà modificato.

## Test isolamento multiutente partner / amministratore predisposto — 11 novembre 2026

- Analizzato il risultato live dell'audit RLS read-only eseguito dall'utente. Le sette tabelle esaminate hanno RLS attiva; i privilegi SELECT anonimi risultano assenti. Le policy Lead consentono l'accesso al proprietario e a platform_admin; le policy attività applicano lo stesso vincolo tramite il Lead collegato.
- Il controllo live conferma inoltre che le richieste idempotenti di creazione hanno policy SELECT owner-only: non viene quindi presunta una visibilità amministrativa su questa tabella.
- Preparato `supabase/diagnostics/nextway_crm_partner_isolation_transactional_test.sql`, test transazionale con due profili `role='partner'` collegati a `partner_details` e il profilo `platform_admin` già verificato.
- Il test crea due Lead fittizi tramite la RPC idempotente e due attività fittizie sotto identità partner distinte; verifica lettura del proprio Lead, invisibilità del Lead e delle attività dell'altro partner, blocco di UPDATE e DELETE cross-owner, isolamento delle richieste idempotenti e lettura trasversale admin di Lead e attività.
- Tutte le creazioni e le operazioni avvengono nella stessa transazione, terminata da `ROLLBACK`. Non vengono modificati profili, partner o Lead preesistenti. I valori di test usano il dominio riservato `example.invalid`.
- Il test è stato salvato su GitHub e recuperato nuovamente per verifica. Commit di creazione: `9745ceea5b83b40d316b485b9e26b2189aa40345`; commit di allineamento alla policy owner-only delle richieste idempotenti: `0af4b73d74238cf524f189bcb2af50c6ca36cabc`.
- Stato: **PREPARATO, NON ANCORA ESEGUITO** su Supabase. Non dichiarare superato l'isolamento multiutente finché l'utente non restituisce il risultato della query.
- Il test si interrompe senza scrivere dati se non trova due profili partner collegati a `partner_details` o se il profilo amministratore atteso non è presente.
- Limite: il test copre le policy RLS del CRM su Lead, attività e richieste idempotenti; non certifica accesso gerarchico sponsor/team leader/director, UI, API browser o deploy Netlify. La tabella richieste idempotenti resta intenzionalmente owner-only secondo la policy live rilevata.


### Revisione preventiva avvisi SQL Editor — test isolamento — 11 novembre 2026

- Dopo l'avviso del SQL Editor, la prima versione del test è stata sospesa prima dell'esecuzione.
- Revisione effettuata: rimosse tutte le tabelle temporanee del test; rimossi gli UPDATE senza filtro selettivo. Il test aggiornato non crea tabelle né modifica schema, policy, grants o profili.
- Il test usa variabili locali PL/pgSQL e restituisce il riepilogo tramite NOTICE. Crea esclusivamente due Lead e due attività fittizie con ID generati nella transazione corrente.
- Restano due istruzioni DELETE intenzionali, una per ciascun tentativo cross-owner. Sono limitate agli ID dei Lead appena creati nella stessa transazione; il risultato atteso è zero righe modificate per effetto della RLS. Il test termina con ROLLBACK.
- File aggiornato e recuperato da GitHub: `supabase/diagnostics/nextway_crm_partner_isolation_transactional_test.sql`; commit revisione: `aa415e2f43636ac6941fcef89584e65f7930b1c9`; blob SHA verificato: `c0fba4e755b8803d03d5af7ef3bc21e2e183fe47`.
- Stato: **NON ESEGUIRE la versione precedente**. Usare esclusivamente la versione aggiornata. L'avviso generico di operazioni distruttive può restare perché il test contiene i due DELETE intenzionali; il loro bersaglio sono soltanto i record fittizi appena creati e il rollback annulla l'intera transazione.

## AGGIORNAMENTO OPERATIVO — 11 NOVEMBRE 2026 (coda conversioni approvate)

- Proseguito lo sviluppo CRM senza ripetere verifiche già concluse.
- `nextway-cloud.js` ora consente a `platform_admin` di consultare separatamente le richieste `pending` e quelle `ready_for_activation`. Prima dell'intervento, la coda mostrava soltanto le richieste pendenti: dopo l'approvazione una richiesta scompariva dalla vista amministrativa.
- Aggiunto in `nextway-cloud.js` il pulsante **Mostra pronte per attivazione**. La nuova vista è di sola consultazione: mostra i dati essenziali e la nota amministrativa, senza creare account, profili, clienti o partner.
- Aggiornato `scripts/validate-nextway-audit.mjs` con controlli statici per filtro stato, accesso alla nuova coda e distinzione tra approvazione e provisioning.
- Commit frontend: `f9610df5de3a58ed2626d8354b94238f81e26303`.
- Commit validatore: `0131284d52100fc6ecba10ead98f8da9307561bc`.
- GitHub Actions run #114: **FAILURE** nel validatore statico, perché il primo commit frontend ha cambiato la firma della funzione prima dell'aggiornamento delle asserzioni. Run #115, sul commit del validatore aggiornato: **SUCCESS**; la pipeline completa è passata, incluso il type-check Deno dell'AI Setter. Il run #113 precedente era **SUCCESS**.
- Nessuna modifica a Supabase live, nessun deploy Netlify e nessuna creazione account eseguiti.

### Prossimo sviluppo
1. Realizzare il provisioning server-side idempotente delle richieste `ready_for_activation`, con invito Auth e creazione dei record applicativi in un'unica procedura controllata.
2. Prima del provisioning, definire il contratto dati esatto per `profiles`, `partner_details` e `clients` e la gestione dei fallimenti parziali; non assumere colonne o creare utenti automaticamente.
3. Collegare la UI amministrativa all'azione di attivazione solo dopo aver implementato e validato il backend. La chiave service-role deve restare esclusivamente nei secrets server-side.

## PROVISIONING CONVERSIONI CRM — 11 NOVEMBRE 2026

### Implementazione nel repository
- Creata la migrazione additiva `supabase/migrations/20261111001500_nextway_conversion_provisioning.sql`.
- La migrazione estende lo stato richiesta con `provisioning` e `activated`, aggiunge claim token/lease, timestamp e utente Auth di attivazione; aggiunge `nextway_conversion_request_id` univoco su `partner_details` e `clients` per impedire duplicazioni.
- RPC server-only: `nextway_claim_conversion_activation`, `nextway_finalize_conversion_activation`, `nextway_release_conversion_activation`. Solo `service_role` può eseguirle.
- Le richieste partner creano un invito Supabase Auth; il trigger esistente `on_auth_user_created` crea il profilo base e la RPC completa `profiles` e `partner_details`, collegando sponsor. `team_side` resta NULL e `language='it'`, `status='active'`.
- Le richieste cliente non creano account Auth: inseriscono `clients` associato al proprietario/sponsor, con stato `potential`.
- La finalizzazione aggiorna anche lo stato Lead a `Convertito partner` o `Convertito cliente`.
- Edge Function `supabase/functions/nextway-conversion-provisioning/index.ts`: verifica JWT e ruolo `platform_admin`, legge i dati esclusivamente dalla richiesta approvata, usa service-role solo lato server, invia l'invito partner, finalizza e applica compensazione/rilascio claim in caso di errore. Recupera gli inviti già creati dalla stessa richiesta per i retry.
- UI `nextway-cloud.js`: aggiunti i comandi amministrativi **Invita e attiva partner** e **Registra cliente** nella coda `ready_for_activation`.
- Workflow GitHub Actions aggiornato per eseguire il type-check Deno della nuova Edge Function.
- Documentazione deployment aggiornata in `NEXTWAY-CLOUD-SETUP.md` e README della funzione.

### Commit principali
- Migrazione provisioning: `427bca08367f1d06f286623313576f297fac285f` (include retry claim scaduto).
- Edge Function iniziale: `3601f450208d48a969558906ef7081636fed4369`; recupero inviti idempotenti: `cbdcdfe7986123a76e8da34cdab8e461664db713`.
- Collegamento UI: `4e1449069382cee0105673de9694db9f9e1ef23f`.
- Validatore: `4272fcd763e0da39626524e25830f98766035b5f`.
- Workflow CI: `2deecc6f3b968f79020cfa0cbdac796f73b18e8d`.
- Documentazione setup: `45b995d2c43f23bdef114eb4dd913479ee4ce7cf`.

### Stato e limiti
| Componente | Stato |
|---|---|
| Codice SQL provisioning | IMPLEMENTATO nel repository; NON applicato su Supabase live |
| Edge Function provisioning | IMPLEMENTATA nel repository; NON pubblicata su Supabase |
| UI amministrativa | IMPLEMENTATA nel repository; NON pubblicata su Netlify |
| Type-check / validazione CI | Run #121 e #123 superati; run #124 in corso al momento dell'aggiornamento |
| Creazione account Auth reale | NON ESEGUITA |
| Test end-to-end cliente/partner | DA ESEGUIRE dopo applicazione migrazione, secret e deploy |

### Procedura di rilascio successiva
1. Eseguire nel SQL Editor Supabase la migrazione `20261111001500_nextway_conversion_provisioning.sql`.
2. Configurare il secret `SUPABASE_SERVICE_ROLE_KEY` in Edge Functions Secrets, senza inserirlo nel repository o nel browser.
3. Pubblicare `nextway-conversion-provisioning`.
4. Pubblicare il frontend Netlify.
5. Eseguire prima un test cliente controllato; successivamente un invito partner autorizzato. Non usare contatti reali senza consenso e autorizzazione.
- Il campo `partner_details.team_side` resta NULL: l'assegnazione A/B è una decisione separata e non viene inventata.

### Esito CI aggiornato — provisioning conversioni
- GitHub Actions run #127: **SUCCESS** sul commit `2c7bc627fd0781c817eede12a5bcb50b906dd24d`.
- Passati: validatore NEXTWAY, type-check AI Setter e type-check Edge Function `nextway-conversion-provisioning`.
- Il run #124 e il run #125 erano falliti per errori di tipo nel helper di recupero inviti; corretti con tipizzazione esplicita e verificati nel run #127.
- Migrazione provisioning aggiornata con vincolo di coerenza degli stati (`pending`, `ready_for_activation`, `provisioning`, `rejected`, `activated`): commit `45dc8f1840b05b90b4a19cf1ff86322890dbc19f`.
- Edge Function con recupero degli inviti creati dalla stessa richiesta: commit `2c7bc627fd0781c817eede12a5bcb50b906dd24d`.
- CI conferma la validità statica e il type-check; non equivale a esecuzione SQL su Supabase, deploy della Edge Function o test runtime di invito.
- Stato attuale: codice pronto per la fase di installazione controllata. Prima azione richiesta all'utente: applicare la migrazione `20261111001500_nextway_conversion_provisioning.sql` nel SQL Editor Supabase. Non creare ancora account reali.


## AGGIORNAMENTO OPERATIVO — 11 NOVEMBRE 2026 (secret Edge Function provisioning)

- L'utente ha creato con successo in Supabase Edge Functions → Secrets il secret personalizzato `NEXTWAY_SERVICE_ROLE_KEY`, contenente il valore della chiave service_role del progetto. Il valore non è stato condiviso in chat né inserito nel repository.
- Supabase ha rifiutato il prefisso riservato `SUPABASE_`; il codice è stato adeguato a leggere `NEXTWAY_SERVICE_ROLE_KEY` lato server.
- Aggiornati: `supabase/functions/nextway-conversion-provisioning/index.ts`, README della funzione, `NEXTWAY-CLOUD-SETUP.md` e validatore statico. Commit: `49b26b23024300d7efb41ca3fc98093d681009f3`, `c9ad2d219815dc422d50ef869cbd3878b0797b5e`, `9280048a530717d2747fae5a15a47d39809b5ead`, `473c4d3a5b3200d4767f1855a1c90466c812a8e3`.
- Il secret è stato salvato dall'utente; non è stata ancora pubblicata la Edge Function aggiornata. Occorre attendere/verificare GitHub Actions, poi pubblicare la funzione. Migrazione SQL provisioning riferita dall'utente come eseguita con esito positivo; il testo esatto dell'esito è stato confermato nella conversazione.
- Nessuna attivazione partner/cliente è stata eseguita e nessun account reale è stato creato.

## AGGIORNAMENTO OPERATIVO — 11 NOVEMBRE 2026 (deploy provisioning e test autenticazione)

### Pubblicazione Supabase
- La CLI Supabase è stata autenticata correttamente sull'account dell'utente.
- Pubblicata con successo la sola Edge Function `nextway-conversion-provisioning` sul progetto `obqwbtlltxjfeirstsya`, usando il codice presente nel repository locale aggiornato da `origin/main`.
- Output CLI: `Deployed Functions on project obqwbtlltxjfeirstsya: nextway-conversion-provisioning`.
- L'utente ha verificato nella Dashboard Supabase che la funzione è presente e che il deploy risulta recente.
- Le funzioni `hyper-api` e `nextway-ai-setter` non sono state selezionate né ridistribuite.

### Test runtime iniziale
- Dalla scheda **Test** della funzione è stata inviata una richiesta POST senza Request Body, senza Headers e senza Query Parameters.
- Risposta JSON osservata: `{"error":"Autenticazione richiesta"}`.
- Esito: la funzione rifiuta una richiesta priva di autenticazione. Questo conferma il raggiungimento dell'handler e il blocco della richiesta anonima; non certifica ancora il controllo del ruolo `platform_admin`, il provisioning partner/cliente o l'invio email.
- Il test non conteneva `request_id`; non è stata richiesta né eseguita alcuna conversione e non sono stati creati account, profili, partner o clienti.
- Non è stato ancora eseguito un test autenticato. Il test del controllo ruolo amministratore resta da fare con una procedura sicura che non attivi conversioni reali.

### Stato aggiornato
| Componente | Stato |
|---|---|
| Migrazione SQL provisioning su Supabase | **ESEGUITA** secondo conferma dell'utente; esito SQL positivo |
| Secret `NEXTWAY_SERVICE_ROLE_KEY` | **CONFIGURATO** dall'utente; valore non condiviso né salvato nel repository |
| Edge Function `nextway-conversion-provisioning` | **PUBBLICATA E VISIBILE** nella Dashboard Supabase |
| Richiesta anonima POST senza body/header | **TESTATA**; risposta `Autenticazione richiesta` |
| Verifica controllo ruolo `platform_admin` | **DA COMPLETARE** |
| Test provisioning cliente/partner e invito email | **DA COMPLETARE**; nessuna attivazione reale eseguita |
| Deploy frontend Netlify con i pulsanti provisioning | **DA COMPLETARE**; non dichiarato pubblicato |
| Test end-to-end dalla UI | **DA COMPLETARE** |

### Prossimo passo operativo
1. Verificare il controllo del ruolo senza inviare un `request_id` valido e senza creare dati: predisporre una richiesta autenticata controllata che possa solo dimostrare il rifiuto di un ruolo non amministratore, oppure verificare il ramo di autorizzazione con un test isolato.
2. Dopo il controllo autorizzativo, verificare il deploy frontend Netlify e i pulsanti amministrativi, mantenendo disabilitata qualsiasi attivazione reale fino a quando il test non è stato progettato e autorizzato.
3. Non considerare il provisioning completo finché non sono stati verificati i percorsi cliente e partner, l'idempotenza e la gestione degli errori senza creare duplicati.

## AGGIORNAMENTO OPERATIVO — 11 NOVEMBRE 2026 (hardening test autorizzazione provisioning)

- Vincolo operativo aggiornato: fino al 4 dicembre 2026 non è disponibile il token Netlify. Nessun deploy, accesso operativo o tentativo di pubblicazione Netlify va richiesto prima di tale data. Lo sviluppo continua su GitHub e Supabase senza dipendere dal frontend pubblicato.
- Aggiunto `scripts/test-nextway-provisioning-security.mjs`, test statico del contratto di sicurezza della Edge Function.
- Il test controlla che la verifica JWT preceda la lettura del ruolo; che il controllo `platform_admin` preceda claim, invito Auth e finalizzazione; che la service-role key sia letta solo lato server; che il browser non contenga credenziali privilegiate e invii soltanto il `request_id`; che l'endpoint non abiliti CORS wildcard.
- Aggiornato `.github/workflows/nextway-static-validation.yml` per eseguire il nuovo test a ogni modifica rilevante.
- Commit test: `cba63a35785f3c8b70ae5b2465c0d52df333137d`.
- Commit workflow: `ede84dae7eda0eb1442e1ad2e57ccdea7d52cadb`.
- Blob SHA verificati al momento della modifica: test aggiunto; workflow aggiornato.
- Stato CI sul commit workflow: **IN ATTESA DI RISCONTRO**; non dichiarare superato finché GitHub Actions non mostra esito SUCCESS.
- Nessuna modifica a Supabase live, nessuna conversione, nessun invito email, nessuna creazione account e nessuna operazione Netlify sono state eseguite in questa attività.
- Prossimo passo: verificare l'esito GitHub Actions; se il nuovo controllo passa, proseguire con hardening e test isolati del backend senza introdurre record reali. Il test statico non sostituisce un test runtime con un account non-admin.


## AGGIORNAMENTO OPERATIVO — 11 NOVEMBRE 2026 (audit e correzione coerenza claim)

- Audit statico della migrazione provisioning e della Edge Function completato sui file presenti in `main`.
- Rilevata un'incoerenza: la finalizzazione impostava `activation_claim_token = null` ma lasciava valorizzato `activation_claimed_at`. Il record risultava `activated` conservando un timestamp del claim non più attivo.
- Correzione predisposta con nuova migrazione additiva `supabase/migrations/20261111150000_nextway_conversion_claim_cleanup.sql`:
  - la constraint dello stato `activated` richiede ora anche `activation_claimed_at IS NULL`;
  - la funzione `nextway_finalize_conversion_activation` azzera entrambi i campi del claim;
  - nessuna conversione o account viene creato dalla migrazione.
- Aggiunto al test statico `scripts/test-nextway-provisioning-security.mjs` un controllo che impedisce regressioni su questa invariante.
- Commit migrazione: `d4c7ba429470717ede0b64989d7105d71db7bc40`.
- Commit test statico: `7b06de90faf7f8cbcf8167f7d90d5542c90f20dc`.
- La workflow esistente include già tutte le migrazioni SQL e lo script di test nei trigger; non è stato necessario modificarla.
- **Stato installazione:** la nuova migrazione è soltanto su GitHub e NON è ancora applicata a Supabase. La vecchia migrazione già eseguita non viene modificata retroattivamente.
- **Stato verifica:** GitHub Actions run #132 sul commit migrazione e run #133 sul commit del test completati entrambi con **SUCCESS**. Il run #133 include validatore NEXTWAY, contratto sicurezza provisioning aggiornato e type-check delle Edge Function. È una verifica statica/di compilazione, non un'esecuzione SQL su Supabase. Nessun test runtime di conversione, nessun invito, nessun account creato, nessun deploy Netlify.
- Vincolo invariato: nessuna operazione Netlify fino al 4 dicembre 2026.
- Prossimo passo: verificare il nuovo run GitHub Actions; solo dopo esito positivo preparare l'applicazione controllata della nuova migrazione SQL su Supabase.

- Run #132: https://github.com/servellodm-a11y/misura-test-benessere/actions/runs/43030253715 (SUCCESS).
- Run #133: https://github.com/servellodm-a11y/misura-test-benessere/actions/runs/43030268058 (SUCCESS).


### Integrazione audit — compatibilità con richieste già attivate (11 novembre 2026)

- Durante il controllo pre-applicazione è stata aggiunta una salvaguardia alla migrazione `20261111150000_nextway_conversion_claim_cleanup.sql`.
- Prima di sostituire il vincolo, la migrazione normalizza le righe storiche con `status='activated'`, token già nullo e timestamp claim ancora valorizzato, impostando `activation_claimed_at = null`.
- L'operazione è limitata alle sole righe già attivate e non crea inviti, utenti o conversioni.
- Il test automatico ora verifica che la normalizzazione delle righe storiche preceda l'aggiunta del nuovo vincolo.
- Commit migrazione aggiornata: `683a411ff92ef68566261af02a78e679a7573e98`.
- Commit test aggiornato: `b8aeab779b280d4caa53f0d15576aabc8a4e6fef`.
- La nuova esecuzione CI è in attesa di completamento; non applicare ancora la migrazione a Supabase fino alla conferma del controllo.

- CI aggiornata: GitHub Actions run #135 completato con **SUCCESS** sul commit `b8aeab779b280d4caa53f0d15576aabc8a4e6fef`; job `validate` e tutti gli step superati, incluso il contratto di sicurezza provisioning e i type-check Deno. Link: https://github.com/servellodm-a11y/misura-test-benessere/actions/runs/43030467392.


### Rettifica tecnica — migrazione claim compatibile con trigger immutabilità (11 novembre 2026)

- L'ulteriore verifica ha mostrato che la tabella conversioni protegge anche le righe già in stato `activated`: un UPDATE storico diretto potrebbe essere respinto dal trigger di transizione.
- Per evitare qualsiasi bypass o disattivazione dei trigger, è stata rimossa dalla migrazione la normalizzazione UPDATE delle righe storiche.
- La constraint mantiene per lo stato `activated` i requisiti già compatibili con i record esistenti (`activation_claim_token IS NULL`, `activated_at IS NOT NULL`), senza imporre retroattivamente `activation_claimed_at IS NULL`.
- La funzione di finalizzazione aggiornata azzera comunque sia `activation_claim_token` sia `activation_claimed_at` per tutte le nuove attivazioni.
- Il test statico ora controlla che la migrazione non tenti di riscrivere righe storiche attivate e che la funzione finale pulisca entrambi i campi.
- Questa rettifica sostituisce la nota precedente sulla normalizzazione dei record storici: nessun aggiornamento storico viene eseguito.
- Commit migrazione rettificata: `b2306e515d36f0b401c8961483432105e9cd29ad`.
- Commit test rettificato: `f8ec2b3f5e75d17365ff04eebc5c8cb3ce6979e4`.
- La CI per questi ultimi commit deve ancora essere verificata. La migrazione non è da applicare finché non viene confermato il nuovo esito.


### Esito CI della rettifica trigger-safe — 11 novembre 2026

- La versione definitiva della migrazione evita UPDATE retroattivi sulle richieste già attivate; la funzione di finalizzazione azzera i due campi claim per le nuove attivazioni.
- Test statico corretto per verificare la pulizia nella funzione e impedire una riscrittura diretta dei record storici.
- Commit test definitivo: `4dcac78c65e7559ee263fbfa9225540046eeb5eb`.
- GitHub Actions run #139: **SUCCESS**, job `validate` completato; controlli audit, sicurezza provisioning e type-check Deno superati.
- Link CI: https://github.com/servellodm-a11y/misura-test-benessere/actions/runs/43030744978.
- Migrazione definitiva presente su `main`, non ancora applicata a Supabase. Netlify resta fuori dal flusso fino al 4 dicembre.

## AGGIORNAMENTO OPERATIVO — 11 NOVEMBRE 2026 (migrazione claim cleanup applicata e verificata su Supabase)

- L'utente ha applicato nel SQL Editor del progetto Supabase `nextway-platform` (ref `obqwbtlltxjfeirstsya`) la migrazione `supabase/migrations/20261111150000_nextway_conversion_claim_cleanup.sql`.
- Esito restituito da Supabase: `Success. No rows returned`.
- Eseguita successivamente una query read-only che ha restituito la definizione di `public.nextway_finalize_conversion_activation(uuid,uuid,uuid)` e la constraint `nextway_conversion_activation_state_check`.
- Verificato nel testo live della funzione che la finalizzazione imposta entrambi i campi a NULL: `activation_claim_token=null` e `activation_claimed_at=null`.
- Verificata la constraint live: per lo stato `activated` richiede `activation_claim_token IS NULL` e `activated_at IS NOT NULL`; non impone `activation_claimed_at IS NULL` sui record storici, per evitare incompatibilità retroattive con righe protette dal trigger. Le nuove finalizzazioni puliscono comunque entrambi i campi.
- **Esito:** migrazione installata e verifica SQL read-only superata. Nessun record storico è stato riscritto; nessuna conversione, invito, account, profilo partner o cliente è stato creato.
- Distinzione importante: la verifica riguarda la funzione SQL e il vincolo nel database; non costituisce un test runtime di provisioning partner/cliente o dell'invio email.
- Vincolo invariato: Netlify non va toccato né deployato fino al 4 dicembre 2026.
- Prossimo lavoro: proseguire l'audit statico di idempotenza, gestione degli errori e coerenza tra provisioning Edge Function e funzioni SQL; mantenere nessuna creazione di dati reali durante i test.

## AUDIT STATICO SUCCESSIVO — 11 NOVEMBRE 2026 (idempotenza, claim, retry e compensazione)

Esaminati su `main`:
- `supabase/migrations/20261111001500_nextway_conversion_provisioning.sql`
- `supabase/migrations/20261111150000_nextway_conversion_claim_cleanup.sql`
- `supabase/functions/nextway-conversion-provisioning/index.ts`
- `scripts/test-nextway-provisioning-security.mjs`

Esiti:
- **Claim concorrente:** la RPC blocca la riga con `FOR UPDATE`; un claim attivo entro 10 minuti non può essere duplicato. Il recupero di un claim scaduto è consentito solo al servizio e la transizione è verificata dal trigger.
- **Release:** il servizio può rilasciare soltanto il claim che possiede; la richiesta torna a `ready_for_activation` e i due campi claim vengono azzerati.
- **Finalizzazione:** inserimento partner/cliente, passaggio della richiesta ad `activated` e aggiornamento del Lead avvengono nella stessa transazione SQL. La ripetizione su una richiesta già attivata restituisce `already_activated` senza ripetere gli inserimenti.
- **Cliente:** l'indice univoco parziale su `clients.nextway_conversion_request_id` e l'upsert rendono idempotente l'inserimento per richiesta.
- **Partner:** l'invito recuperato dopo un timeout è cercato tramite email e metadato `nextway_conversion_request_id`; non viene collegato un account Auth estraneo che condivide soltanto l'indirizzo email. L'indice univoco sulla richiesta in `partner_details` impedisce associazioni duplicate.
- **Compensazione:** se la finalizzazione restituisce errore, la Edge Function controlla prima se la richiesta sia comunque stata attivata; se non lo è, tenta la cancellazione dell'utente invitato e rilascia il claim. Se la cancellazione fallisce, l'errore viene registrato e il retry può recuperare l'invito tramite il metadato della richiesta.
- **Autorizzazione:** JWT verificato prima del lookup del profilo; il ruolo `platform_admin` è verificato prima di claim, invito o finalizzazione. La chiave service role resta lato server.
- **Trigger e immutabilità:** i dati originari della richiesta e i dati di revisione approvati sono protetti; le transizioni di stato sono limitate ai percorsi previsti.

Limiti residui:
- L'audit è statico e basato sul codice; non sostituisce test runtime di concorrenza, invito email, account non-admin o provisioning end-to-end.
- La ricerca di inviti preesistenti scorre al massimo 10 pagine da 1.000 utenti ciascuna; oltre tale volume massimo il recupero automatico non è garantito e andrà rivisto prima di una scala molto elevata.
- Nessun dato reale è stato creato o modificato durante l'audit. Nessun deploy Netlify effettuato; il blocco fino al 4 dicembre 2026 resta valido.
- **Esito statico:** non emerge un difetto bloccante nei percorsi esaminati; nessuna modifica al codice ritenuta necessaria in questa fase.


## AUDIT AUTORIZZAZIONI RPC E TRIGGER — 11 NOVEMBRE 2026

### Verifiche completate
- Le RPC di provisioning `nextway_claim_conversion_activation`, `nextway_finalize_conversion_activation` e `nextway_release_conversion_activation` mantengono EXECUTE esclusivamente a `service_role` (oltre al proprietario postgres); anon e authenticated non sono autorizzati.
- Le due firme di `nextway_save_ai_analysis` hanno ACL coerenti: EXECUTE a `authenticated` e `service_role`, non a `anon` o PUBLIC. Entrambe verificano autenticazione e proprietà del Lead, con eccezione per `platform_admin`.
- La prima firma (argomenti `uuid,text,jsonb,smallint...`) blocca la riga Lead con `FOR UPDATE`, valida modello/analisi e aggiorna anche la qualifica.
- La seconda firma (argomenti `uuid,integer...`) usa `IS DISTINCT FROM` nel controllo proprietario, ma non blocca la riga e non aggiorna la qualifica; inserisce inoltre `analyzer_version='v1'`. Le due implementazioni non sono semanticamente identiche. Non vengono unificate in questa fase per evitare regressioni: nei file frontend/Edge Function esaminati non è stata trovata una chiamata esplicita a queste RPC, ma ciò non dimostra l'assenza di eventuali consumatori esterni.
- `nextway_prune_lead_creation_requests` verifica internamente `auth.uid()` e il ruolo `platform_admin` prima di eliminare esclusivamente richieste più vecchie di 30 giorni. Il grant authenticated viene mantenuto perché la funzione applica il controllo amministrativo internamente.
- `nextway_is_platform_admin` controlla il ruolo del profilo dell'utente autenticato ed è mantenuta per l'uso nelle policy.
- Le funzioni trigger `nextway_validate_setter_owner`, `nextway_apply_lead_qualification_v1`, `nextway_set_lead_updated_at` e `nextway_setter_touch` sono state esaminate; la logica è coerente con i rispettivi trigger.

### Correzione dei privilegi trigger-only
- Creata la migrazione `supabase/migrations/20261111160000_nextway_trigger_function_privileges.sql`.
- La migrazione revoca EXECUTE da `PUBLIC`, `anon` e `authenticated` sulle quattro funzioni esclusivamente trigger sopra elencate. Non revoca il privilegio del proprietario postgres né modifica gli altri grant.
- La migrazione non elimina, disabilita o ricrea trigger e non modifica dati.
- Il test statico in `scripts/validate-nextway-audit.mjs` verifica le quattro revoche e impedisce modifiche accidentali ai trigger o alle RPC non interessate.
- Commit migrazione: `5623fd00236b916c21fd6b5dc05f00efb3b06f7d`.
- Commit validatore corretto: `d9710f4e58e69d5471f4c1b131c38922b814a281`.
- GitHub Actions run #142: **SUCCESS**; validatore NEXTWAY, contratto sicurezza provisioning e type-check Deno superati. https://github.com/servellodm-a11y/misura-test-benessere/actions/runs/43035069712
- **Stato database:** la migrazione dei privilegi è presente su GitHub ma NON ancora applicata a Supabase. L'audit dei privilegi letti dal database descrive lo stato precedente alla migrazione.
- Nessun utente, cliente, partner, invito o conversione di prova è stato creato. Nessun intervento Netlify; il blocco fino al 4 dicembre 2026 resta valido.

### Passo operativo successivo
Applicare una sola volta su Supabase SQL Editor la migrazione `20261111160000_nextway_trigger_function_privileges.sql`; quindi eseguire un'unica query aggregata di verifica ACL e stato trigger. Non ripetere i controlli già completati.


## CHIUSURA AUDIT AUTORIZZAZIONI RPC E TRIGGER — 11 NOVEMBRE 2026

Verifica aggregata finale eseguita dopo l'applicazione della migrazione `20261111160000_nextway_trigger_function_privileges.sql`.

Esito per tutte le quattro funzioni trigger-only:
- `nextway_apply_lead_qualification_v1()`: ACL `{postgres=X/postgres,service_role=X/postgres}`; trigger attivo.
- `nextway_set_lead_updated_at()`: ACL `{postgres=X/postgres,service_role=X/postgres}`; trigger attivo.
- `nextway_setter_touch()`: ACL `{postgres=X/postgres,service_role=X/postgres}`; trigger attivo.
- `nextway_validate_setter_owner()`: ACL `{postgres=X/postgres,service_role=X/postgres}`; trigger attivo.

La verifica conferma che `anon`, `authenticated` e `PUBLIC` non dispongono di EXECUTE diretto su queste funzioni; i trigger restano abilitati e operativi. Migrazione applicata manualmente in Supabase SQL Editor con esito `Success. No rows returned`.

Validazione GitHub Actions #142: SUCCESS. Nessun'altra verifica SQL è richiesta per la chiusura di questo audit.

Le due overload di `nextway_save_ai_analysis` restano entrambe presenti e invariate, in attesa di accertare eventuali consumer esterni prima di un'eventuale unificazione. Le differenze semantiche sono documentate nella sezione precedente.

Vincolo operativo invariato: nessun intervento su Netlify fino al 4 dicembre 2026.


## FASE BACKEND SUCCESSIVA — CONTRATTI STATICI EDGE FUNCTIONS (11 NOVEMBRE 2026)

Dopo la chiusura dell'audit RPC/trigger, avviata la copertura automatica dei contratti di sicurezza delle Edge Functions AI Setter e Ricerca NEXTWAY.

- Aggiunto `scripts/test-nextway-edge-functions-security.mjs`: verifica in CI l'ordine dei controlli di autenticazione e accesso, allowlist CORS, limiti del body, validazione UUID/obiettivi, rate limit fail-closed, letture tramite RLS, claim idempotente, staging e completamento, minimizzazione dei dati inviati ai provider, assenza di chiavi service-role nel codice e contratto bozza/non-invio.
- Lo stesso test copre la Edge Function di ricerca: autenticazione, limite 1–5 query, lunghezza massima, rate limit per unità, timeout provider e gestione risultati parziali.
- Workflow `.github/workflows/nextway-static-validation.yml` aggiornato per eseguire il nuovo test e attivarsi anche quando cambia il relativo script.
- Commit test: `9381d3e0cc2dc79ed153cb429d35e6ef3c2a4e24`.
- Commit workflow: `e3525ff976cb4f3def58ea0cbaff82c4af87276b`.
- GitHub Actions #143: **SUCCESS**; tutti gli step del workflow completati, incluso il nuovo test dei contratti Edge Functions e i type-check Deno. Run: https://github.com/servellodm-a11y/misura-test-benessere/actions/runs/43036002822.
- Questa attività aggiunge test statici di regressione: non modifica le Edge Functions deployate, non applica migrazioni e non esegue chiamate reali a OpenAI/Tavily.
- Nessun utente, cliente, partner, invito o conversione di prova creato. Nessuna modifica a Supabase live.
- Vincolo Netlify invariato: nessun intervento fino al 4 dicembre 2026.

**Chiarimento stato:** il test statico non sostituisce il collaudo runtime autenticato con due partner e un platform_admin, né il test frontend live. Questi restano subordinati alla disponibilità degli account reali e al ripristino autorizzato del deploy Netlify.


## AUDIT STATICO SQL — RATE LIMIT, IDEMPOTENZA E RECUPERO OUTPUT (11 NOVEMBRE 2026)

Esaminate le migrazioni versionate:
- `20261110000100_nextway_distributed_rate_limit.sql`
- `20261110000200_nextway_setter_idempotency.sql`
- `20261110000300_nextway_rate_limit_units.sql`
- `20261110000400_nextway_idempotency_retention.sql`
- `20261110000500_nextway_setter_output_recovery.sql`
- `20261110000600_nextway_setter_output_authorization_hardening.sql`
- `20261110000700_nextway_clear_stale_staged_output.sql`

Esiti dell'ispezione:
- Tabella rate limit con RLS attiva e accesso diretto revocato a `PUBLIC`, `anon` e `authenticated`; consumo atomico per utente e ambito.
- La migrazione 003 sostituisce la firma iniziale della RPC e porta il limite ricerca pubblica da 3 a 10 unità/minuto; AI Setter resta a 5 generazioni/minuto. Le unità sono limitate a 1–5 e il consumo della ricerca è proporzionale al numero di query.
- Tabella idempotenza con RLS e accesso diretto revocato; unicità per utente/chiave e indice univoco parziale che consente una sola prenotazione pending per conversazione.
- Le RPC di claim e completamento verificano autenticazione, proprietà o ruolo amministrativo, lease e stato conversazione; usano lock di riga. Inserimento bozza e memorizzazione risposta avvengono nella stessa funzione/transazione.
- Le funzioni di staging e recupero validano la struttura JSON e rivalutano autorizzazione, lease e stato della conversazione; non restituiscono output per conversazioni chiuse/archiviate.
- Il trigger di riassegnazione azzera l'output temporaneo quando cambia utente, chiave o conversazione; EXECUTE diretto è revocato ai ruoli client.
- La pulizia retention è manuale, protetta da controllo interno `platform_admin`, conserva completati per 30 giorni e pending scadute per 24 ore; nessun cron automatico viene creato.
- Le funzioni SECURITY DEFINER esaminate fissano `search_path = pg_catalog, public`; i grant client sono limitati alle RPC applicative necessarie.

Copertura automatica aggiunta:
- `scripts/test-nextway-idempotency-sql-security.mjs` verifica i contratti SQL sopra descritti.
- Workflow aggiornato per eseguire anche questo test.
- Commit test: `ad1b2dd41734a73557b2bd7f013fdf789a840718`.
- Commit workflow: `456ee76301ffd95c96145fc99919458dff8d587b`.
- GitHub Actions #144: **SUCCESS**; test audit NEXTWAY, provisioning, Edge Functions, SQL rate limit/idempotenza e type-check Deno superati. https://github.com/servellodm-a11y/misura-test-benessere/actions/runs/43036197153.

**Limite dell'esito:** audit statico dei file repository; non equivale a interrogazione dello schema live né a test runtime di concorrenza con utenti distinti. Nessuna migrazione applicata durante questa fase e nessun dato di test creato.


## PRIORITÀ FUNZIONALE SUCCESSIVA — KNOWLEDGE BASE NEXTWAY AI ASSISTANT

Decisione operativa ricavata dal confronto tra architettura e sorgenti presenti su main (11 novembre 2026).

### Funzionalità mancante
Realizzare il motore di conoscenza documentale dell'assistente NEXTWAY AI. Il CRM, la ricerca Lead e l'AI Setter assistito sono componenti distinti e non sostituiscono un assistente capace di rispondere usando fonti aziendali approvate. L'architettura iniziale descrive i knowledge modules e la tracciabilità delle fonti, ma nei sorgenti consultati non risulta ancora implementato il ciclo completo di caricamento, approvazione, recupero documentale e risposta fondata sulle fonti.

### Perimetro della prima versione
1. Console amministrativa per registrare e gestire fonti/documenti, lingua, settore, versione, validità e stato di approvazione.
2. Pipeline server-side per estrazione e indicizzazione dei contenuti approvati; nessuna chiave segreta nel browser.
3. Recupero delle sole fonti approvate e pertinenti al modulo/settore selezionato.
4. Risposte con riferimenti alle fonti utilizzate; se non esistono evidenze adeguate, dichiarazione esplicita del limite e passaggio a un operatore.
5. Separazione rigorosa dei moduli di conoscenza e delle finalità; nessun riutilizzo automatico di dati personali o sanitari per finalità commerciali.
6. Primo corpus: documentazione Zinzino verificata. Architettura predisposta per moduli settoriali futuri senza duplicare il motore.

### Sequenza di realizzazione
- Prima: ricognizione mirata dei componenti già presenti e definizione del contratto dati/API, senza ripetere audit generici già conclusi.
- Poi: progettazione e implementazione incrementale del servizio di ingestione e retrieval, con gestione delle fonti e approvazione amministrativa.
- Successivamente: interfaccia conversazionale web e collaudo controllato.
- WhatsApp Business Platform resta una fase successiva, subordinata al completamento del motore e alla configurazione autorizzata del canale.

### Stato e vincoli
- Questa è una priorità di sviluppo funzionale, non un nuovo audit di sicurezza.
- La migrazione draft `20261105000100_nextway_ai_assistant_foundation.sql` non va applicata automaticamente: prima occorre confrontarla con lo schema live e definire il modello definitivo.
- Nessun dato di prova, account, partner o cliente deve essere creato per questa fase senza necessità e autorizzazione.
- Nessun intervento su Netlify fino al 4 dicembre 2026.
- Nessuna implementazione di retrieval o collegamento a provider è dichiarata completata con questa registrazione: è una decisione di roadmap.


## SVILUPPO KNOWLEDGE BASE — PRIMA MIGRAZIONE CANDIDATA (11 NOVEMBRE 2026)
Avviata la prima implementazione funzionale del motore documentale NEXTWAY AI, senza riaprire audit già conclusi.

### Componenti aggiunti su GitHub
- Migrazione candidata `supabase/migrations/20261111170000_nextway_knowledge_base.sql`: registro documenti, metadati di settore/lingua/versione/validità, stato di approvazione, hash SHA-256, archivio dei chunk testuali e ricerca full-text italiana PostgreSQL.
- Le fonti sono ricercabili solo quando approvate e nel periodo di validità; i risultati sono filtrati per modulo e lingua.
- RLS attiva su entrambe le tabelle; modifiche amministrative riservate a `platform_admin`; lettura dei soli documenti approvati per utenti autenticati.
- RPC `nextway_search_knowledge(text,text,text,integer)` in SECURITY INVOKER, con limite massimo di 10 risultati e EXECUTE per authenticated/service_role; nessun accesso anonimo.
- Nessuna estensione vettoriale, servizio di embedding, chiamata a provider AI o chiave segreta richiesta in questa prima componente.
- Test statico `scripts/test-nextway-knowledge-base-sql.mjs` aggiunto alla workflow `.github/workflows/nextway-static-validation.yml`.

### Commit
- Migrazione: `f047f759ada7e6292999162d120108479dc21624`.
- Test statico: `6624c7db5e6e78acb2e7c5da36a57949fafb278d`.
- Workflow CI: `92122a4b5d99c54a9d8d76463e4d192bc0f43c59`.

### Stato effettivo e prossimi passaggi
- Codice e migrazione sono presenti su GitHub `main`; la migrazione è **CANDIDATA, NON APPLICATA** a Supabase.
- Il test statico è stato collegato alla CI; esito del run relativo al commit workflow ancora da acquisire.
- Nessuna tabella, policy o funzione live è stata creata o modificata; nessun documento o dato di prova è stato inserito.
- Prima di applicare la migrazione: revisione mirata della compatibilità con lo schema live e delle dipendenze (in particolare `nextway_is_platform_admin()` e disponibilità della configurazione PostgreSQL `italian`), quindi applicazione controllata.
- Il caricamento file/estrazione testo e la console amministrativa non sono ancora implementati. Questa migrazione fornisce registro, chunk e retrieval testuale, non una pipeline di ingestione completa.
- Nessun intervento su Netlify fino al 4 dicembre 2026.


## INGESTIONE DOCUMENTALE NEXTWAY — EDGE FUNCTION V1

Sviluppo successivo della Knowledge Base (11 novembre 2026).

### Componente realizzata
- Edge Function `supabase/functions/nextway-knowledge-ingest/index.ts`.
- Endpoint riservato a `platform_admin`: valida sessione Auth e ruolo sul database prima di usare il client service-role lato server.
- Riceve testo estratto e metadati in JSON; limite richiesta 600 KB e contenuto 500.000 caratteri.
- Normalizza il testo, lo suddivide in chunk da circa 9.000 caratteri con sovrapposizione di 500, calcola SHA-256 e salva documento + chunk.
- Nuovi documenti sempre `pending`; l'endpoint non può approvare o pubblicare contenuti.
- Deduplicazione per modulo + hash, con indice univoco nel candidato SQL e gestione del conflitto concorrente.
- In caso di errore nell'inserimento dei chunk, tenta la rimozione compensativa del documento per non lasciare una voce incompleta.
- Prima versione limitata esplicitamente alla lingua italiana, coerente con la configurazione PostgreSQL `italian` della ricerca full-text.
- Nessun file viene ancora caricato su Storage e nessun PDF/DOCX viene estratto automaticamente: questa funzione riceve testo già estratto. Parser e upload file restano sviluppo successivo.

### Test e CI
- `scripts/test-nextway-knowledge-ingest-security.mjs` aggiunto.
- Workflow `nextway-static-validation.yml` aggiornato: test statico e `deno check` della nuova Edge Function; inclusa anche nei path di pull request.
- Commit Edge Function: `20b6e907f1ef1a29abbe9a4225fb259ec87026e3`.
- Commit test: `1b7bedee5f5a977b102fd3ecd9bf4b1b4bed6938`.
- Commit workflow: `6a74a6d2fba3af470aa31e829ab37c69737097df`.
- Migrazione Knowledge Base aggiornata con indice univoco modulo/hash e vincolo lingua italiana: `b00b1b69613ca4a0adda7dc55e74895f2e51642b`.

### Stato operativo
- Codice e workflow sono su GitHub `main`.
- La migrazione Knowledge Base resta candidata e NON è applicata a Supabase.
- Edge Function NON deployata: richiede prima schema live disponibile.
- Esito CI del commit più recente non ancora verificato; non dichiarare type-check superato fino a risultato GitHub Actions.
- Nessun dato inserito, nessuna funzione live modificata, nessun intervento Netlify (bloccato fino al 4 dicembre 2026).

### Sequenza successiva
1. Attendere/esaminare CI.
2. Rivedere e applicare la migrazione candidata in modo controllato.
3. Deploy della Edge Function e test autenticazione anonima senza creare record.
4. Implementare approvazione amministrativa e gestione documenti.
5. Successivamente upload Storage e parser PDF/DOCX.


## UPLOAD DOCUMENTALE PDF / DOCX / TXT — V1 (11 NOVEMBRE 2026)

### Componenti aggiunti
- Edge Function `supabase/functions/nextway-knowledge-upload/index.ts`.
- Migrazione candidata `supabase/migrations/20261111180000_nextway_knowledge_storage.sql`.
- Test statico `scripts/test-nextway-knowledge-upload-security.mjs`.
- Workflow CI aggiornato per test e type-check della nuova funzione.

### Funzionamento previsto
1. Solo `platform_admin` può invocare l'upload.
2. Accetta PDF, DOCX e TXT fino a 12 MB.
3. Estrae testo da PDF con `pdfjs-dist`, da DOCX con `mammoth`, da TXT con decoder UTF-8 rigoroso.
4. Rifiuta file non riconosciuti, estrazioni vuote o contenuti oltre 500.000 caratteri.
5. Carica il file originale in bucket privato `nextway-knowledge`, percorso `source-files/<module_key>/...`.
6. Passa il testo al servizio di ingestione già implementato, che calcola SHA-256, deduplica e crea chunk in stato `pending`.
7. Collega il percorso Storage al documento; in caso di errore tenta la pulizia compensativa.
8. File duplicati non vengono caricati come nuove fonti permanenti.

### Limiti espliciti V1
- Solo lingua italiana.
- PDF scansiti/immagini non sono elaborati: OCR non implementato.
- Nessuna elaborazione di DOC, XLS/XLSX o PPT/PPTX.
- Nessun frontend di amministrazione o pulsante di upload ancora realizzato.
- L'upload originale è privato e leggibile solo da platform_admin tramite policy Storage; il service-role è usato solo server-side.
- Migrazione Storage e migrazione base Knowledge Base restano candidate: non applicate a Supabase.
- Edge Functions upload e ingest non deployate.
- Nessun documento o file di test caricato; nessuna modifica a dati live.
- CI aggiornata, ma esito dei nuovi test e del type-check Deno da verificare prima del deploy.

### Commit principali
- Upload Edge Function: `78cd94396d85ff51e2e509c85bdeb6eb328dde41`.
- Storage migration: `6f09e85733db006422a91a01cf86cb695f3bffe8`.
- Upload security test: `0040f722730c002c4364d4c10f1c07a4a652ae33`.
- Workflow upload CI: `2676111788c03393f38328d17935d4a2b6ad022a`.
- Ingest body-size alignment: `d2168e1acb4e3ad1854a64691f1a89ac3488224d`.
- Ingest test alignment: `1fa93066fb9817354588663e286aa2dc388f49ae`.

### Architettura multi-azienda — requisito permanente
NEXTWAY resta indipendente dal partner aziendale. Il valore `module_key` separa la Knowledge Base e i contenuti di ciascun progetto. Prossimo sviluppo architetturale: registro `company/workspace profiles` configurabile, con identità aziendale, settore, mercati, prodotti/servizi, parametri di ricerca prospect, criteri di qualificazione, prompt e strategie AI versionati. I dati prospect, documenti, prompt e conversazioni dovranno essere sempre associati al workspace; nessuna commistione tra aziende. Il cambio di azienda dovrà essere una riconfigurazione amministrativa, senza modificare il core né cancellare lo storico. La multi-azienda non è ancora implementata: è requisito di progettazione da sviluppare.

### Prossimi passaggi
1. Ottenere esito CI e correggere eventuali errori di type-check o dipendenze.
2. Revisione congiunta delle due migrazioni Knowledge Base/Storage e compatibilità con schema live.
3. Solo dopo approvazione e backup, applicare le migrazioni e deployare le Edge Functions.
4. Test di sicurezza senza creare documenti persistenti, poi upload di un documento reale solo con autorizzazione.
5. Sviluppare console admin per upload, revisione, approvazione, rifiuto, sostituzione e scadenza documenti.
6. Sviluppare configurazione multi-azienda/workspace e gestione versioni dei prompt e dei criteri prospect.

Netlify resta escluso dagli interventi fino al 4 dicembre 2026.


## FONDAZIONE MULTI-WORKSPACE — REGISTRO AZIENDE E CONFIGURAZIONI (11 NOVEMBRE 2026)

Avviata l'implementazione della struttura multi-azienda, senza alterare le tabelle operative esistenti.

### Componenti aggiunti su GitHub
- Migrazione candidata `supabase/migrations/20261111190000_nextway_multi_workspace_foundation.sql`.
- Tabella `nextway_workspaces`: identità aziendale, partner/brand, settore, descrizione, sito, mercato, lingua, stato e impostazioni JSON strutturate.
- Tabella `nextway_workspace_prompts`: prompt per finalità, versioni immutabili per chiave e stato draft/active/archived.
- Tabella `nextway_workspace_prospect_criteria`: criteri di ricerca e qualificazione versionati, con configurazione JSON.
- Per prompt e criteri è consentita una sola versione active per workspace e chiave; l'attivazione richiede approvatore e timestamp.
- RLS abilitata sulle tre tabelle; CRUD riservato al ruolo `platform_admin`. Nessun accesso anonimo.
- Nessun workspace viene precaricato. Nessuna tabella lead, CRM o Knowledge Base viene modificata in questa migrazione.

### Validazione
- Aggiunto `scripts/test-nextway-multi-workspace-sql.mjs` per verificare struttura, versionamento, RLS, privilegi e assenza di seed/modifiche alle tabelle operative.
- Workflow `.github/workflows/nextway-static-validation.yml` aggiornato per eseguire il test.
- Commit migrazione: `d1acf53f1070de87e0e38a46615bb4f4f248e3d7`.
- Commit test: `a5ec741ebae6a83c36c3116a040556ed8cb0b8b8`.
- Commit workflow: `2b650aca76847bf367009191f29302e4a51262ab`.
- Esito GitHub Actions relativo a questi commit: non ancora verificato; non dichiarare il test superato finché non è disponibile il risultato.

### Limiti e prossimi passaggi
- La migrazione è **CANDIDATA, NON APPLICATA** a Supabase.
- Nessun workspace/azienda è stato creato e nessun dato live è stato modificato.
- La separazione effettiva di lead, documenti, conversazioni e attività per workspace richiederà migrazioni successive con colonne/FK e policy RLS dedicate. Non è ancora operativa.
- La console amministrativa non è ancora implementata; questo blocco fornisce il modello dati.
- Prossimo sviluppo: API amministrative controllate per creare/aggiornare workspace e gestire versioni/approvazioni di prompt e criteri, poi associazione progressiva dei moduli esistenti.
- Netlify resta escluso dagli interventi fino al 4 dicembre 2026.


## API AMMINISTRATIVE WORKSPACE — V1 (11 NOVEMBRE 2026)

Sviluppato il primo servizio backend per gestire workspace, prompt e criteri senza accesso diretto dal browser alle credenziali privilegiate.

### Componenti aggiunti
- Edge Function `supabase/functions/nextway-workspace-admin/index.ts`.
- Migrazione candidata `supabase/migrations/20261111200000_nextway_workspace_activation_rpc.sql`.
- Test statico `scripts/test-nextway-workspace-admin-security.mjs`.
- Workflow CI aggiornato per test statico e `deno check` della nuova Edge Function.

### API disponibili
- `list_workspaces`: elenco amministrativo dei workspace.
- `create_workspace`: crea un workspace in stato draft, senza seed automatici.
- `update_workspace`: aggiorna metadati, impostazioni e stato del workspace.
- `save_prompt_draft` / `save_criteria_draft`: registra nuove versioni in stato draft.
- `activate_prompt` / `activate_criteria`: attiva una bozza e archivia la versione attiva precedente nella stessa transazione PostgreSQL.
- `archive_prompt` / `archive_criteria`: archivia versioni non attive; una versione attiva non può essere archiviata senza sostituzione.

### Sicurezza e limiti
- Ogni richiesta richiede JWT valido e ruolo `platform_admin`; il service-role resta server-side.
- Body limitato a 100 KB, allowlist CORS, validazione UUID, chiavi e campi, errori senza dettagli interni.
- Le RPC di attivazione sono SECURITY DEFINER con search_path fisso, verificano il ruolo amministrativo indicato e sono eseguibili solo da service_role.
- La funzione non crea account, partner, lead o clienti e non invia messaggi.
- Il servizio non è deployato e dipende dalle due migrazioni workspace candidate già versionate.

### Commit
- Edge Function: `1d5577c41c09065e79bb77a74fc8fb5d63720b2c`.
- RPC transazionali: `7146abeb639c0e8e59f69bb15d4747ff05d4f45c`.
- Test sicurezza: `4492b0e5333240151378a6e336fbe8d85258d9df`.
- Workflow: `3c4d1164fa49b6ebdb98277da7f89529e27dda78`.

### Stato
- Codice presente su GitHub main.
- Migrazioni workspace e RPC: **CANDIDATE, NON APPLICATE**.
- Edge Function: **NON DEPLOYATA**.
- CI/type-check: da verificare sul run generato dal push; nessun esito va presunto.
- Nessun workspace, prompt, criterio o dato operativo è stato creato su Supabase.
- Nessun intervento Netlify fino al 4 dicembre 2026.

### Prossimo passo
Dopo la validazione statica e type-check, completare il modello di isolamento workspace per documenti, lead e conversazioni, poi pianificare l'applicazione coordinata delle migrazioni e il deploy. L'associazione dei dati esistenti non va eseguita automaticamente: richiederà una strategia esplicita di migrazione e verifica.


### Integrazione di validazione — aggiornamento
- Corretto il tipo numerico delle versioni nella Edge Function workspace admin.
- Workflow aggiornato anche nei filtri `pull_request` per includere funzione e test amministrativi.
- Commit correzione Edge Function: `177654c9d97325440bb61e3092d0ce610ee3a049`.
- Commit workflow PR paths: `817260aaaef8ac87242b1b518625b00353b56556`.
- Il connettore GitHub disponibile non ha restituito il run push della CI; esito test e `deno check` resta **NON VERIFICATO**. Nessuna dichiarazione di superamento.


### Estensione API amministrativa — lettura versioni
- Aggiunte le azioni `list_prompts` e `list_criteria` per consultare lo storico delle versioni e i relativi stati/approvazioni.
- Test statico aggiornato per includere entrambe le azioni.
- Commit Edge Function: `4ac0cc62e76be216e7716f8484c4a8c5b91c83d1`.
- Commit test: `2f094f5917c9c239a716bde0bbb2fa50686faf42`.
- La CI deve rieseguire il workflow sul push; il risultato non è stato recuperato e resta non verificato.


## ASSOCIAZIONE DATI OPERATIVI AI WORKSPACE — BASE ADDITIVA (11 NOVEMBRE 2026)

### Analisi delle relazioni nel repository
- Prospect: `nextway_leads`, con proprietario `owner_profile_id`.
- Attività CRM: `nextway_lead_activities`, collegate al Lead tramite `lead_id`; il workspace viene ereditato dal Lead, senza duplicare un campo che potrebbe diventare incoerente.
- Richieste di conversione: `nextway_lead_conversion_requests`, collegate al Lead tramite `lead_id`; anche qui il workspace viene ereditato dal Lead.
- Knowledge Base: `nextway_knowledge_documents` e `nextway_knowledge_chunks`; il workspace viene assegnato al documento, mentre i chunk lo ereditano tramite `document_id`.
- AI Setter: le tabelle `nextway_setter_conversations` e `nextway_setter_messages` sono richiamate dal codice e dalle diagnostiche. La definizione completa delle tabelle conversazioni/messaggi non è versionata nelle migrazioni consultate. La nuova migrazione tratta `nextway_setter_conversations` come tabella opzionale e associa i messaggi indirettamente tramite la conversazione. Le richieste idempotenti di generazione ereditano a loro volta il workspace tramite `conversation_id`.
- `clients`, `partner_details` e `profiles` restano entità anagrafiche condivise: non vengono forzate in un singolo workspace, perché una persona può avere relazioni/opportunità in più settori.

### Componenti aggiunti
- Migrazione candidata `supabase/migrations/20261111210000_nextway_workspace_data_association.sql`.
- Test statico `scripts/test-nextway-workspace-data-association.mjs`.
- Workflow CI aggiornato per eseguire il nuovo test su push e pull request.

### Comportamento della migrazione
- Aggiunge `workspace_id uuid` nullable a `nextway_leads` e `nextway_knowledge_documents`; aggiunge la stessa colonna a `nextway_setter_conversations` solo se la tabella esiste.
- Aggiunge foreign key verso `nextway_workspaces(id)` con `ON DELETE RESTRICT` e indici parziali per i record assegnati.
- Non assegna automaticamente i dati esistenti a un workspace.
- Non aggiunge `workspace_id` alle attività, richieste di conversione, messaggi e richieste idempotenti: questi record ereditano il workspace tramite le relazioni già presenti.
- Non modifica policy RLS, grants, RPC, trigger, dati, account o configurazioni.

### Limite di sicurezza fondamentale
Questa è **solo una base di associazione dati**, non l'isolamento effettivo tra workspace. Le policy attuali, in particolare la lettura dei documenti approvati, non sono state ristrette per workspace. Non assegnare documenti o Lead a workspace operativi finché non saranno definite e implementate membership, autorizzazioni workspace-scoped e ricerca KB filtrata per workspace. La migrazione resta candidata e NON è stata applicata a Supabase.

### Commit
- Migrazione: `ae53c9f5170d8c7ae07161f3b6039bf2d9d18d67`.
- Test statico: `a0d50f177a706648506896a34ec75617d616e21d`, con correzione delle asserzioni successiva.
- Workflow CI aggiornato: commit registrato nel repository dopo l'aggiunta del test ai filtri push/pull request.
- Esito CI e `deno check`: non verificati in questa sessione.

### Prossimo blocco
Progettare la tabella di membership workspace e il modello dei permessi (utente ↔ workspace ↔ ruolo), quindi introdurre policy RLS e RPC di ricerca con filtro obbligatorio workspace. Solo dopo potrà essere attivato l'isolamento reale e pianificato il backfill controllato. Nessuna applicazione live, nessun deploy Edge Function e nessun intervento Netlify fino al 4 dicembre 2026.


### Esito validazione successivo — 11 novembre 2026
- GitHub Actions run `43039758551`: **SUCCESS** sul commit `b561e807b0385da3e910ebfd7dc775a2a0454989`.
- Superati tutti i test statici inclusi nel workflow, compreso `test-nextway-workspace-data-association.mjs`.
- Superati tutti i cinque `deno check`: AI Setter, Knowledge Ingest, Knowledge Upload, conversion provisioning e workspace admin.
- Durante il primo run, la CI aveva evidenziato un'asserzione obsoleta nel test Knowledge Base: il test richiedeva che `valid_from` non fosse nullo, mentre il vincolo SQL ammette correttamente `valid_from IS NULL`. Allineato il test alla regola effettiva; il run successivo è passato.
- Commit test workspace corretto: `3a4c00101da848a00243b9862f6a812ccb70413a`.
- Commit workflow con path push e pull request: `90330a885e09d82469a0cd85ceee911f167e36f4`.
- Commit allineamento test Knowledge Base: `b561e807b0385da3e910ebfd7dc775a2a0454989`.
- La CI valida sorgenti e contratti statici: non prova l'applicazione delle migrazioni a Supabase né l'isolamento runtime workspace.


## MEMBERSHIP E AUTORIZZAZIONI WORKSPACE — FONDAZIONE V1 (11 NOVEMBRE 2026)

### Componenti aggiunti
- Migrazione candidata `supabase/migrations/20261111220000_nextway_workspace_memberships.sql`.
- Tabella `nextway_workspace_memberships`: associa utente Auth e workspace con ruolo e stato.
- Ruoli workspace previsti: `workspace_owner`, `workspace_admin`, `workspace_manager`, `workspace_member`, `workspace_viewer`.
- Stati: `invited`, `active`, `suspended`; l'attivazione richiede timestamp.
- Unicità per coppia workspace/utente e indice per impedire più owner invitati/attivi sullo stesso workspace.
- RLS: gestione completa riservata a `platform_admin`; ogni utente autenticato può leggere soltanto le proprie righe membership.
- Helper SQL `nextway_has_workspace_access(uuid,text[])` e `nextway_can_manage_workspace(uuid)`, SECURITY DEFINER con search_path fisso, controllo dell'utente autenticato e membership attiva; `platform_admin` conserva accesso centrale.
- Test statico `scripts/test-nextway-workspace-memberships.mjs`; workflow CI aggiornato per push e pull request.

### Limiti e sicurezza
- Nessuna membership viene creata automaticamente.
- Nessun workspace viene seedato e nessun utente/partner viene creato.
- La migrazione non modifica ancora le policy operative di Lead, Knowledge Base, conversazioni o attività. Non dichiarare isolamento workspace operativo.
- L'assegnazione delle membership è attualmente amministrativa; le azioni API dedicate per invitare/attivare/sospendere utenti saranno aggiunte dopo la definizione del flusso di invito Auth.
- Migrazione candidata, NON applicata a Supabase. Nessun deploy Edge Function e nessun intervento Netlify.

### Commit
- Migrazione membership: `56abf0e38f68c55bf706113c42852ec8b4138a88`.
- Test membership: `1188f3492a440a3d3ea585240b40a536502e668e`.
- Workflow CI: commit generato dall'integrazione del test; esito da verificare.


### Esito CI membership — 11 novembre 2026
- GitHub Actions run `43039976490`: **SUCCESS** sul commit workflow `f75299d7a1b94ed02158a7cb82787197f29260fd`.
- Superati tutti i test statici, incluso `test-nextway-workspace-memberships.mjs`.
- Superati tutti i cinque `deno check` del workflow.
- Il risultato dimostra la coerenza statica del codice e delle migrazioni candidate; non dimostra l'applicazione live né il comportamento RLS runtime.


## RLS WORKSPACE-SCOPED E RICERCA KNOWLEDGE BASE — CANDIDATO V1 (11 NOVEMBRE 2026)

### Correzione preliminare membership helper
- Corretta la funzione `nextway_has_workspace_access(uuid,text[])`: ora `platform_admin` mantiene accesso anche quando `workspace_id` è NULL; gli altri utenti richiedono workspace non nullo e membership attiva con ruolo ammesso.
- Aggiornato il test statico per impedire regressioni su questo caso.
- Commit helper: `5184834715058707c451cb3061a74c0469467e4c`.
- Commit test helper: `87371a2ce2d614729758b3a0c2337bc13d8c00d3`.

### Migrazione RLS candidata
- File: `supabase/migrations/20261111230000_nextway_workspace_scoped_rls.sql`.
- Commit: `5e0cd825a2e34b7e27cb516b56d0fd7f9e455cab`.
- Test: `scripts/test-nextway-workspace-scoped-rls.mjs`, commit `039b81bd40943aadd0c3448179fcc85db0d505ae`.
- Workflow CI: commit `239f0d4d99ed3ad4fde2bba2758b4d333804ff97`.

### Regole introdotte
- Lead assegnati: lettura per membri attivi del workspace; le policy owner/admin già esistenti continuano a governare scritture e record non assegnati.
- Un Lead assegnato non può essere trasferito o scollegato da un utente non `platform_admin`; l'assegnazione iniziale a un workspace richiede membership attiva (viewer escluso).
- Attività e richieste di conversione ereditano l'accesso dal Lead collegato.
- Audit log: nuova colonna `workspace_id`; nuovi eventi registrano il workspace conservando la minimizzazione dei dati (nessuno snapshot di `notes` e `public_evidence`). Gli eventi storici non vengono backfillati; restano soggetti alla policy storica owner/admin.
- Knowledge Base: documenti e chunk approvati sono leggibili dai membri del workspace assegnato; fonti senza workspace restano accessibili solo a `platform_admin`.
- La vecchia RPC `nextway_search_knowledge(text,text,text,integer)` viene disabilitata per tutti i ruoli client/server; la nuova firma richiede `p_workspace_id` esplicito e membership attiva, filtrando `d.workspace_id = p_workspace_id`.

### Limiti e dipendenze non ancora chiuse
- La migrazione è candidata e NON è applicata a Supabase.
- Le conversazioni/messaggi AI Setter non sono inclusi: le definizioni complete delle tabelle, foreign key e policy non sono versionate nel repository consultato. Non applicare policy speculative; prima serve una diagnostica read-only dello schema effettivo.
- La RPC attuale di creazione Lead/conversazione non è stata aggiornata per ricevere `workspace_id`. La modalità NULL resta una compatibilità transitoria; prima di onboarding di membri workspace bisogna aggiornare il flusso di creazione affinché richieda workspace esplicito.
- L'ingestione Knowledge Base attuale non riceve ancora `workspace_id`; finché l'Edge Function non sarà aggiornata, i nuovi documenti resteranno non assegnati e quindi non leggibili dai membri.
- Lo storage originale dei documenti resta admin-only; non sono state ampliate le policy del bucket.
- Il test statico non prova il comportamento runtime RLS. Serve in futuro una prova transazionale controllata con utenti/workspace reali, senza creare dati di prova adesso.
- Nessun dato esistente è stato backfillato o modificato; nessun account, partner, cliente o workspace è stato creato.
- Nessuna migrazione applicata, nessun deploy Edge Function e nessun intervento Netlify fino al 4 dicembre 2026.

### Prossime attività
1. Ottenere la definizione reale delle tabelle conversazioni/messaggi e delle RPC di creazione Lead.
2. Rendere workspace obbligatorio nei flussi di creazione Lead e ingestione documentale, con validazione membership e approvazione admin.
3. Progettare RLS conversazioni/messaggi e storage path workspace-scoped.
4. Solo dopo il completamento e revisione complessiva, pianificare l'applicazione coordinata delle migrazioni e test runtime.


### Esito CI RLS workspace — 11 novembre 2026
- GitHub Actions run `43040791502`: **SUCCESS** sul commit workflow `239f0d4d99ed3ad4fde2bba2758b4d333804ff97`.
- Superati il nuovo test statico workspace-scoped RLS, i test multi-workspace, workspace admin, associazione dati e membership.
- Superati tutti i cinque `deno check` delle Edge Functions incluse nel workflow.
- La CI verifica i contratti statici; non esegue la migrazione SQL su Supabase e non costituisce test RLS runtime.
- Commit aggiornamento MASTER precedente: `3c873682a7d6eea7c4ac1ec39278035802447476`.


### Rafforzamento preflight migrazione RLS — 11 novembre 2026
- La migrazione ora interrompe l'esecuzione se manca una tabella richiesta, se RLS non è attiva su una tabella target, se mancano le colonne workspace necessarie o se la RPC helper non esiste con la firma esatta.
- Evitato un controllo fragile basato sulla rappresentazione testuale degli argomenti PostgreSQL; il preflight usa `to_regprocedure('public.nextway_has_workspace_access(uuid,text[])')`.
- Nessun backfill o aggiornamento di righe applicative.
- Commit preflight migrazione: `d0afd2291892185d421f866cc02c6a237401ac3e`.
- Commit test preflight: `d1d57cfbf9bc4c626ec335c3c20231da0c485373`.


### Esito CI dopo rafforzamento preflight — 11 novembre 2026
- Run `43041014639`: **SUCCESS** sul commit test `d1d57cfbf9bc4c626ec335c3c20231da0c485373`.
- Run `43041004903`: **SUCCESS** sul commit migrazione `d0afd2291892185d421f866cc02c6a237401ac3e`.
- La CI ha eseguito anche il test workspace-scoped RLS e i cinque `deno check`; tutti superati.
- Il preflight verifica l'esistenza delle tabelle target, RLS attiva, colonne `workspace_id` necessarie e firma esatta dell'helper. L'esito di tali controlli sul database sarà noto solo quando la migrazione verrà applicata, che resta vietato in questa fase.


## KNOWLEDGE BASE WORKSPACE-BOUND — INGESTIONE E UPLOAD (11 NOVEMBRE 2026)

### Controllo membership
- `nextway_has_workspace_access` ora richiede che il workspace sia `active` per le membership ordinarie; `platform_admin` conserva accesso centrale anche a workspace draft/archived e record senza workspace.
- Commit helper: `f2a1bef85ff6b13ffa6c06e4c2a9998fe9fc7c65`.
- Test: `bc1d5c01fa0c2bd108f3c71a2f33ba13db81ac92`.

### Ingestione e caricamento documenti
- `nextway-knowledge-ingest` ora richiede `workspace_id` UUID, verifica che il workspace esista e non sia archiviato, inserisce il documento con workspace assegnato e limita la deduplica al workspace.
- Anche la lettura di recupero dopo conflitto univoco è filtrata per workspace.
- `nextway-knowledge-upload` ora richiede `workspace_id`, lo inoltra all'ingestione e archivia il file in `source-files/<workspace_id>/<module_key>/...`.
- I file continuano a essere caricati nel bucket privato con permessi admin-only; nessuna esposizione ai membri è stata aggiunta.
- Commit ingestione: `89b3f90e1ba71cd09a9753b38a2634e6895799c5`, ulteriore correzione race lookup `210a3846c521fa1c1c1ce17d41465b3c82c624bc`.
- Commit upload: `a5a417cadc251fcfbb4e74bdf03d2b217958b240`.
- Test ingest: `e8fa002ff650aba58959f48cdab771d7ab4e63ef`.
- Test upload: `5efd26548c954d65b436ac2dea35aae84888c820`.

### Deduplicazione Knowledge Base
- L'indice univoco è ora workspace-local: `(workspace_id, module_key, content_sha256)`, solo per documenti assegnati a un workspace.
- Il vecchio indice globale `(module_key, content_sha256)` viene rimosso dalla migrazione RLS candidata. Documenti legacy con workspace NULL non vengono backfillati.
- Commit migrazione aggiornamento indice: `2592ac5c9c2c1abadfb86c854cd7a245e24cc606`.
- Test aggiornato: `c3ebc131675aaeb15f9384fc3e1474d34e418a61`.

### Esito CI
- Run `43041366166`: **SUCCESS** — test ingest/upload, RLS workspace, membership e cinque `deno check` superati.
- Run `43041360377`: **SUCCESS** — stesso workflow sul commit del test ingestione; tutti i controlli superati.
- Nessuna migrazione applicata e nessuna Edge Function deployata. Le modifiche sono solo nel repository.
- L'ingestione ora richiede workspace esplicito; prima di un futuro deploy, l'interfaccia amministrativa dovrà fornire l'ID del workspace e la RPC di creazione Lead dovrà essere aggiornata per lo stesso requisito.


### Diagnostica necessaria per completare AI Setter workspace-scoped
- Aggiunto `supabase/diagnostics/nextway_workspace_scope_prerequisites_readonly.sql`, sola lettura.
- Restituisce colonne, FK/vincoli, stato RLS e policies, grants, trigger e definizioni effettive delle RPC di creazione Lead/generazione AI Setter.
- Non legge record applicativi e non modifica schema, dati, policy o permessi.
- Serve per completare senza supposizioni l'isolamento di conversazioni/messaggi e aggiornare in sicurezza le RPC SECURITY DEFINER.
- Commit diagnostica: `4c8aad21e6374af303eee76eacd29429c55075d3`.


### Esito CI ingestione workspace-bound — 11 novembre 2026
- Run `43041366166`: **SUCCESS** sul commit test upload `5efd26548c954d65b436ac2dea35aae84888c820`.
- Run `43041360377`: **SUCCESS** sul commit test ingest `e8fa002ff650aba58959f48cdab771d7ab4e63ef`.
- Entrambi i run hanno superato i test statici KB/RLS/membership e i cinque `deno check`, inclusi Knowledge Ingest e Knowledge Upload.
- Diagnostica Setter prerequisiti: commit `4c8aad21e6374af303eee76eacd29429c55075d3`.



## DIAGNOSTICA DEFINITIVA AI SETTER — PREREQUISITI WORKSPACE (11 NOVEMBRE 2026)

### Esito della diagnostica Supabase
Eseguita la diagnostica read-only aggregata `supabase/diagnostics/nextway_workspace_scope_single_result_readonly.sql`. Il risultato completo è stato ricevuto e analizzato.

- RLS attiva su `nextway_leads`, `nextway_setter_conversations`, `nextway_setter_messages` e `nextway_lead_creation_requests`; RLS non è FORCED.
- `nextway_setter_generation_requests` **NON ESISTE** nel database rilevato.
- Le tabelle conversazioni e messaggi hanno policy `nextway_setter_access` basate su `owner_profile_id = auth.uid()` oppure `nextway_is_platform_admin()`; non esiste ancora isolamento per workspace.
- `nextway_setter_messages` ha FK composta `(conversation_id, owner_profile_id)` verso `nextway_setter_conversations(id, owner_profile_id)`, da preservare.
- `nextway_setter_conversations` non presenta `workspace_id` nel database rilevato. La colonna è prevista soltanto nella migrazione candidata di associazione dati `20261111210000_nextway_workspace_data_association.sql`, non ancora applicata.
- Anche `nextway_leads` non presenta `workspace_id` nel database rilevato; la stessa migrazione candidata lo aggiunge.
- La RPC `nextway_create_lead_with_conversation(text,text,text,text,text,text,text)` esiste ed è SECURITY INVOKER; non riceve workspace_id.
- La RPC `nextway_create_lead_with_conversation_idempotent(uuid,text,text,text,text,text,text,text,text)` esiste ed è SECURITY INVOKER; richiama la RPC precedente e non riceve workspace_id.
- La funzione trigger `nextway_validate_setter_owner()` è SECURITY DEFINER, verifica la corrispondenza tra proprietario della conversazione e proprietario del Lead, ma non verifica il workspace.
- Le funzioni `nextway_begin_setter_generation`, `nextway_complete_setter_generation`, `nextway_store_setter_generation_output` e `nextway_get_staged_setter_output` **non compaiono nel catalogo public** restituito dalla diagnostica.
- Le quattro RPC sono però invocate da `supabase/functions/nextway-ai-setter/index.ts`. Il relativo endpoint, se eseguito contro questo schema, non può completare il flusso di generazione finché le RPC non vengono create o non viene chiarita la loro collocazione effettiva.
- Le funzioni di generazione non sono versionate nelle migrazioni SQL consultate e la tabella di idempotenza prevista non esiste.

### Conseguenze e decisioni
1. Non scrivere ancora la migrazione RLS Setter come se esistessero tabella e RPC di generazione.
2. Prima realizzare una migrazione candidata che definisca in modo esplicito tabella idempotenza/generazione e le quattro RPC, rispettando il contratto effettivamente usato dall'Edge Function. La progettazione dovrà coprire claim atomico, recupero output staged, completamento idempotente, ownership, stato conversazione e autorizzazione workspace.
3. Aggiornare le due RPC di creazione Lead per accettare e validare un workspace esplicito; revocare l'uso della vecchia firma compatibile senza workspace quando sarà attivato il flusso workspace.
4. Adeguare `nextway_validate_setter_owner()` per verificare anche la coerenza del workspace Lead/conversazione.
5. Solo dopo la base dati e le RPC, aggiungere RLS workspace-scoped a conversazioni e messaggi. I messaggi ereditano il workspace dalla conversazione; non duplicare workspace_id sui messaggi.
6. La migrazione di associazione dati, membership, RLS workspace e le Edge Functions restano candidate/non applicate/non deployate. Nessun dato applicativo è stato creato o modificato.

### Stato operativo
- Diagnostica completata: **ESITO RICEVUTO E ANALIZZATO**.
- Migrazioni Supabase: **NESSUNA APPLICATA** in conseguenza di questa diagnostica.
- Edge Functions: **NESSUN DEPLOY** in conseguenza di questa diagnostica.
- Netlify: nessun intervento; resta valido il blocco fino al 4 dicembre 2026.
- Non ripetere la diagnostica aggregata: ha già fornito il risultato completo necessario per definire le discrepanze.


## AI SETTER — PERSISTENZA GENERAZIONI E ISOLAMENTO WORKSPACE (11 NOVEMBRE 2026)

### Migrazione candidata aggiunta
- File: `supabase/migrations/20261111240000_nextway_setter_generation_workspace.sql`.
- Test statico: `scripts/test-nextway-setter-generation-workspace.mjs`.
- Workflow aggiornato: `.github/workflows/nextway-static-validation.yml`, con esecuzione del nuovo test.
- Commit migrazione e successive correzioni: `51c6aaa43e0ad98473c01f9eb2d062bc6d5699b8`, `f1e94a73425c218178e9aef801c8f9a696c70886`, `e21d1ef11087ed1f797c066bd2d8617a8238453d`, `c4a4b7b3f091f2887b4bcbfb19452c2f3dc68491`, `e47ac4ad43e6e1efa35193b30c08268987108af0`.
- Commit test e correzioni: `80cde8fdfb84c783ada5add06c3badbf7249e1b6`, `6a02b11931c017e90daccf8a4dc14c734fddafb4`, `7f2545075bbf4e7640f758167454937fd3e62500`, `7440bb806c6e863b3a9943578843f2df0fb12efd`.
- Commit workflow: `aeaf9dc856b38d9c3d3bdcdeb55df56a3197d041`.

### Contenuto tecnico
- Crea `nextway_setter_generation_requests` con chiave idempotente univoca per attore, conversazione, stato generating/completed, output JSON temporaneo e risposta cached.
- Tabella protetta da RLS senza accesso diretto a `authenticated`; accesso solo tramite RPC SECURITY DEFINER e service_role.
- Versiona le quattro RPC mancanti invocate dall'Edge Function AI Setter:
  - `nextway_begin_setter_generation(uuid,uuid)`
  - `nextway_store_setter_generation_output(uuid,jsonb)`
  - `nextway_get_staged_setter_output(uuid)`
  - `nextway_complete_setter_generation(uuid,text,text,text,text,text)`
- Claim idempotente con lock transazionale e recupero dopo due minuti; output OpenAI viene salvato prima della creazione della bozza, così i retry possono evitare una seconda chiamata a pagamento.
- La finalizzazione inserisce un messaggio outgoing `ai_generated=true`, aggiorna `last_message_at` e memorizza la risposta cached nella stessa transazione. Il messaggio resta una bozza: non viene inviato.
- Autorizzazione: conversazioni workspace-bound accessibili a owner/admin/manager/member; viewer in sola lettura. I record legacy con workspace NULL restano accessibili soltanto al proprietario e a platform_admin.
- I messaggi ereditano il workspace dalla conversazione: nessuna colonna workspace_id duplicata.
- Aggiunte policy RLS permissive/restrictive per lettura e gestione condivisa di conversazioni e messaggi; delete riservato ai ruoli workspace non viewer.
- Il trigger `nextway_validate_setter_owner()` verifica sia la corrispondenza del proprietario sia quella del workspace Lead/conversazione, e si attiva anche su variazione di workspace_id.
- Le RPC usano un ordine coerente di lock: conversazione e poi richiesta; la finalizzazione e la persistenza staged seguono lo stesso ordine per ridurre deadlock.

### Dipendenze e limiti
- Preflight richiede prima la migrazione di associazione workspace (colonne `workspace_id` su Leads e conversazioni) e la fondazione membership/helper.
- La migrazione è candidata: NON applicata a Supabase.
- Nessuna Edge Function deployata e nessuna modifica a Netlify.
- La migrazione non aggiorna ancora le RPC di creazione Lead/conversazione per ricevere un workspace esplicito. Questa è la fase successiva: le due RPC dovranno accettare e validare il workspace, e la funzione idempotente dovrà inoltrarlo senza consentire record workspace-bound creati con workspace NULL.
- Non è ancora eseguito un test SQL runtime su Supabase. La CI è un controllo statico del contratto; non certifica che PostgreSQL abbia compilato la migrazione o che le policy funzionino runtime.

### CI
- Il workflow aggiornato ha avviato il run #194 sul commit `7440bb806c6e863b3a9943578843f2df0fb12efd`; esito da verificare prima di dichiarare il test superato.
- I run #191, #192 e #193 sono falliti esclusivamente sul nuovo test statico per una stringa di preflight attesa non allineata; test corretto nel commit #194. Non considerarli validazione positiva.


## RPC CREAZIONE LEAD + CONVERSAZIONE CON WORKSPACE ESPLICITO (12 NOVEMBRE 2026)

### Migrazione candidata
- File: `supabase/migrations/20261112000000_nextway_lead_creation_workspace.sql`.
- Test statico: `scripts/test-nextway-lead-creation-workspace.mjs`.
- Workflow CI aggiornato per includere il test.
- Commit migrazione e hardening: `cb30c51764b58a53d9cdd961cc6b2f39ea4186d6`, `31dd165fab02174783db705a71f2bb240b65eec1`.
- Commit test e correzione: `c98a64a4fb0374d71b71433cf5322e45292425db`, `30d3191e72a3e973d5dfe644b8f40f2b83e6ddd2`.
- Commit workflow: `817b9a415d2f8d85bbebafe7983ce8324578183e`.

### Regole implementate nella migrazione candidata
- Aggiunge `workspace_id` nullable a `nextway_lead_creation_requests`, con FK verso `nextway_workspaces`; nessun backfill.
- Nuova RPC `nextway_create_lead_with_conversation_v2`: crea Lead e conversazione con lo stesso workspace nella stessa transazione.
- Nuova RPC idempotente `nextway_create_lead_with_conversation_idempotent_v2`: registra workspace_id insieme alla chiave e rifiuta il replay se la stessa chiave viene riutilizzata per un workspace differente.
- Un workspace assegnato deve esistere ed essere `active`; i chiamanti non-admin devono avere membership attiva con ruolo owner/admin/manager/member.
- Workspace NULL consentito soltanto a `platform_admin`.
- La vecchia RPC a sette argomenti resta per compatibilità del pannello admin, ma è stata resa esplicitamente platform_admin-only; la vecchia idempotente continua a funzionare solo attraverso tale percorso admin.
- I dati Lead/conversazione ereditano lo stesso workspace e sono soggetti al trigger di coerenza proprietario/workspace.
- URL pubblico e campi obbligatori validati lato database; categorie e canali controllati.
- Le nuove RPC sono SECURITY DEFINER con search_path fisso e EXECUTE concesso a authenticated; nessun accesso anonimo.

### Integrazione frontend aggiunta nel repository
- `nextway-setter.js` ora presenta il selettore Workspace operativo e carica soltanto workspace con stato active visibili tramite RLS.
- Se viene selezionato un workspace, il Setter invoca `nextway_create_lead_with_conversation_idempotent_v2` e inoltra `p_workspace_id`.
- `workspace_id` è incluso nel payload persistito in sessionStorage e quindi nel calcolo SHA-256 della richiesta idempotente; i retry riprendono lo stesso workspace.
- Se non viene selezionato un workspace, il Setter usa la vecchia RPC admin-only: il database rifiuta automaticamente questa modalità per gli utenti non platform_admin.
- Aggiunta policy `nextway_workspaces_member_read`: ogni membro attivo può leggere soltanto workspace attivi a cui appartiene; la lista è filtrata ulteriormente dalle membership e dalla RLS.
- Aggiunto test UI statico `scripts/test-nextway-setter-workspace-ui.mjs` e controllo sintassi `node --check nextway-setter.js` nel workflow.
- La UI segnala che la creazione senza workspace è riservata a platform_admin. I ruoli viewer possono vedere i workspace ma non creare Lead né generare bozze: il database applica il divieto.

### Stato
- Migrazioni candidate NON applicate a Supabase.
- Edge Functions non deployate; Netlify non modificato. La nuova UI è soltanto su GitHub e non è visibile sul sito live.
- Nessun Lead, conversazione, membership o workspace di prova creato.
- CI run #197 sul commit workflow `817b9a415d2f8d85bbebafe7983ce8324578183e`: **SUCCESS**. Test workspace-aware Lead creation, test AI Setter generation workspace e cinque `deno check` superati.
- CI run #201 sul commit workflow `c82c012a412182517e1dc69a6c57393a13292cdb`: **SUCCESS**. Test UI workspace selector, test RPC workspace-aware, test AI Setter generation workspace, `node --check nextway-setter.js` e cinque `deno check` superati.


### Hardening successivo — grant, idempotenza legacy e test SQL (11 novembre 2026)
- Le quattro RPC AI Setter sono ora eseguibili soltanto da `authenticated`; revocato EXECUTE a `service_role` perché il flusso usa JWT utente e `auth.uid()`.
- La funzione base `nextway_create_lead_with_conversation_v2` è interna: EXECUTE revocato anche ad authenticated/service_role. È invocabile dalla sola RPC idempotente V2 tramite ownership SECURITY DEFINER.
- La vecchia RPC idempotente è stata aggiornata: confronta anche `workspace_id` e rifiuta il replay di una richiesta già associata a workspace quando viene richiamata dal percorso legacy non assegnato.
- I test statici controllano anche i grant, il binding workspace delle chiavi idempotenti e il bilanciamento dei delimitatori SQL `$$`.
- Commit hardening AI Setter: `e915ebb909601e5948ada6cb8e72d05118de5da3`, `11e5b60a546b88f7f2ac44b6c6939323f7cc01ab`.
- Commit hardening Lead: `1a53dd4469d754c9a41c3e72f280180d50b7670c`, `d7ea84d82d7d97fb93ab89641d324a295a19a4a2`.
- Commit test grant/idempotenza: `a9181fc42eb507d49a0e4182ec28f6ccc665597b`, `cb53bf33bbbe299c7b140566af621ba2b18d21db`, `76e0ea12de959525c4830d9f97eda59dfff2ef51`, `f885faa66e20cd5295699a040063fdbaffabc878`, `c18fbb9d2ea96e54048eb836368434367947a3af`, `45c1b7d60b6b832d01205dc9dc77d31879bdd9af`, `81cc922fa536ab500e7b125463bd725e4b7d1017`.
- UI workspace selector: commit `2b65843cef2045f7c71f737a12ebd0ed8ca0b192`; chiarimento ruoli `6b9eb982d3fdebdf428387f2ccedfa8c84ce5d26`; test UI `bc3e9d1bda3a4e09e7ceefea85cb5a6cfd7e3e28`; workflow `c82c012a412182517e1dc69a6c57393a13292cdb`.
- Correzione delimitatori SQL e policy workspace read: `ee6271ec04742465909e512ab217ed5f50d59fe9`, `9fec355aa5105215ca8f08f6ff27419e6b309999`.
- CI run #213 sul commit `81cc922fa536ab500e7b125463bd725e4b7d1017`: **SUCCESS**. Test generazione Setter, test creazione Lead, test UI, `node --check nextway-setter.js` e tutti i cinque `deno check` superati.
- I run #207–#212 sono falliti su asserzioni statiche del test dei grant; le asserzioni sono state corrette e il run #213 è il primo esito positivo dopo tali correzioni.

### Stato di verifica
- La CI conferma test statici e sintassi JavaScript/TypeScript; non esegue PostgreSQL contro un database e non certifica il runtime delle migrazioni o delle policy RLS.
- Tutte le migrazioni workspace restano candidate/non applicate. Nessuna Edge Function deployata e nessuna modifica Netlify.


### Ulteriore hardening messaggi AI Setter — 11 novembre 2026
- La tabella `nextway_setter_messages` è ora in lettura diretta per authenticated; INSERT/UPDATE/DELETE e altri privilegi diretti sono revocati.
- La creazione delle bozze passa esclusivamente dalla RPC SECURITY DEFINER `nextway_complete_setter_generation`, che verifica actor, membership, stato conversazione e output staged prima di inserire il messaggio.
- Rimossa la policy permissiva di gestione diretta workspace dei messaggi; le policy workspace SELECT e restrictive scope restano attive.
- Motivazione: impedire a un membro di falsificare direttamente `ai_generated`, `approved_by` o `sent_at` tramite PostgREST.
- Commit migrazione: `d03f448880edb06301b7bdbef0d874c58414081f`.
- Commit test: `1b6b0f0b53dfe94b300d3aa53dd05ce14956cee7`.
- CI run #214: **SUCCESS** sul commit migrazione. Test SQL Setter workspace, grant RPC, test Lead creation, test UI, sintassi JS e cinque `deno check` superati.

## REVISIONE COORDINATA MIGRAZIONI WORKSPACE — 11 NOVEMBRE 2026

### Esito della revisione dei prerequisiti
- Riesaminati direttamente su GitHub i file SQL della sequenza Knowledge Base, workspace, associazione dati, membership, RLS, AI Setter e creazione Lead.
- Correzione documentale: la migrazione di associazione dati **esiste già** in `supabase/migrations/20261111210000_nextway_workspace_data_association.sql`; non va ricreata. Il controllo iniziale aveva semplicemente escluso quel file dalla prima estrazione.
- La migrazione associa in modo nullable `workspace_id` a `nextway_leads`, `nextway_knowledge_documents` e, se presente, `nextway_setter_conversations`; usa FK `ON DELETE RESTRICT`, indici e commenti. Non effettua backfill, non modifica RLS e non crea record.
- Attività e richieste di conversione ereditano il workspace dal Lead; messaggi e richieste di generazione Setter lo ereditano dalla conversazione. Non si duplica `workspace_id` su tali tabelle figlie.
- La sequenza versionata è: Knowledge Base (`1700`), Storage (`1800`), workspace foundation (`1900`), activation RPC (`2000`), associazione dati (`2100`), membership (`2200`), RLS workspace (`2300`), Setter generation (`2400`), Lead creation (`120000`).
- I preflight delle migrazioni RLS, Setter e Lead verificano le colonne/helper necessari e interrompono la transazione se mancano.
- Il test statico `scripts/test-nextway-workspace-data-association.mjs` è stato esteso per controllare anche l'ordine e i prerequisiti tra le migrazioni; il workflow già esegue questo test.
- La verifica è statica sul repository. Non equivale a un'applicazione PostgreSQL né a un controllo dello schema live.

### Stato e decisione operativa
- Tutte le migrazioni di questa sequenza restano **CANDIDATE / NON APPLICATE**.
- Le Edge Functions workspace/Knowledge Base restano **NON DEPLOYATE**.
- Netlify resta **NON MODIFICATO**; rispettare il blocco fino al 4 dicembre 2026.
- Nessun workspace, membership, Lead, conversazione, documento o dato di prova è stato creato.
- Prima dell'applicazione serve un unico preflight read-only aggregato sullo schema live, con particolare attenzione alle tabelle operative richieste dalla migrazione RLS e alla presenza di RLS attiva. Dopo il preflight si potrà preparare un piano di applicazione ordinato; non applicare automaticamente.
- Test statico aggiornato: commit `5138c776d85363e4643807d0e155e6dbb4d96d64`; controlla anche l'ordine delle migrazioni e i prerequisiti cross-file. La nuova esecuzione CI successiva a questo commit non è ancora stata verificata.
- Preparata la diagnostica aggregata read-only `supabase/diagnostics/nextway_workspace_migration_preflight_readonly.sql`: restituisce una sola riga JSON con tabelle, colonne, RLS, funzioni, trigger, policy e prerequisiti Storage; non modifica schema o dati e non legge record applicativi, salvo la presenza del ruolo platform_admin.
- Verifica incrociata diretta dei sette file SQL: **13 controlli di dipendenza/prerequisito superati**. È una verifica testuale sul repository, non un test PostgreSQL.
- Diagnostica read-only aggiunta con commit `391b97ddb28c10a7bc47d8a6c73fe8fa8c806af3`; alias SQL resi non ambigui nel commit `4c545160ea8c1931d84eafffcde0d4cf3c439bf8`.
- Correzione diagnostica preflight: la prima esecuzione ha rilevato un riferimento non correlato ai CTE `checks` / `column_checks` / `function_checks` / `trigger_checks` nella SELECT finale (errore PostgreSQL 42P01). Sostituito con subquery scalari esplicite nel commit `e65948e9137da1447c669398293fc2e45ed9257f`. La query resta read-only; l'esecuzione precedente è fallita prima di produrre risultati e non ha modificato dati o schema.


## Revisione pre-applicazione Knowledge Base — 11 novembre 2026
- A seguito dell'avviso destructive operations di Supabase, la migrazione candidata `20261111170000_nextway_knowledge_base.sql` è stata riesaminata integralmente su GitHub.
- La migrazione non contiene `DROP TABLE`, `TRUNCATE`, `DELETE` o `UPDATE` di record applicativi.
- Contiene però `DROP POLICY IF EXISTS` per quattro nomi di policy specifici, `CREATE OR REPLACE FUNCTION public.nextway_search_knowledge(text,text,text,integer)`, modifiche a RLS e privilegi tramite `REVOKE`/`GRANT`. Questi elementi richiedono verifica sullo schema live prima dell'esecuzione.
- Preparata diagnostica read-only aggregata: `supabase/diagnostics/nextway_knowledge_base_migration_review_readonly.sql`.
- La diagnostica restituisce una singola cella JSONB: presenza/RLS delle due tabelle KB, colonne, policy e relative espressioni, definizioni/ACL della funzione di ricerca, indici e stima PostgreSQL delle righe (reltuples; stima, non conteggio esatto). Non legge contenuti documentali o chunk e non modifica schema, dati o privilegi.
- La query è stata corretta per non fare riferimenti statici alle tabelle applicative potenzialmente assenti; usa metadata di catalogo e resta eseguibile anche se le tabelle KB non esistono ancora.
- Commit diagnostica iniziale: `3c7203ab67d2321691ebf12f523c87dd2f7141f5`; hardening assenza tabelle: `5a5787778a4944b086f7463a2f2c8752e7e07754`.
- Stato operativo: migrazione KB NON APPLICATA; attendere il risultato della diagnostica prima di autorizzare l'esecuzione. Nessun dato o schema Supabase modificato.


## Revisione di sicurezza coordinata delle migrazioni workspace — aggiornamento 11 novembre 2026

### Esito Knowledge Base iniziale
- Diagnostica live eseguita dall'utente per `20261111170000_nextway_knowledge_base.sql`: entrambe le tabelle `nextway_knowledge_documents` e `nextway_knowledge_chunks` assenti; nessuna policy, indice o funzione di ricerca preesistente; nessun conflitto di nomi rilevato.
- La migrazione iniziale non contiene `DROP TABLE`, `TRUNCATE`, `DELETE` o aggiornamenti di righe applicative. Contiene quattro `DROP POLICY IF EXISTS`, RLS enable, grant/revoke e creazione della funzione di ricerca. La verifica live ha confermato che gli oggetti omonimi da sostituire non esistono.
- Diagnostica dedicata: `supabase/diagnostics/nextway_knowledge_base_migration_review_readonly.sql`, commit `5a5787778a4944b086f7463a2f2c8752e7e07754`.

### Revisione delle altre migrazioni
- Sequenza esaminata: Knowledge Base, Storage, workspace foundation, activation RPC, data association, memberships, workspace-scoped RLS, Setter generation, Lead creation.
- Nessuna delle migrazioni esegue `DROP TABLE`, `TRUNCATE` o `DELETE` espliciti di record applicativi.
- Storage: la migrazione `20261111180000` usa `INSERT ... ON CONFLICT DO UPDATE` sul bucket `nextway-knowledge`, quindi se il bucket esiste ne forza la configurazione privata e aggiorna limite dimensione/MIME; non elimina file. È necessario conoscere configurazione attuale e numero di oggetti prima di applicarla. Diagnostica read-only dedicata creata: `supabase/diagnostics/nextway_workspace_storage_preflight_readonly.sql`, commit `60699870992d4d689ff84cf833d6b81db2dcf2a1`. Da eseguire e restituire prima di autorizzare la migrazione Storage.
- Workspace foundation: le FK dei prompt e dei criteri versionati sono state rese `ON DELETE RESTRICT` invece di CASCADE, per evitare cancellazione automatica della cronologia se un workspace fosse eliminato. Commit `3d375468072ad09d6aa36b442b10338730408214`.
- Activation RPC: ora richiede che il workspace sia effettivamente `active` prima di attivare prompt o criteri; impedisce l'attivazione su workspace draft/archived. Commit `fc8dd18340675ccfc5b2a1880ba5716d29c43f74`.
- Data association: aggiunge colonne workspace nullable e FK `ON DELETE RESTRICT`, senza backfill o aggiornamento di record.
- Membership: nessuna membership seedata; RLS e helper di accesso sono definiti nella migrazione candidata.
- Workspace-scoped RLS: sostituisce policy e trigger selezionati; rimuove il vecchio indice globale hash KB. Correzione: ora crea un indice univoco separato per i documenti senza workspace e uno per quelli assegnati a workspace, mantenendo l'unicità globale legacy e permettendo duplicati tra workspace differenti. Commit `4d0b88af13673977ee3dfc165a7e9dc836ec4030`.
- AI Setter generation: crea una tabella privata per idempotenza/output staged; revoca i privilegi DML diretti authenticated su messaggi e lascia SELECT, con inserimento messaggi via RPC protetta. Rimossa la policy permissiva ridondante `nextway_setter_messages_workspace_manage`, non necessaria e contraddittoria con il modello RPC-only. Commit `82d22a8d429eb67f33255931034d010a053a9c5`.
- Lead creation: individuata una corruzione SQL introdotta da un precedente aggiornamento: funzione legacy interrotta, delimitatore `$;` e duplicazione di codice dopo il COMMIT. Ripristinata la versione strutturalmente valida della migrazione `20261112000000_nextway_lead_creation_workspace.sql` dal commit valido `1a53dd4469d754c9a41c3e72f280180d50b7670c`; commit di ripristino `d372a789cf902fb2696f63dc215029f17558065c`.
- Per mantenere l'hardening idempotente legacy senza reintrodurre codice corrotto, aggiunta migrazione separata `20261112010000_nextway_lead_creation_legacy_idempotency_guard.sql`: solo platform_admin sul percorso legacy, blocco del replay di richieste con workspace_id non nullo, lock della riga esistente e grants espliciti. Commit `80645204fc6f27c2dbfa01f8e044cb998965e49e`.
- Test Lead creation aggiornato per controllare delimitatori SQL, unicità della definizione V2 e nuova migrazione legacy: commit `641dc783556411584403caa879763ef318f9d2c0`.
- Test dependency order aggiornato per includere la migrazione legacy guard: commit `2afba2ea8aeebde357752351fbf15fcb1eb4b85a`.
- Test RLS e multi-workspace aggiornati per verificare gli indici hash global/workspace, FK RESTRICT e attivazione solo in workspace attivo: commit `a5741c7658363101fb9e4787f96028728e6d7474`, `b94538368656a06d7fe77e4d6d942b5b76eac9d1`.

### CI e stato operativo
- CI run #228 (`43059995637`) fallito sul test AI Setter generation workspace: il test vietava la policy `nextway_setter_messages_workspace_manage`, ancora presente nella migrazione. Rimossa la policy ridondante; commit correttivo `82d22a8d429eb67f33255931034d010a053a9c5d`.
- CI run #229 (`43060090578`) sul commit correttivo `82d22a8d429eb67f33255931034d010a053a9c5d`: **SUCCESS**. Tutti i test statici, controlli di sintassi JS e cinque `deno check` sono passati.
- Diagnostica workspace/storage ancora da eseguire dall'utente: `supabase/diagnostics/nextway_workspace_storage_preflight_readonly.sql`. Il precedente preflight ha confermato la presenza delle tabelle metadata Storage, non lo stato specifico del bucket `nextway-knowledge` né l'eventuale presenza di workspace già creati.
- Tutte le migrazioni restano candidate/non applicate. Nessun dato Supabase è stato modificato; nessuna Edge Function deployata; Netlify non modificato.
- Non autorizzare ancora l'applicazione sequenziale: attendere esito CI #229 e diagnostica bucket/workspace. Anche dopo CI verde, la validazione resta statica e non equivale a test PostgreSQL runtime.


### Esito diagnostica live workspace e Storage — 11 novembre 2026
- L'utente ha eseguito `supabase/diagnostics/nextway_workspace_storage_preflight_readonly.sql`; risultato `read_only=true`.
- Le quattro tabelle workspace (`nextway_workspaces`, `nextway_workspace_prompts`, `nextway_workspace_prospect_criteria`, `nextway_workspace_memberships`) non esistono ancora; nessuna policy workspace preesistente.
- Bucket `nextway-knowledge` assente; conteggio oggetti del bucket pari a 0; nessuna policy Storage con i nomi previsti dalla migrazione.
- Tabelle metadata `storage.buckets` e `storage.objects` presenti.
- Nessun conflitto live rilevato per le migrazioni workspace foundation e Knowledge Base Storage. Non esistono workspace o file preesistenti da preservare in queste strutture.
- La diagnostica non ha modificato alcun dato o schema.
- Prossimo passaggio operativo: l'utente può autorizzare l'avvio dell'applicazione controllata delle migrazioni, una per volta e nell'ordine cronologico, iniziando da `20261111170000_nextway_knowledge_base.sql`. Dopo ogni esecuzione occorre verificare l'esito SQL prima di passare alla successiva. Le migrazioni successive non vanno eseguite in blocco o alla cieca.

---

## AGGIORNAMENTO DI STATO — 12 NOVEMBRE 2026 — WORKSPACE, AI SETTER GENERATION E LEAD CREATION

Questo aggiornamento prevale sulle note precedenti che indicavano come candidate o non applicate le migrazioni qui elencate.

### Migrazioni applicate su Supabase

Sono state applicate con esito `Success. No rows returned` le seguenti dieci migrazioni del blocco Knowledge Base / Multi-Workspace:

1. `20261111170000_nextway_knowledge_base.sql`
2. `20261111180000_nextway_knowledge_storage.sql`
3. `20261111190000_nextway_multi_workspace_foundation.sql`
4. `20261111200000_nextway_workspace_activation_rpc.sql`
5. `20261111210000_nextway_workspace_data_association.sql`
6. `20261111220000_nextway_workspace_memberships.sql`
7. `20261111230000_nextway_workspace_scoped_rls.sql`
8. `20261111240000_nextway_setter_generation_workspace.sql`
9. `20261112000000_nextway_lead_creation_workspace.sql`
10. `20261112010000_nextway_lead_creation_legacy_idempotency_guard.sql`

Le prime sette migrazioni hanno superato i rispettivi controlli postflight già registrati nelle sezioni precedenti. Le ultime tre hanno superato il postflight aggregato finale del 12 novembre 2026.

### Esito postflight finale — ultime tre migrazioni

**AI Setter Generation**
- Tabella `nextway_setter_generation_requests` presente.
- RLS attivo.
- Accesso diretto authenticated a SELECT/INSERT/UPDATE/DELETE revocato.
- Presenti tutte e quattro le funzioni protette di generazione, memorizzazione, recupero staged output e completamento.

**Lead Creation Workspace**
- Colonna `workspace_id` presente su `nextway_lead_creation_requests`.
- Foreign key presente con delete rule RESTRICT.
- Policy di lettura workspace membri presente.
- Funzioni V2 base e idempotent presenti.
- Execute della funzione V2 idempotent concesso ad authenticated.
- Funzione V2 base non eseguibile direttamente da authenticated.

**Legacy Idempotency Guard**
- Funzione legacy idempotent presente.
- Execute authenticated presente.
- Controllo platform-admin rilevato nella definizione.
- Protezione contro replay di richieste già associate a un workspace rilevata nella definizione.

**Risultato:** 14 controlli booleani su 14 superati. Il postflight è read-only e verifica metadati, definizioni, policy e privilegi; non costituisce un test runtime end-to-end delle RPC o dell'interfaccia.

### Stato dati e limiti di collaudo

- Non sono stati creati workspace, membership, lead o conversazioni di test per questo postflight.
- Knowledge Base: nessun documento o chunk caricato; bucket privato senza file.
- Non sono stati eseguiti test con utenti, partner o clienti reali.
- Il funzionamento end-to-end di upload, ingestione, ricerca documentale, generazione AI Setter e creazione Lead con workspace resta da collaudare in un ambiente autorizzato, senza introdurre dati fittizi non necessari.
- Le funzioni RPC e i relativi privilegi sono verificati a livello di catalogo PostgreSQL; ciò non dimostra da solo il comportamento runtime in tutti i casi applicativi.
- La CI #229 SUCCESS resta precedente a queste ultime migrazioni e copre controlli statici/sintattici, non il runtime PostgreSQL di questo blocco. Non è stata verificata una CI successiva alla #229.

### Deploy e ambienti

- Nessun nuovo deploy di Edge Functions per Knowledge Base o AI Setter Generation è stato eseguito.
- Nessun deploy Netlify è stato eseguito; l'ambiente Netlify resta congelato fino al 4 dicembre 2026.
- Il deploy già esistente della Edge Function di conversion provisioning resta distinto da questo blocco e non viene modificato da questo aggiornamento.

### Prossima fase

1. Consolidare nel repository le verifiche postflight e la documentazione tecnica delle dieci migrazioni.
2. Completare l'audit statico integrato di RPC, grants, trigger e dipendenze applicative, evitando di ripetere i controlli SQL già superati.
3. Preparare il collaudo runtime controllato per workspace, Knowledge Base, AI Setter Generation e Lead Creation; eseguirlo solo dopo aver definito dati e ambiente di test autorizzati.
4. Mantenere invariati Netlify e i deploy Edge Functions fino ad autorizzazione esplicita.



---

## Aggiornamento 12 novembre 2026 — correzione isolamento persistenza AI Setter

### Problema rilevato
La migrazione `20261111240000_nextway_setter_generation_workspace.sql` usava `CREATE TABLE IF NOT EXISTS public.nextway_setter_generation_requests`, ma il nome era già stato creato dalla migrazione legacy `20261110000200_nextway_setter_idempotency.sql`. PostgreSQL quindi manteneva la struttura legacy (`user_id`, stati `pending/completed`, `response`) invece della struttura workspace richiesta (`owner_profile_id`, stati `generating/completed`, `generated_output`, `cached_response`). Il postflight precedente verificava presenza tabella/RLS/ACL, non la compatibilità delle colonne.

### Correzione versionata
- Nuova migrazione: `supabase/migrations/20261112020000_nextway_setter_generation_table_isolation.sql`.
- Nuova tabella dedicata: `public.nextway_setter_workspace_generation_requests`.
- Le quattro RPC correnti sono sostituite con definizioni che usano esclusivamente la nuova tabella:
  - `nextway_begin_setter_generation`
  - `nextway_store_setter_generation_output`
  - `nextway_get_staged_setter_output`
  - `nextway_complete_setter_generation`
- La tabella legacy `nextway_setter_generation_requests` non viene modificata né cancellata; le vecchie funzioni e la retention legacy restano compatibili.
- Nuova retention manuale admin-only: `nextway_prune_workspace_setter_generation_requests()`; elimina richieste completate oltre 30 giorni e richieste `generating` abbandonate da oltre 24 ore.
- Accesso diretto alla nuova tabella revocato da `public`, `anon`, `authenticated` e `service_role`; le operazioni avvengono tramite RPC protette.
- README AI Setter aggiornato.
- Nuovo test statico `scripts/test-nextway-setter-generation-table-isolation.mjs`, incluso nel workflow `.github/workflows/nextway-static-validation.yml`.

### Commit GitHub
- Migrazione correttiva iniziale: `0a9e702c437423f9be5f1a37a0bd74c864f29a7d`.
- Test isolato aggiunto: `b77ff7834c991bd369f883a7bd7386c7bb9c40c8`.
- Workflow aggiornato: `3ad5b4ffe6e7b158443fc7c1286199f8896bd141`.
- Migrazione estesa con retention: `96526565059c164ce42c5e170a271bc70997401b`.
- Test statico corretto: `aa62b53608a2f8c7bc9a478778592ad3808b59ad`.
- README aggiornato: `b7faebc79767d05c59156289704f6398e0f81f3e`.

### Stato verifica e operatività
- GitHub Actions run `43170117140` sul commit `aa62b53608a2f8c7bc9a478778592ad3808b59ad`: **SUCCESS**; il workflow statico completo, incluso il nuovo test di isolamento, è passato.
- Le esecuzioni intermedie del nuovo test hanno inizialmente rilevato un errore di escaping regex nel test stesso; il test è stato riscritto usando controlli stringa espliciti. Non è un errore della migrazione SQL.
- Migrazione correttiva NON ancora applicata a Supabase.
- Nessun deploy Edge Function e nessun deploy Netlify.
- Nessun record applicativo/test creato o modificato.
- Prossimo passo: attendere CI verde, poi applicare la migrazione correttiva nel Supabase SQL Editor e fare un postflight mirato su tabella nuova, colonne, RLS, ACL, RPC e retention. Solo dopo preparare il collaudo runtime.


---

## Rettifica e aggiornamento — 12 novembre 2026 — isolamento AI Setter e ACL RPC

Questa sezione corregge esplicitamente la ricostruzione iniziale del conflitto descritta nell'addendum precedente.

### Rettifica sulla tabella preesistente

La diagnostica SQL eseguita il 12 novembre sulla tabella preesistente `public.nextway_setter_generation_requests` ha restituito queste colonne:

- `id`, `owner_profile_id`, `conversation_id`, `idempotency_key`, `status`
- `generated_output`, `cached_response`, `claimed_at`, `completed_at`
- `created_at`, `updated_at`

La tabella era presente, vuota, con RLS attivo e senza policy; la diagnostica non ha rilevato funzioni SQL dipendenti. **Non** aveva la struttura legacy ipotizzata in precedenza (`user_id`, `response`). Pertanto le precedenti affermazioni che descrivevano quella tabella come schema legacy `user_id/response` e che dichiaravano preservata una simile struttura sono da considerarsi errate e superate.

La migrazione correttiva non ha cancellato né riscritto la tabella preesistente. Ha creato la tabella distinta `public.nextway_setter_workspace_generation_requests`, con le colonne workspace attese, e ha ricollegato a quest'ultima le quattro RPC correnti. La tabella preesistente resta vuota e senza policy; non va confusa con la tabella effettivamente usata dalle RPC aggiornate.

### Esito migrazione correttiva

- Migrazione: `20261112020000_nextway_setter_generation_table_isolation.sql`.
- Esito dell'esecuzione utente in Supabase SQL Editor: `Success. No rows returned`.
- Postflight: nuova tabella presente; RLS attivo; accesso diretto revocato; colonne richieste presenti; tutte le quattro RPC collegate alla nuova tabella; funzione retention presente.
- Nessun record di test o dato applicativo creato.
- Nessun deploy Edge Function o Netlify eseguito.

### Esito controllo ACL — 12 novembre 2026

Controllo read-only eseguito sulle seguenti funzioni:
- `nextway_begin_setter_generation(uuid,uuid)`
- `nextway_store_setter_generation_output(uuid,jsonb)`
- `nextway_get_staged_setter_output(uuid)`
- `nextway_complete_setter_generation(uuid,text,text,text,text,text)`
- `nextway_prune_workspace_setter_generation_requests()`

Risultato restituito dall'utente: per tutte e cinque le funzioni `exists=true`, `authenticated_execute=true`, `anon_execute=false`, `service_role_execute=false`, `security_definer=true`, `search_path_fixed=true`. **5 funzioni su 5 conformi**. Il controllo ha verificato i metadati e i privilegi PostgreSQL; non equivale a un collaudo runtime delle funzioni.

### CI e prossima fase

- GitHub Actions run `43170117140` — workflow `NEXTWAY static validation`: **SUCCESS**, commit `aa62b53608a2f8c7bc9a478778592ad3808b59ad`.
- La CI copre test statici, controlli contrattuali e type-check Deno; non dimostra l'esecuzione runtime delle RPC, delle Edge Functions o dell'interfaccia.
- Il successivo aggiornamento documentale del MASTER non è incluso in quel run; non sono state apportate modifiche applicative dopo il commit verificato.
- Prossimi lavori: audit integrato del frontend e delle Edge Functions rispetto allo schema workspace attuale; aggiornamento del piano di collaudo per riflettere le nuove RPC e la separazione delle tabelle; verifica read-only dei deploy/secrets e delle dipendenze operative dove possibile; definizione del test runtime minimo senza creare record fittizi o inviare messaggi.
- Nessun deploy Edge Function o Netlify va eseguito senza autorizzazione esplicita separata. Il vincolo di congelamento Netlify fino al 4 dicembre 2026 resta invariato.


---

## Aggiornamento — 12 novembre 2026 — API membership, SQL retention e CI

### API amministrativa workspace

La Edge Function `supabase/functions/nextway-workspace-admin/index.ts` è stata estesa con due azioni, entrambe protette dal controllo `platform_admin` già eseguito prima del dispatch:
- `list_memberships`: elenco delle membership di un workspace.
- `set_membership`: creazione/aggiornamento idempotente per coppia `workspace_id,user_id`, con verifica che l'utente esista già in Supabase Auth.

Vincoli applicativi aggiunti:
- ruoli allowlist: owner, admin, manager, member, viewer;
- stati allowlist: invited, active, suspended;
- l'attivazione è rifiutata se il workspace non è attivo;
- il vincolo DB continua a impedire più owner attivi/invitati sullo stesso workspace;
- sospensione reversibile; nessuna cancellazione hard;
- lo stato `invited` è solo un record applicativo: non crea account Auth e non invia email.

Test statico `scripts/test-nextway-workspace-admin-security.mjs` aggiornato per coprire le due azioni, i controlli ruolo/stato, la verifica dell'utente Auth e il vincolo owner. Commit API `9ecfd3edcb48b2810d432c1d75a7039f2d0d16b4`; commit test `e90282dfcbce07809052cea92e1881297edc3bc4`.

### Correzione sorgente SQL retention

Durante l'audit del file GitHub è stato rilevato che il delimitatore della funzione `nextway_prune_workspace_setter_generation_requests()` era ancora scritto come `as $` / `$;`, benché la versione SQL corretta con `$$` fosse stata eseguita manualmente con successo nel progetto Supabase.

Correzione repository:
- migrazione aggiornata a delimitatori `as $$` e `$$;`;
- test statico aggiornato per rifiutare delimitatori singoli;
- la migrazione live non va riapplicata: il cambiamento GitHub riallinea la sorgente, non richiede una nuova esecuzione SQL.

Commit migrazione `5b40ffced28b0059b54b8805324da35a84c6d484`; commit test `f7c9e3d2e805f921be1e496024921403beda6868`.

### CI finale

- Run `43173858890`, workflow `NEXTWAY static validation`, commit `f7c9e3d2e805f921be1e496024921403beda6868`: **SUCCESS**.
- Il run ha superato il test statico di isolamento tabelle AI Setter e i controlli del workflow, incluso il type-check Deno.
- Un run intermedio `43173781094` era fallito per un'asserzione del test che cercava il delimitatore singolo; l'asserzione è stata corretta e il run successivo è verde.
- Il run `43173661549` aveva già superato l'estensione dell'API membership.

### Documentazione aggiornata

`supabase/diagnostics/NEXTWAY_PRE_RELEASE_TEST_PLAN.md` aggiornato con un addendum che sostituisce le istruzioni obsolete sul vecchio schema idempotenza e documenta membership, stato runtime e prerequisiti di rilascio. Commit `255b8e1aa44f6b5c25c07cf8d0a0ea830673a4d6`.

### Limiti operativi invariati

- Nessun workspace o membership creati; nessun account Auth, Lead o conversazione di test creati.
- Nessun documento KB o chunk caricato.
- La nuova API membership è codice repository, non ancora deployata.
- Nessun deploy Edge Function e nessun deploy Netlify eseguito.
- Nessun test runtime end-to-end della nuova generazione AI Setter.
- La piattaforma non è ancora pronta per il rilascio ai partner: restano UI amministrativa, onboarding del workspace reale, membership reali, Knowledge Base operativa, deploy autorizzati e collaudo runtime.


---

## Aggiornamento — 12 novembre 2026 — console amministrativa e Knowledge Base

### Console amministrativa preparata nel repository

Aggiunti:
- `nextway-admin.html`: pagina amministrativa con sezioni Workspace, Membership, Knowledge Base e ricerca documentale.
- `nextway-admin.js`: logica browser per usare le API amministrative e la RPC di ricerca.
- Collegamento da `nextway-ai.html` alla nuova area amministrativa.

Funzioni UI:
- creare workspace in stato draft e attivare/archiviare workspace;
- consultare profili esistenti con identificativo, nome e ruolo, senza esporre email;
- assegnare/aggiornare membership e sospenderle;
- caricare PDF/DOCX/TXT tramite `nextway-knowledge-upload`;
- elencare documenti e approvare/respingere quelli pending;
- provare la ricerca full-text limitata al workspace tramite `nextway_search_knowledge(uuid,text,text,text,integer)`.

Sicurezza UI:
- usa solo URL Supabase, publishable key e access token della sessione;
- non contiene service-role key;
- i dati dinamici sono renderizzati con `textContent`, non con `innerHTML`;
- la pagina non costituisce un confine di sicurezza: tutte le azioni amministrative sono ricontrollate lato Edge Function come `platform_admin`;
- l'azione `invited` non invia email né crea un account Auth;
- nessun invio automatico di messaggi.

### API Knowledge Base

La Edge Function `nextway-workspace-admin` è stata estesa con:
- `list_documents`;
- `approve_document`;
- `reject_document`.

L'approvazione/rifiuto è limitata a documenti in stato `pending`; il rifiuto richiede motivazione. Le modifiche sono condizionate allo stato pending per evitare sovrascritture concorrenti. La funzione continua a richiedere ruolo `platform_admin`.

La stessa Edge Function ora include anche `list_profiles` per offrire alla console un elenco minimo di profili (id, nome, ruolo), senza indirizzi email.

### Test e CI

- Test aggiunto: `scripts/test-nextway-admin-ui.mjs`.
- Test amministrazione workspace aggiornato per membership e revisione documenti.
- Workflow aggiornato per includere la console amministrativa, il relativo test, il controllo sintattico JS e la verifica PR della migrazione di isolamento AI Setter.
- Run GitHub Actions `43174338611`, commit `9dcf333ba89f14a9bde399a92a7abf1fbd858a99`: **SUCCESS**.
- Tutti i test statici, il test UI, `node --check` e i cinque `deno check` risultano superati.

### Stato operativo

- Console e API sono presenti nel repository, ma non sono ancora pubblicate su Netlify/Supabase.
- Nessun workspace, membership, profilo Auth, documento KB o record di test creato.
- Knowledge Base live resta vuota.
- Nessun deploy Edge Function o Netlify eseguito.
- Il test runtime di upload, approvazione, ricerca documentale e AI Setter resta da eseguire dopo deploy autorizzato e configurazione dei secrets.
- Il rilascio resta bloccato fino a workspace reale, membership reali, documenti ufficiali approvati, test runtime e verifica isolamento con account distinti.


---

## Decisione amministrativa — 12 novembre 2026 — primo workspace

L'amministratore ha confermato che il primo workspace operativo dovrà chiamarsi **Zinzino Italia**.

Valori confermati per la scheda di creazione:
- nome: `Zinzino Italia`;
- chiave: `zinzino-italia`;
- paese mercato: Italia;
- lingua: `it`;
- stato iniziale: `draft`.

La console `nextway-admin.html` è stata precompilata con nome e chiave confermati. Il backend forza comunque `status: "draft"` alla creazione; l'attivazione è un'azione separata e amministrativa.

**La conferma riguarda il nome e i valori iniziali, non costituisce ancora ordine di creazione del record.** Al momento di questo aggiornamento non è stato creato alcun workspace o membership su Supabase e non è stato eseguito alcun deploy. Prima della creazione occorre verificare che la console e la Edge Function aggiornata siano effettivamente pubblicate e autorizzate.

---

## CONTROLLO DI CONTINUITÀ — 12 NOVEMBRE 2026, ORE 19:10 (Europe/Rome)

### Fonti e perimetro del controllo

- Recuperato `MASTER_NEXTWAY.md` da `main` prima della modifica; blob SHA di partenza: `b408776be45c43d7bb96e6be6ac4e0494b30074c`.
- HEAD di `main` verificato tramite Git ref: `a3fbec076221f0f043d60373e2864d7d07db30d7`, commit documentale `docs(nextway): record confirmed first workspace identity` (12-11-2026 07:30:18 UTC).
- Esaminati i 12 commit più recenti. Tra quelli rilevanti: `a3fbec0` (decisione primo workspace), `b2ce72e` (precompilazione dei dati Zinzino Italia nella console), `cd813d8` (piano pre-release), `c46a789` (console amministrativa e Knowledge Base), `9dcf333` (test UI amministrativa), `18b38e1` (caricamento directory profili prima delle etichette membership).
- Albero Git ricorsivo di `main` recuperato senza troncamento (`truncated=false`). Confermata la presenza dei file applicativi, script di test, diagnostiche SQL, migrazioni e sei directory Edge Function: `nextway-ai-setter`, `nextway-conversion-provisioning`, `nextway-knowledge-ingest`, `nextway-knowledge-upload`, `nextway-search`, `nextway-workspace-admin`.
- File sorgente effettivamente recuperati da GitHub:
  - `nextway-admin.html` — blob `34b27774837c57b899487c7327b3c29a210f5c6e`;
  - `nextway-admin.js` — blob `3a1bc7a9ff58a9319ff0179d842c363e4d0d4b6b`;
  - `nextway-ai.html` — blob `1074f2f146ddc6794e98f3109abb6e7d6470d61d`;
  - `nextway-cloud.js` — blob `7a93cf3ead6ecdd423cdbc074c86f6dbb1c2df64`;
  - `supabase/functions/nextway-workspace-admin/index.ts` — blob `11bcc7d9c8439dc6061e801384450853a19fc015`;
  - `supabase/migrations/20261112020000_nextway_setter_generation_table_isolation.sql` — blob `55d902da44f318572c98b6a7f408c5cefe319fac`;
  - `.github/workflows/nextway-static-validation.yml` — blob `07380290955939d265a739fe6ebb2f9cfb766eae`.
- La console HTML contiene i valori iniziali `Zinzino Italia`, `zinzino-italia`, paese `Italia`, lingua `it`; il pulsante crea esplicitamente il workspace in stato bozza. Il testo della pagina precisa che l'area è riservata a `platform_admin` e che non crea account, non invia inviti e non spedisce messaggi.
- Il codice browser usa la Edge Function `nextway-workspace-admin`; le azioni presenti nel client e nel sorgente server comprendono creazione/elenco/aggiornamento workspace, elenco profili, elenco/aggiornamento membership, elenco documenti e approvazione/rifiuto dei documenti. Il controllo statico del file browser non ha rilevato uso di `innerHTML`; i contenuti dinamici sono inseriti con API DOM testuali. Questo è un controllo del sorgente, non un test runtime.
- `nextway-ai.html` contiene il collegamento all'area amministrativa; `nextway-cloud.js` contiene l'integrazione Supabase JS. La presenza dei file non prova che la versione corrente sia pubblicata su Netlify.

### GitHub Actions — ultimo risultato disponibile

- Run più recente: **#251**, ID `43175706330`, workflow `NEXTWAY static validation`, evento `push`, conclusione **SUCCESS**, commit `b2ce72e4212f41334bbbcb542722c380bad29b08` (precompilazione dei valori del primo workspace).
- Job `validate`: completato con successo. Sono passati i controlli statici per audit, conversion provisioning, sicurezza Edge Functions, rate limit/idempotenza SQL, Knowledge Base, Knowledge Ingest/Upload, multi-workspace, workspace admin, associazione dati, membership, RLS workspace-scoped, Setter generation, isolamento tabelle legacy/workspace, Lead creation e UI; sono passati anche `node --check` per gli script browser e i cinque `deno check` per AI Setter, Knowledge Ingest, Knowledge Upload, conversion provisioning e workspace admin.
- Run #250 (`43174338611`) sul commit `9dcf333` è anch'essa SUCCESS. Le run #246–#249 della sequenza precedente erano FAILURE; la run #251 è il risultato verde più recente osservato.
- HEAD `a3fbec0` è successivo alla run #251 ed è un commit esclusivamente documentale su `MASTER_NEXTWAY.md`. Il workflow filtra i percorsi applicativi e non include il MASTER nei trigger `paths`; quindi non si dichiara una nuova CI sul commit documentale. La CI #251 valida il commit di codice `b2ce72e`, non il comportamento runtime di Supabase.
- La CI non applica migrazioni, non verifica i secrets live e non certifica il deploy delle Edge Functions o di Netlify.

### Supabase, schema, RLS e RPC — separazione delle evidenze

**Evidenze live precedentemente fornite dall'utente (non interrogate nuovamente in questo controllo):**
- Le tabelle workspace `nextway_workspaces`, `nextway_workspace_prompts`, `nextway_workspace_prospect_criteria` e `nextway_workspace_memberships` risultavano create con RLS attiva. Le policy amministrative e le RPC di attivazione erano state verificate nelle sessioni precedenti.
- `nextway_has_workspace_access(uuid,text[])` risultava con `search_path=pg_catalog, public`, esecuzione consentita ad `authenticated` e `service_role`, negata ad `anon`. La funzione `nextway_is_platform_admin()` risultava con search path fissato.
- La migrazione `20261112020000_nextway_setter_generation_table_isolation.sql` era stata eseguita dall'utente con esito `Success. No rows returned`. Il postflight riportato indicava la nuova tabella `nextway_setter_workspace_generation_requests` presente, RLS attiva, accesso diretto revocato e le quattro RPC correnti collegate alla nuova tabella. La tabella legacy `nextway_setter_generation_requests` è stata preservata e non va confusa con la nuova tabella workspace.
- Per le quattro RPC di generazione e la funzione di retention (`nextway_begin_setter_generation`, `nextway_store_setter_generation_output`, `nextway_get_staged_setter_output`, `nextway_complete_setter_generation`, `nextway_prune_workspace_setter_generation_requests`) il controllo ACL riportato dall'utente era 5/5: `security_definer=true`, search path fissato, `authenticated_execute=true`, `anon_execute=false`, `service_role_execute=false`. È una verifica dei metadati/privilegi, non un collaudo runtime.
- La tabella core `nextway_leads` risultava presente con RLS attiva e policy owner/platform_admin nell'ultima diagnostica CRM disponibile. Le tabelle `nextway_lead_activities` e `nextway_lead_conversion_requests` risultavano assenti in quella diagnostica precedente; non è stata eseguita una nuova lettura live oggi.
- Le migrazioni CRM 008–014 e il bundle `supabase/deploy/nextway_crm_apply.sql` non risultano applicati nella procedura corrente: l'utente ha chiesto prima un backup e la sequenza è stata fermata prima di qualsiasi esecuzione SQL.

**Limiti di questo controllo:**
- Non è disponibile qui una connessione diretta al progetto Supabase; non sono state interrogate tabelle, policy, RPC, bucket o secrets live il 12 novembre alle 19:10.
- Le evidenze sopra sono riportate come risultati precedenti forniti dall'utente e non come nuove verifiche di questa esecuzione.
- Nessun dato, schema, account, membership, workspace o documento Knowledge Base è stato creato o modificato durante questo aggiornamento documentale.

### Edge Functions, integrazioni e pubblicazione

- I sei sorgenti Edge Function sono presenti nel repository. Il workflow #251 esegue type-check Deno su cinque funzioni: AI Setter, Knowledge Ingest, Knowledge Upload, conversion provisioning e workspace admin. `nextway-search` è presente nell'albero, ma non compare tra i cinque type-check del workflow corrente.
- Il sorgente corrente di `nextway-workspace-admin` include le azioni workspace, membership e revisione documenti e controlli amministrativi; la console client invia le richieste a tale endpoint. Le nuove azioni aggiunte al repository non sono state collaudate live in questa esecuzione.
- Un deploy precedente di `nextway-workspace-admin` e di `nextway-conversion-provisioning` era stato riportato dall'utente; non è stata verificata qui la versione attualmente pubblicata. Lo stato del deploy della versione corrente con le azioni membership/Knowledge Base resta quindi **ESEGUITO MA NON VERIFICATO** per le funzioni già dichiarate deployate; per le altre funzioni il deploy resta **DA COMPLETARE/VERIFICARE**.
- La console amministrativa e il collegamento da `nextway-ai.html` sono verificati nel repository, non su Netlify. Il test runtime di creazione workspace, membership, upload, approvazione e ricerca documentale non è stato eseguito in questa sessione.
- Restano valide le integrazioni architetturali documentate con Supabase Auth/Database/Storage/Edge Functions, Supabase JS nel browser e OpenAI lato server. Nessuna chiave, credenziale o token è stato inserito nel MASTER.
- Il blocco operativo Netlify fino al 4 dicembre 2026 è una decisione precedente dell'utente, mantenuta invariata; nessun deploy Netlify è stato effettuato.

### Decisione amministrativa e attività della giornata

- L'utente ha confermato il primo workspace operativo: nome `Zinzino Italia`, chiave `zinzino-italia`, mercato Italia, lingua `it`, stato iniziale `draft`.
- La conferma riguarda i valori e la precompilazione della console; non equivale a un ordine di creazione del record. Non è documentata una creazione live del workspace o di membership.
- Attività terminale riferita dall'utente il 12 novembre: `supabase --version` → `command not found`; `brew --version` → `zsh: command not found: brew`; lo script Homebrew standard ha risposto `Homebrew on macOS is only supported on Apple Silicon processors!`; `uname -m` → `x86_64` (Mac Intel).
- Il controllo richiesto di `node -v` e `npm -v` non ha ancora un risultato fornito in questa conversazione. Non si presume che Node.js o npm siano installati.
- Non è stato creato né verificato un dump/backup. L'installazione della CLI e l'esportazione restano ferme; il bundle CRM non è stato eseguito. L'avviso di Supabase sulle operazioni potenzialmente distruttive è stato valutato sul testo SQL caricato dall'utente, ma la revisione statica non sostituisce backup e preflight live.

### Matrice di stato

- Repository `main`, inventario file e MASTER letto prima dell'aggiornamento: **COMPLETATO E VERIFICATO**.
- Console amministrativa e integrazione client/API nel sorgente GitHub: **COMPLETATO E VERIFICATO** limitatamente ai file e ai controlli statici.
- Decisione e precompilazione del workspace Zinzino Italia: **COMPLETATO E VERIFICATO** nel repository; creazione del record live: **DA COMPLETARE**.
- CI GitHub Actions #251: **COMPLETATO E VERIFICATO** per il job statico/type-check sul commit `b2ce72e`; runtime Supabase/Netlify: non coperto.
- Schema workspace, RLS, policy e RPC: **ESEGUITO MA NON VERIFICATO** in questo controllo; sono disponibili precedenti risultati live forniti dall'utente, non riletti oggi.
- Isolamento tabella AI Setter e ACL delle cinque funzioni: **ESEGUITO MA NON VERIFICATO** in questo controllo; esito positivo riportato dall'utente nelle sessioni precedenti.
- CRM Lead core e policy: **ESEGUITO MA NON VERIFICATO** in questo controllo; ultima diagnostica live precedente positiva per tabella/RLS/policy.
- Migrazioni CRM 008–014: **BLOCCATO** fino a backup verificato, diagnostica prerequisiti aggiornata e sequenza controllata.
- Supabase CLI e backup database: **BLOCCATO** sul Mac Intel; `node -v`/`npm -v` ancora da acquisire e nessun dump prodotto.
- Edge Functions: sorgenti e type-check CI delle cinque funzioni elencate **COMPLETATO E VERIFICATO**; deploy della versione corrente **ESEGUITO MA NON VERIFICATO** per le due funzioni precedentemente dichiarate deployate, restante stato deploy **DA COMPLETARE/VERIFICARE**.
- Console live, membership, documenti KB e test end-to-end: **DA COMPLETARE**.
- Netlify produzione: **BLOCCATO** fino al 4 dicembre 2026 secondo la decisione precedente dell'utente.

### Prossimi passi operativi

1. Acquisire l'output di `node -v` e `npm -v`; scegliere un metodo CLI/strumento PostgreSQL realmente compatibile con macOS Intel, senza insistere sull'installer Homebrew Apple Silicon.
2. Produrre un'esportazione locale del database e verificarne presenza, dimensione e leggibilità prima di qualsiasi migrazione.
3. Eseguire la diagnostica CRM read-only dei prerequisiti sul progetto corretto; non ripetere i controlli workspace già documentati se non vi sono cambiamenti.
4. Solo dopo backup e preflight, definire e applicare le migrazioni CRM autorizzate in modo controllato, senza eseguire il bundle 008–014 in blocco sulla sola base della revisione statica.
5. Verificare quale versione delle Edge Functions sia effettivamente deployata; pubblicare la versione aggiornata solo con autorizzazione operativa separata e poi collaudare membership e Knowledge Base.
6. Creare il workspace Zinzino Italia in bozza soltanto dopo aver verificato la console e la Edge Function live; non creare account o inviare inviti automaticamente.
7. Mantenere sospesi i deploy Netlify di produzione fino alla data già concordata e completare il piano di test runtime con account distinti prima del rilascio ai partner.

### Registro cronologico del MASTER

- 12-11-2026, 19:10 Europe/Rome — verificati HEAD e commit recenti di `main`, inventario ricorsivo dei file, sorgenti console/API, workflow e CI #251; registrati i valori confermati del primo workspace e l'esito dei tentativi CLI/Homebrew su Mac Intel. Distinte le evidenze GitHub correnti dai risultati Supabase precedentemente forniti dall'utente. Modificato esclusivamente `MASTER_NEXTWAY.md`.



---

## CONTROLLO DI CONTINUITÀ — 12 NOVEMBRE 2026, ORE 19:34 (Europe/Rome)

### Fonti, repository e limiti di accesso

- Recuperato questo MASTER da GitHub `main` immediatamente prima dell'aggiornamento; blob SHA di partenza: `0cf2f753bec42cc87449e9cde22d3e6929fd83fe`. Il documento conteneva 2.473 righe.
- HEAD di `main` verificato: `dbeb9944441576734621c9cecba0ea60bac44c62`, commit `docs(nextway): update MASTER continuity for 12 Nov evening`, 12-11-2026 18:14:36 UTC (19:14:36 Europe/Rome). Il commit ha come parent `a3fbec076221f0f043d60373e2864d7d07db30d7`; il diff del commit HEAD modifica soltanto `MASTER_NEXTWAY.md`.
- Albero Git ricorsivo di `main` recuperato: 140 voci, `truncated=false`. Sono presenti le diagnostiche CRM `nextway_crm_live_status_readonly.sql` e `nextway_crm_prerequisites_readonly.sql`. Il documento `docs/NEXTWAY-STAGING-SETUP-PLAN.md` non è presente in `main`: è presente soltanto nel branch della PR #1.
- Strumenti disponibili in questa sessione: connettore GitHub per lettura repository, commit, PR, workflow, job e log. Non è disponibile un connettore Supabase o Netlify; non è stata effettuata una lettura diretta dei rispettivi ambienti live. Le conversazioni considerate sono quelle effettivamente presenti nel contesto corrente e i risultati riportati dall'utente; non si presume accesso indiscriminato a tutte le chat storiche.

### Pull request #1 e branch di lavoro

- PR #1: `NEXTWAY: verifica integrazione AI Setter governance`, URL https://github.com/servellodm-a11y/misura-test-benessere/pull/1.
- Stato verificato al controllo: **OPEN, DRAFT, NOT MERGED**. Base `main` a `a3fbec076221f0f043d60373e2864d7d07db30d7`; head `fix/nextway-password-recovery` a `a7e345fb8d8715901486d0ac316512c9494988ba`. Il confronto GitHub indica 71 commit ahead e 0 behind; 26 file modificati/aggiunti. Queste modifiche non sono ancora in `main`.
- Contenuti rilevanti della PR, verificati tramite confronto file e sorgenti del branch:
  - pagina `nextway-reset-password.html` per completare il recupero password Supabase nel browser;
  - integrazione AI Setter con la nuova RPC `nextway_get_active_setter_governance(uuid)`, SECURITY DEFINER, search_path fissato, accesso limitato a workspace attivo e ruoli operativi; restituisce soltanto prompt e criteri attivi, non bozze o metadati amministrativi;
  - la Edge Function AI Setter carica la governance approvata prima di richiedere il claim di generazione;
  - nuova migrazione `20261112030000_nextway_setter_governance_read_rpc.sql`;
  - nuova migrazione `20261112170000_nextway_conversion_activation_integrity.sql`: finalizzazione transazionale, lock `FOR UPDATE` sul Lead, ricontrollo proprietario/stato `In valutazione`/non archiviato, aggiornamento dello stato Lead prima della creazione del record di destinazione e RPC finale riservata a `service_role`;
  - aggiornamenti della funzione di provisioning e dei contratti di sicurezza, inclusa la riduzione degli errori a codici diagnostici sicuri;
  - nuovi piani documentali per test di concorrenza A–F, rilascio controllato e ambiente di staging; modifiche alla console amministrativa per la governance AI.
- La presenza di questi file nel branch PR e i test statici non dimostrano che le nuove migrazioni o funzioni siano state applicate/deployate. Non è stato creato uno staging e non è stato eseguito alcun test PostgreSQL runtime.

### GitHub Actions — run e log verificati

- Ultima run push disponibile su `main`: **#251**, ID `43175706330`, SUCCESS, commit `b2ce72e4212f41334bbbcb542722c380bad29b08`. Il job `validate` è concluso con SUCCESS. HEAD `main` è successivo ma il commit `dbeb994` è documentale; il workflow usa filtri `paths` per file applicativi/test/migrazioni e non avvia una nuova run per il solo aggiornamento del MASTER.
- Ultima run PR esaminata: **#292**, ID `43247460858`, SUCCESS sul head `a7e345fb8d8715901486d0ac316512c9494988ba`. Job `validate` e tutti gli step elencati risultano completati con successo; inclusi test governance AI Setter, integrità conversione, controlli statici locali, `node --check` dei due script browser e cinque `deno check` delle Edge Functions.
- Nei log della run #292 è presente il messaggio `NEXTWAY conversion integrity ... PASS`. Sono presenti anche warning non bloccanti relativi alla deprecazione del modulo Node `punycode` e al passaggio delle action GitHub che usano Node 20 a Node 24. Non risultano errori nel job completato.
- Le run PR #285 e precedenti nella sequenza immediata includevano failure; le run #286–#292 risultano SUCCESS. Il risultato verde più recente è #292. La CI resta una validazione statica/type-check: non applica migrazioni, non verifica secrets live, non prova la concorrenza PostgreSQL e non certifica deploy Supabase/Netlify.
- Workflow `.github/workflows/nextway-static-validation.yml` verificato sia su `main` sia sul branch PR. Il branch PR aggiunge i controlli AI Setter governance, CORS locale e static checks Python; tali modifiche al workflow non sono ancora in `main`.

### Supabase CRM — risultato live fornito dall'utente

La diagnostica `supabase/diagnostics/nextway_crm_live_status_readonly.sql` è stata aggiornata per non interrogare la relazione non disponibile `supabase_migrations.schema_migrations`, che aveva causato l'errore PostgreSQL `42P01`. Il risultato successivo fornito dall'utente riporta:

- `public.nextway_leads`: presente; RLS attiva; FORCE RLS non attivo.
- Policy per `authenticated`: SELECT, INSERT, UPDATE e DELETE. Le condizioni `USING`/ `WITH CHECK` consentono il proprietario tramite `owner_profile_id = auth.uid()` oppure un utente con ruolo `platform_admin`.
- `public.nextway_lead_activities`: assente al momento della query.
- `public.nextway_lead_conversion_requests`: assente al momento della query.
- `supabase_migrations.schema_migrations`: `to_regclass` restituisce assenza/non disponibilità nel contesto SQL interrogato. Questo non dimostra che non esista alcun altro sistema di tracciamento delle migrazioni.
- Il risultato è una lettura fornita dall'utente, non una connessione diretta dell'assistente a Supabase. La diagnostica è read-only; nessuna migrazione è stata applicata in conseguenza dell'errore o del controllo.

### Diagnostica prerequisiti e migrazione 011

- `supabase/diagnostics/nextway_crm_prerequisites_readonly.sql` è presente in `main`, blob SHA `832d328fd84b0694f7e324866a2db4927ab83dd2`. Verifica colonne archive, vincoli di stato, tabelle correlate (attività, conversioni, idempotenza) e firme delle RPC. Nel contesto corrente non è disponibile un risultato della sua esecuzione: resta **DA COMPLETARE**.
- Nuova lettura del file `supabase/migrations/20261110001100_nextway_lead_creation_idempotency.sql` da `main`: blob SHA `db17834699909be71c084aad56f64885c5656867`. I due corpi PL/pgSQL presenti nel file usano delimitatori bilanciati `as $$ ... $$;`. **Correzione documentale:** la nota precedente che descriveva la versione corrente su `main` con delimitatori `as $` / `$;` non è confermata da questo blob e va considerata superata. È stata verificata la struttura testuale dei delimitatori, non una compilazione PostgreSQL runtime.
- La diagnostica prerequisiti deve precedere qualsiasi decisione sulle migrazioni CRM 008–014. L'assenza live delle tabelle attività e conversioni non basta, da sola, a stabilire lo stato di tutte le migrazioni prerequisito.

### Ambiente locale e piano staging — evidenze disponibili

- Il piano `docs/NEXTWAY-STAGING-SETUP-PLAN.md` è presente nel branch PR, non in `main`; blob SHA sul branch: `43650bade42fe6d52bd3e66deebf38aa359fa611`. È un piano preparatorio, non un ambiente creato.
- Il piano indica che il repository non contiene ancora `supabase/config.toml` né un seed locale completo e che le migrazioni NEXTWAY dipendono da uno schema applicativo preesistente. Prima di un ambiente locale serve una baseline schema-only completa e revisionata, senza dati personali, più fixture sintetiche.
- Dati terminale riferiti dall'utente: Mac `x86_64` (Intel), memoria `8589934592` byte (8 GiB); in controlli precedenti `supabase --version` e `brew --version` hanno restituito command not found, i comandi `command -v node/nodejs/npm/deno` non hanno individuato percorsi e Python era 3.9.6. Non è stata confermata in questa sessione la disponibilità completa di Docker o la fattibilità di un runtime Supabase locale; l'output disco/Docker più recente non è disponibile integralmente nel testo accessibile.
- Nessun dump/backup verificato, nessun progetto staging cloud creato, nessuna baseline schema-only completata, nessun test A–F eseguito, nessuna migrazione o deploy eseguito. Il piano preferisce Supabase locale se tecnicamente praticabile; un secondo progetto cloud richiederebbe prima verifica di limiti/costi e autorizzazione esplicita.

### Matrice di stato aggiornata

- Repository `main`, MASTER, albero e commit HEAD: **COMPLETATO E VERIFICATO** per i contenuti GitHub letti.
- Diagnostica CRM live: **COMPLETATO E VERIFICATO** limitatamente al JSON fornito dall'utente; lettura diretta Supabase non disponibile.
- Tabella Lead e quattro policy owner/admin: **COMPLETATO E VERIFICATO** per la query ricevuta.
- Tabelle attività e richieste conversione: **DA COMPLETARE** (assenti nell'ultima query).
- Diagnostica prerequisiti CRM: **COMPLETATO E VERIFICATO** quanto a presenza/contenuto nel repository; esecuzione e risultato live **DA COMPLETARE**.
- Migrazione 011: delimitatori PL/pgSQL bilanciati nel blob corrente di `main`, **COMPLETATO E VERIFICATO** a livello di lettura statica; validazione PostgreSQL runtime **DA COMPLETARE**.
- PR #1, branch `fix/nextway-password-recovery`: controlli statici CI #292 **COMPLETATO E VERIFICATO**; merge e rilascio **DA COMPLETARE** (PR ancora draft/open).
- Nuove migrazioni governance AI Setter e integrità conversione: presenti e testate staticamente nel branch PR; applicazione su Supabase **DA COMPLETARE** dopo staging, backup e preflight.
- Ambiente staging locale/cloud, baseline schema-only e test concorrenza A–F: **DA COMPLETARE**; nessun ambiente creato.
- Backup database: **BLOCCATO** fino a disponibilità di un metodo CLI/esportazione compatibile e verifica del file risultante.
- Deploy Edge Functions/Supabase e Netlify: **DA COMPLETARE/VERIFICARE**; nessun nuovo deploy accertato in questo controllo. Resta invariata la decisione precedente di non effettuare deploy Netlify di produzione prima del 4 dicembre 2026.
- Applicazione migrazioni CRM e workspace: **BLOCCATO** fino a backup verificato, risultato della diagnostica prerequisiti e ambiente di collaudo isolato.

### Prossimo passo operativo preciso

1. Eseguire in Supabase SQL Editor `supabase/diagnostics/nextway_crm_prerequisites_readonly.sql` e acquisire il JSON completo.
2. Confrontare quel risultato con le migrazioni e con la baseline schema-only; non eseguire ancora il bundle CRM 008–014 in produzione.
3. Completare la fattibilità del test locale su Mac Intel (Docker/runtime, spazio e CLI compatibile); se non praticabile, valutare un progetto cloud isolato solo dopo verifica dei costi e autorizzazione.
4. Mantenere PR #1 draft finché i gate di staging, backup, test A–F e revisione delle migrazioni non sono soddisfatti.

### Registro cronologico del MASTER

- 12-11-2026, 19:34 Europe/Rome — aggiornati HEAD/commit di `main`, inventario repository, PR #1 (71 commit ahead, draft), workflow e log GitHub Actions #251/#292; registrati i risultati CRM forniti dall'utente, la diagnostica prerequisiti non ancora eseguita, la correzione della precedente nota sulla migrazione 011 e il piano staging presente solo nel branch PR. Modificato esclusivamente `MASTER_NEXTWAY.md`.


---

## NOTA DI CONTINUITÀ — 12 NOVEMBRE 2026, CONTROLLO SUCCESSIVO ALLA CORREZIONE DELLE 19:34

- Recuperato il MASTER corrente da main: blob SHA 0d93ff050d8abf70bf9baed12469d04375afd8dc; 2.557 righe.
- HEAD main osservato: e7446613e550376ec1d5c3152c95d852b0751811, commit documentale "docs(nextway): correct MASTER line count and wording". Il diff è limitato a due correzioni testuali nel MASTER: conteggio corretto di 2.473 righe nella sezione precedente e correzione della punteggiatura del percorso del piano staging. Nessun file applicativo o SQL modificato.
- La continuità GitHub Actions e PR resta quella registrata nella sezione precedente: push main #251 SUCCESS; ultima run PR osservata #292 SUCCESS; PR #1 OPEN/DRAFT/NOT MERGED, base a3fbec076221f0f043d60373e2864d7d07db30d7, head a7e345fb8d8715901486d0ac316512c9494988ba.
- Non risultano nuove evidenze tecniche Supabase in questo controllo. Il JSON live Lead già riportato resta l'ultimo risultato ricevuto; la diagnostica prerequisiti CRM non risulta ancora eseguita dall'utente. Nessuna query Supabase, migrazione, modifica applicativa o deploy è stato eseguito.
- Stato: MASTER e correzione documentale **COMPLETATO E VERIFICATO**; PR e test statici **ESEGUITO MA NON VERIFICATO** rispetto al runtime; diagnostica prerequisiti CRM **DA COMPLETARE**; applicazione migrazioni **BLOCCATO** fino a preflight, backup e staging.
- Prossimo passo invariato: eseguire supabase/diagnostics/nextway_crm_prerequisites_readonly.sql in Supabase SQL Editor e acquisire il JSON completo; non applicare ancora le migrazioni CRM.
- Registro MASTER: nota aggiunta dopo il commit e744661 per documentare la correzione testuale e confermare che non sono intervenute modifiche applicative o live.


---

## CONTROLLO DI CONTINUITÀ — 13 NOVEMBRE 2026, ORE 19:21 (Europe/Rome)

### Fonti e revisioni GitHub

- MASTER recuperato da `main` prima della scrittura: blob SHA `3ddd44ca69b79b9c875f35bc60732fef2d6bffcd`. HEAD `main`: `4344bd2a181667ec6e80a704d298625e1321bb85` (12 novembre, commit documentale).
- Commit recenti esaminati: `4344bd2`, `e744661`, `9133d4d`, `dbeb994`, `a3fbec0`, `b2ce72e`, `cd813d8`, `c46a789`, `9dcf333`, `18b38e1`. L'ultimo push CI su main è #251, sul precedente commit di codice `b2ce72e`.
- Albero ricorsivo main: 140 elementi, senza troncamento; presenti sei Edge Functions e migrazioni fino a `20261112020000_nextway_setter_generation_table_isolation.sql`. Non risultano in main `nextway-company-config.js` né le migrazioni `20261113110000`–`20261113150000`.
- PR #1 / branch `fix/nextway-password-recovery`: HEAD remoto `e0b5098f88417597010e5845a61d0c16d65c2689`, albero 208 elementi; PR OPEN, DRAFT, NOT MERGED, 84 file modificati, 534 commit dichiarati dai metadati, `mergeable=false`. Base SHA restituito dalla PR: `a3fbec076221f0f043d60373e2864d7d07db30d7`. Nessun merge.
- Ultimo pull locale confermato dall'utente il 13 novembre alle 13:42: `955cf9d..f2b00a0`, fast-forward, solo `nextway-motore-ricerca.html` (+83/-7). Il branch remoto è poi avanzato a `e0b5098`; sincronizzazione locale successiva non confermata.
- In questo aggiornamento sono stati letti file, migrazioni, documenti, albero Git e CI. Nessun accesso diretto a Supabase/Netlify.

### Requisito funzionale e ricerca prospect

- Requisito esplicito dell'utente del 13 novembre: NEXTWAY deve ricercare potenziali clienti e partner. Segmenti partner richiesti: professionisti salute/benessere, professionisti network marketing wellness, networker di altri settori, imprenditori, persone interessate a un'attività o reddito aggiuntivo.
- Decisione: NEXTWAY CORE indipendente dal marchio; Zinzino è la prima azienda da predisporre. Cambiare azienda deve avvenire tramite configurazione, documenti, prompt e criteri, senza riscrivere il motore.
- Sul branch PR `nextway-company-config.js` definisce Zinzino come unica azienda attiva e nove segmenti: `customers`, `wellness_pro`, `wellness_networker`, `new_networker`, `other_networker`, `exnetworker`, `entrepreneur`, `side_income`, `business_seeking`.
- Sul branch PR `nextway-motore-ricerca.html` genera cinque query per ricerca, con area, fonte e lingua; usa il backend di ricerca, estrae profili/prove pubbliche, deduplica e prepara l'acquisizione manuale nel CRM. La versione branch è circa 114 KB; la versione main è circa 13 KB.
- Punteggio documentale 0–100: identità 0–40, coerenza segmento 0–40, prove pubbliche 0–20. Non misura interesse, disponibilità o idoneità commerciale. Il modulo richiede verifica umana; non fa scraping automatico, non invia messaggi automaticamente e vieta profilazione di dati sanitari.
- `nextway-search` usa Tavily, autenticazione Supabase e RPC `nextway_consume_api_rate_limit`; il sorgente impone da 1 a 5 query, body massimo 16 KB, massimo 10 risultati per query e rate limit per utente. Richiede il secret `TAVILY_API_KEY` (valore non documentato). Il branch consente CORS locale `http://localhost:8000` senza wildcard.
- I due canali del consulente restano distinti: Misura Test Benessere come sito generale a branding neutro, non sito ufficiale Zinzino; sito replica personale Zinzino solo quando c'è interesse specifico. Nessun link commerciale automatico nel primo contatto.
- Documentazione ufficiale Zinzino ancora da caricare: presentazione, catalogo, schede prodotto, BalanceTest, piano compensi Italia, policy/compliance, formazione, claim e listini. I relativi stati in configurazione sono `da_caricare`; la Knowledge Base aziendale non è completa.
- Correzioni branch recenti: esito Zoom esplicito e stop post-incontro; ripristino e cronologia del modulo attività; stato CRM allineato all'esito Zoom; riduzione punteggi senza persona/segmento verificabili; correzione falsi positivi imprenditore/regex. HEAD `e0b5098` considera prima `published_date` Tavily per la freschezza delle fonti. Modifiche di sorgente, non prove runtime.

### CI

- Main: run #251, ID `43175706330`, SUCCESS sul commit `b2ce72e4212f41334bbbcb542722c380bad29b08`. Validazione statica/type-check del codice di quel commit; non è un test runtime Supabase. I commit main successivi osservati sono documentali.
- Branch PR: run #520, ID `43460040655`, FAILURE sul HEAD `e0b5098` (13 novembre, 16:10:35 UTC). Fallisce lo step `Validate NEXTWAY audit`: `scripts/validate-nextway-audit.mjs` cerca la forma compatta `window.NEXTWAY_LOCAL_ARCHIVE={activate:activateLocalAccount,clear:clearLocalAccount`, mentre il sorgente presenta l'oggetto su più righe. L'asserzione non corrisponde alla formattazione e il processo termina con exit code 1.
- Il log prova il fallimento del test di contratto, non un difetto runtime dell'archivio. Gli step successivi sono SKIPPED, inclusi test Zinzino, controlli locali, `node --check` e `deno check`. Le run PR #510–#519 nell'elenco recente risultano FAILURE; #520 è la più recente esaminata.
- Il test `scripts/test-nextway-company-config.mjs` è presente e copre i nove segmenti e il flusso ricerca/CRM, ma non è stato raggiunto nella run #520. Correggere il test audit senza indebolire l'isolamento e rieseguire la CI completa.

### Supabase — evidenze utente del 12–13 novembre

- Progetto `nextway-platform`, ref `obqwbtlltxjfeirstsya`. Gli esiti seguenti sono output riferiti dall'utente, non una nuova lettura live dell'assistente.
- **P0 Rate Limit e Governance — COMPLETATO E VERIFICATO:** il 13 novembre alle 07:37 l'utente ha eseguito il draft SQL nel Supabase SQL Editor (`Success. No rows returned`). Verifica: Tabella Rate Limit OK; RPC Rate Limit OK; RPC Governance OK; RLS Rate Limit ATTIVA; Accesso RPC Rate Limit OK; Accesso RPC Governance OK. Dal sorgente del draft: `nextway_api_rate_limits`, `nextway_consume_api_rate_limit(text,integer)`, `nextway_get_active_setter_governance(uuid)`.
- **Workspace — COMPLETATO E VERIFICATO per gli output disponibili:** il 13 novembre alle 07:25 l'utente ha confermato workspaces, prompts e prospect criteria presenti con RLS/accesso; il 12 novembre aveva verificato `nextway_workspace_memberships` con RLS attiva, 0 righe, FK a `auth.users` e `nextway_workspaces`, UNIQUE `(workspace_id,user_id)` e vincoli ruolo/stato. Il 13 novembre alle 09:29 ha confermato le policy `nextway_workspace_memberships_admin_all` e `nextway_workspace_memberships_self_read`.
- Le RPC `nextway_activate_workspace_prompt/criteria(uuid,uuid)` erano state verificate il 12 novembre come SECURITY DEFINER, `search_path=pg_catalog, public`, EXECUTE solo `service_role`. `workspace_id` presente su leads, knowledge documents e setter conversations con FK RESTRICT; FK anche su prompts e prospect criteria.
- **Privilegi RPC conversione — COMPLETATO E VERIFICATO per la diagnostica utente del 13 novembre alle 09:36:** claim/finalize/release/guard/set_updated_at EXECUTE solo a `postgres, service_role`; `nextway_has_workspace_access` e `nextway_is_platform_admin` anche ad `authenticated`; nessun EXECUTE a anon/PUBLIC. Anomalia live: `nextway_is_platform_admin()` aveva `search_path=public`. La migrazione branch `20261113110000` fissa `pg_catalog, public`, ma non risulta applicata.
- **Storage — COMPLETATO E VERIFICATO all'ultima lettura utente dell'11 novembre:** `nextway-knowledge` privato, 12 MiB, MIME PDF/DOCX/TXT, 0 oggetti e quattro policy admin authenticated SELECT/INSERT/UPDATE/DELETE. Non ricontrollato il 13 novembre.
- **CRM core:** l'ultima diagnostica registrata (11 novembre) mostrava `nextway_leads` presente con RLS e policy owner/platform_admin; attività e conversion requests assenti in quel momento. Il dump schema-only del 13 novembre fotografa uno stato successivo con 21 tabelle, ma la riconciliazione oggetto-per-oggetto non è finita: non dedurre lo stato corrente di ogni tabella CRM.
- **AI Setter generation:** il preflight utente del 13 novembre alle 07:25 ha trovato la tabella legacy `nextway_setter_generation_requests`, ma senza le colonne legacy attese `user_id` e `lease_expires_at`. La catena successiva usa uno store workspace separato: non applicare cleanup/retention legacy senza riconciliare tabella e firme effettive.

### Conversione Lead → cliente/partner

- La diagnostica live del 13 novembre ha evidenziato che la finalizzazione precedente non bloccava il Lead con `FOR UPDATE` e non verificava l'UPDATE: rischio di conversione non atomica. Nessuna riga di test è stata modificata sul progetto reale.
- Solo sul branch PR, non applicate: `20261113110000` hardening search_path admin; `20261113120000` snapshot immutabile workspace sulla richiesta; `20261113130000` finalizzazione transazionale con partner + membership `invited` oppure cliente + attribuzione workspace; `20261113140000` cancellazione amministrativa controllata; `20261113150000` riallineamento trigger stale-output alla tabella Setter workspace.
- Il piano di concorrenza conversione A–F è preparato ma non eseguito. Richiede staging separato, due sessioni PostgreSQL, fixture sintetiche e nessuna email/account reale. Staging, test runtime, inviti e membership di prova non sono confermati.

### Dump schema-only, baseline e staging

- Il 13 novembre l'utente ha riferito `/tmp/nextway-public-schema.sql`, prodotto con Supabase CLI 3.1.0 dal solo schema `public`: circa 154 KB, 3.615 righe, 0 INSERT/COPY, SHA-256 `5622e4e5864c6860241f04ad6ecff6c08a1d7a61c37a062b50772fa704a9f32d`. Conteggi riportati: 21 tabelle, 22 SECURITY DEFINER, 53 policy RLS, 11 trigger, 48 indici. È schema-only, non backup completo dei dati; nessun restore è stato provato.
- Inventario statico: 31 migrazioni. La DDL originaria delle tabelle core non è nella cronologia Git iniziale; lo snapshot corrente include già modifiche delle migrazioni. Riconciliazione oggetto-per-oggetto, tipi, sequenze, ownership, grant e dipendenze Auth/Storage DA COMPLETARE.
- Il 13 novembre alle 12:08 l'utente ha eseguito `python3 scripts/extract-nextway-core-ddl.py`: "Formato non riconosciuto"; nessun file modificato. Nessun estratto DDL core riuscito confermato.
- Sul branch è presente `scripts/check-nextway-schema-dump.py`, scanner che ignora commenti, stringhe e corpi dollar-quoted e rileva INSERT/COPY a livello statement; il self-test è nel workflow, ma non è stato raggiunto nella run #520.
- Sul branch è presente `supabase/config.toml` con label locale `nextway-staging-prepared`, redirect localhost, signup/anon disabilitati, SMTP locale `local_smtp`, nessun remote e nessun segreto. Non crea uno staging. Il documento readiness sconsiglia `supabase start` sul Mac Intel da 8 GB.
- Staging non creato, nessuna baseline importabile certificata, nessun seed sintetico e nessun test PostgreSQL runtime. Backup completo e restore DA COMPLETARE.

### Mac Intel, Edge Functions e vincoli

- Output utente del 13 novembre alle 07:53: Supabase CLI 3.1.0, Docker 29.9.3, circa 8 GB RAM, architettura Intel; dump schema-only prodotto.
- Output utente serale successivo: `supabase --version` e `brew --version` → `command not found`; installer Homebrew standard rifiutato perché richiede Apple Silicon; `uname -m` → `x86_64`. Discrepanza di PATH/sessione non risolta. `node -v` e `npm -v` non ancora riportati.
- Sei sorgenti nel repository: `nextway-ai-setter`, `nextway-search`, `nextway-workspace-admin`, `nextway-knowledge-upload`, `nextway-knowledge-ingest`, `nextway-conversion-provisioning`. La matrice branch documenta dipendenze e nomi secrets (senza valori): OpenAI per AI Setter, Tavily per search, service-role per funzioni amministrative/Knowledge/conversion.
- Il branch include CORS locale `http://localhost:8000` senza wildcard; il sorgente aggiornato non modifica automaticamente le funzioni remote. Versioni remote, secrets live e CORS remoto non verificati in questo controllo. Nessun deploy effettuato.
- Vincolo utente invariato: nessuna azione Netlify produzione e nessun test con utenti o conversioni reali prima del 4 dicembre 2026. Staging futuro solo con dati sintetici e email sandbox.

### Matrice di stato aggiornata

- MASTER/main, HEAD/blob e inventario GitHub: **COMPLETATO E VERIFICATO**.
- CI main #251: **COMPLETATO E VERIFICATO** per quella run statica/type-check.
- CI PR #520: **BLOCCATO** dall'asserzione audit; gli step successivi sono stati saltati.
- Motore prospect e configurazione Zinzino nel branch: **ESEGUITO MA NON VERIFICATO**; browser e CI sul commit corrente non superati.
- Materiali ufficiali Zinzino/Knowledge Base: **DA COMPLETARE**.
- P0 Rate Limit/Governance: **COMPLETATO E VERIFICATO** sugli output Supabase utente del 13 novembre.
- Workspace/membership/RLS/RPC: **COMPLETATO E VERIFICATO** per gli output utente del 12–13 novembre.
- Bucket Knowledge: **COMPLETATO E VERIFICATO** all'ultima lettura utente dell'11 novembre; 0 oggetti, non ricontrollato oggi.
- Fix live search_path platform admin: **DA COMPLETARE**; migrazione solo branch.
- Migrazioni conversione/cancellazione/Setter del 13 novembre: **ESEGUITO MA NON VERIFICATO** sul branch; nessun runtime.
- Schema CRM live e riconciliazione delle 31 migrazioni: **DA COMPLETARE**.
- Dump schema-only: **COMPLETATO E VERIFICATO** come file locale riferito dall'utente; backup completo/restore: **DA COMPLETARE**.
- Estrazione DDL core: **BLOCCATO** dall'errore di formato.
- Configurazione staging: **ESEGUITO MA NON VERIFICATO** come file branch; progetto e baseline: **DA COMPLETARE**.
- CLI nel Terminale serale: **BLOCCATO** fino a chiarimento della discrepanza con l'output mattutino.
- Deploy Edge Functions: **DA COMPLETARE**.
- Merge PR #1: **BLOCCATO** fino a CI verde, staging e test.
- Netlify produzione/test reali prima del 4 dicembre: **BLOCCATO** per decisione utente.

### Prossimi passi prioritari

1. Correggere il test audit #520 mantenendo i controlli di isolamento e rieseguire la CI completa, inclusi test Zinzino e Deno.
2. Aggiornare la copia locale solo dopo aver verificato lo stato Git; il pull delle 13:42 non prova che sia presente il HEAD remoto delle 16:10 UTC.
3. Acquisire i materiali ufficiali Zinzino e collegare configurazione, criteri e prompt al motore/AI Setter senza inventare dati commerciali.
4. Risolvere l'estrazione DDL core e completare la riconciliazione; non usare lo snapshot corrente come baseline storica senza revisione.
5. Preparare staging isolato con dati sintetici, email sandbox e baseline coerente; eseguire lì i test conversione A–F e multi-workspace.
6. Prima di interventi sul progetto reale, acquisire backup completo e prova restore, preflight aggiornato e autorizzazione specifica. Mantenere il blocco Netlify e test reali fino al 4 dicembre.

### Registro cronologico del MASTER

- 13-11-2026, 19:21 Europe/Rome — aggiornati HEAD/blob main, commit recenti, inventario main/PR, PR #1, CI main #251 e CI PR #520 con causa del fallimento; registrati requisito prospect, nove segmenti Zinzino, P0 Rate Limit/Governance, workspace/membership, audit conversione, dump schema-only, staging e discrepanza CLI Intel. Modificato esclusivamente `MASTER_NEXTWAY.md`; nessuna modifica a codice, database, configurazioni o deploy.


---

## CONTROLLO DI CONTINUITÀ — 13 NOVEMBRE 2026, ORE 19:35 (Europe/Rome)

### Repository, branch e fonti effettivamente controllate

- Recuperato questo MASTER da GitHub `main` prima dell'aggiornamento; blob SHA di partenza: `b1d9af49e44dd471af05b3fca2b6363d4ec658a8`. Il documento esistente è stato preservato integralmente e questa sezione è stata aggiunta in coda.
- HEAD di `main` verificato: `4344bd2a181667ec6e80a704d298625e1321bb85`, commit del 12-11-2026 18:39:25 UTC, messaggio `docs(nextway): record follow-up continuity check`. Il diff del commit modifica soltanto `MASTER_NEXTWAY.md`.
- Ultima GitHub Actions push osservata su `main`: run #251, ID `43175706330`, SUCCESS, sul commit `b2ce72e4212f41334bbbcb542722c380bad29b08`. Non è una validazione delle modifiche più recenti sul branch PR.
- PR #1, `NEXTWAY: verifica integrazione AI Setter governance`: ancora OPEN, DRAFT e NOT MERGED. HEAD del branch `fix/nextway-password-recovery`: `e0b5098f88417597010e5845a61d0c16d65c2689` (13-11-2026 16:10:33 UTC). GitHub riporta 84 file modificati, 10.986 aggiunte e 88 cancellazioni. Il confronto con `main` risulta DIVERGED: 534 commit ahead e 4 behind; il metadato PR riporta `mergeable=false`. Non è stato eseguito rebase, merge o aggiornamento del branch.
- Il repository risulta aggiornato sul branch PR fino al commit sopra indicato; la copia locale dell'utente non è stata letta direttamente. L'utente aveva riferito un `git pull --ff-only` riuscito sul branch `fix/nextway-password-recovery`, da `e8a0a6e` a `69b7426`, con 45 file aggiornati. Questo prova quel pull al momento riferito, non che la copia locale sia successivamente arrivata a `e0b5098`.
- Il connettore GitHub consente di leggere repository, PR, commit, workflow e log. Non è disponibile un connettore Supabase o Netlify; le informazioni live Supabase sotto indicate provengono dai risultati restituiti dall'utente o da precedenti risultati già registrati, non da una nuova connessione diretta.

### Lavoro prodotto sul branch PR il 13 novembre — non ancora in main

Le seguenti attività sono state riscontrate nei commit, nei file e nei documenti del branch `fix/nextway-password-recovery`. Non vanno considerate pubblicate su `main` né attive nel progetto remoto.

**Motore di ricerca prospect e perimetro MVP**
- Creato/aggiornato `docs/NEXTWAY-MVP-SCOPE.md`: il primo MVP è uno strumento commerciale personale, con un solo titolare operativo (platform admin). I prospect acquisiti confluiscono nel suo archivio Lead; selezione, verifica, priorità, contatto, qualificazione e passaggio a Zoom sono gestiti centralmente. Distribuzione automatica dei Lead ai collaboratori, rotazione, dashboard e metriche individuali sono fuori perimetro MVP.
- Il perimetro funzionale comprende ricerca per segmento e area, URL/fonte/evidenza verificabile, classificazione cliente/partner e sottocategorie, recapiti professionali pubblicamente esposti solo se utilizzabili lecitamente, deduplicazione, acquisizione controllata, scoring motivato, messaggi individuali basati su evidenze e gestione degli stati/follow-up.
- La conversazione del 13 novembre ha precisato i target: potenziali clienti e partner; professionisti salute/benessere; networker del wellness; networker di altri settori; imprenditori; persone interessate a un'attività extra. Questa è una specifica di prodotto fornita dall'utente, non una prova che la ricerca reale sia già stata eseguita.
- Su `nextway-motore-ricerca.html` sono stati sviluppati controlli di classificazione degli imprenditori, riduzione dei falsi positivi e regole che impediscono punteggi elevati quando persona e segmento non sono verificabili. L'ultimo commit `e0b5098` aggiunge `published_date`/ `publishedDate` alla lettura dei metadati Tavily per il calcolo della freschezza delle fonti.
- Nella conversazione precedente è stato riportato un esito locale/statico di 5/5 test sul lavoro di classificazione e controllo sintattico PASS. Questo non coincide con l'esito dell'ultima GitHub Actions, che è fallita per un'altra asserzione del validatore audit (vedi sezione CI). Non risulta una ricerca prospect live, un'acquisizione reale o un invio di messaggi eseguito in questo controllo.

**CRM, agenda commerciale e Zoom**
- I commit del branch aggiungono cronologia attività e resa degli esiti, bozze di proposta Zoom contestuali alla conversazione CRM più recente, agenda commerciale complessiva, next-best-action basata sull'esito, priorità ai follow-up in scadenza, inclusione dei Lead sincronizzati non ancora lavorati e collegamento di prenotazione Calendly.
- Sono state corrette l'inizializzazione e la persistenza dell'esito Zoom e l'allineamento dello stato CRM all'esito finale. La regola esplicita dell'utente è: dopo Zoom l'esito è esclusivamente **Interessato** oppure **Non interessato**; non devono partire sequenze o follow-up automatici post-incontro.
- Queste sono modifiche di codice presenti nel branch e controlli statici/unitari riferiti nella cronologia; non dimostrano un ciclo CRM/Zoom verificato su utenti reali o un'integrazione Calendly live.

**Workspace, conversione Partner e staging**
- Corretto sul branch `supabase/functions/nextway-workspace-admin/index.ts` per conservare `invited_by` originario durante l'attivazione della membership, evitando di sostituirlo con l'amministratore attivatore. Il test di sicurezza è stato aggiornato. CI run `43410329154`, commit `6b24979df271df59b19b6c6e624e85f9dc769800`, è stata riportata SUCCESS.
- Preparati una fixture SQL transazionale rollback-only per la cancellazione Partner e il relativo protocollo staging, inclusi retry idempotente, invalidazione claim e gare finalize-vs-cancel/claim-vs-cancel. Le prove SQL e di concorrenza non sono state eseguite perché manca un ambiente staging isolato.
- Aggiunto `supabase/config.toml` con configurazione locale preparata, senza remote/project ref, URL produzione o segreti, e SMTP locale sandbox Mailpit. Test di configurazione statico CI run `43413398397` riportato SUCCESS. Il file non crea né collega un progetto Supabase.
- Preparati manifest baseline, mappa delta migrazioni, inventario oggetti e diagnostiche read-only. La DDL core originaria completa non è disponibile nella cronologia Git esaminata. Il dump locale `/tmp/nextway-public-schema.sql` è uno snapshot dello schema corrente e non è sufficiente, da solo, per ricostruire in sicurezza la baseline pre-migrazioni.
- L'utente ha eseguito lo script di estrazione DDL sul file locale; lo script ha rifiutato il formato perché richiede un dump `pg_dump` testuale/SQL. L'utente ha riferito che nessun file è stato modificato. Baseline SQL non prodotta e confronto DDL non completato.
- Sul branch PR sono presenti le migrazioni `20261113110000_nextway_platform_admin_search_path_hardening.sql`, `20261113120000_nextway_conversion_request_workspace_snapshot.sql`, `20261113130000_nextway_conversion_workspace_finalization.sql`, `20261113140000_nextway_partner_conversion_cancellation.sql` e `20261113150000_nextway_setter_stale_output_trigger_workspace_fix.sql`, oltre alle migrazioni governance e integrità conversione già documentate. Presenza nel repository e test statici non significano applicazione: nessuna di queste nuove migrazioni è stata verificata come applicata al progetto remoto.
- `docs/NEXTWAY-STAGING-READINESS.md` registra che la configurazione CLI è preparata, ma la baseline core resta bloccante. Il Mac Intel da 8 GB è stato giudicato inadatto all'avvio dello stack Supabase full locale. Nessun progetto staging cloud è stato creato.

### GitHub Actions — stato aggiornato della PR

- Ultima run push del branch PR osservata: **#520**, ID `43460040655`, sul commit `e0b5098f88417597010e5845a61d0c16d65c2689`, conclusione **FAILURE**. Il job `validate` si interrompe allo step `Validate NEXTWAY audit`; gli step successivi risultano SKIPPED.
- Il log mostra un'asserzione che cerca il testo `window.NEXTWAY_LOCAL_ARCHIVE={activate:activateLocalAccount,clear:clearLocalAccount...` e non lo trova nel contenuto esaminato di `nextway-ai.html`. È un disallineamento tra aspettativa del test e sorgente corrente da investigare; il solo log non dimostra se sia il test a essere obsoleto o se manchi un'esportazione richiesta.
- Anche la run #519 (ID `43459970766`) risulta FAILURE. La run #520 è l'ultima disponibile al controllo. Non dichiarare la CI del branch verde sulla base dei precedenti successi: i successi delle run precedenti certificano soltanto i rispettivi commit e test.
- La run #251 su `main` resta SUCCESS, ma è precedente alle modifiche del branch PR e non valida il codice del 13 novembre.
- Prossimo intervento di codice, da svolgere separatamente da questo aggiornamento documentale: confrontare l'implementazione corrente dell'archivio locale con `scripts/validate-nextway-audit.mjs`, correggere il contratto test o l'esportazione effettiva senza indebolire i controlli di sicurezza e rilanciare GitHub Actions sul branch.

### Supabase — risultati disponibili e limiti

- **Rate Limit e Governance P0:** secondo il risultato Supabase fornito dall'utente il 13 novembre, tabella Rate Limit OK, RPC Rate Limit OK, RPC Governance OK, RLS Rate Limit ATTIVA, accesso RPC Rate Limit OK e accesso RPC Governance OK. Classificare questi controlli P0 come **COMPLETATO E VERIFICATO** sulla base dell'output ricevuto; non ripeterli senza un cambiamento o un rischio concreto.
- **CRM Lead:** l'ultima diagnostica live eseguita dall'utente restituisce `public.nextway_leads` presente, RLS attiva, FORCE RLS non attivo e quattro policy per `authenticated` (SELECT, INSERT, UPDATE, DELETE) con accesso al proprietario o a `platform_admin`. `public.nextway_lead_activities` e `public.nextway_lead_conversion_requests` risultano assenti al momento della query.
- La query ha anche rilevato che `supabase_migrations.schema_migrations` non è disponibile nel contesto interrogato; non è possibile dedurre da quel risultato lo storico delle migrazioni. La diagnostica è stata corretta per non interrogare quella relazione.
- `supabase/diagnostics/nextway_crm_prerequisites_readonly.sql` è presente nel repository, ma non è stato ricevuto il relativo JSON di esecuzione. Colonne `archived_*`, vincoli status, tabella idempotenza e firme RPC restano **DA COMPLETARE**.
- Nessuna connessione diretta Supabase è stata effettuata in questo controllo. Non sono state applicate migrazioni, eseguiti DDL/DML, creati utenti Auth, inviate email o modificati record/schema del progetto `nextway-platform`.

### Matrice di stato al 13 novembre

- MASTER su `main`, recupero pre-modifica e verifica GitHub: **COMPLETATO E VERIFICATO** al termine di questo aggiornamento.
- Branch PR #1 e confronto con `main`: **COMPLETATO E VERIFICATO** quanto a stato OPEN/DRAFT, head, file modificati e divergenza; merge **BLOCCATO/DA COMPLETARE**.
- Motore ricerca prospect: **ESEGUITO MA NON VERIFICATO** end-to-end; modifiche e test locali/statici riferiti, nessuna ricerca reale o acquisizione verificata.
- Agenda CRM, attività e regola esito Zoom: **ESEGUITO MA NON VERIFICATO** su runtime remoto.
- Correzione audit `invited_by` e test CI relativo: **COMPLETATO E VERIFICATO** staticamente sul commit/run citati; comportamento Auth/membership live **DA COMPLETARE** in staging.
- Rate Limit e Governance P0: **COMPLETATO E VERIFICATO** sulla base del risultato Supabase fornito dall'utente.
- Lead core RLS e policy: **COMPLETATO E VERIFICATO** per la query ricevuta.
- Tabelle attività e richieste conversione CRM: **DA COMPLETARE** (assenti nell'ultima query live).
- Diagnostica prerequisiti CRM: file **COMPLETATO E VERIFICATO** nel repository; esecuzione e JSON **DA COMPLETARE**.
- Configurazione CLI staging: **COMPLETATO E VERIFICATO** come file locale preparato e test statico CI; progetto staging **NON CREATO**.
- Baseline schema-only core: **BLOCCATO** dalla mancanza della DDL originaria completa e dal formato non accettato del dump locale.
- Migrazioni 13 novembre su branch PR: **ESEGUITE NEL REPOSITORY, NON APPLICATE AL DATABASE**; test PostgreSQL/Auth/concorrenza **DA COMPLETARE**.
- CI branch PR al commit `e0b5098`: **BLOCCATA** dalla failure #520 nel validatore NEXTWAY audit.
- Deploy Edge Functions, deploy Netlify e modifiche di produzione: **NON ESEGUITI/DA VERIFICARE**; resta valida la decisione di non effettuare deploy Netlify di produzione prima del 4 dicembre 2026.

### Prossimo passo operativo preciso

1. Risolvere il disallineamento tra `scripts/validate-nextway-audit.mjs` e l'implementazione corrente di `NEXTWAY_LOCAL_ARCHIVE`; mantenere il test rigoroso e rilanciare CI sul branch PR.
2. Ottenere il JSON della diagnostica `supabase/diagnostics/nextway_crm_prerequisites_readonly.sql`; poi completare la riconciliazione CRM senza applicare migrazioni alla cieca.
3. Recuperare un dump schema-only in formato testuale `pg_dump` oppure ricostruire e revisionare la baseline core statement per statement; non trasformare automaticamente lo snapshot corrente in baseline.
4. Solo dopo baseline e test statici verdi, valutare staging isolato e test runtime Auth/PostgreSQL/concorrenza. Non usare `nextway-platform` come staging e non fare merge/deploy in assenza dei gate richiesti.

### Registro cronologico del MASTER

- 13-11-2026, 19:35 Europe/Rome — aggiunti stato GitHub aggiornato di `main` e PR #1, confronto 534 ahead/4 behind, CI #520 FAILURE e dettaglio dell'asserzione audit; sintetizzati i lavori del branch su prospect search, agenda/Zoom, workspace/Partner e preparazione staging; registrati il pull locale riferito, l'errore di formato del dump, i risultati Supabase P0 e CRM e i limiti di verifica. Modificato esclusivamente `MASTER_NEXTWAY.md`.


---

## CONTROLLO DI CONTINUITÀ — 13 NOVEMBRE 2026, ORE 19:49 (Europe/Rome)

### Fonti, repository e stato dei branch

- Recuperato il MASTER da GitHub `main` immediatamente prima della modifica: blob SHA di partenza `db5fe1eb04aab4a658f14dc6373421102ab96418`; 2.754 righe. La sezione è aggiunta in coda, senza riscrivere le registrazioni cronologiche precedenti.
- HEAD di `main` verificato tramite endpoint branch: `7bb8883f3198829511b4d9520591fc36de0cac67`, commit del 13-11-2026 18:40:38 UTC, messaggio `docs(nextway): update MASTER continuity for 13 Nov evening`. Il diff del commit contiene soltanto l'aggiornamento di `MASTER_NEXTWAY.md`; nessuna modifica applicativa è stata rilevata in quel commit.
- PR #1 `NEXTWAY: verifica integrazione AI Setter governance`: OPEN, DRAFT, NOT MERGED; head remoto `e0b5098f88417597010e5845a61d0c16d65c2689` (13-11-2026 16:10:33 UTC); metadato PR: 84 file modificati, 534 commit. Il confronto aggiornato `main...fix/nextway-password-recovery` restituisce DIVERGED, 534 commit ahead e 7 behind; `mergeable=false`. La PR riporta ancora base SHA `a3fbec076221f0f043d60373e2864d7d07db30d7`, mentre il branch `main` è avanzato a `7bb8883`. Non è stato eseguito merge, rebase o aggiornamento del branch.
- Gli 84 file del confronto includono modifiche a workflow, console e motore prospect, script di test, documentazione di baseline/staging, diagnostiche SQL, Edge Functions e migrazioni. I dettagli funzionali già descritti nella sezione delle 19:35 restano riferiti al branch PR, non a `main`; non sono stati promossi in produzione da questo controllo.
- Il connettore GitHub ha consentito lettura di branch, commit, confronto PR, workflow, job e log. Non è disponibile un connettore Supabase o un accesso diretto al progetto Netlify. Sono state considerate le conversazioni e le evidenze effettivamente presenti nel contesto corrente e le note già registrate nel MASTER; non si presume accesso a tutte le chat storiche.

### GitHub Actions e Netlify Deploy Preview

- **PR #1, run #520**, ID `43460040655`, commit `e0b5098`: FAILURE. Il job `validate` fallisce allo step `Validate NEXTWAY audit`; gli step successivi (contratti SQL/sicurezza, controlli UI e type-check Deno) risultano SKIPPED. Il log del job è stato letto integralmente.
- La causa immediata è ora circoscritta e confrontata con i due file del medesimo commit PR:
  - `scripts/validate-nextway-audit.mjs`, blob `200138fab4ebbbaa300a52b0c29fc3ca060d7d0f`, riga 42, richiede con `assert.match` la sequenza senza spazi/newline `window.NEXTWAY_LOCAL_ARCHIVE={activate:activateLocalAccount,clear:clearLocalAccount`;
  - `nextway-ai.html`, blob `99595147ff67e57abb305f306bac797fe10f9d5d`, riga 43, contiene `window.NEXTWAY_LOCAL_ARCHIVE={` e va a capo prima di `activate:activateLocalAccount`.
- Il log conferma quindi un disallineamento di formattazione tra regex e sorgente: il test si aspetta che `activate` segua immediatamente la parentesi graffa, mentre il sorgente introduce un newline. Questo spiega la failure osservata, ma non decide da solo se rendere il test whitespace-tolerant o cambiare il formato sorgente. Non è stato modificato né il test né il codice in questa attività documentale.
- Run #519 (ID `43459970766`) risulta anch'essa FAILURE; non è stata usata come prova della stessa causa senza una revisione separata del suo log. La #520 è l'ultima run PR disponibile nell'elenco controllato.
- **Main, run #251**, ID `43175706330`, SUCCESS sul commit `b2ce72e4212f41334bbbcb542722c380bad29b08`. Job `validate` e tutti gli step elencati risultano SUCCESS, inclusi validatore audit, contratti SQL/sicurezza, controlli UI e cinque type-check Deno. La run è precedente al codice del branch PR e non ne certifica le modifiche.
- Il log #251 riporta avvisi non bloccanti di deprecazione Node.js 20 per alcune GitHub Actions e del modulo Node `punycode`; il job è comunque SUCCESS.
- Nei check associati alla run PR #520 compare anche un controllo Netlify `Pages changed` con esito neutral e una pagina generata in Deploy Preview: `nextway-motore-ricerca.html`, URL `https://deploy-preview-1--misura-test-benessere.netlify.app/nextway-motore-ricerca`. È un'anteprima PR, non prova di deploy Netlify in produzione e non è stata avviata manualmente in questo controllo. Non risulta verificato un deploy di produzione.

### Supabase e CRM — ultimo stato disponibile

- Non è stata effettuata una nuova interrogazione diretta Supabase: il connettore non è disponibile. Resta valido l'ultimo JSON fornito dall'utente per la diagnostica CRM live: `public.nextway_leads` presente, RLS attiva, FORCE RLS non attivo; quattro policy SELECT/INSERT/UPDATE/DELETE per `authenticated`, con accesso al proprietario o a `platform_admin`; `nextway_lead_activities` e `nextway_lead_conversion_requests` assenti al momento della query.
- La relazione `supabase_migrations.schema_migrations` non era disponibile nel contesto SQL e la diagnostica è stata corretta per non dipenderne. Questo non consente di dedurre lo storico delle migrazioni.
- `supabase/diagnostics/nextway_crm_prerequisites_readonly.sql` è presente su `main`; non è ancora stato ricevuto un risultato di esecuzione. Colonne `archived_*`, vincoli degli stati, tabella idempotenza e firme RPC restano DA COMPLETARE. Non applicare le migrazioni CRM sulla sola base del contenuto del repository.
- I risultati utente già registrati su Rate Limit/Governance P0, workspace, membership e Storage restano evidenze storiche riferite alle rispettive date; non sono stati ripetuti né presentati come nuove letture live.

### Matrice di stato al 13 novembre, ore 19:49

- MASTER su `main`, lettura pre-modifica e verifica post-salvataggio: **COMPLETATO E VERIFICATO** al termine di questa attività.
- HEAD main e commit documentale `7bb8883`: **COMPLETATO E VERIFICATO**; commit limitato al MASTER.
- PR #1, stato OPEN/DRAFT/NOT MERGED, confronto 534 ahead/7 behind e 84 file: **COMPLETATO E VERIFICATO** quanto ai metadati GitHub; merge **BLOCCATO** fino a riallineamento, CI verde e gate staging/runtime.
- CI main #251: **COMPLETATO E VERIFICATO** per gli step statici/type-check di quel commit; non è validazione runtime né del branch PR.
- CI PR #520: **BLOCCATO** dal disallineamento regex/newline nel validatore NEXTWAY audit; gli step successivi sono SKIPPED.
- Deploy Preview Netlify PR: **ESEGUITO MA NON VERIFICATO** quanto al comportamento applicativo; GitHub segnala la pagina generata, ma non è stato eseguito un collaudo browser completo. Deploy Netlify produzione: **NON ESEGUITO/DA VERIFICARE**.
- CRM live: **COMPLETATO E VERIFICATO** limitatamente al JSON utente su tabella Lead/RLS/policy e assenza delle due tabelle correlate; prerequisiti CRM completi **DA COMPLETARE**.
- Applicazione migrazioni, test PostgreSQL/Auth/concorrenza, deploy Edge Functions e verifica Netlify produzione: **DA COMPLETARE/BLOCCATO** secondo i gate già registrati.
- Vincolo operativo utente invariato: nessun deploy Netlify di produzione e nessun test con utenti/conversioni reali prima del 4 dicembre 2026. Nessuna modifica live è stata eseguita in questo controllo.

### Prossimo passo operativo preciso

1. Sul branch PR, correggere il contratto del test audit in modo che verifichi l'esportazione senza dipendere da spaziatura/newline, oppure uniformare il sorgente se il formato è un requisito esplicito; non indebolire i controlli di isolamento.
2. Rilanciare la CI completa sul branch e verificare che tutti gli step prima saltati, inclusi i type-check Deno, vengano eseguiti e passino.
3. Eseguire in Supabase la diagnostica read-only `nextway_crm_prerequisites_readonly.sql` e acquisire il JSON; completare la riconciliazione schema prima di proporre migrazioni.
4. Mantenere staging isolato, backup completo/restore verificato e test sintetici come gate prima di qualsiasi migrazione o deploy live.

### Registro cronologico del MASTER

- 13-11-2026, 19:49 Europe/Rome — verificati HEAD main `7bb8883`, stato/confronto PR #1 (534 ahead/7 behind, 84 file), run CI PR #520 e log dettagliato della failure audit, file sorgente e regex responsabili, run main #251 e relativi step, Deploy Preview Netlify segnalata dal check PR; ribaditi i risultati CRM forniti dall'utente e la diagnostica prerequisiti ancora da eseguire. Modificato esclusivamente `MASTER_NEXTWAY.md`; nessuna modifica a codice, database, configurazioni, segreti, deploy o impostazioni.


---

## CONTROLLO DI CONTINUITÀ — 14 NOVEMBRE 2026, ORE 19:23 (Europe/Rome)

### Repository, branch main e fonti verificate

- Recuperato questo MASTER da GitHub `main` prima della modifica: blob SHA di partenza `121add0e3facc9300f3e8874ceb8ebf911a873d3`; documento di 2.809 righe. La nuova registrazione viene aggiunta in coda, preservando il contenuto cronologico esistente.
- HEAD di `main` verificato tramite GitHub: `d8b900cdd6d578f017706a8f6f1be5d9d89600dc`, commit del 13-11-2026 18:54:33 UTC, messaggio `docs(nextway): update MASTER continuity for 13 Nov 19:49`. Nei primi otto commit recenti esaminati, questo resta l'HEAD di `main`; non risultano nuovi commit applicativi su `main` dopo l'ultimo aggiornamento documentale precedente.
- Il branch endpoint riporta `protected=false` per `main` e nessun required status check configurato. È un dato GitHub osservato, non una modifica effettuata. Da considerare nel processo di governance prima di un futuro merge.
- Il connettore GitHub ha permesso di leggere file, branch, commit, confronti PR, workflow run e job. Nell'inventario degli strumenti disponibili in questa sessione non risultano connettori Supabase o Netlify. Non è stato interrogato direttamente il database né il sito Netlify. Sono state usate le evidenze presenti nella conversazione corrente e nel MASTER; non si presume accesso a chat storiche non disponibili.

### Pull request e divergenza dei branch

**PR #1 — NEXTWAY: verifica integrazione AI Setter governance**
- Stato GitHub: OPEN, DRAFT, NOT MERGED; base `main`, head `fix/nextway-password-recovery`.
- Head osservato: `f76044111ae2ecd8c45d23dd8dfdb4c2660c8154`; base SHA ancora riportato dalla PR: `a3fbec076221f0f043d60373e2864d7d07db30d7`.
- Metadati aggiornati: 727 commit, 87 file modificati, 12.159 aggiunte e 109 cancellazioni; confronto con main: DIVERGED, 727 commit ahead e 8 behind; `mergeable=false`.
- Il diff PR include anche `MASTER_NEXTWAY.md` con 1.063 righe aggiunte. Questo è un rischio concreto di conflitto o sostituzione di registrazioni documentali più recenti se la PR venisse integrata senza riconciliazione. Non effettuare merge senza riallineare esplicitamente il MASTER del branch con la versione corrente di `main`.
- Ultimo push workflow individuato sulla head PR #1: run #712, ID `43606004689`, SUCCESS sul commit `f760441`. La run certifica i controlli statici previsti per quel commit, non test runtime Supabase.

**PR #2 — Fix NEXTWAY manual review RPC flag scope**
- Stato GitHub: OPEN, non draft, NOT MERGED; base `fix/nextway-password-recovery` alla head PR #1 `f760441`; head `fix/nextway-manual-review-rpc-scope` a `f542e3c44078d0c55573854f1693ffa98a6294cf`.
- Cinque commit, due file modificati, 83 aggiunte e una cancellazione. Il confronto tra head PR #1 e head PR #2 risulta ahead di cinque commit e behind zero. Il metadato `mergeable=true` vale per questa base branch, non equivale a un merge verso `main`.
- La PR aggiunge `supabase/migrations/20261114161500_nextway_manual_review_rpc_scope.sql` (blob `01321e9a4f1cd6f9916a80699c9207396395db7a`) e aggiorna `scripts/test-nextway-manual-lead-review-sql.mjs` (blob `334d36f23d0b45cda803134ca5e13d42677b1ba7`). La migrazione è esplicitamente candidata e dichiara di non essere applicata senza autorizzazione separata.

### Revisione statica: revisione manuale Lead

- La migrazione candidata PR #1 `20261114150000_nextway_lead_manual_review.sql` (blob `872c9d27b3155c6185952bfdbdd8ccc76ec12efe`) aggiunge `manual_reviewed_at` e `manual_reviewed_by`, impone evidenza di revisione per la qualifica `Qualificato`, introduce un trigger di protezione e una RPC `nextway_confirm_lead_manual_review(uuid)`.
- Le condizioni previste per la qualificazione manuale includono identità confermata e punteggio aggregato minimo di 50; il trigger invalida la revisione se cambiano identità o punteggi. Il sorgente è candidato nel branch PR e non prova che la migrazione sia applicata sul progetto Supabase.
- Nel sorgente originario della RPC viene attivata l'impostazione transazionale `nextway.manual_review_rpc=on` prima dell'UPDATE, ma non viene riportato il reset a `off` prima del ritorno. PR #2 introduce una sostituzione della funzione che disattiva esplicitamente il flag subito dopo l'UPDATE e prima di restituire il JSON. La guardia richiede inoltre il contesto proprietario `postgres`, autenticazione e coerenza dei dati di revisione.
- Il test statico aggiornato verifica l'ordine: attivazione flag, UPDATE protetto, disattivazione flag, return. Questo riduce il rischio che altre istruzioni nella stessa transazione ereditino il flag attivo; il comportamento effettivo resta da validare su PostgreSQL in staging.
- La cronologia PR #2 mostra i commit di correzione del test e del contratto RPC. Non sono state modificate migrazioni, codice applicativo o database in questa attività documentale.

### GitHub Actions — risultati più recenti esaminati

- **PR #2 run #715**, ID `43609280854`, evento pull_request, commit `f542e3c`: SUCCESS. Job `validate` completato; tutti i 44 step funzionali e di validazione elencati dal job sono SUCCESS, inclusi il test del contratto di revisione manuale Lead, i controlli statici SQL/sicurezza/UI, gli script locali e i sei type-check Deno delle Edge Functions.
- **PR #2 run #714**, ID `43609268265`, commit precedente `a61b245`: FAILURE allo step `Validate NEXTWAY manual Lead review contract`; i successivi controlli browser e Deno risultano SKIPPED. La run #715 successiva passa tutti gli step, quindi il problema immediato del test è stato corretto sul commit successivo. Non si deduce da ciò un test runtime.
- **PR #1 run #712**, ID `43606004689`, SUCCESS sul suo head `f760441`.
- **main**: ultima run push osservata resta #251, ID `43175706330`, SUCCESS sul commit `b2ce72e` del 12-11-2026. Non risultano run push più recenti su main nell'elenco controllato. La run #251 non valida i cambiamenti dei branch PR del 14 novembre.
- I risultati CI sono validazioni statiche e type-check. Non dimostrano compilazione/esecuzione delle migrazioni sul database live, isolamento multi-tenant runtime, corretto invio Auth o funzionamento end-to-end del CRM.

### Diagnostica CRM live — risultato fornito dall'utente il 14 novembre

- La query corretta `supabase/diagnostics/nextway_crm_live_status_readonly.sql` è stata aggiornata per non interrogare `supabase_migrations.schema_migrations`, relazione non disponibile nel contesto SQL. Aggiornamento GitHub su main: commit `2876295001c66c7105eba20094bae49b11c48509`; blob finale del file `82be22c8ca93583557be8bdd4e22f9c4c0c67763`.
- L'utente ha eseguito la versione corretta e ha fornito il JSON:
  - `public.nextway_leads`: presente; RLS attivo; FORCE RLS non attivo.
  - Quattro policy per `authenticated`: SELECT, INSERT, UPDATE e DELETE. Le condizioni consentono il proprietario (`owner_profile_id = auth.uid()`) oppure un profilo `platform_admin`. La policy INSERT usa `WITH CHECK`; UPDATE usa sia `USING` sia `WITH CHECK`.
  - `public.nextway_lead_activities`: assente al momento della query.
  - `public.nextway_lead_conversion_requests`: assente al momento della query.
  - `supabase_migrations.schema_migrations`: non disponibile nel contesto interrogato. Lo storico delle migrazioni non è deducibile da questo risultato.
- Questo risultato è una lettura riportata dall'utente; non è un accesso diretto dell'assistente al database. Non sono stati letti o modificati record applicativi.

### Diagnostica prerequisiti CRM — file presente, esecuzione ancora attesa

- Creato su main `supabase/diagnostics/nextway_crm_prerequisites_readonly.sql`, commit `b0034232809b124a1afcbfe352777ba34b0ac6e1`, blob `832d328fd84b0694f7e324866a2db4927ab83dd2`.
- La query restituisce un solo JSON in sola lettura su: colonne `owner_profile_id`, `status`, `created_at`, `archived_at`, `archived_by`, `archive_reason`; vincoli CHECK che contengono `status`; presenza delle tabelle attività, conversion requests e idempotenza; firme e attributo SECURITY DEFINER delle RPC `nextway_create_lead_with_conversation` e `nextway_create_lead_with_conversation_idempotent`.
- Al momento di questo aggiornamento non è stato ricevuto il JSON di esecuzione di tale diagnostica. Colonne archive, vincolo status, tabella idempotenza e firme RPC live restano quindi DA COMPLETARE. Non applicare migrazioni CRM in assenza di questo risultato e dei gate di backup/staging già registrati.

### Matrice di stato al 14 novembre 2026

- MASTER su main, lettura pre-modifica e verifica post-salvataggio: **COMPLETATO E VERIFICATO** per questa operazione documentale.
- HEAD main e cronologia commit recenti: **COMPLETATO E VERIFICATO** per i dati GitHub consultati.
- Protezione branch main: **COMPLETATO E VERIFICATO** come metadato GitHub (`protected=false`, nessun required check).
- PR #1: **BLOCCATO** per divergenza 727 ahead/8 behind, `mergeable=false` e modifica concorrente del MASTER nel diff; non integrata.
- PR #2: **COMPLETATO E VERIFICATO** quanto a metadati, file e CI statica #715; **DA COMPLETARE** per revisione, eventuale integrazione controllata nella PR #1 e test PostgreSQL runtime. Non integrata in main.
- Contratto statico revisione manuale Lead: **COMPLETATO E VERIFICATO** limitatamente al passaggio del test CI #715; migrazioni e comportamento live: **DA COMPLETARE**.
- CRM Lead core RLS/policy: **COMPLETATO E VERIFICATO** limitatamente al JSON fornito dall'utente.
- Tabelle attività e richieste conversione: **DA COMPLETARE** (assenti nell'ultima diagnostica live).
- Diagnostica prerequisiti CRM: file **COMPLETATO E VERIFICATO** nel repository; esecuzione Supabase **DA COMPLETARE**.
- Applicazione migrazioni, test runtime, backup/restore, staging e deploy Edge Functions/Netlify: restano **BLOCCATI/DA COMPLETARE** secondo i gate già registrati. Nessuna modifica live eseguita in questo controllo.

### Prossimo passo operativo preciso

1. Eseguire in Supabase SQL Editor `supabase/diagnostics/nextway_crm_prerequisites_readonly.sql` e acquisire il JSON completo, senza applicare migrazioni.
2. Mantenere PR #2 come proposta separata finché il contratto RPC non è revisionato e la migrazione non è validata su PostgreSQL staging; la CI #715 non è una prova runtime.
3. Prima di qualsiasi merge della PR #1, riallineare il branch con main e riconciliare esplicitamente `MASTER_NEXTWAY.md`, che compare nel diff PR con 1.063 righe aggiunte. Non sovrascrivere la cronologia documentale più recente.
4. Mantenere backup/restore verificato, staging isolato e test sintetici come gate prima di modifiche Supabase o deploy.

### Registro cronologico del MASTER

- 14-11-2026, 19:23 Europe/Rome — aggiornati HEAD main e commit recenti; verificati stato e confronto PR #1/#2, file e migrazione di revisione manuale Lead, run GitHub Actions #712/#714/#715 e relativi risultati; registrato il JSON CRM live fornito dall'utente, la correzione della diagnostica 42P01 e la nuova diagnostica prerequisiti ancora da eseguire; annotati assenza di connettori Supabase/Netlify e protezione branch main disattivata. Modificato esclusivamente `MASTER_NEXTWAY.md`; nessuna modifica a codice applicativo, database, impostazioni, segreti, configurazioni o deploy.


---

## CONTROLLO DI CONTINUITÀ — 15 NOVEMBRE 2026, ORE 19:14 (Europe/Rome)

### Repository, branch main e fonti effettivamente verificate

- Recuperato questo MASTER da GitHub `main` prima della modifica: blob SHA di partenza `37ac329668ea642e9738854db7893d71694069f5`; documento di 2892 righe. L'aggiornamento viene aggiunto in coda senza riscrivere le registrazioni precedenti.
- HEAD di `main` verificato tramite endpoint branch: `1686fd5ec7014479e1a88dc8a614aba0005d8a90`, commit del 14-11-2026 18:25:07 UTC, messaggio `docs(nextway): update MASTER continuity for 14 Nov 19:23`. Il diff di questo commit modifica esclusivamente `MASTER_NEXTWAY.md`. Non risultano nuovi commit su `main` dopo tale aggiornamento documentale.
- I commit recenti consultati confermano la sequenza documentale su `main` (1686fd5, d8b900c, 7bb8883 e precedenti). Le modifiche applicative più recenti osservate sono su branch di pull request, non sul branch principale.
- Il workflow su `main` `.github/workflows/nextway-static-validation.yml` è stato recuperato (blob SHA `07380290955939d265a739fe6ebb2f9cfb766eae`). Il workflow attiva validazioni su push a main e pull request in base ai percorsi dichiarati. Il branch PR #3 propone un'estensione dei percorsi e dei test per il motore prospect.
- L'endpoint Actions filtrato per `branch=main,event=push` restituisce come ultima run push su main la #251, ID `43175706330`, SUCCESS sul commit `b2ce72e4212f41334bbbcb542722c380bad29b08`, creata il 12-11-2026. Non risultano run push più recenti su main nell'elenco restituito. Le run #798 e #799 descritte sotto sono eventi pull_request, non validazioni del branch main.
- Il connettore GitHub ha consentito di leggere file, branch, commit, confronti, pull request, workflow, job e log. Non è disponibile un connettore Supabase o Netlify in questa sessione; non è stato effettuato accesso diretto ai rispettivi servizi. Sono state usate le informazioni della conversazione corrente e le registrazioni già presenti nel MASTER; non si presume accesso a tutte le chat storiche.

### Pull request aperte e relazioni tra branch

Tutte le quattro PR osservate sono OPEN e NOT MERGED. I conteggi seguenti sono metadati GitHub al momento della lettura.

**PR #1 — NEXTWAY: verifica integrazione AI Setter governance**
- URL: https://github.com/servellodm-a11y/misura-test-benessere/pull/1
- OPEN, DRAFT, non merged; base `main`, head `fix/nextway-password-recovery`.
- Head `f76044111ae2ecd8c45d23dd8dfdb4c2660c8154`; base SHA ancora indicato dalla PR `a3fbec076221f0f043d60373e2864d7d07db30d7`, quindi non coincide con l'attuale HEAD main `1686fd5`.
- Metadati PR: 727 commit, 87 file modificati, 12.159 aggiunte e 109 cancellazioni. Il confronto aggiornato `main...fix/nextway-password-recovery` è DIVERGED: 727 commit ahead, 9 behind; GitHub indica `mergeable=false`.
- Rimane il rischio documentale già segnalato: il diff della PR include una versione di `MASTER_NEXTWAY.md` che potrebbe sovrascrivere registrazioni successive su main. Nessun merge o riallineamento è stato eseguito.

**PR #2 — Fix NEXTWAY manual review RPC flag scope**
- URL: https://github.com/servellodm-a11y/misura-test-benessere/pull/2
- OPEN, non draft, non merged; base `fix/nextway-password-recovery` (head PR #1), head `fix/nextway-manual-review-rpc-scope`.
- Head `7451f22b4d04359d4a28f7230a61136fbc971b07`; 28 commit, 7 file modificati, 331 aggiunte e 7 cancellazioni. Il confronto con il branch base restituisce 28 ahead e 0 behind; GitHub indica mergeable=true rispetto a quel base branch, non rispetto a main.
- La proposta riguarda la correzione del perimetro del flag transazionale della RPC di revisione manuale Lead, con relativo test SQL statico. La migrazione resta candidata nel branch PR e non è prova di applicazione sul database live.

**PR #3 — NEXTWAY: migliora qualità e verifica temporale dei prospect**
- URL: https://github.com/servellodm-a11y/misura-test-benessere/pull/3
- OPEN, DRAFT, non merged; base `fix/nextway-manual-review-rpc-scope` (head PR #2), head `feat/nextway-prospect-search-accuracy`.
- Head `786b5e26d3f15696df815ebf03163c6dea9646a5`; 68 commit, 16 file modificati, 711 aggiunte e 37 cancellazioni. Il confronto con il base branch restituisce 68 ahead e 0 behind; mergeable=true rispetto al base branch indicato, non rispetto a main.
- File modificati/aggiunti nel confronto: `nextway-motore-ricerca.html`, `nextway-cloud.js`, `nextway-ai.html`, workflow static validation, test di sincronizzazione Lead e numerosi nuovi test per pipeline, classificazione, contattabilità, deduplicazione, dimensioni di valutazione, provenienza dei campi, copertura ricerca e limiti risultati.
- La descrizione PR dichiara: limite unificato di 10 risultati; copertura di 9 segmenti con query italiane e inglesi; distinzione tra menzioni e interesse esplicito; verifica manuale in caso di segnali temporali discordanti; valutazioni separate di attendibilità fonte, attualità, pertinenza e opportunità; deduplicazione prudente che non fonde record sul solo nome; contattabilità basata su evidenze senza presumere consenso; tracciabilità della provenienza dei campi professionali e località.
- La descrizione PR dichiara inoltre un flusso Ricerca → CRM in cui il risultato resta `research_result` locale finché l'operatore non assegna una categoria valida; la sincronizzazione avviene come Lead `Da approfondire`, senza qualificazione automatica. La qualificazione cloud è descritta in due fasi: prima salvataggio non qualificato, poi RPC `nextway_confirm_lead_manual_review`; identità confermata, punteggio minimo 50 e conferma manuale sono richiesti. Se la RPC fallisce, il cloud resta non qualificato. Queste sono descrizioni della proposta e dei test del branch, non verifiche runtime.
- La PR dichiara che non sono state eseguite ricerche web prospect, non sono stati consumati crediti Tavily e non sono stati modificati dati CRM reali; non è stato eseguito un controllo diretto dei consumi o dei servizi esterni in questa sessione.

**PR #4 — Fix AI Setter retry after prospect creation**
- URL: https://github.com/servellodm-a11y/misura-test-benessere/pull/4
- OPEN, DRAFT, non merged; base `main`, head `fix/nextway-setter-retry-validation`.
- Head `cbcad32999be1d74d52fd2c21fdce9267f68d6b0`; 1 commit, 1 file modificato (`nextway-setter.js`), 19 aggiunte e 0 cancellazioni. Il confronto con main restituisce 1 ahead e 0 behind; GitHub indica mergeable=true, ma la PR è ancora draft.
- File recuperato sul branch PR: blob SHA `33895c175cc4a3690307283f2fd395f4e184092d`. La modifica imposta `form.noValidate = true` durante il submit, sposta la validazione manuale dei campi obbligatori nel percorso di creazione di un nuovo prospect e fa precedere il retry al controllo dei campi che `form.reset()` può avere svuotato. Il ramo retry riutilizza l'ID conversazione e la chiave idempotenza pendenti; pulisce i riferimenti pending solo dopo generazione riuscita.
- La PR non aggiunge un file di test dedicato: il confronto mostra soltanto `nextway-setter.js`. La CI generale superata non costituisce da sola una prova specifica end-to-end del retry AI Setter.

### GitHub Actions — risultati e log esaminati

- **PR #4, run #799**, ID `43732767922`, URL https://github.com/servellodm-a11y/misura-test-benessere/actions/runs/43732767922: SUCCESS sul commit `cbcad32999be`. Job `validate` concluso SUCCESS; 32 step riportati, tutti SUCCESS. Sono passati validatore audit, contratti di sicurezza provisioning/Edge Functions, rate limit e idempotenza SQL, contratti Knowledge Base/Upload/Ingest, workspace, script browser e cinque type-check Deno. Nessuno step del workflow ha un nome che dimostri un test specifico del nuovo retry.
- **PR #3, run #798**, ID `43716121072`, URL https://github.com/servellodm-a11y/misura-test-benessere/actions/runs/43716121072: SUCCESS sul commit `786b5e26d3f1`. Job `validate` concluso SUCCESS; 58 step riportati, tutti SUCCESS. Tra gli step superati: test di classificazione, copertura segmenti, dimensioni di valutazione, deduplicazione prudente, contattabilità, provenienza campi, pipeline di acquisizione con mock, controlli browser e type-check delle Edge Functions, inclusa `nextway-search`.
- La run PR #3 #797, ID `43716080830`, è SUCCESS sul commit `9eee6c60c9cb`; la #796, ID `43715420348`, è SUCCESS sul commit `cd7678b285fa`.
- **Failure intermedia PR #3, run #795**, ID `43715122609`, commit `66c485d90348`: il job fallisce allo step `Validate NEXTWAY Lead sync duplicate reconciliation contract`. Il log mostra una `SyntaxError: Invalid or unexpected token` in `scripts/test-nextway-lead-sync-contract.mjs`, riga 70, nella regex/asserzione con un'interruzione di riga non valida. Il commit successivo `cd7678b` è intitolato `Fix CRM sync contract test line break` e la run #796 sul relativo commit risulta SUCCESS. La correzione osservata riguarda la sintassi del test; non va descritta come correzione di un difetto runtime CRM.
- I log #798 e #799 riportano avvisi non bloccanti relativi alla deprecazione del modulo Node `punycode` e all'esecuzione di alcune GitHub Actions che usano Node.js 20. Le run sono comunque SUCCESS.
- **Main:** ultima run push osservata #251 SUCCESS del 12-11-2026 sul commit `b2ce72e`. Le run PR #798/#799 non validano il branch main e non provano l'applicazione di migrazioni o il comportamento runtime Supabase.

### Supabase, CRM e Netlify — stato invariato, nessuna nuova lettura live

- Nessuna interrogazione diretta Supabase è stata eseguita: il connettore non è disponibile. Resta valido l'ultimo JSON fornito dall'utente e già registrato: `public.nextway_leads` presente con RLS attivo, FORCE RLS non attivo e quattro policy proprietario/`platform_admin`; `nextway_lead_activities` e `nextway_lead_conversion_requests` assenti al momento della query.
- Non è stato ricevuto un nuovo risultato di esecuzione per `supabase/diagnostics/nextway_crm_prerequisites_readonly.sql`. Colonne archive, vincoli di stato, tabella idempotenza e firme RPC live restano DA COMPLETARE. Non dedurre lo stato delle migrazioni dallo storico non disponibile né dalla sola presenza dei file nel repository.
- Nessuna modifica a Supabase, account Auth, record CRM, Storage, RPC, Edge Functions deployate o configurazioni.
- Nessuna lettura diretta Netlify: stato dei deploy live non verificato. Le PR e i workflow letti non dimostrano un deploy in produzione.

### Matrice di stato al 15 novembre 2026

- MASTER su main, lettura pre-modifica e verifica post-salvataggio: **COMPLETATO E VERIFICATO** per questa operazione documentale.
- HEAD main e diff del commit precedente: **COMPLETATO E VERIFICATO**; nessuna modifica applicativa successiva osservata su main.
- PR #1: **BLOCCATO** per divergenza 727 ahead/9 behind, base SHA non allineato all'attuale main, `mergeable=false` e rischio di sovrascrittura del MASTER.
- PR #2: **COMPLETATO E VERIFICATO** quanto a metadati, file e CI statica #715 già documentata nella sezione del 14 novembre; **DA COMPLETARE** per la verifica runtime PostgreSQL e l'integrazione controllata nella catena PR. Resta aperta e non integrata in main.
- PR #3: **COMPLETATO E VERIFICATO** quanto a file, metadati e CI statica #798; **DA COMPLETARE** per revisione funzionale, test runtime, integrazione controllata nella catena PR e verifica live.
- PR #4: **COMPLETATO E VERIFICATO** quanto al diff e alla CI generale #799; **DA COMPLETARE** per un test di regressione specifico del retry e prova browser/runtime; PR ancora draft e non integrata.
- CI statica PR #3 (#798) e PR #4 (#799): **COMPLETATO E VERIFICATO** per gli step effettivamente eseguiti; non equivale a test runtime o deploy.
- CRM live: **COMPLETATO E VERIFICATO** solo per il risultato JSON utente già acquisito; diagnostica prerequisiti e tabelle correlate restano **DA COMPLETARE**.
- Applicazione migrazioni CRM, test PostgreSQL/Auth/concorrenza, backup/restore verificato, staging e deploy Edge Functions/Netlify: **DA COMPLETARE/BLOCCATO** secondo i gate precedenti.
- Nessun codice applicativo, database, impostazione, segreto, configurazione o deploy è stato modificato in questa attività.

### Prossimi passi operativi precisi

1. Eseguire in Supabase la diagnostica read-only `supabase/diagnostics/nextway_crm_prerequisites_readonly.sql` e acquisire il JSON completo; non applicare ancora migrazioni.
2. Per PR #4 aggiungere un test di regressione mirato al caso retry dopo `form.reset()`, dimostrando che l'ID conversazione e la chiave idempotenza sono riutilizzati e che i riferimenti pending non vengono cancellati prima della generazione riuscita.
3. Per PR #3 mantenere obbligatoria la revisione umana; verificare in staging il flusso Ricerca → classificazione → sincronizzazione Lead e la gestione dei conflitti/deduplicazione prima di qualsiasi uso con dati reali.
4. Prima di un merge della catena PR #1/#2/#3, riallineare i branch in modo controllato e riconciliare `MASTER_NEXTWAY.md`; non integrare la versione documentale obsoleta presente nel diff PR #1.
5. Mantenere backup/restore verificato e staging isolato come gate per ogni modifica Supabase o deploy.

### Registro cronologico del MASTER

- 15-11-2026, 19:14 Europe/Rome — verificati HEAD main `1686fd5`, workflow principale e ultima run push main #251; aggiornati metadati e confronti delle PR #1–#4; esaminati i file modificati delle PR #3/#4, le run e i log #795–#799, inclusa la causa della failure sintattica del test Lead sync e il successivo passaggio; registrate le nuove funzionalità di ricerca prospect e la correzione del retry AI Setter distinguendo descrizioni PR, controlli statici e assenza di prove runtime. Modificato esclusivamente `MASTER_NEXTWAY.md`; nessuna modifica a codice applicativo, database, impostazioni, segreti, configurazioni o deploy.

---

## CONTROLLO DI CONTINUITÀ — 16 NOVEMBRE 2026, ORE 19:15 (Europe/Rome)

### Repository e fonti verificate

- Recuperato il MASTER da main immediatamente prima dell'aggiornamento: blob SHA iniziale 7be31e49d5fac678b7db7556a1f23f11abdfe517; documento di 2980 righe. L'aggiornamento viene aggiunto in coda, senza riscrivere le sezioni precedenti.
- HEAD del branch main: 658e5b75face0feeb3ebab6f360fb8afefa70d5a. Il commit è documentale e il relativo diff GitHub contiene esclusivamente MASTER_NEXTWAY.md. Non sono state osservate nuove modifiche applicative su main dopo la baseline applicativa già registrata.
- Il workflow principale .github/workflows/nextway-static-validation.yml su main è stato recuperato (blob SHA 07380290955939d265a739fe6ebb2f9cfb766eae, 133 righe). Le estensioni per la memoria centrale e la configurazione commerciale risultano nei branch PR #12–#14, non ancora in main.
- Il branch endpoint riporta main.protected=false. La lettura dettagliata dell'endpoint branch-protection ha restituito HTTP 403 “Resource not accessible by integration”; pertanto non è stato possibile verificare regole dettagliate o eventuali ruleset a livello repository. Non dedurre da questo solo risultato l'assenza di ogni regola applicabile.
- Il repository è accessibile tramite il connettore GitHub con permessi di lettura e scrittura. In questa sessione non sono disponibili connettori Supabase o Netlify: non è stato effettuato accesso diretto ai database, ai segreti, alle Edge Functions deployate o ai deploy Netlify. Sono state usate le informazioni della conversazione corrente e le registrazioni già presenti nel MASTER; non si presume accesso a tutte le chat storiche.

### Stato GitHub e pull request

- La lettura della raccolta delle PR aperte ha restituito 14 pull request aperte (#1–#14); tutte risultano draft tranne la PR #2. Nessuna delle PR #11–#14 risulta merged.
- PR #1 resta OPEN/DRAFT, non merged e mergeable=false. Il confronto aggiornato con main è DIVERGED: 727 commit ahead e 11 behind. Non è stata eseguita alcuna operazione di riallineamento o merge.
- PR #11 — Add persistent prospect identity memory and query cache: OPEN/DRAFT, non merged, mergeable=false; base fix/nextway-prospect-partial-results-feedback, head feat/nextway-prospect-identity-memory; 10 commit, 3 file, 96 aggiunte e 11 cancellazioni. Propone memoria identità locale account-scoped fino a 500 identità e cache locale delle query riuscite fino a 20 query per 7 giorni. La descrizione PR precisa che la cache evita la chiamata Tavily per query identiche ancora valide, mentre query differenti possono comunque consumare unità prima della deduplicazione dei risultati. Non è una memoria cloud condivisa.
- PR #12 — Add workspace-scoped central prospect identity archive and query cache: OPEN/DRAFT, non merged; base PR #11, head feat/nextway-prospect-identity-memory-sql; 32 commit, 6 file, 509 aggiunte e 2 cancellazioni; GitHub indica mergeable=true rispetto al base branch della PR, non rispetto a main. Aggiunge la migrazione candidata 20261116100000_nextway_prospect_identity_memory.sql, documentazione e contratti statici. La migrazione prepara nextway_prospect_identity_archive e nextway_search_query_cache, entrambe workspace-scoped e con RLS. Le impronte identità sono hash SHA-256; i dati di evidenza e gli eventuali recapiti professionali pubblici sono campi distinti. La cache è indicizzata per workspace, impronta query, segmento, mercato e provider, con massimo 10 risultati e TTL massimo di 7 giorni. Gli utenti autenticati hanno lettura controllata, non scrittura diretta; la persistenza cache è riservata a RPC server-side con ruolo service_role. Nessun backfill, seed o import di Lead è previsto dalla migrazione.
- PR #13 — Connect NEXTWAY search to central prospect memory and query cache: OPEN/DRAFT, non merged; base PR #12, head feat/nextway-central-prospect-memory-integration; 196 commit, 9 file, 1.452 aggiunte e 191 cancellazioni; mergeable=true rispetto al base branch PR #12. Aggiunge 20261116120000_nextway_prospect_identity_memory_rpcs.sql e 20261116130000_nextway_list_accessible_workspaces.sql, modifica supabase/functions/nextway-search/index.ts e l'interfaccia del motore. Le RPC candidate includono nextway_lookup_prospect_crm_matches, nextway_merge_prospect_identity, nextway_check_prospect_memory_ready e nextway_list_accessible_workspaces. La ricerca cloud proposta verifica workspace e membership, controlla corrispondenze CRM, consulta la cache prima della chiamata al provider e usa scritture server-side protette per cache e merge identità. La migrazione di lookup CRM richiede esplicitamente le colonne workspace_id e source_url in public.nextway_leads, oltre agli helper di autorizzazione workspace: questi prerequisiti non sono ancora stati verificati sul database live in questa sessione.
- PR #14 — Load commercial configuration from each NEXTWAY workspace: OPEN/DRAFT, non merged; base PR #13, head feat/nextway-workspace-commercial-config; 37 commit, 14 file, 1.195 aggiunte e 32 cancellazioni; mergeable=true rispetto al base branch PR #13. Aggiunge 20261116140000_nextway_workspace_commercial_config.sql, nextway-workspace-commercial-config.js, docs/companies/zinzino/workspace-commercial-settings.json, documentazione e test; modifica nextway-admin.html/js, nextway-motore-ricerca.html e nextway-search/index.ts. La RPC candidata nextway_get_workspace_commercial_config(uuid) legge solo settings.commercial di un workspace attivo e richiede autenticazione e ruolo/membership ammessi; la normalizzazione browser blocca configurazioni mancanti o incomplete, senza fallback silenzioso a un altro brand. L'interfaccia admin propone un controllo di readiness e la gestione esplicita della configurazione, non una modifica già eseguita sul database.
- Il confronto del branch head PR #14 feat/nextway-workspace-commercial-config con main è DIVERGED: 1.110 commit ahead e 11 behind. GitHub indica mergeable rispetto al base PR #13, non rispetto a main. Nel confronto con main compare anche una versione di MASTER_NEXTWAY.md con 1.063 righe aggiunte: permane il rischio di sovrascrivere la cronologia documentale se la catena viene integrata senza riconciliazione.
- PR #11–#14 costituiscono una catena dipendente (#11 → #12 → #13 → #14). Non vanno considerate quattro modifiche indipendenti né integrate fuori ordine. Nessun merge, update branch o modifica ai branch è stato eseguito in questa attività.

### GitHub Actions — run e log esaminati

- PR #12, run #896, ID 43833879826, commit ccb4608878043130894c6b96d4a6741322302799: SUCCESS; job validate, 61 step completati, nessuno fallito. Il log riporta 14 controlli per memoria identità/cache e il contratto SQL/RLS della migrazione. Il test d'integrazione centrale in questa fase dichiara esplicitamente il rinvio alla PR dipendente #13.
- PR #13, run #940, ID 43920704576, commit d1c4f0cd710482db97c49ce71bd2f062a5a29115: SUCCESS; job validate, 61 step completati, nessuno fallito. Il log conferma il passaggio del contratto d'integrazione memoria centrale/duplicati CRM e il type-check Deno della Edge Function di ricerca.
- PR #14, run #941, ID 43920798322, commit 9e1a5a9ea348daca7174c12607130eb10768f342: SUCCESS; job validate, 62 step completati, nessuno fallito. Il log riporta NEXTWAY workspace commercial config: 25+ contract assertions passed, i contratti memoria centrale e il type-check della Edge Function di ricerca.
- Le tre run sono controlli CI sui rispettivi branch PR: test statici/di contratto, script locali e type-check. Non dimostrano applicazione delle migrazioni, RLS effettivo sul database live, funzionamento runtime con utenti/workspace reali, chiamate Tavily/OpenAI o deploy.
- I log riportano ancora avvisi non bloccanti: deprecazione del modulo Node punycode e avviso di deprecazione del runtime Node.js 20 per alcune GitHub Actions. Le run sono comunque SUCCESS.
- L'ultima run push su main restituita dalla raccolta Actions è ancora la #251, ID 43175706330, SUCCESS sul commit b2ce72e4212f41334bbbcb542722c380bad29b08, del 12-11-2026. Le run #896/#940/#941 sono eventi PR e non aggiornano la validazione del branch principale.

### Configurazione commerciale Zinzino — proposta su PR #14

- Il file docs/companies/zinzino/workspace-commercial-settings.json è stato recuperato dal branch PR #14 e analizzato: schema versione 1, 9 segmenti, 45 query italiane e 45 query inglesi. La configurazione include termini del brand, canali di approfondimento e regole di conformità.
- I cinque gruppi di materiali ufficiali (catalogo prodotti, piano compensi, formazione prodotto, linee guida compliance e presentazione brand) risultano tutti marcati da_caricare. Il modello vieta di inventare prezzi, commissioni, qualifiche, risultati o claim medici e distingue il sito generale dal sito replica personale Zinzino.
- Il JSON è un modello/seed documentale nel branch PR: non prova che esista un workspace Zinzino configurato su Supabase, che il seed sia stato caricato o che la RPC sia stata applicata. Nessun workspace, membership o setting è stato creato/modificato.

### Supabase e stato CRM — fatti live forniti dall'utente e limiti

- Ultimo risultato live fornito dall'utente nella conversazione del 16-11-2026: public.nextway_leads esiste, RLS è attivo, FORCE RLS è false e sono presenti quattro policy SELECT/INSERT/UPDATE/DELETE per proprietario o platform_admin. Nello stesso risultato nextway_lead_activities e nextway_lead_conversion_requests risultano assenti.
- La diagnostica supabase/diagnostics/nextway_crm_prerequisites_readonly.sql non ha ancora un risultato di esecuzione comunicato in questa sessione. Colonne archive, vincoli degli stati, tabella idempotenza, firme RPC e in particolare nextway_leads.workspace_id/source_url restano da verificare sul live.
- Il riferimento precedente a supabase_migrations.schema_migrations ha generato l'errore PostgreSQL 42P01; la diagnostica CRM live è stata corretta per non dipendere da quella relazione assente. Non usare l'assenza della tabella di storico come prova che una migrazione sia o non sia stata applicata.
- Le migrazioni 20261116100000, 20261116120000, 20261116130000 e 20261116140000 sono candidate presenti nei branch PR #12–#14. Non sono state applicate in questa attività e non esiste una verifica live della loro applicazione.
- La Edge Function nextway-search modificata nelle PR #13/#14 non è stata deployata da questa sessione. La presenza e la corretta configurazione dei segreti server richiesti dal codice candidato non sono state verificate; nessun valore segreto è stato letto o riportato.
- Nessun accesso diretto a Supabase o Netlify è disponibile tramite i connettori di questa sessione. Lo stato dei deploy, delle variabili ambiente e dei dati operativi rimane non verificato.

### Matrice di stato al 16 novembre 2026

- HEAD main, commit documentale e recupero pre/post modifica del MASTER: COMPLETATO E VERIFICATO.
- Ultima run push main #251: COMPLETATO E VERIFICATO per il risultato CI registrato; è una run del 12 novembre e non copre le nuove PR.
- PR #11 memoria locale: ESEGUITO MA NON VERIFICATO a livello runtime; PR aperta draft e mergeable=false.
- PR #12 schema memoria centrale/cache e contratti CI #896: COMPLETATO E VERIFICATO per i controlli statici; DA COMPLETARE per revisione SQL/runtime e applicazione autorizzata.
- PR #13 RPC/Edge Function/lookup CRM e CI #940: COMPLETATO E VERIFICATO per i controlli statici/type-check; DA COMPLETARE per verifica dei prerequisiti live, test PostgreSQL/RLS multi-workspace e deploy controllato.
- PR #14 configurazione commerciale workspace e CI #941: COMPLETATO E VERIFICATO per i contratti statici; DA COMPLETARE per revisione runtime, verifica membership, caricamento documenti ufficiali e configurazione effettiva di un workspace.
- Catena PR #11–#14 verso main: BLOCCATO fino a riallineamento controllato, revisione delle dipendenze, risoluzione della divergenza e riconciliazione del MASTER.
- Diagnostica CRM prerequisiti Supabase: DA COMPLETARE; nessun risultato live ricevuto.
- Applicazione migrazioni, test runtime PostgreSQL/RLS, backup/restore verificato, staging e deploy: DA COMPLETARE/BLOCCATO secondo i gate già registrati.
- Nessuna modifica a codice applicativo, database, impostazioni, segreti, configurazioni o deploy è stata effettuata in questa attività.

### Prossimi passi operativi precisi

1. Eseguire in Supabase SQL Editor supabase/diagnostics/nextway_crm_prerequisites_readonly.sql e acquisire il JSON completo. In particolare verificare che nextway_leads.workspace_id e source_url esistano prima di considerare applicabile la migrazione di lookup CRM della PR #13.
2. Revisionare nell'ordine le migrazioni candidate #12 → #13 → #14 e le relative RPC/policy, usando la baseline reale del database; non applicare le migrazioni finché i prerequisiti non sono confermati e il test PostgreSQL isolato non è disponibile.
3. Mantenere la catena PR #11 → #12 → #13 → #14 separata da main; prima di qualunque merge, aggiornare i branch in modo controllato e riconciliare il MASTER, che compare nel diff della catena con una versione più vecchia.
4. Prima di attivare la configurazione Zinzino, caricare e versionare i materiali ufficiali Italia mancanti; mantenere disabilitata ogni inferenza di prezzi, compensi, claim o caratteristiche non documentate.
5. Aggiungere/mantenere test runtime per isolamento tra workspace, viewer/member/manager/admin, duplicati CRM, concorrenza del merge e cache scaduta; i test CI attuali sono statici/contrattuali e non sostituiscono tali prove.

### Registro cronologico del MASTER

- 16-11-2026, 19:15 Europe/Rome — recuperato il MASTER da main con blob SHA iniziale 7be31e49d5fac678b7db7556a1f23f11abdfe517; verificati HEAD main 658e5b7 e diff del commit documentale; esaminati PR aperte #1–#14, confronti main/branch, file e migrazioni delle PR #12–#14, configurazione commerciale Zinzino, workflow e log GitHub Actions #896/#940/#941. Registrati i nuovi livelli di memoria prospect workspace-scoped, le RPC di integrazione/lookup CRM, il caricamento della configurazione commerciale per workspace e i limiti delle verifiche statiche rispetto al runtime. Aggiornato lo stato dei prerequisiti live, delle dipendenze PR e dei rischi di merge del MASTER. Modificato esclusivamente MASTER_NEXTWAY.md; nessuna modifica a codice applicativo, database, impostazioni, segreti, configurazioni o deploy.

---



### Conferma operativa Fast Start Zinzino — 17 novembre 2026
- Il titolare del progetto conferma che la sequenza Fast Start attualmente applicata è: 4 punti cliente; 2 Partner con Ultimate Partner Kit (uno a sinistra e uno a destra); duplicazione dei due Partner; ulteriori 10 punti cliente (4 + 6).
- Questa sequenza è stata registrata nella guida italiana, nel confronto documentale e nella base commerciale JSON come conferma operativa dell'utente per NEXTWAY, non come attestazione aziendale indipendente.
- Il master EU 2025 resta il riferimento ufficiale assunto per NEXTWAY sulla base della conferma dell'utente. Le condizioni dei bonus Fast Start 60/90 giorni restano subordinate al regolamento della campagna specifica.
- I calcoli automatici di commissioni e qualifiche restano disabilitati finché le restanti regole e formule non sono state strutturate e testate.

## 17 novembre 2026 — Riconciliazione catena prospect e configurazione commerciale

### Stato GitHub e integrazione
- La catena autorizzata PR #9 → #11 → #12 → #13 → #14 è stata integrata in sequenza nei rispettivi branch dipendenti. PR #10 resta aperta in bozza ed è esclusa.
- Il branch cumulativo `feat/nextway-central-prospect-memory-integration` contiene anche la correzione completa PR14 del collegamento CRM → memoria centrale, commit `2c920cc21559b00c587fb1e3da80fde689b10a63`.
- La CI statica sul commit correttivo è risultata SUCCESS; sono stati ripristinati i file della patch PR14 che in precedenza erano incompleti.
- Il confronto con `main` ha evidenziato una divergenza storica: il branch contiene 118 file modificati rispetto alla base comune; `main` ha aggiornato anche questo MASTER. Non effettuare merge diretto o forzato.
- Per la riconciliazione è stata aperta PR #15 in bozza verso `main`: https://github.com/servellodm-a11y/misura-test-benessere/pull/15. Nessun merge su `main` è stato eseguito.
- Il MASTER viene riallineato alla versione corrente di `main`, conservando la cronologia canonica più recente e aggiungendo questo aggiornamento operativo; la versione storica più vecchia del branch non deve sovrascrivere gli aggiornamenti di `main`.

### Database e Edge Function — fatti confermati dall'utente
- Il 17 novembre l'utente ha eseguito con successo, in ordine, le cinque migrazioni: `20261116100000_nextway_prospect_identity_memory.sql`, `20261116120000_nextway_prospect_identity_memory_rpcs.sql`, `20261116130000_nextway_list_accessible_workspaces.sql`, `20261116140000_nextway_workspace_commercial_config.sql` e `20261116150000_nextway_confirm_prospect_crm_acquisition.sql`. Ogni esecuzione ha restituito `Success. No rows returned`.
- La Edge Function `nextway-search` è stata pubblicata con successo sul progetto Supabase `obqwbtlltxjfeirstsya`; script bundle 77 kB. Non è stato effettuato deploy Netlify.
- Test locali eseguiti sul branch cumulativo: conferma acquisizione CRM 11 asserzioni; semantica stato acquisizione 9; acquisizione workspace/CRM 9; configurazione aziendale PASS; persistenza storico ricerche PASS; `node --check nextway-cloud.js` e `git diff --check` senza errori.
- Questi test sono statici/contrattuali: non equivalgono a una prova end-to-end della ricerca con provider esterno o di un flusso CRM con dati reali.

### Stato operativo e vincoli
- Database e Edge Function per la catena prospect: COMPLETATI secondo gli esiti comunicati dall'utente.
- Test locali contrattuali della catena CRM/acquisizione/configurazione: COMPLETATI E SUPERATI.
- PR #15 verso `main`: APERTA IN BOZZA; riconciliazione e merge restano da completare dopo risoluzione della divergenza e verifica CI.
- Ricerca end-to-end: DA TESTARE in ambiente controllato senza consumo di crediti a pagamento e senza utenti/conversioni reali.
- Configurazione effettiva del workspace Zinzino, creazione/attivazione workspace e caricamento dei materiali ufficiali: da confermare separatamente; non dedurre che il seed sia già stato scritto su Supabase.
- Il deploy Netlify in produzione resta sospeso fino al 4 dicembre 2026. Nessun test con utenti o conversioni reali prima di tale data. Nessun provider a pagamento o credito Tavily deve essere attivato senza autorizzazione esplicita.
- Backup locale PR14 conservato nello stash Git `NEXTWAY backup locale PR14 prima deploy`; non eliminarlo né applicarlo finché non è stato verificato che la copia remota riconciliata sia completa.

---

## 17 novembre 2026 — Esito integrazione PR #16

### Integrazione GitHub
- PR #16 — `NEXTWAY: integrazione controllata CRM, memoria prospect e configurazione commerciale`: COMPLETATA E MERGED su `main` il 17-11-2026 alle 09:14 UTC, con strategia squash.
- Commit risultante: `b6f519aea7c7862bf456b62b451ed4503c67075b`. Commit sorgente PR: `e40a0ddfc9d8e9885cfb4dedb7391596523400cb`.
- 118 file integrati; PR #10 resta esclusa. PR #15 è una precedente proposta duplicata e resta aperta/non integrata: non usarla per ulteriori merge.
- GitHub Actions sulla PR #16: run #956, job `validate`, stato `completed`, conclusione `success`. La run è precedente al merge e certifica i controlli statici/contrattuali e il type-check, non il runtime.

### Confini operativi e prossime attività
- Nessun deploy Netlify o altro deploy di produzione è stato eseguito con il merge. Il vincolo di sospensione Netlify fino al 4 dicembre 2026 resta attivo.
- Le cinque migrazioni prospect/workspace e la Edge Function `nextway-search` risultano già eseguite secondo gli esiti comunicati dall'utente il 17 novembre; non ripeterle.
- Ricerca end-to-end, controllo del workspace Zinzino realmente attivo e caricamento dei materiali ufficiali restano DA COMPLETARE/DA VERIFICARE. I materiali ufficiali nel JSON sono ancora marcati `da_caricare`; non presumere che siano presenti in Supabase.
- Prima di testare la ricerca, usare solo un ambiente controllato e verificare il provider configurato e il costo delle chiamate; nessun credito Tavily a pagamento senza autorizzazione. Nessun test con utenti o conversioni reali prima del 4 dicembre 2026.
- Il merge integra il codice in `main`, ma non prova che il sito Netlify pubblicato contenga il codice aggiornato né che il flusso funzioni end-to-end.


## 17 novembre 2026 — Allineamento stato canonico dopo merge PR #16

### Stato verificato su GitHub
- PR #16 è stata unita a `main` con squash: commit `b6f519aea7c7862bf456b62b451ed4503c67075b`.
- La validazione GitHub Actions successiva al merge è la run #957 sul commit esatto `b6f519aea7c7862bf456b62b451ed4503c67075b`: `completed / success`. Questa è una verifica CI del workflow, non una prova runtime end-to-end.
- PR #15, duplicata e superata dalla PR #16, è stata chiusa senza merge il 17-11-2026. Non riaprirla e non usarla per ulteriori integrazioni.
- PR #10 resta esclusa dall'integrazione, secondo la decisione esplicita dell'utente.

### Correzione delle informazioni storiche
- Le sezioni precedenti che descrivono PR #15 come aperta, PR #16 come non ancora eseguita o la catena #11–#14 come non integrata sono registrazioni storiche e non rappresentano lo stato corrente.
- La baseline corrente del codice è `main` al commit `b6f519aea7c7862bf456b62b451ed4503c67075b`, con CI post-merge verde.
- Le cinque migrazioni prospect/workspace e la Edge Function `nextway-search` risultano già applicate/deployate secondo gli esiti confermati dall'utente; non ripeterle.

### Lavori ancora aperti e limiti
- Workspace Zinzino Italia: NON confermato creato nel database. La configurazione JSON e i controlli statici sono nel repository, ma il record workspace e il salvataggio della configurazione effettiva richiedono una sessione amministrativa Supabase.
- Documentazione ufficiale Zinzino: i cinque materiali previsti risultano ancora `da_caricare`; non attivare il workspace finché non sono caricati e approvati.
- Ricerca reale end-to-end, comportamento runtime CRM e isolamento multi-workspace: DA COMPLETARE in ambiente controllato; i test statici/contrattuali non provano il funzionamento end-to-end.
- L'accesso locale `http://localhost:8000/nextway-admin.html` è risultato non raggiungibile (`ERR_CONNECTION_REFUSED`), quindi l'operazione amministrativa non è stata eseguita.
- Nessun deploy Netlify di produzione prima del 4 dicembre 2026; nessun test con utenti o conversioni reali prima di tale data; nessun credito Tavily a pagamento senza autorizzazione esplicita.

### Prossima priorità
1. Mantenere la documentazione e il codice su `main` coerenti con lo stato reale, evitando altre verifiche ripetitive già superate.
2. Individuare un percorso amministrativo già disponibile e sicuro per creare il workspace Zinzino senza deploy Netlify, senza esposizione di chiavi e senza richiedere al cliente operazioni da Terminale.
3. Solo dopo accesso amministrativo, creare il workspace in bozza, salvare la configurazione, caricare i cinque documenti ufficiali, eseguire il preflight e valutare l'attivazione.

## 17 novembre 2026 — Correzioni AI Setter e riordino PR storiche

### Correzioni integrate
- PR #17: corretto il retry AI Setter dopo la creazione del prospect. La validazione HTML nativa viene disattivata nel submit handler e i campi essenziali sono validati manualmente nel percorso di nuova creazione. Merge squash: `b45667960dc73adf9e97008443f6644603e5fa0f`.
- PR #18: gestione esplicita degli errori upstream AI Setter: quota/credito esaurito (402), rate limit temporaneo (429), autorizzazione non valida (502 con messaggio amministrativo), altri errori provider (502); logging limitato a stato e codice. Aggiunto test contrattuale e allineato il controllo audit al logging sicuro. Merge squash: `1c54f9e6bd61ebc70f51067d5dc25eba61644b12`.
- CI PR #17: run #958 completata con successo.
- CI PR #18: run #961 completata con successo.
- CI post-merge main: run #962 completata con successo.
- PR #4, #5 e #6 chiuse come superate/duplicate dopo integrazione delle rispettive correzioni nelle PR #17 e #18.

### Stato PR storiche ancora da valutare
- PR #1, #2, #3, #7 e #8 restano aperte. Non chiudere o integrare finché non è verificata la copertura completa delle rispettive modifiche su `main`.
- PR #10 resta esclusa per decisione dell'utente.
- PR #15 resta chiusa; PR #16 resta integrata.

### Confini operativi invariati
- Nessun deploy Netlify in produzione prima del 4 dicembre 2026.
- Nessun test con utenti reali o conversioni reali prima del 4 dicembre 2026.
- La correzione upstream della PR #18 è nel codice GitHub, ma la Edge Function non è stata ridistribuita: il comportamento runtime del servizio resta da aggiornare con un deploy Supabase autorizzato e controllato.

### Nota di sicurezza — manual review RPC
- La migrazione `20261114161500_nextway_manual_review_rpc_scope.sql` è presente nel repository come **candidate migration** e dichiara esplicitamente di non applicarla senza autorizzazione separata.
- Non risulta tra le cinque migrazioni Supabase applicate il 17 novembre. Non è stata eseguita in questa sessione.
- La PR #2 resta aperta: il suo branch contiene versioni differenti di file già evoluti su `main`; non va integrata integralmente né chiusa finché non si chiarisce se la correzione di scope sia necessaria e compatibile con lo stato effettivo del database.

## 17 novembre 2026 — Chiusura PR storiche dopo verifica di copertura

### PR storiche riconciliate
- PR #1 chiusa come superata: tutti gli 87 percorsi toccati risultano presenti su `main`; i test associati sono richiamati dal workflow CI corrente. Non è stato eseguito il merge del branch storico, che diverge dalla storia squash di `main`.
- PR #2 chiusa come superata: import sicuro, reset dell'attestazione di revisione, sincronizzazione e risoluzione conflitti sono presenti nel codice e nei test su `main`. La candidate migration `20261114161500_nextway_manual_review_rpc_scope.sql` resta non applicata e richiede autorizzazione separata.
- PR #3 chiusa come superata: otto test di classificazione, qualità, evidenze, deduplicazione, contattabilità e pipeline di acquisizione sono presenti e inclusi nella CI; le relative funzionalità sono presenti nel motore corrente.
- PR #7 chiusa come superata: esecuzione esplicita batch delle cinque query presente nel motore; test search contract e coverage inclusi nella CI.
- PR #8 chiusa come superata: fallback organizzazione/brand durante la cattura CRM presente in `nextway-cloud.js`; gestione dei risultati parziali e test di acquisizione presenti.
- PR #4, #5 e #6 chiuse dopo integrazione delle correzioni nelle PR #17 e #18.
- PR #10 resta esclusa per decisione dell'utente. PR #15 resta chiusa. PR #16, #17 e #18 integrate.

### Stato di sicurezza e rilascio
- La chiusura delle PR storiche non ha eseguito merge aggiuntivi, migrazioni o deploy.
- La candidate migration manual-review scope non è applicata; non dichiarare concluso il controllo runtime del flag RPC.
- Il codice di gestione errori upstream AI Setter della PR #18 è su GitHub `main`, ma la Edge Function Supabase non è stata ridistribuita.
- Nessun deploy Netlify prima del 4 dicembre 2026; nessun test con utenti reali o conversioni reali prima della stessa data.


## 17 novembre 2026 — Stato aggiornato PR #19 e PR #20

### Correzioni di sicurezza integrate e applicate
- PR #19 integrata su `main`: commit squash `3385663b7bc8f4555e27e1ffc356aa789b39bd6d`. Registra la correzione del `search_path` di `public.nextway_set_lead_updated_at()`, già applicata e verificata su Supabase.
- PR #20 integrata su `main`: commit squash `0591bb6d59b3b1fc6bfe76745d88216fe0a15400`. Registra la correzione del `search_path` di `public.nextway_is_platform_admin()` e dell'overload SMALLINT di `public.nextway_save_ai_analysis(...)`, già applicata e verificata su Supabase con `proconfig={search_path=pg_catalog, public}`.
- CI PR #20: run #965 completata con esito SUCCESS; tutti gli step del job `validate` risultano completati con successo.
- Il workflow corrente è configurato per eventi pull_request; il connettore non ha restituito un run post-merge associato al commit di merge. Non dichiarare una CI post-merge per PR #20.
- Le migrazioni applicate sul progetto Supabase sono registrate nel ledger con versioni `20261117114333` e `20261117123426`.
- La PR #20 non modifica dati applicativi né il comportamento autorizzativo delle funzioni.

### Baseline aggiornata
- `main` include PR #19 e PR #20 oltre alle integrazioni precedenti.
- PR #10 resta esclusa per decisione esplicita dell'utente.
- Le candidate migration per manual review restano non applicate e richiedono autorizzazione separata.
- Nessun deploy Netlify di produzione e nessun test con utenti o conversioni reali prima del 4 dicembre 2026.

### Verifiche ancora necessarie, senza interventi distruttivi
- Esaminare l'overload legacy INTEGER di `public.nextway_save_ai_analysis`, distinto dall'overload SMALLINT corretto nella PR #20. Risulta avere `search_path` vuoto: prima di modificarlo occorre accertare dipendenze, chiamanti e compatibilità. Non eliminarlo né alterarne i grants senza analisi.
- Il workspace Zinzino Italia non risulta ancora creato: la creazione richiede la sessione amministrativa autenticata nell'interfaccia. La configurazione nel repository non equivale a un workspace salvato nel database.


### 17 novembre 2026 — Esito audit overload legacy AI analysis
- Confrontati i due overload di `public.nextway_save_ai_analysis` direttamente su Supabase.
- Overload SMALLINT (8 argomenti): è quello aggiornato, con `search_path=pg_catalog, public`; mantiene controllo autenticazione, ownership/admin, lock del Lead, punteggi e qualificazione.
- Overload INTEGER (8 argomenti, ordine parametri differente): è legacy, `SECURITY DEFINER`, con `search_path=''` e grants a `authenticated` e `service_role`. Il corpo usa riferimenti espliciti `auth.uid()`, `public.nextway_leads`, `public.profiles` e `public.nextway_ai_analyses`; le funzioni e le tabelle applicative sono quindi qualificate per schema e le funzioni built-in restano risolvibili tramite `pg_catalog`. Il percorso vuoto è una scelta di hardening e non va sostituito automaticamente.
- La query `pg_depend` non ha restituito dipendenze catalogate da altri oggetti per nessuno dei due overload; questo non prova l'assenza di chiamanti dinamici lato client.
- Nessuna modifica o revoca è stata eseguita sull'overload INTEGER. Non eliminarlo né cambiarne i grants senza prima identificare eventuali chiamanti runtime.


---

## 17 novembre 2026 — Raccolta fonti commerciali ufficiali Zinzino Italia

### Lavoro documentale su PR #21
- Creato il registro `docs/companies/zinzino/official-source-registry.md` sul branch `docs/zinzino-official-source-registry-20261117`, PR #21: https://github.com/servellodm-a11y/misura-test-benessere/pull/21.
- Registro aggiornato con le fonti ufficiali Italia per Partner Kit, Premier Kit, Shop, Programma a premi Clienti e Piano Compensi.
- Catalogo Partner Kit: https://www.zinzino.com/shop/site/IT/it-IT/products/partner-offers. La pagina indica anche iscrizione gratuita e mostra prezzi standard/Prezzo Premier; i prezzi sono snapshot variabili, non valori da fissare nei prompt.
- Catalogo Premier Kit: https://www.zinzino.com/shop/site/IT/it-IT/products/premier-kits. Le schede individuali dimostrano condizioni differenti: frequenza di consegna, preavviso di cancellazione, durata minima, prezzo iniziale, canone, Credits e test inclusi devono essere letti per singolo kit.
- Schede ufficiali consultate per Maternity BalanceOil+, Essent+ Premium with Test, R.E.V.O.O, Energy Bar, Viva+, ZinoBiotic+, Protect+ e Nails, Hair & Skin Care. Quest'ultima indica durata minima di sei mesi: non applicare a tutti i kit la regola standard del preavviso di 30 giorni.
- Programma a premi Clienti: pagina italiana https://www.zinzino.com/site/it/it-it/perche-noi/customer-rewards-program e PDF italiano https://zinzinowebstorage.blob.core.windows.net/filelibrary/Customer-Rewards-Program-overview-IT.pdf (versione PDF 1 dicembre 2024). La pagina pubblica specifica Zinzino4Free: quattro amici con Premier Kit e valore totale Credits degli abbonamenti mensili almeno quattro volte superiore all'abbonamento del Cliente che richiede il beneficio; l'abbonamento mensile viene coperto, resta a carico la spedizione. Il PDF dettaglia ZinoCash, livelli premio, riscatto e scadenze; essendo del 2024, va confrontato con la pagina e il checkout correnti.
- Piano Compensi: la pagina Partner italiana https://www.zinzino.com/site/it/it-it/partnerweb è stata aperta e il link "Il nostro Piano Compensi" seguito direttamente. Il link porta al PDF italiano ufficiale https://zinzinowebstorage.blob.core.windows.net/filelibrary/CompensationPlan_ITA_it.pdf. Il file è circa 14,25 MB e il lettore web ha rifiutato il recupero integrale per limite dimensione; il download tramite runtime non è riuscito. Non usare versioni 2021 su archivi terzi, versioni in altre lingue o riepiloghi indipendenti come sostituti del documento ufficiale.
- La pagina Partner in versione italiana Svizzera, esaminata per confronto, reindirizzava al PDF tedesco: non usarla come prova del piano Italia; il link corretto è stato confermato sulla pagina italiana `/site/it/it-it/partnerweb`.
- Stato: fonti principali individuate e regole pubbliche Cliente/Partner strutturate nel registro. Acquisizione integrale del PDF Piano Compensi, verifica dei termini generali correnti, importazione nella Knowledge Base e creazione del workspace restano da completare.
- Nessun database o workspace è stato modificato; nessun upload documentale è stato eseguito; nessun deploy Netlify/produzione né test con utenti reali. Restano validi i vincoli di progetto già registrati.


## 17 novembre 2026 — Base commerciale strutturata Zinzino Italia

- Aggiunto `docs/companies/zinzino/commercial-base.v1.json`: struttura dati separata per Cliente e Partner, cataloghi, offerte Premier Kit, abbonamenti, Credits, ZinoCash, Zinzino4Free, Partner Kit, stato del piano compensi e registro delle fonti.
- Aggiunto `docs/companies/zinzino/commercial-base.md`: dizionario dei campi, semantica degli importi e delle frequenze, stati di validità e regole di utilizzo per il motore commerciale NEXTWAY.
- I prezzi osservati sono snapshot del 17 novembre 2026 e richiedono aggiornamento prima di qualsiasi preventivo. Le condizioni sono specifiche per singolo kit; i campi non verificati restano null.
- Il piano compensi italiano è censito ma non decodificato: calcoli e simulazioni Partner restano disabilitati finché il PDF ufficiale completo non è acquisito e validato.
- La base è nel repository e nella PR #21; non è ancora importata nel workspace Supabase, il workspace Zinzino non è creato e il runtime non la consuma ancora.
- Nessuna migrazione, modifica dati Supabase, attivazione workspace, deploy o test con utenti reali eseguito.


## 17 novembre 2026 — Collegamento base commerciale al runtime workspace

- PR #21 documentale è stata integrata in main dopo esito CI SUCCESS (run #973).
- Nuovo branch `feat/nextway-commercial-data-runtime-20261117`: il normalizzatore workspace passa alla versione 2 e valida la base commerciale strutturata quando presente.
- Per il workspace Zinzino la base Cliente/Partner è obbligatoria; la configurazione viene rifiutata se il brand ID non coincide, i cataloghi hanno ID mancanti/duplicati o il piano compensi viene marcato calcolabile senza stato ufficiale validato e regole.
- API esposte al runtime: risoluzione esplicita audience `customer` / `partner`, accesso al solo catalogo della rispettiva audience, ricerca offerta per ID e controllo fail-closed dei calcoli compensi.
- Admin UI aggiornata: il pulsante “Carica configurazione Zinzino” carica insieme il seed di ricerca e `commercial-base.v1.json`, li valida e li propone come singola configurazione da salvare nel workspace. Il salvataggio resta esplicito e protetto.
- Test contrattuali estesi per separazione audience, lookup offerte, mismatch brand e blocco calcoli compensi. Nessun import automatico nel DB, nessuna attivazione e nessun deploy.


## 17 novembre 2026 — Audience commerciale esplicita in CRM e AI Setter

- Nuovo branch `feat/nextway-commercial-audience-setter-20261117`.
- Nuova migrazione candidata `20261117170000_nextway_lead_commercial_audience.sql`: aggiunge `nextway_leads.commercial_audience` con valori ammessi `customer` e `partner`; i Lead esistenti restano NULL (non viene inventata una classificazione retroattiva).
- Nuova RPC idempotente `nextway_create_lead_with_conversation_commercial_v3`: richiede audience esplicita e delega la creazione alla RPC workspace-aware esistente, poi associa il percorso al Lead autenticato nel medesimo workspace. Accesso concesso solo ad authenticated; anon/PUBLIC revocati.
- AI Setter UI: scelta obbligatoria Cliente/Partner separata dalla categoria descrittiva del prospect; il valore è incluso nel payload idempotente e inviato alla nuova RPC.
- Edge Function AI Setter: legge l'audience persistita e, se il Lead appartiene a un workspace, recupera la configurazione commerciale tramite RPC autorizzata. Inietta soltanto il catalogo Cliente oppure Partner coerente con l'audience.
- Per Zinzino, generazione bloccata se manca la base commerciale o se il Lead è ancora non classificato. Regole esplicite: prezzi snapshot da verificare; nessun calcolo commissioni/qualifiche finché il piano italiano ufficiale non è validato.
- Test contrattuale aggiunto: `scripts/test-nextway-commercial-audience-setter.mjs` (12 asserzioni). Nessun test end-to-end reale ancora eseguito.
- Migrazione NON applicata e Edge Function NON deployata; PR e CI da completare prima dell'applicazione. Nessun workspace creato/attivato e nessun deploy Netlify.


### Aggiornamento rollout — 17 novembre 2026

- PR #23 integrata in `main`: merge commit `d726510381c4f98c41d2ffacf84d356bb8435d76`.
- CI PR #23: run `44092214980` completata con esito SUCCESS; 64 step completati, nessun errore.
- Migrazione `20261117170000_nextway_lead_commercial_audience` applicata a Supabase con esito positivo.
- Verifica database: colonna `nextway_leads.commercial_audience` presente, text nullable per compatibilità con Lead storici; constraint limita i valori a `customer` e `partner`.
- Verifica RPC: `nextway_create_lead_with_conversation_commercial_v3` presente, SECURITY DEFINER, `search_path=pg_catalog, public`; EXECUTE authenticated=true, anon=false.
- Edge Function `nextway-ai-setter` deployata su Supabase, versione 3, ACTIVE; `verify_jwt=false` mantenuto come nella configurazione precedente, con verifica manuale del token all'interno della funzione. Confronto sorgente GitHub/deploy: exactMatch=true.
- Nessun Lead storico classificato automaticamente: `commercial_audience=NULL` resta da completare manualmente. Per workspace Zinzino, l'AI Setter rifiuta la generazione finché il Lead non è classificato.
- Nessun test end-to-end con workspace Zinzino reale: il workspace non è ancora creato/attivato. Nessun messaggio inviato, nessuna conversione reale e nessun deploy Netlify.


## 17 novembre 2026 — Classificazione Cliente/Partner anche nella scheda CRM

- Nuovo branch `feat/nextway-commercial-audience-crm-form-20261117`.
- Scheda CRM `nextway-ai.html`: aggiunto campo esplicito Percorso commerciale con valori Cliente, Partner e Da classificare. Il campo è distinto dalla categoria CRM e viene ripristinato anche durante la modifica di un Lead esistente.
- `nextway-cloud.js`: sincronizza il valore con `nextway_leads.commercial_audience` e lo ricarica dal database. Per compatibilità, i record locali precedenti che non possiedono il campo non azzerano accidentalmente un valore cloud esistente; quando il campo è presente e lasciato vuoto, viene salvato NULL.
- Test contrattuale aggiunto: `scripts/test-nextway-commercial-audience-crm.mjs` (8 asserzioni), incluso nel workflow CI.
- Nessun dato Lead reale aggiornato; il campo sarà disponibile dopo l'integrazione della PR.


### Aggiornamento CRM — integrazione PR #24

- PR #24 integrata in `main`, merge commit `afa9d07c3bf650439edd74ddc2b93ae5430899be`.
- CI PR #24: run `44092736266` SUCCESS (65 step completati).
- CI post-merge main: run `44092886609` SUCCESS.
- La scheda CRM ora consente di impostare/modificare Cliente, Partner o Da classificare; il valore viene sincronizzato e riletto dal database.
- Compatibilità: un record locale precedente privo della proprietà `commercial_audience` non cancella il valore già presente nel cloud durante una sincronizzazione non correlata.
- Nessun deploy Netlify: le modifiche frontend sono su GitHub main ma non pubblicate in produzione per il vincolo del 4 dicembre.


### Refresh fonti Zinzino — 17 novembre 2026

- Ricontrollata la scheda ufficiale Nails, Hair & Skin Care Kit: stato pagina **Discontinued**. Aggiornata la base JSON affinché il kit non venga proposto come acquistabile.
- Correzione della precedente nota sui sei mesi: non usarla come condizione corrente; la pagina italiana consultata mostra stato discontinuato e valori solo descrittivi.
- Restano bloccati i calcoli compensi finché il PDF italiano ufficiale completo non è stato acquisito e validato.


## 17 novembre 2026 — Catalogo commerciale Zinzino aggiornato (PR #25 e #26)

- PR #25 integrata: `Nails, Hair & Skin Care Kit` è marcato `discontinued` secondo la scheda ufficiale italiana e non viene più restituito da `getOffer()` come offerta selezionabile. I dati prezzo/Credits restano solo storici.
- PR #26 integrata: la base commerciale Cliente aggiunge `LeanShake Kit` (910237), `LeanShake Kit x2` (910637) e `LeanShake Challenge Kit` (910324), includendo separatamente importo iniziale, canone mensile, frequenza di consegna, Credits e alternativa prepagata.
- Il catalogo Premier Kit strutturato contiene ora 11 offerte, ma è esplicitamente **parziale** e non esaustivo. Prezzi e condizioni sono snapshot del 17 novembre 2026: aggiornare dalle schede ufficiali prima di ogni preventivo.
- Test commerciale CI: la prima esecuzione PR #26 ha rilevato il vecchio conteggio atteso (8); il test è stato aggiornato a 11 e sono stati aggiunti controlli per i tre nuovi kit. Esecuzione successiva PR #26 run `44096031411`: SUCCESS.
- PR #26 merge squash commit: `18c6421436e14ec225d9ee4cb87a25202a7a68fa`.
- CI post-merge main run `44096143255` era queued al momento dell'aggiornamento: non dichiarare ancora post-merge CI completata.
- Nessuna modifica Supabase, nessuna creazione/attivazione workspace e nessun deploy Netlify.


## 17 novembre 2026 — Catalogo Partner Zinzino ampliato (PR #27)

- PR #27 integrata: 10 ulteriori voci Partner Kit rilevate nel catalogo ufficiale Italia: Ultimate Beauty, Ultimate Collagen, Basic/Advanced/Ultimate Vegan, Ultimate Immune, Ultimate Practitioners, Health Protocol, Basic Xelliss e Ultimate Xelliss.
- La base commerciale contiene ora 14 voci Partner Kit (incluse Basic, Advanced, Ultimate e Training Partner Kit già presenti). I prezzi sono snapshot del 17/11/2026 e richiedono refresh prima della proposta.
- Per le offerte con etichetta `Full Refund Possible`, `refund_rule_status=not_acquired_do_not_promise`: nessuna promessa di rimborso finché non viene acquisito il regolamento ufficiale della campagna.
- Test commerciale aggiornato da 4 a 14 voci, con assert su Ultimate Beauty, Health Protocol e stato del rimborso Ultimate Practitioners. CI PR #27 run `44096276366`: SUCCESS.
- PR #27 merge squash commit: `9b20590590c62560bffcfccc8bf9b526739e4712`.
- Nessuna modifica Supabase, creazione/attivazione workspace o deploy Netlify.


## 17 novembre 2026 — Programma Cliente e campagna Black Week 2026

- Aggiornata la sezione ZinoCash sulla base della pagina ufficiale italiana corrente: livello 1 = recupero spedizione; livello 2 = spedizione + 10% dell'intero ordine; riscatto solo articoli singoli, saldo sufficiente per l'intero ordine, esclusi kit/abbonamenti/Premier Kit/spedizione; accredito entro 24 ore; scadenza in caso di cancellazione Premier o oltre 12 mesi senza ordini.
- Zinzino4Free: pagina italiana corrente conferma quattro amici con abbonamento Premier e Credits complessivi mensili almeno 4 volte quelli del richiedente; abbonamento mensile gratuito, spedizione esclusa.
- La soglia del settimo ordine per il livello 2 è riportata nel PDF del 1/12/2024, ma non nella pagina italiana corrente: marcata come regola storica non riconfermata, non usare come requisito attuale certo.
- Aggiunta campagna Black Week 2026 come fonte temporanea separata dal catalogo permanente: dal 13/11/2026 ore 10:00 CET al 2/12/2026 ore 12:00 CET. Verificare al checkout e non riutilizzare dopo scadenza.
- Nessuna modifica DB, workspace, attivazione o deploy.


## 17 novembre 2026 — Ampliamento catalogo Premier Kit (PR #29)

- PR #29 integrata: aggiunte cinque offerte con schede ufficiali italiane: ZinoGene+ Kit (910533), Menoplex Kit (910808), Berry Blast Kit (910754), Tropical Blast Kit (910758) e SKNY-U Kit (910761).
- Per ciascuna offerta sono registrati separatamente importo iniziale, canone mensile, consegna bimestrale e Credits; i dati prepagati sono inseriti solo dove la scheda ufficiale li esponeva.
- Catalogo Cliente Premier Kit ora contiene 16 voci strutturate, ma resta parziale e non esaustivo. Prezzi e condizioni sono snapshot del 17/11/2026: aggiornare da schede ufficiali e checkout prima di ogni proposta.
- Test contrattuale aggiornato a 16 offerte con assert sulle cinque nuove voci. CI PR #29 run `44097688361`: SUCCESS.
- PR #29 merge squash commit: `6b6f28aa95a2ab3981501863d07cecd2a304e771`.
- Nessuna modifica DB, creazione/attivazione workspace o deploy Netlify.


## 17 novembre 2026 — Indice Premier Kit esteso e gating di sicurezza

- La pagina ufficiale italiana Premier Kit elenca un catalogo molto più ampio delle 16 offerte precedentemente strutturate. Sono state aggiunte 19 voci di indice con URL prodotto e prezzo mostrato nella card, marcate `details_pending` / `listing_only_details_pending`.
- Il prezzo di card non è trattato come importo iniziale contrattuale: per esempio BalanceOil Kit with Test appare in elenco a €206 + €43/mese, mentre la scheda prodotto aperta espone €204 + €42/mese. Questo dimostra perché occorre verificare la scheda singola e il checkout.
- `getOffer()` ora esclude anche le voci `details_pending` e `listing_only_details_pending`, oltre alle discontinued. Restano selezionabili solo le offerte che hanno superato la validazione commerciale prevista.
- Test contrattuali aggiornati: 35 voci totali; due offerte listing-only non selezionabili; un'offerta già validata resta selezionabile.
- Nessuna modifica DB, workspace, attivazione o deploy.


## 17 novembre 2026 — Indice Premier Kit esteso e selezione protetta (PR #30)

- PR #30 integrata con 19 ulteriori voci rilevate nel catalogo ufficiale italiano Premier Kit. L'indice strutturato passa da 16 a 35 voci.
- Le 19 nuove voci riportano solo il prezzo mostrato nella scheda elenco (campo `catalogue_price_snapshot_eur`) e, dove visibile, il canone pubblicizzato (`displayed_subscription_eur_per_month`). Questi valori non vengono confusi con importi iniziali/condizioni contrattuali.
- Tutte le nuove voci sono marcate `details_pending` / `listing_only_details_pending`; non sono selezionabili finché non vengono verificati singolarmente scheda, Credits, durata, contenuto, frequenza, prepagato e checkout.
- Il runtime `getOffer()` esclude offerte discontinue e offerte listing-only non validate. Test contrattuali PR #30 run `44098505877`: SUCCESS; asserzioni su conteggio 35, gating di due voci e selezionabilità di un'offerta già validata.
- PR #30 merge squash commit: `e103c22152887c4ec8e4a2c9be622dcd5530ba43`.
- Nessuna modifica Supabase, workspace, attivazione o deploy Netlify.


## 17 novembre 2026 — Pacchetto documentale Zinzino pronto per Knowledge Base

- Preparati quattro file Markdown in docs/companies/zinzino/knowledge/: programma premi Cliente; Kit Partner e limiti compensi; catalogo Premier Kit con stati di validazione; manifesto di importazione.
- Il manifesto indica module_key, source_type, validità e controlli pre-importazione. Tutti i documenti sono in italiano e citano le fonti ufficiali.
- I documenti sono solo preparati nel repository; non importati in Supabase. nextway-knowledge-ingest richiede workspace_id valido e token utente platform_admin, accetta contenuto testuale e crea documenti con approval_status=pending.
- Il workspace Zinzino non è ancora stato creato; nessun bypass DB/Service Role.
- Nessun deploy Netlify.


## 17 novembre 2026 — Pacchetto Knowledge Base Zinzino integrato (PR #31)

- PR #31 integrata con quattro documenti Markdown italiani in `docs/companies/zinzino/knowledge/`: `customer-rewards-program.md`, `partner-kits-and-compensation-boundaries.md`, `premier-kit-catalog-validation.md` e `IMPORT-MANIFEST.md`.
- I documenti sono preparati per l'importazione futura; non sono ancora presenti nella Knowledge Base Supabase perché il workspace Zinzino non è stato creato e l'ingestione richiede workspace UUID e JWT platform_admin.
- Il manifesto definisce module_key, source_type, data/validità e controlli; i documenti mantengono la soglia 7° ordine come storica non riconfermata e mantengono il Piano Compensi in stato non validato.
- CI PR #31 run `44098866088`: SUCCESS. Merge squash commit `06c2699488c668c25afc0d57178908ee29a66a00`.
- Nessuna modifica DB, creazione/attivazione workspace o deploy Netlify.


## 17 novembre 2026 — Piano Compensi Zinzino: fonte europea inglese individuata

- Individuato il PDF ufficiale Zinzino `CompensationPlan_EU_eng.pdf`, versione impressa 12-02-2025, mercato EU. La fonte è indicizzata integralmente dal lettore PDF web (1.828 righe) e il sommario riporta avvio attività, Fast Start, carriera Cliente, carriera Partner, viaggi incentivo e glossario.
- Il documento dichiara che, in caso di differenze di traduzione, prevale il master inglese. È stata aggiunta una scheda italiana di orientamento non ufficiale; non viene riprodotta una traduzione integrale del documento protetto.
- La pagina Partner italiana continua a collegare un PDF italiano distinto. La versione EU 2025 non prova che le condizioni siano quelle vigenti in Italia nel 2026.
- `commercial-base.v1.json` registra il riferimento EU 2025 ma mantiene `calculations_enabled=false` e `rules=[]`. Nessuna commissione, qualifica o proiezione può essere calcolata fino alla verifica della versione italiana corrente.
- Fonte: https://zinzinowebstorage.blob.core.windows.net/filelibrary/CompensationPlan_EU_eng.pdf


## 17 novembre 2026 — Riferimento Piano Compensi EU 2025 integrato (PR #32)

- PR #32 integrata, merge squash `99a881ddffc328bcf1ec2be4be7d6beee05bcfdf`; CI PR run `44100217267` SUCCESS.
- Aggiunta `docs/companies/zinzino/knowledge/compensation-plan-eu-2025-italian-reference.md`, scheda italiana di orientamento non ufficiale del PDF Zinzino EU 2025.
- `commercial-base.v1.json` registra fonte ufficiale, versione 12-02-2025, lingua inglese e mercato EU; `calculations_enabled=false`, `rules=[]` restano invariati.
- Il manifesto KB include il riferimento come documento storico/secondario. Non è una traduzione integrale: non si riproduce in italiano l'intero documento protetto.
- La pagina Partner Italia continua a collegare un PDF italiano separato, che resta da acquisire e riconciliare per confermare il piano vigente in Italia nel 2026.
- Il contenuto è nel repository GitHub main, ma non è stato caricato nella KB Supabase: il workspace Zinzino non è ancora creato. Nessuna modifica DB o deploy.


## 17 novembre 2026 — Conferma di vigenza del Piano Compensi Zinzino EU 2025

- L'utente conferma che il PDF ufficiale Zinzino Compensation Plan — Europe, versione 12/02/2025, è tuttora in vigore a novembre 2026 senza modifiche e si applica anche al mercato italiano.
- NEXTWAY assume il PDF master europeo come fonte ufficiale vigente per il workspace Zinzino Italia. La conferma della vigenza è registrata come dichiarazione dell'utente, non come verifica indipendente del portale Zinzino.
- Aggiornata la base commerciale: lo stato non è più storico/non verificato; è ora `official_eu_2025_current_validity_confirmed_by_user_2026-11_rule_structuring_pending`.
- Aggiornata la guida italiana: sintesi originale operativa, non traduzione ufficiale integrale.
- I calcoli restano prudentemente disabilitati (`calculations_enabled=false`, `rules=[]`) finché non saranno estratte e validate con test tutte le formule, soglie, condizioni, eccezioni, periodicità e requisiti di qualifica.
- Nessuna modifica Supabase, creazione/attivazione workspace o deploy Netlify.



## 17 novembre 2026 — Acquisizione e confronto PDF italiano Piano Compensi

- File caricato: Piano-Comp.(1).pdf, 35 pagine. La data stampata è **14/11/2024**.
- Il link diretto del file è quello collegato dalla pagina ufficiale Partner Italia: https://www.zinzino.com/site/it/it-it/partnerweb → https://zinzinowebstorage.blob.core.windows.net/filelibrary/CompensationPlan_ITA_it.pdf.
- Master europeo inglese ufficiale: https://zinzinowebstorage.blob.core.windows.net/filelibrary/CompensationPlan_EU_eng.pdf, data stampata **12/02/2025**. Entrambi i documenti indicano la prevalenza della versione inglese in caso di errori/differenze di traduzione.
- Differenza/ambiguità Fast Start: il testo principale richiede un Partner a sinistra e uno a destra; la nota inglese 2025 parla di almeno 1 dei 6 Enrollment Points a sinistra oppure a destra; la nota italiana 2024 richiede un Partner su entrambi i lati. Non codificare questa regola finché non chiarita.
- Il master 2025 contiene una nota sui bonus Fast Start a 60/90 giorni aumentati secondo le regole della campagna; la nota manca nel PDF italiano 2024. I dettagli della campagna richiedono il regolamento dedicato.
- Il confronto non certifica equivalenza integrale delle 35 pagine. Il PDF italiano è conservato come riferimento localizzato 2024, non come fonte autonoma per calcoli correnti.
- La conferma dell'utente del 17/11/2026 che il master EU 2025 è tuttora vigente senza modifiche in Italia resta registrata come conferma dell'utente, non come attestazione indipendente Zinzino.
- Creato docs/companies/zinzino/knowledge/compensation-plan-italian-2024-comparison.md; aggiornati registry, manifest, guida italiana e commercial-base. I calcoli restano disabilitati (calculations_enabled=false, rules=[]). Nessuna modifica Supabase/workspace o deploy.




## 17 novembre 2026 — Estrazione strutturata Piano Compensi EU 2025, fase 1

- PR #33 integrata in main dopo CI SUCCESS (run #44118633781); merge squash `89f0e81b293f530e6987fc53777664b9e561ba14`.
- Nuovo branch `feat/zinzino-compensation-rules-structured-20261117` creato da main per la fase 1.
- Fonte primaria: master ufficiale Zinzino EU 12/02/2025; la vigenza in Italia fino a novembre 2026 è confermata dall'utente.
- Strutturate 18 voci: attività Cliente e Customer Points; Credits/bilanciamento/banking; ECB/ECBx/RCB; Grace Period/Active Partner; carriera Cliente; Cash Bonus; MCB/zRewards; bonus Cliente; titoli Partner fino a Black Crown; Team Commission; Volume Commission; CAB; Mentor Matching Bonus; OTB Partner parziali; zPhone/zCar; Income Center/Pay Points; Z4F Partner; Fast Start operativo confermato dall'utente.
- Aggiunto `docs/companies/zinzino/knowledge/compensation-plan-eu-2025-structured-rules.md`; aggiornati guida, manifesto KB, registro fonti e base commerciale JSON.
- Restano da estrarre/formalizzare: T-Balance, OTB completi per tutti i titoli, gradi oltre Black Crown, campagne Fast Start 60/90 giorni, viaggi incentivo ed esempi numerici ufficiali per test indipendenti.
- `calculations_enabled=false` resta obbligatorio; nessuna formula di commissione o proiezione reddito attivata.
- Nessuna modifica Supabase, creazione/attivazione workspace o deploy Netlify.


### Aggiornamento estrazione — titoli superiori e OTB completi
- Fonte ufficiale EU 2025 interrogata direttamente: aggiunte le soglie e le strutture di avanzamento da Ambassador a 2 Star Global President e il programma bonus azionari.
- La tabella One-Time Title Bonuses è ora strutturata per tutti i 14 titoli, con finestra temporale, tre criteri, rate e importi. Resta non automatizzabile la formula di T-Balance.
- Il test contrattuale è stato corretto per verificare che le copie del registro Partner e del registro radice siano identiche e che le tabelle complete restino presenti.


### Aggiornamento Fast Start — dettagli del master EU 2025 e conferma utente
- Strutturati i quattro step ufficiali 30/60/90/120 giorni, i bonus standard (100/400/1.200/150 PP), i requisiti di attività, i valori Enrollment Points dei kit e il requisito separato di 12 punti per il successivo Enrollment Bonus.
- La sequenza NEXTWAY resta quella confermata dall'utente: 4 punti cliente; due UPK uno a sinistra e uno a destra; duplicazione; altri 10 punti cliente (4+6). La conferma dell'utente risolve per la configurazione operativa la nota del master sui punti di iscrizione, senza essere presentata come dichiarazione indipendente Zinzino.
- I bonus Fast Start a 60/90 giorni sono indicati dal master come aumentati secondo regole di campagna; non è stato inserito un importo promozionale non verificato.


## 17 novembre 2026 — Estrazione fase 2: Enrollment Incentive Program e viaggi
- Aggiunte 2 regole strutturate: Enrollment Incentive Program (4 soglie entro 365 giorni, fino a 300 PP per Partner) e Lifetime Awards (7 soglie da 5 a 500 Partner personali).
- Aggiunti i riferimenti Director Trip e Ambassador Trip, mantenendo le condizioni di campagna non presenti nel piano generale come non verificate.
- Completate le descrizioni dei requisiti di qualifica dei titoli Ambassador–2 Star Global President, incluse alternative Income Centers/Enrollment Lines, e registrato Infinity Bonus 0,5% per 1/2 Star GP.
- Il registro contiene ora 20 regole; `calculations_enabled=false` resta obbligatorio per T-Balance, campagne e assenza di test numerici completi.


---

## 17 novembre 2026 — Chiusura verifica commerciale Zinzino e controlli numerici strutturali

### Integrazione GitHub
- PR #37 — chiarimento CAB: merge completato nel commit `f52560aa3e2a36687540f7f86ee6eea0e05583cc`.
- PR #38 — controlli di coerenza delle tabelle compensi e aggiornamento documentazione: merge completato nel commit `4da30dba66ba40bc4b59ef1ba270051c79ad3047`.
- CI PR #37: NEXTWAY static validation conclusa con successo.
- CI PR #38: NEXTWAY static validation conclusa con successo dopo due correzioni del test (tolleranza floating point 2:1 e testo CAB Mini).
- La suite Zinzino verifica ora la coerenza strutturale/numerica di Team Commission, CAB, OTB, Volume Commission, Cash Bonus ed Enrollment Incentive Program.

### CAB
- La configurazione distingue Mini da Small–5XL sul requisito Active Partner: il glossario esplicita il requisito per Small–5XL, ma non lo estende esplicitamente a Mini.
- Soglie Left/Right simmetriche, stessa Income Center, limite di una Income Center per ciclo settimanale.
- Incrementi cumulativi e totali PP verificati rispetto alla tabella strutturata.
- Nessun calcolo commissionale runtime abilitato.

### Stato compensi
- 20 regole strutturate e doppia copia sincronizzata.
- I test automatici controllano coerenza interna delle tabelle, non certificano un motore di calcolo commissionale né sostituiscono casi di prova indipendenti ufficiali.
- `calculations_enabled=false` resta obbligatorio.
- Restano non risolti: formula T-Balance/OTB, importi maggiorati Fast Start 60/90 legati a campagne, regolamenti annuali Director/Ambassador Trip applicabili al ciclo corrente, test indipendenti su banking, compressione, più Income Centers, arrotondamenti e combinazioni bonus.
- Il catalogo Premier Kit conta 35 voci: 15 snapshot di schede, 1 prodotto discontinuato e 19 voci listing-only non selezionabili finché non si acquisiscono dettagli verificati.
- Il catalogo Partner Kit conta 14 voci; prezzi e condizioni vanno aggiornati prima di ogni proposta.

### Documentazione
- Corretto `docs/companies/zinzino/README.md`: stato delle fonti non più genericamente “da acquisire”.
- Corretto `docs/companies/zinzino/commercial-base.md`: non descrive più il piano compensi come privo di regole strutturate.
- Nessun intervento Supabase, nessuna creazione workspace, nessun deploy produzione o test con utenti reali.

### Istruzione operativa permanente
- Quando l'utente dice “completa tutto” o “procedi”, continuare in sequenza le attività sicure e necessarie senza chiedere il comando a ogni passaggio.
- Non dichiarare attività in background tra conversazioni. Riprendere dal presente MASTER quando si riapre il lavoro.


---

## 17 novembre 2026 — BalanceTest Knowledge Base e correzione manifest

- PR #40 integrata nel commit `04c67299a0e2daee740a3d93c701985e84ea49e2`.
- Aggiunta `docs/companies/zinzino/knowledge/balancetest-product-and-use-reference.md`, basata sulla scheda prodotto italiana, sulla guida rapida e sul Product Sheet ufficiale datato 06/10/2026.
- La scheda registra DBS, 11 acidi grassi, indicatori e formule pubblicate, istruzioni di raccolta e tempi indicativi 10–20 giorni.
- NEXTWAY non deve simulare il Valore di Protezione, formulare diagnosi o promesse terapeutiche, né archiviare ID/referti/risultati individuali nel CRM prospecting.
- La citazione normativa 98/79/CE e il marchio CE sono attribuiti alla documentazione Zinzino, senza dichiarazione di verifica della conformità attuale.
- Knowledge Base preparatoria: 7 documenti italiani; importazione non eseguita perché workspace Zinzino non creato e ingestione richiede sessione platform_admin autenticata.
- Sistemata la riga del manifest per mantenere una tabella Markdown valida.
- Nessuna modifica a Supabase, nessun deploy, nessun test con utenti reali.


---

## 17 novembre 2026 — Indice Shop e stati materiali workspace Zinzino

### Integrazione GitHub
- PR #42 — indice categorie Shop Italia: merge completato nel commit `aa561626b0a307ad06dcc82e422cbf8141bdd8b6`.
- PR #43 — stati materiali e guardrail workspace: merge completato nel commit `4d82f7f0114299abdde05ae7231096693affa5ed`.
- CI PR #43: NEXTWAY static validation completata con successo; test workspace commercial config e type-check Edge Functions superati.

### Catalogo Shop
- Preparato `knowledge/shop-catalog-index.md`: test domiciliari, Omega, Restore, immunità, salute intestinale, controllo peso, nutrizione pelle e skincare.
- Valentus e Xelliss sono distinti come Brand Shop di terze parti.
- Nessun prezzo statico memorizzato: categorie e schede individuali possono differire; per ogni proposta verificare scheda e checkout Italia.

### Configurazione workspace
- Stati materiali non più generici: catalogo preparato/non importato; 20 regole compensi strutturate con calcoli disabilitati; formazione prodotto parziale; policy ufficiali da acquisire; presentazione brand da acquisire.
- Aggiunti guardrail BalanceTest: non acquisire ID/referti/valori nel CRM; non simulare il Valore di Protezione; non trattare la citazione 98/79/CE come verifica normativa autonoma.
- Manifest Knowledge Base: 8 documenti italiani pronti per futura importazione; non importati perché il workspace non è stato creato e l'ingestione richiede sessione platform_admin autenticata.

### Stato operativo
- Nessuna modifica Supabase, nessuna creazione workspace, nessun deploy Netlify o produzione, nessun test con utenti reali.
- Restano necessari: accesso Admin UI autenticato platform_admin per creare il workspace draft e importare i documenti in stato pending; acquisizione policy ufficiali complete e presentazione brand.


---

## 17 novembre 2026 — PR #44 e #45: continuità e fonti di conformità Zinzino

### Integrazione GitHub
- PR #44 — aggiornamento MASTER e registro fonti per catalogo Shop e readiness workspace: merge `1678a32e613136f588e79667c9371c5795a979d8`.
- PR #45 — valutazione fonti etiche, marketing, privacy e condizioni di vendita Zinzino Italia: merge `5efeaafd1c9499ccc523317592409d3cd174d9a8`.
- PR #45 è documentale: assessment e registro fonti aggiornati; nessuna modifica runtime, database, Edge Functions o deploy.

### Nuove evidenze ufficiali
- L'Annual Report Zinzino AB 2025 dichiara che il Code of Conduct e le Business Ethics Guidelines sono adottati annualmente dal Consiglio di amministrazione e inclusi negli accordi dei distributori; il rapporto non contiene il testo integrale applicabile al singolo Partner italiano.
- L'informativa privacy Partner reperita è marcata versione 1.0 EU e non mostra una data di revisione.
- Il PDF Marketing Rules & Ethics individuato è marcato MYS (Malaysia): non va applicato automaticamente al mercato italiano.
- I termini di vendita italiani individuati riportano 2022-02: non vanno trattati come unica fonte delle condizioni correnti.

### Regole NEXTWAY e blocchi
- La compliance Zinzino Italia resta PARZIALE / NON APPROVATA.
- Prima di abilitare contenuti/campagne brandizzati occorre acquisire dal Back Office Partner italiano il Partner Agreement vigente e gli allegati etici correnti, inclusi Code of Conduct e Business Ethics Guidelines, oltre a Marketing Rules & Ethics Italia/UE e informative/condizioni aggiornate.
- L'assessment interno è `docs/companies/zinzino/compliance-source-assessment.md`; è escluso dal manifest Knowledge Base perché non è una policy aziendale approvata.
- Il registro fonti aggiornato è `docs/companies/zinzino/official-source-registry.md`.
- Non sono state apportate modifiche a Supabase, workspace, produzione Netlify o test reali.


---

## 17 novembre 2026 — PR #49 e #50: sessione Admin e CORS Cloudflare Pages

### Integrazione GitHub
- PR #49 — refresh una tantum della sessione Supabase quando la funzione amministrativa risponde 401; merge squash nel commit `27a2a6a4a55aa3728c9bbd44e081128b69a8ffa9`.
- PR #50 — aggiunta l'origine esatta `https://misura-test-benessere.pages.dev` alla allow-list CORS di `nextway-workspace-admin`; mantenute `http://localhost:8000` e le origini configurate da `NEXTWAY_ALLOWED_ORIGINS`; nessun wildcard. Merge squash nel commit `61718bf38b33dbe168cfd2e25d03d3da01fc5d71`.
- CI PR #50: NEXTWAY static validation success; test CORS allow-list, workspace-admin security contract e type-check della Edge Function superati.

### Stato Supabase live e diagnosi
- La Edge Function `nextway-workspace-admin` è ancora alla versione 3 distribuita prima della PR #50, con `verify_jwt=true`.
- Il codice live autorizza per default soltanto `https://misura-test-benessere.netlify.app`; non contiene localhost né l'origine Cloudflare Pages.
- I log browser hanno mostrato l'origine `https://misura-test-benessere.pages.dev`; il preflight può quindi essere respinto dal browser per assenza di `Access-Control-Allow-Origin`.
- PR #50 corregge il codice nel repository, ma non modifica la funzione live.

### Vincoli e prossime azioni
- Non distribuire la Edge Function prima del 4 dicembre 2026, salvo nuova autorizzazione esplicita. Nessun deploy Netlify/produzione e nessun test con utenti reali/conversioni prima della stessa data.
- Dopo la finestra autorizzata: distribuire esclusivamente `nextway-workspace-admin` dalla versione `main` con `verify_jwt=true`; verificare preflight dall'origine Cloudflare Pages, chiamata autenticata con JWT utente e ruolo server-side `platform_admin`.
- Solo dopo l'accesso amministrativo riuscito: creare il workspace Zinzino Italia tramite l'azione amministrativa ufficiale, quindi importare e approvare la documentazione secondo gli stati previsti.
- Non creare workspace via SQL o service-role bypass; non importare documenti nel database prima della creazione workspace autenticata.
- PR #49 e #50 non hanno modificato il database né eseguito deploy.


---

## AGGIORNAMENTO CONTINUITÀ — 17 NOVEMBRE 2026, PR #52–#53

### PR #52 — CORS Knowledge Base
- PR #52 `Allow Cloudflare Pages preview for NEXTWAY Knowledge import` integrata in main, squash commit `d96a7657d93912ff081db3f1c3c458ff211c72f1`.
- Origine esatta `https://misura-test-benessere.pages.dev` aggiunta alle allow-list CORS di `nextway-knowledge-ingest` e `nextway-knowledge-upload`; origini configurate e localhost conservati; nessun wildcard.
- Test statico CORS esteso alle due funzioni Knowledge.
- GitHub Actions NEXTWAY static validation run #1061: SUCCESS; test CORS, Knowledge Ingest/Upload security contracts e type-check delle Edge Functions superati.
- Cloudflare Pages ha pubblicato la preview del branch PR #52. È una preview Cloudflare e non equivale a un deploy Netlify di produzione.
- La modifica è nel repository: le due Edge Functions Supabase live non sono state aggiornate. Il deploy resta bloccato fino al 4 dicembre 2026.

### PR #53 — bootstrap controllato workspace Zinzino
- PR #53 `Prepare validated Zinzino workspace draft from admin UI` integrata in main, squash commit `daf69185a3c5c25b0f5ae6baf3afc01bb8d341d5`.
- Admin UI aggiunge il pulsante esplicito `Prepara bozza Zinzino Italia`: carica e valida `workspace-commercial-settings.json` e `commercial-base.v1.json`, precompila i campi del workspace e mantiene la configurazione commerciale completa in memoria fino all'invio.
- Alla conferma esplicita, il flusso crea soltanto un workspace in stato `draft`, con la configurazione commerciale associata in `settings.commercial`. La UI blocca l'invio se l'identità del workspace non corrisponde più a Zinzino Italia.
- I calcoli compensi e l'attivazione commerciale restano disabilitati. Nessuna membership, invito, approvazione documentale o attivazione automatica viene eseguita.
- Aggiunto `scripts/test-nextway-zinzino-workspace-bootstrap.mjs` e relativo step CI.
- GitHub Actions NEXTWAY static validation run #1063: SUCCESS; test bootstrap, test configurazione commerciale, sintassi Admin UI e type-check Edge Functions superati.
- Nessuna chiamata live a Supabase e nessuna creazione workspace eseguita. Il workspace `zinzino-italia` resta da creare tramite Admin UI autenticata come `platform_admin`.
- La UI modificata è nel repository; non è stata distribuita a Netlify né a Supabase.

### Stato Knowledge Base Zinzino
- Il manifesto `docs/companies/zinzino/knowledge/IMPORT-MANIFEST.md` elenca 8 documenti italiani preparati.
- Tutti gli 8 file elencati sono stati recuperati da GitHub main e risultano presenti; la verifica ha confermato intestazioni, riferimenti fonte e dimensioni non nulle.
- I documenti non sono importati nel bucket privato `nextway-knowledge`; l'importazione richiede workspace esistente e Admin UI autenticata.
- Dopo l'importazione, i documenti devono rimanere `approval_status=pending` fino alla revisione amministrativa. Non approvare in blocco.
- Il manifesto mantiene le cautele: prezzi/cataloghi dinamici da aggiornare, documento storico 2024 non fonte autonoma per calcoli, piano EU 2025 basato anche sulla conferma del titolare, calcoli compensi disabilitati.

### Stato aggiornato e prossimi passaggi
- Repository main: HEAD osservato `daf69185a3c5c25b0f5ae6baf3afc01bb8d341d5`.
- PR #52 e #53: COMPLETATO E VERIFICATO come merge.
- CI run #1061 e #1063: COMPLETATO E VERIFICATO.
- Workspace Zinzino Italia: DA COMPLETARE tramite sessione Admin UI autenticata; non eseguire SQL/service-role bypass.
- Configurazione commerciale nel DB: DA COMPLETARE dopo creazione workspace; il nuovo bootstrap consente di associarla contestualmente alla creazione.
- Knowledge Base: 8 documenti predisposti, importazione DA COMPLETARE; nessuna approvazione automatica.
- Edge Functions CORS live e UI amministrativa Netlify: DA COMPLETARE dopo il 4 dicembre 2026; nessun deploy prima di tale data.
- Test runtime workspace/Knowledge/CRM/AI Setter: DA COMPLETARE dopo allineamento delle funzioni e configurazione DB, con test interni controllati.
- Vincoli invariati: nessun test utenti reali o conversioni reali prima del 4 dicembre 2026; nessun deploy Netlify/produzione prima della stessa data.

### Registro cronologico
- 17-11-2026 — PR #52 allinea le allow-list CORS Knowledge nel repository; PR #53 introduce il bootstrap controllato del workspace Zinzino in Admin UI. Entrambe integrate e CI riuscita. Aggiornamento documentale: nessuna modifica live a Supabase/Netlify.


---

## AGGIORNAMENTO CONTINUITÀ — 17 NOVEMBRE 2026, PR #55 (importazione Knowledge Markdown)

### PR #55 — importazione multipla autenticata
- PR #55 `Add authenticated bulk import for Zinzino Markdown Knowledge` integrata in main, squash commit `8d2035ee0f1990e8efe1c3d6c06c90d020c1db13`.
- Aggiunto manifesto macchina `docs/companies/zinzino/knowledge/import-manifest.v1.json` con 8 documenti, chiavi modulo, titoli, versioni e URL fonte.
- I documenti sono correttamente classificati `training_material`: sono sintesi/riferimenti NEXTWAY derivati da fonti ufficiali, non originali policy Zinzino. Manifesto Markdown aggiornato coerentemente.
- Admin UI aggiunge il comando di importazione del pacchetto; limita l'azione al workspace `zinzino-italia` selezionato e non archiviato.
- Il client scarica e valida tutti gli 8 file prima di iniziare; invia sequenzialmente contenuti Markdown alla funzione `nextway-knowledge-ingest` usando esclusivamente JWT utente e public API key. Su HTTP 401 tenta un solo refresh session.
- Nuovi documenti restano `approval_status=pending`; l'UI non approva documenti. La funzione ingest riconosce duplicati via SHA-256, così un retry dopo importazione parziale non crea duplicati. Se un documento fallisce, l'UI mostra il conteggio parziale e consente il retry.
- Test dedicato `scripts/test-nextway-zinzino-knowledge-import.mjs` e step CI aggiunti. GitHub Actions NEXTWAY static validation run #1069: SUCCESS. Il primo tentativo #1065 ha individuato un'asserzione errata nel test sul nome dell'header Authorization; il test è stato corretto e la run #1069 è passata integralmente.
- Nessun documento è stato importato nel database; nessuna chiamata live a Supabase è stata eseguita. La funzione live non è stata deployata/aggiornata.

### Stato operativo aggiornato
- PR #52, #53, #54 e #55: integrate.
- PR #55: COMPLETATO E VERIFICATO nel repository e nella CI.
- Manifesto e 8 file Markdown: presenti e verificati nel repository.
- Workspace Zinzino Italia: non creato; richiede Admin UI distribuita e sessione `platform_admin`.
- Importazione Knowledge: codice pronto nel repository; DA COMPLETARE dopo creazione workspace e allineamento/deploy autorizzato della funzione `nextway-knowledge-ingest`.
- I documenti dovranno restare pending; la revisione/approvazione sarà una fase separata, documento per documento.
- Nessun deploy Netlify/produzione prima del 4 dicembre 2026; nessun test con utenti reali o conversioni reali prima della stessa data.

### Registro cronologico
- 17-11-2026 — PR #55 aggiunge il percorso bulk autenticato per gli 8 documenti Markdown, manifesto JSON e test CI. Importazione live non eseguita.


---

## AGGIORNAMENTO LIVE — 17 NOVEMBRE 2026 (GitHub #1070 e Supabase read-only)

### Fonti consultate e perimetro
- Repository GitHub servellodm-a11y/misura-test-benessere, branch main; HEAD osservato prima dell'aggiornamento: 51cf0e22a19840658dc5be2d56ae69cf219037bd.
- Commit recenti verificati: PR #52 e #53, PR #55 e PR documentale #56 risultano integrate. PR #55 è stata integrata nel commit 8d2035ee0f1990e8efe1c3d6c06c90d020c1db13; PR #56 ha prodotto il commit 51cf0e22a19840658dc5be2d56ae69cf219037bd e modifica soltanto questo MASTER (+27 righe).
- PR #55 ha modificato 6 file (+233/-8): workflow static validation, manifesto Markdown, manifesto JSON, nextway-admin.html, nextway-admin.js, test scripts/test-nextway-zinzino-knowledge-import.mjs.
- GitHub Actions run #1069 (PR #55) e #1070 (push su main, commit applicativo #55): SUCCESS. Nella #1070 il job validate e tutti gli step elencati risultano success, incluso il nuovo contratto bulk import, i contratti Knowledge/RLS/workspace e i type-check delle Edge Functions. Run #1065 aveva fallito allo step Validate Zinzino Knowledge bulk import contract; la run #1069 successiva è passata. La #1070 precede il commit documentale #56, che non modifica codice applicativo.
- La branch main risulta protected=false, con required status checks disattivati/vuoti. Registrare come rischio di governance; nessuna modifica alle protezioni è stata eseguita.
- In questa sessione sono risultati disponibili i connettori GitHub e Supabase. Non risultano strumenti/connettori Netlify o Cloudflare disponibili: lo stato effettivo dei relativi deploy non è stato interrogato direttamente.
- Le conversazioni precedenti sono state utilizzate soltanto nei limiti del contesto disponibile; non è stata effettuata una lettura indiscriminata di chat non accessibili.

### Supabase live — lettura diretta del progetto
- Il connettore Supabase ha individuato il progetto nextway-platform, ref obqwbtlltxjfeirstsya, regione eu-west-1, stato ACTIVE_HEALTHY, PostgreSQL 17.11.0.011.
- Sono state usate esclusivamente operazioni di lettura: elenco progetto, tabelle, migrazioni, Edge Functions, sorgente di una funzione, query SQL SELECT sui cataloghi/policy/conteggi e Security/Performance/Health Advisors. Non sono stati usati apply_migration, deploy, scritture SQL o modifiche di configurazione.
- Il catalogo restituisce 24 tabelle nello schema public, di cui 21 con prefisso nextway_. Tutte le tabelle NEXTWAY hanno RLS attivo; FORCE ROW LEVEL SECURITY risulta false. RLS attivo non equivale a FORCE RLS.
- Conteggi letti per le tabelle CRM/workspace/Knowledge: nextway_leads=1; nextway_lead_activities=0; nextway_lead_conversion_requests=0; nextway_lead_creation_requests=1; nextway_workspaces=0; nextway_workspace_memberships=0; nextway_knowledge_documents=0; nextway_knowledge_chunks=0. Inoltre nextway_lead_audit_logs=3, nextway_setter_conversations=1, nextway_setter_workspace_generation_requests=1, nextway_api_rate_limits=2. I conteggi sono quelli restituiti dalla lettura live; non sono stati letti valori personali dei record.
- Correzione rispetto alla diagnostica SQL precedente fornita dall'utente: il catalogo Supabase live mostra ora nextway_lead_activities e nextway_lead_conversion_requests presenti, entrambe con zero righe. La query precedente in SQL Editor le aveva riportate assenti. La causa della divergenza (momento della lettura, contesto/ruolo o progetto selezionato in SQL Editor) non è stata determinata; il dato live più recente è quello del connettore sul ref indicato.
- nextway_leads contiene i campi di archiviazione archived_at, archived_by, archive_reason; ciclo stati comprensivo di In valutazione, Convertito cliente, Convertito partner; workspace_id nullable; campi di revisione manual_reviewed_at e manual_reviewed_by; commercial_audience nullable con valori ammessi customer/partner. Il commento DB precisa che la conversione CRM non crea automaticamente un cliente o partner.
- Le policy live includono: Lead owner/admin più workspace-scope; attività e conversioni con policy owner/admin e workspace-scope; richieste creazione con policy owner; workspace con policy platform-admin e lettura membri; membership con gestione platform-admin e lettura propria; documenti/chunks Knowledge con policy admin, lettura approved e workspace-scope; prompt e criteri con policy platform-admin.
- Funzioni/RPC verificate: nextway_is_platform_admin(), nextway_has_workspace_access(...), nextway_create_lead_with_conversation_commercial_v3(...), nextway_create_lead_with_conversation_idempotent_v2(...) e nextway_confirm_lead_manual_review(...) risultano SECURITY DEFINER con search_path=pg_catalog, public e EXECUTE per authenticated. nextway_merge_prospect_identity(...) e nextway_store_search_query_cache(...) risultano riservate a service_role. La variante workspace di nextway_search_knowledge con 5 argomenti è eseguibile da authenticated; la vecchia variante a 4 argomenti non lo è.
- Le tre tabelle nextway_api_rate_limits, nextway_setter_generation_requests e nextway_setter_workspace_generation_requests hanno RLS attivo ma nessuna policy. Potrebbero essere archivi privati accessibili soltanto tramite RPC SECURITY DEFINER; l'intenzionalità va documentata/verificata, non modificare automaticamente.
- Il bucket Storage nextway-knowledge esiste ed è privato, limite 12 MiB, MIME consentiti PDF/DOCX/TXT. Nessun documento o chunk Knowledge risulta presente; nessun workspace esiste ancora.

### Storico migrazioni — discrepanza da risolvere
- In questa sessione to_regclass('supabase_migrations.schema_migrations') restituisce la relazione presente e la tabella contiene 3 righe. Questo contrasta con il precedente errore SQL Editor 42P01 relation does not exist; la causa non è nota.
- Supabase list_migrations e la lettura della tabella restituiscono le stesse 3 registrazioni:
  - version 20261117114333, name 20261117130000_fix_nextway_set_lead_updated_at_search_path;
  - version 20261117123426, name fix_nextway_admin_and_ai_analysis_search_paths;
  - version 20261117132435, name nextway_lead_commercial_audience.
- Nel repository main risultano invece 46 file SQL in supabase/migrations. I tre file recenti corrispondenti sono 20261117114333_fix_nextway_set_lead_updated_at_search_path.sql, 20261117123426_fix_nextway_admin_and_ai_analysis_search_paths.sql e 20261117170000_nextway_lead_commercial_audience.sql. La versione registrata 20261117132435 non coincide con il timestamp del terzo file e il campo name della prima registrazione non coincide con il nome file. Non presumere che le 3 righe rappresentino l'intera storia applicata: riconciliare schema, file e tracking prima di applicare ulteriori migrazioni.
- Il precedente file diagnostico supabase/diagnostics/nextway_crm_prerequisites_readonly.sql non è stato eseguito dall'utente nel contesto accessibile; le verifiche live equivalenti sono state effettuate direttamente tramite SELECT e cataloghi Supabase.

### Edge Functions live e divergenza dal repository
- Elenco live: nextway-workspace-admin ACTIVE v3, verify_jwt=true, ultimo aggiornamento 12-11-2026; nextway-ai-setter ACTIVE v3, verify_jwt=false; nextway-conversion-provisioning ACTIVE v3, verify_jwt=true; nextway-search ACTIVE v3, verify_jwt=true; rapid-function ACTIVE v8 (nome visualizzato nextway-ai-setter), verify_jwt=true; hyper-api ACTIVE v5, verify_jwt=true.
- Assenti dall'elenco live: nextway-knowledge-ingest e nextway-knowledge-upload. Entrambe sono presenti nel repository main ma non risultano distribuite nel progetto. Il flusso di importazione introdotto dalla PR #55 non può essere considerato operativo live finché l'endpoint ingest non viene distribuito.
- La sorgente live di nextway-workspace-admin v3 usa NEXTWAY_ALLOWED_ORIGINS con fallback hardcoded alla sola origine Netlify. La versione repository main aggiunge esplicitamente http://localhost:8000 e https://misura-test-benessere.pages.dev. Il valore effettivo della variabile d'ambiente non è stato letto (nessun segreto/configurazione consultato): non si può concludere se l'origine Pages sia già ammessa a runtime. La funzione live è quindi arretrata rispetto al sorgente main e va riallineata solo nella finestra autorizzata.
- nextway-workspace-admin live mantiene verify_jwt=true e controlla lato server il ruolo platform_admin; l'azione create_workspace crea workspace in stato draft. Nessun workspace è stato creato.

### Knowledge Base Zinzino — stato repository vs live
- Il manifesto JSON main elenca 8 documenti italiani, tutti source_type=training_material, con fonte/versione dichiarata; il pacchetto è composto da sintesi e riferimenti NEXTWAY, non da policy Zinzino originali.
- Import policy: approval_status=pending, deduplicazione SHA-256, massimo 20 documenti per batch. Admin UI scarica e valida il manifesto e i file, poi invia i documenti sequenzialmente a /functions/v1/nextway-knowledge-ingest con JWT utente; prevede un singolo refresh session su 401 e retry idempotente dopo importazione parziale. Nessuna approvazione automatica.
- Il codice e i test della PR #55 sono presenti e la CI è superata, ma workspace, documenti e chunks live sono ancora a zero; le funzioni ingest/upload non risultano distribuite. Stato: codice nel repository COMPLETATO E VERIFICATO staticamente; operatività live DA COMPLETARE.

### Supabase Advisors — rilievi da triage, nessuna correzione eseguita
- Security: 3 tabelle RLS senza policy (quelle indicate sopra); 19 funzioni SECURITY DEFINER eseguibili da authenticated segnalate come WARN; protezione Auth contro password compromesse disabilitata (1 WARN). Sono rilievi da valutare nel contesto dei controlli interni e degli accessi RPC, non vulnerabilità automaticamente confermate.
- Performance: 24 foreign key senza indice di copertura; 25 avvisi RLS initplan; 32 indici non utilizzati; 14 gruppi di policy permissive multiple. Gli indici non utilizzati non vanno rimossi senza carico reale; le policy multiple possono essere intenzionali ma richiedono verifica semantica e prestazionale.
- Health Advisors: nessun rilievo restituito in questa lettura.
- Nessuna policy, funzione, password setting o indice è stato modificato.

### Stato per componente al 17-11-2026
- GitHub PR #52, #53, #55, #56 e CI #1069/#1070 — COMPLETATO E VERIFICATO nel repository.
- Schema CRM: tabelle attività, conversione, creazione e campi lifecycle/archive presenti; RLS attivo e policy rilevate — COMPLETATO E VERIFICATO come stato schema, non come test end-to-end.
- Workspace Zinzino Italia — DA COMPLETARE: tabella presente ma zero workspace; creazione soltanto tramite Admin UI autenticata come platform_admin.
- Knowledge Base — ESEGUITO MA NON VERIFICATO nel runtime: manifest e codice import nel repository, nessun documento live; funzioni ingest/upload assenti.
- Edge Function workspace-admin — BLOCCATO rispetto al rilascio: live v3 non allineata al sorgente main; deploy subordinato alla finestra autorizzata e alla verifica CORS.
- Migration tracking — BLOCCATO per nuove applicazioni finché non viene riconciliata la differenza 46 file repository / 3 registrazioni live e il precedente errore 42P01.
- Security/performance advisor findings — DA COMPLETARE: revisione controllata senza correzioni automatiche.
- Netlify/Cloudflare deploy live — ESEGUITO MA NON VERIFICATO in questa sessione: nessun connettore dedicato disponibile.

### Vincoli e prossimo passo operativo
- Restano validi i vincoli registrati: nessun deploy Netlify/produzione, nessun deploy Edge Function e nessun test con utenti reali o conversioni reali prima del 4 dicembre 2026, salvo nuova autorizzazione esplicita.
- Prima del 4 dicembre: preparare la riconciliazione documentale delle 46 migrazioni con le 3 registrazioni live e la verifica dei rilievi Advisor; non applicare DDL e non modificare funzioni/configurazioni.
- Dopo la finestra autorizzata: riallineare nextway-workspace-admin e distribuire nextway-knowledge-ingest/nextway-knowledge-upload con JWT e CORS verificati; eseguire preflight dall'origine Pages, chiamata autenticata platform_admin, creare il workspace draft via Admin UI, importare gli 8 documenti in pending e revisionarli uno per uno.
- Nessuna modifica a codice applicativo, database, Edge Functions live, deploy, impostazioni, segreti o configurazioni durante questa sessione.

### Registro cronologico MASTER
- 17-11-2026 19:56 Europe/Rome — aggiornamento documentale basato su HEAD GitHub, PR #52–#56, workflow/run #1065/#1069/#1070 e letture Supabase live. Registrati il nuovo stato CRM, la divergenza del tracking migrazioni, le Edge Functions mancanti, il pacchetto Knowledge e i rilievi Advisors. Solo MASTER modificato.

## VERIFICA DI AVANZAMENTO WORKSPACE E EDGE FUNCTION — 18-11-2026

### Letture live Supabase effettuate il 18-11-2026
- Progetto: nextway-platform, ref obqwbtlltxjfeirstsya.
- Conteggi live: 0 nextway_workspaces, 0 nextway_workspace_memberships, 0 nextway_workspace_prompts, 0 nextway_workspace_prospect_criteria, 0 nextway_knowledge_documents, 0 nextway_knowledge_chunks; 1 nextway_leads.
- Il profilo amministratore e le tabelle workspace risultano presenti nel progetto. Le colonne effettive di nextway_workspaces includono workspace_key, name, partner_name, sector, description, website_url, market_country, language_code, status, settings, created_by e timestamp.
- Migration tracking riletto: restano 3 sole registrazioni (versioni 20261117114333, 20261117123426, 20261117132435). La discrepanza con i file migration nel repository rimane irrisolta. Nessuna migrazione applicata.
- Edge Functions live: nextway-workspace-admin ACTIVE v3, verify_jwt=true; nextway-ai-setter ACTIVE v3, verify_jwt=false; nextway-search ACTIVE v3, verify_jwt=true; nextway-conversion-provisioning ACTIVE v3, verify_jwt=true; rapid-function ACTIVE v8, verify_jwt=true; hyper-api ACTIVE v5, verify_jwt=true.
- nextway-knowledge-ingest e nextway-knowledge-upload non risultano nell'elenco live.
- PR #10 è l'unica PR aperta restituita dalla ricerca corrente; riguarda la riduzione di query prospect ripetute e non costituisce il passaggio di allineamento workspace-admin.

### Divergenza verificata nextway-workspace-admin
- La funzione live v3 ha hash sorgente 3c2f70a8c67e01477ac966362a24e977e564317c3ed314b3ed3f32be28ebb711.
- Il file su main ha blob SHA 303bf5bb7c1b8adc84237c7387f81bbc1d7c09dd.
- I sorgenti non coincidono. La versione main contiene controlli ulteriori per l'attivazione membership: richiede una membership invited esistente, email utente confermata e, per profili creati da conversione, corrispondenza della conversione attivata con utente e workspace. Preserva inoltre l'invitante originale. La funzione live non contiene questi controlli nella porzione corrispondente.
- Il sorgente main ammette anche localhost:8000 e misura-test-benessere.pages.dev nella lista CORS predefinita, mentre la live ha fallback predefinito alla sola origine Netlify. Il valore effettivo del secret NEXTWAY_ALLOWED_ORIGINS non è stato letto; quindi non si può stabilire la lista CORS runtime completa.
- La divergenza è documentata, non corretta: nessun deploy Edge Function eseguito.

### Decisione operativa e blocchi
- Non creare il workspace Zinzino senza esplicita autorizzazione dedicata. I conteggi live confermano che non esiste ancora alcun workspace e che nessun contenuto Knowledge è stato caricato.
- Nessuna modifica a codice applicativo, DB, Edge Functions, segreti, impostazioni o deploy in questa sessione.
- Restano vincolanti i limiti già registrati: nessun deploy di produzione/Edge Function e nessun test con utenti reali o conversioni reali prima del 4 dicembre 2026, salvo nuova autorizzazione esplicita.
- Prossimo passo utile prima della finestra autorizzata: completare la revisione documentale della funzione workspace-admin e la riconciliazione migration tracking/schema. Preparare il piano di allineamento per il 4 dicembre; non distribuire né applicare migrazioni in anticipo.
- Il collegamento Knowledge Base → AI Setter e il multilinguismo IT/EN restano fasi successive, dopo l'allineamento del workspace e l'operatività amministrativa.

### Registro cronologico MASTER
- 18-11-2026 — letture read-only di Supabase live, elenco Edge Functions, migration tracking, conteggi workspace/Knowledge, confronto sorgente live e GitHub main di nextway-workspace-admin e stato PR aperte. Aggiornamento solo documentale; nessuna modifica runtime.


## KNOWLEDGE BASE WORKSPACE-SCOPED SEARCH E INTEGRAZIONE AI SETTER — 18-11-2026

### RPC Knowledge Base live
- La migrazione repository `20261111230000_nextway_workspace_scoped_rls.sql` è stata applicata al progetto Supabase live con nome registro `nextway_workspace_scoped_rls`, versione 20261118074914.
- La migrazione ha riallineato la RPC di ricerca Knowledge: nuova firma `nextway_search_knowledge(uuid,text,text,text,integer)` con parametro obbligatorio `p_workspace_id`.
- Verificato: filtro `d.workspace_id = p_workspace_id`; controllo `nextway_has_workspace_access(p_workspace_id)`; solo documenti `approved` e nel periodo di validità; `security invoker`; EXECUTE a authenticated sì, anon no.
- La vecchia firma senza workspace `nextway_search_knowledge(text,text,text,integer)` è rimasta presente ma non è eseguibile da authenticated. La nuova firma è compatibile con il payload già usato dall'interfaccia Admin Knowledge.
- La migrazione ha riconfermato gli oggetti RLS workspace-scoped già presenti: audit log, Lead, attività, conversioni e Knowledge. Nessuna riga cliente/documento è stata creata.
- Migration registry ora contiene 8 record (3 preesistenti + 5 applicazioni registrate il 18-11-2026). La riconciliazione completa dei restanti file migration rimane DA COMPLETARE.

### Analisi AI Setter e Knowledge
- Il codice `supabase/functions/nextway-ai-setter/index.ts` su main carica già configurazione commerciale, prompt e criteri approvati, ma non richiamava la Knowledge Base.
- La ricerca Admin UI era già scritta per passare `p_workspace_id`, ma la RPC live aveva ancora la vecchia firma senza workspace e nessun EXECUTE per authenticated. L'applicazione della migrazione workspace-scoped ha riallineato questa dipendenza.
- Il manifest Zinzino usa moduli distinti per argomento: customer_rewards, customer_catalog, customer_product_education, partner_program, partner_compensation_reference e partner_compensation_rules.
- Nessun documento Knowledge è attualmente caricato: conteggi live verificati 0 documenti e 0 chunk. Nessun workspace Zinzino è stato creato.

### Implementazione preparata in PR #58
- PR draft: https://github.com/servellodm-a11y/misura-test-benessere/pull/58
- Branch `feat/nextway-setter-knowledge-context-20261118`, ultimo head documentale `bcac7469c9011bd0d3f0000bb82161ab53946118`; il codice verificato dalla CI è al commit `8a4edecd90cfcec1d98b137cd75c73085afebd89` (i commit successivi hanno aggiornato solo il MASTER).
- L'AI Setter cerca estratti con la RPC workspace-scoped solo per il workspace della conversazione, per l'audience esplicita Cliente/Partner e per i moduli configurati nel campo `commercial_data.knowledge_modules`.
- Configurazione Zinzino:
  - Cliente: customer_rewards, customer_catalog, customer_product_education.
  - Partner: partner_program, partner_compensation_reference, partner_compensation_rules.
- La ricerca è limitata a 3 moduli, 2 chunk per modulo, massimo 6 estratti e 1.000 caratteri per estratto. Solo lingua italiana finché il supporto full-text multilingue non sarà completato.
- I retry con output già salvato non ripetono la ricerca Knowledge. I contenuti sono sanitizzati e trattati come dati di riferimento, non come istruzioni.
- Nuovo test statico `scripts/test-nextway-setter-knowledge-context.mjs` e step dedicato nella CI.
- GitHub Actions run 1075, commit `8a4edecd90cfcec1d98b137cd75c73085afebd89`, conclusione SUCCESS: https://github.com/servellodm-a11y/misura-test-benessere/actions/runs/44262344773.
- Il primo run 1074 era fallito soltanto per maiuscole/minuscole nell'asserzione del testo del prompt; corretta l'asserzione e il run 1075 è passato.
- Nessun deploy di `nextway-ai-setter`; PR #58 resta draft/non integrata. Nessuna chiamata OpenAI eseguita e nessun token/credito consumato. L'uso futuro del Setter continuerà a richiedere i token OpenAI già previsti dalla generazione; questa implementazione non è attiva in produzione.

### Advisor performance — 18-11-2026
- Rilevati 26 foreign key senza indice di copertura, 25 avvisi auth/RLS initplan, 14 gruppi di policy permissive multiple e 34 indici non utilizzati.
- Sono rilievi di ottimizzazione da valutare in modo mirato; non sono state applicate modifiche automatiche a indici o policy.
- Gli indici non utilizzati non vanno rimossi in questa fase: il database non ha ancora traffico reale sufficiente per una valutazione attendibile.

### Stato aggiornato
- COMPLETATO E VERIFICATO: RPC Knowledge Base workspace-scoped live, con permessi e filtri verificati.
- ESEGUITO MA NON VERIFICATO IN PRODUZIONE: codice AI Setter → Knowledge Base preparato su PR #58; CI statica e type-check Deno superati.
- DA COMPLETARE: review e integrazione PR #58; non effettuare merge finché non è escluso un deploy frontend di produzione non desiderato.
- DA COMPLETARE: deploy controllato di `nextway-ai-setter` solo quando è autorizzato l'utilizzo dei token OpenAI necessari alle generazioni e dopo l'integrazione del codice.
- DA COMPLETARE: importare e approvare i documenti Knowledge solo dopo creazione esplicitamente autorizzata del workspace Zinzino.
- DA COMPLETARE: collegare le Edge Functions `nextway-knowledge-ingest` e `nextway-knowledge-upload` al runtime; attualmente non risultano distribuite.
- DA COMPLETARE: multilinguismo full-text IT/EN e test integrati.

### Registro cronologico MASTER
- 18-11-2026 — applicata migrazione workspace-scoped RLS/Knowledge e verificata la nuova RPC. Preparata integrazione AI Setter→Knowledge su PR #58; CI run 1075 SUCCESS. Nessuna chiamata OpenAI, nessun deploy Setter, nessun documento/workspace creato.


## DISTRIBUZIONE EDGE FUNCTIONS KNOWLEDGE — 18-11-2026

- Distribuita `nextway-knowledge-ingest` v1, stato ACTIVE, `verify_jwt=true`, hash `d54320a75c2d07389fdad6aee2021541987a6f780ecc5f2517700938e96089e9`.
- Distribuita `nextway-knowledge-upload` v1, stato ACTIVE, `verify_jwt=true`, hash `621c744b557346751d6bae7550f707f838af1214db31a48a863501c2d9561628`.
- Le due funzioni usano il JWT dell'utente e verificano il ruolo `platform_admin`; upload richiama ingest con lo stesso token. Non sono stati modificati o letti secrets.
- Verificato tramite elenco live che entrambe le funzioni risultano ACTIVE v1 con JWT obbligatorio.
- Nessun upload o ingest runtime eseguito; non esiste ancora un workspace Zinzino né documenti Knowledge nel database.
- Nessun token OpenAI è stato consumato. L'ingestione documenti non richiede chiamate al provider AI.
- `nextway-ai-setter` resta live v3 e non è stato distribuito con il codice della PR #58, perché la generazione AI successiva utilizza token OpenAI. Il collegamento Knowledge è quindi preparato nel branch, non ancora attivo nel runtime.

### Registro cronologico MASTER
- 18-11-2026 — distribuite e verificate le Edge Functions `nextway-knowledge-ingest` e `nextway-knowledge-upload` v1 con JWT obbligatorio. Nessun documento caricato e nessun workspace creato.


## SUPPORTO MULTILINGUE IT/EN — KNOWLEDGE BASE E AI SETTER — 18-11-2026

### Database e ricerca full-text
- Preflight live: 0 documenti e 0 chunk; nessun contenuto esistente da migrare o ricostruire.
- Applicata migrazione `20261118080714_nextway_knowledge_bilingual_search.sql`, registrata live come versione `20261118080714`, nome `nextway_knowledge_bilingual_search`.
- La tabella documenti ammette ora `language_code` it/en.
- Aggiunta colonna generata `search_vector_en` e indice GIN dedicato; il vettore italiano esistente resta invariato.
- RPC `nextway_search_knowledge(uuid,text,text,text,integer)` seleziona vettore e configurazione linguistica italiana/inglese in base al documento e alla query.
- Confermati live: filtro workspace, membership, stato approved, validità, lingua identica documento/query; SECURITY INVOKER; EXECUTE authenticated sì, anon no.
- Smoke test SQL: full-text italiano e inglese entrambi restituiscono match corretti.

### Ingestione e caricamento
- `nextway-knowledge-ingest` aggiornata a v2 ACTIVE, `verify_jwt=true`, hash `424f69a56a1d34cc83dcb9db8bd38e65e61d40466b74f1f63a76803828206539`.
- `nextway-knowledge-upload` aggiornata a v2 ACTIVE, `verify_jwt=true`, hash `1d46a0366b24a5d0c071f6b074b2c25458e10c403dd1c32179caa5587a5ea7be`.
- Entrambe accettano soltanto `it` o `en`; autorizzazione platform_admin e approvazione pending obbligatoria restano invariate.
- Admin UI nel branch: selezione lingua upload e lingua di ricerca; import manifest accetta manifest/documenti IT/EN. Il pacchetto Zinzino attuale resta italiano e non è stato importato.

### AI Setter
- Selettore lingua bozza IT/EN nell'interfaccia Setter; la lingua entra nel payload e nell'idempotency scope, così un tentativo inglese non riusa un output italiano.
- La Edge Function verifica la lingua richiesta contro `supported_languages` della base commerciale o della configurazione workspace. Se non abilitata, rifiuta la richiesta.
- Zinzino `commercial-base.v1.json` dichiara `supported_languages: ["it","en"]`.
- Il recupero Knowledge usa la lingua della bozza e restituisce solo documenti della stessa lingua; non traduce né mescola automaticamente fonti italiane e inglesi.
- Prompt Setter richiede l'output nella lingua esplicitamente selezionata.
- `nextway-ai-setter` live resta v3; nessun deploy e nessuna chiamata OpenAI eseguita.

### CI e limiti
- Nuovo test statico esteso per vettori, RPC, ingest/upload, selezione lingua e allowlist workspace/brand.
- GitHub Actions run 1094 SUCCESS sul commit codice `f76432ffa4357592d810a7809d644c329e84db69`: test statici Knowledge Base IT/EN e type-check di tutte le Edge Functions completati dopo l'allineamento del nome file migrazione al registro live. Run: https://github.com/servellodm-a11y/misura-test-benessere/actions/runs/44264559129.
- Nessun token/credito AI consumato. Nessun documento, workspace, utente o conversione creati.
- Il frontend non è stato pubblicato su Netlify; le modifiche UI sono nel branch della PR #58.
- Questa tranche abilita la lingua dei documenti, della ricerca e delle bozze AI. La traduzione completa di tutte le schermate e dei messaggi amministrativi NEXTWAY resta DA COMPLETARE.

### Stato
- COMPLETATO E VERIFICATO: schema e ricerca full-text IT/EN live; Edge Functions Knowledge v2 live; smoke test SQL IT/EN.
- ESEGUITO MA NON VERIFICATO IN PRODUZIONE: codice Setter IT/EN, configurazione Zinzino e UI admin/Setter nel branch PR #58; CI statica/type-check in attesa del run 1091.
- DA COMPLETARE: localizzazione completa dell'interfaccia NEXTWAY; eventuale materiale documentale inglese verificato e approvato; deploy AI Setter soltanto quando autorizzato l'utilizzo dei token OpenAI.
- Nessun documento inglese è ancora caricato o approvato; non dichiarare il percorso EN operativo end-to-end finché non esiste una fonte inglese approvata.

### Registro cronologico MASTER
- 18-11-2026 — applicato supporto full-text IT/EN; distribuite Edge Functions Knowledge v2. Preparato selettore lingua AI Setter e allowlist Zinzino sul branch PR #58. Nessuna chiamata AI o deploy Setter.


## LOCALIZZAZIONE INTERFACCIA NEXTWAY IT/EN — 18-11-2026

### Implementazione
- Creato `nextway-i18n.js`, runtime unico di localizzazione senza dipendenze esterne, richieste di rete o chiamate AI.
- Italiano resta lingua predefinita; selettore EN/IT persistente nel browser tramite `localStorage`.
- Aggiornamento dinamico di `document.documentElement.lang` e del titolo pagina.
- Traduzione di testi, opzioni, placeholder e attributi accessibili; MutationObserver copre contenuti inseriti dinamicamente da UI e moduli.
- Le stringhe dinamiche sono tradotte solo quando corrispondono a voci note; i dati personali, i contenuti inseriti dall'utente, URL, JSON e testo dei documenti non vengono tradotti o alterati.
- Pagine collegate al runtime: `nextway-ai.html`, `nextway-admin.html`, `nextway-dashboard.html`, `nextway-analisi.html`, `nextway-ricerca.html`, `nextway-motore-ricerca.html`, `nextway-reset-password.html`.
- Le traduzioni includono navigazione, moduli CRM, filtri, dashboard, ricerca prospect, amministrazione workspace, Knowledge Base, AI Setter, messaggi di stato più comuni e recupero password.
- Nessuna modifica al sito pubblico `index.html`: questa tranche riguarda l'applicazione NEXTWAY operativa.

### Verifiche
- Aggiunto `scripts/test-nextway-localization.mjs`: verifica runtime, persistenza lingua, aggiornamento DOM, attributi form, pagine collegate e assenza di chiamate di rete/AI nel runtime.
- Workflow GitHub Actions run 1111: SUCCESS; step `Validate NEXTWAY Italian and English localization`: SUCCESS.
- Run: https://github.com/servellodm-a11y/misura-test-benessere/actions/runs/44265726091
- Nessuna chiamata OpenAI, nessun token/credito AI consumato.
- Nessun deploy Netlify; la UI resta sul branch PR #58.

### Limiti e prossimi completamenti
- La lingua inglese copre i testi statici e numerosi messaggi dinamici noti. Le stringhe dinamiche composte con dati runtime, nuovi messaggi futuri o contenuti non presenti nel dizionario possono restare in italiano: estendere il dizionario quando si aggiungono funzionalità.
- I contenuti commerciali, i documenti Knowledge e i dati inseriti dall'utente non vengono tradotti automaticamente: devono essere forniti nella lingua corretta e sottoposti ad approvazione.
- Il selettore lingua è locale al browser e non modifica la lingua del workspace né i dati nel database.
- Resta da eseguire un controllo visivo manuale delle pagine in EN e la verifica end-to-end dopo il rilascio frontend.
- Non dichiarare completata la localizzazione di tutto il prodotto NEXTWAY finché non sono coperte anche tutte le stringhe dinamiche e i futuri moduli.

### Stato
- COMPLETATO E VERIFICATO: runtime IT/EN, collegamento alle 7 pagine operative, test CI statici.
- ESEGUITO MA NON VERIFICATO VISIVAMENTE: resa completa in browser desktop/mobile e tutti i messaggi dinamici runtime.
- DA COMPLETARE: controllo visivo e copertura progressiva delle stringhe dinamiche mancanti; localizzazione del sito pubblico solo se richiesta.

### Registro cronologico MASTER
- 18-11-2026 — aggiunto runtime centralizzato di localizzazione IT/EN e test CI; nessun deploy frontend e nessun consumo di token AI.


### Estensione localizzazione dinamica — 18-11-2026
- Esteso il dizionario alle stringhe operative di autenticazione, connessione centrale, coda conversioni, audit, sincronizzazione cloud, amministrazione workspace, approvazione documenti e messaggi AI Setter.
- I dialoghi nativi `alert`, `confirm` e `prompt` usano la lingua selezionata, traducendo messaggi e valori iniziali noti.
- La traduzione dei messaggi composti riconosce prefissi dinamici comuni senza tradurre i dati personali inseriti o i valori dei Lead.
- Test aggiornato per verificare la localizzazione dei dialoghi nativi.
- GitHub Actions run 1115 SUCCESS, incluso il test `Validate NEXTWAY Italian and English localization`: https://github.com/servellodm-a11y/misura-test-benessere/actions/runs/44266081394
- La copertura non è ancora totale per ogni messaggio dinamico o testo generato da nuovi moduli: le voci non presenti nel dizionario restano nella lingua originale. Non tradurre automaticamente contenuti utente, documenti, JSON o dati commerciali.
- Stato: COMPLETATO E VERIFICATO per il runtime e il contratto statico; ESEGUITO MA NON VERIFICATO VISIVAMENTE per la resa effettiva su browser desktop/mobile.


### Copertura dinamica e test eseguibili IT/EN — 18-11-2026
- Esteso il dizionario alle conferme composte con valori runtime: attivazione/archiviazione workspace, approvazione documenti, importazione Knowledge, configurazione commerciale e coda conversioni.
- Tradotti i messaggi residui di AI Setter, sincronizzazione e controllo duplicati nella memoria condivisa.
- La traduzione dei frammenti riconosce le frasi statiche note all'interno di conferme composte, mantenendo invariati i nomi e gli altri valori dinamici.
- Aggiunto test automatico che confronta le stringhe passate a `say/status/alert/confirm/prompt` in `nextway-cloud.js`, `nextway-admin.js` e `nextway-setter.js` con il dizionario e i prefissi tradotti.
- Aggiunto controllo di copertura per i testi statici visibili, placeholder e attributi accessibili delle sette pagine operative.
- Aggiunto test eseguibile Node/V8 del runtime con DOM simulato: cambio lingua IT/EN, traduzione e ritorno IT, conferme dinamiche con dati variabili.
- GitHub Actions run 1125 SUCCESS: https://github.com/servellodm-a11y/misura-test-benessere/actions/runs/44267851327
- Stato: COMPLETATO E VERIFICATO per copertura statica, messaggi dinamici noti e comportamento del runtime in ambiente simulato.
- ESEGUITO MA NON VERIFICATO VISIVAMENTE: resa grafica su browser desktop/mobile e interazioni reali con Supabase. Non è disponibile un ambiente browser live autorizzato per la verifica in questa fase.
- Nessun deploy Netlify, nessuna chiamata OpenAI, nessun token/credito consumato.


## DOCUMENTAZIONE ENGLISH E GATE DI RILASCIO — 18 NOVEMBRE 2026

### Documentazione Zinzino in inglese
- Aggiunto `docs/companies/zinzino/knowledge/en/premier-kits-overview.en.draft.md`: sintesi inglese del catalogo ufficiale Italy (EN), senza prezzi o condizioni permanenti; richiede revisione umana prima dell'ingestione.
- Aggiunto `docs/companies/zinzino/knowledge/en/customer-rewards-program.en.review-required.md`: fonte inglese ufficiale individuata, ma PDF collegato alla pagina UK e datato 1 dicembre 2024; applicabilità ai clienti italiani non verificata. Stato `blocked_market_validation`; ingestione vietata.
- L'utente ha confermato che il PDF italiano `Piano-Comp..pdf` (35 pagine, footer 14/11/2024) è il riferimento europeo del piano compensi 2025 da utilizzare, pur con quella data stampata. È stata individuata la fonte ufficiale Zinzino del master inglese EU datato 12-02-2025: `https://zinzinowebstorage.blob.core.windows.net/filelibrary/CompensationPlan_EU_eng.pdf`.
- Aggiunto `docs/companies/zinzino/knowledge/en/compensation-plan-europe-2025.en.source.md`: scheda della fonte master inglese e criteri di approvazione. Non è una traduzione inventata: il documento inglese ufficiale viene usato come riferimento primario; il PDF italiano resta il riferimento confermato dall'utente.
- Le due date stampate (14/11/2024 italiano e 12-02-2025 master inglese) restano registrate. La necessità di ripetere un confronto pagina per pagina è SUPERATA dalla successiva conferma dell'utente del 18/11/2026 che l'equivalenza era già stata verificata e confermata nella sessione precedente. Non riaprire il confronto; lo stato di validità a novembre 2026 resta correttamente qualificato come conferma dell'utente, non verifica indipendente Zinzino.
- Nessun caricamento o approvazione su Supabase è stato eseguito.
- Nessun documento inglese è stato caricato o approvato nella Knowledge Base Supabase.

### Verifica visiva e test end-to-end
- Aggiunto `docs/NEXTWAY-RELEASE-VERIFICATION-CHECKLIST.md` con viewport desktop/mobile, pagine da ispezionare, criteri di accettazione, test sintetici Knowledge Base e restrizioni AI.
- La checklist è preparatoria: nessuna verifica visiva reale eseguita e nessun test end-to-end post-rilascio eseguito.
- I test AI-free dovranno usare un workspace dedicato e dati sintetici; le chiamate a OpenAI restano escluse senza autorizzazione esplicita.
- Nessun deploy Netlify, nessun merge, nessuna attivazione workspace, nessun consumo di token/crediti.

### Stato
- Documenti inglesi: **DRAFT / REVIEW REQUIRED**; Customer Rewards **BLOCKED** per verifica mercato e validità legale.
- Checklist visual/E2E: **PREPARATA, NON ESEGUITA**.
- PR #58: da mantenere aperta e in bozza.


## PIANO COMPENSI ZINZINO EU 2025 — ALLINEAMENTO CONFERMATO (18 NOVEMBRE 2026)

### Riferimenti documentali
- PDF italiano caricato dall'utente: Piano-Comp..pdf, 35 pagine, data stampata 14/11/2024.
- Master ufficiale europeo inglese ospitato da Zinzino: https://zinzinowebstorage.blob.core.windows.net/filelibrary/CompensationPlan_EU_eng.pdf, data stampata 12-02-2025.
- L'utente ha confermato che il piano europeo inglese e quello italiano corrispondono e che la verifica di equivalenza era già stata completata e confermata nella sessione precedente.
- L'utente ha inoltre confermato che la versione europea 2025 resta in vigore a novembre 2026 senza modifiche.

### Decisione correttiva
- La precedente annotazione del 18-11-2026 che segnalava conflitti materiali in Potential Earnings, CAB Accelerator e massimali multi-Income Center viene **SUPERATA**: derivava da una lettura non correttamente riallineata delle tabelle e non deve essere utilizzata come blocco operativo.
- Non richiedere una nuova conferma a Zinzino e non ripetere da zero il confronto già svolto e confermato.
- Per NEXTWAY, trattare il Piano Compensi EU 2025 italiano/inglese come documentazione corrispondente e ufficiale secondo la conferma dell'utente.
- Conservare i PDF originali e le rispettive date stampate: la differenza tra le date non costituisce, da sola, prova di divergenza delle regole.
- Non alterare, ricostruire o trasporre valori delle tabelle. Per le risposte commerciali usare le regole ufficiali del piano e mantenere sempre il disclaimer sui redditi: esempi e massimali non sono guadagni tipici, attesi o garantiti.

### Preparazione import Knowledge Zinzino — allineamento contratto (18 novembre 2026)
- Manifest italiano verificato: 7 file Markdown effettivamente presenti, tutti con `source_type=training_material`, lingua italiana e stato di approvazione `pending`.
- Report di confronto IT/EN mantenuto come documentazione interna e rimosso dal manifest destinato ai contenuti Partner.
- Corretto il controllo di quantità in `nextway-admin.js` da 8 a 7 documenti.
- Corretto `scripts/test-nextway-zinzino-knowledge-import.mjs` affinché controlli 7 documenti e lo stesso limite dell'interfaccia Admin.
- Riallineata la scheda Kit Partner: non riporta più come non acquisito il PDF italiano; rimangono correttamente disabilitati i calcoli automatici.
- Readback GitHub conferma corrispondenza tra manifest, numero atteso dall'Admin e numero atteso dal test; tutti i sette percorsi elencati sono stati recuperati dal branch.
- **ESEGUITO MA NON VERIFICATO localmente:** non è stato possibile eseguire Node.js sui file remoti tramite GitHub connector. Per l'ultimo HEAD non risultano ancora workflow run né status checks esposti da GitHub.
- Nessuna ingestione Supabase: il workspace `zinzino-italia` non è stato creato/attivato. Il manifest resta `pending`.
- Nessuna chiamata AI, token, credito, merge o deploy Netlify.

### Allineamento configurazione commerciale — 18 novembre 2026
- Aggiornato `docs/companies/zinzino/commercial-base.v1.json` sul branch: la fonte italiana è ora registrata come riferimento localizzato EU corrispondente al master 2025, sulla base della verifica già completata e confermata dal titolare della piattaforma.
- Aggiornato il registro del master inglese EU 12/02/2025 con lo stato di equivalenza confermata; le date stampate 14/11/2024 e 12/02/2025 restano conservate.
- Inserita una scheda strutturata del riferimento italiano e riallineata la conferma di validità a novembre 2026.
- La sequenza Fast Start NEXTWAY resta quella confermata: 4 punti cliente; 2 Partner con Ultimate Partner Kit, uno per lato; duplicazione dei due Partner; ulteriori 10 punti cliente (4+6). Nessun importo promozionale è stato dedotto.
- Restano disabilitati i calcoli automatici (`calculations_enabled=false`): copertura delle regole e casi di test indipendenti non sono ancora completi.
- Il documento Customer Rewards collegato al mercato UK resta bloccato per validazione Italia; la sintesi Premier Kits EN resta draft con approvazione umana richiesta.
- Nessuna ingestione Supabase, nessuna creazione workspace, nessun deploy Netlify, nessuna chiamata OpenAI o consumo di token/crediti.

### Stato
- **COMPLETATO E VERIFICATO (conferma dell'utente):** corrispondenza del Piano Compensi EU 2025 italiano/inglese e validità dichiarata a novembre 2026.
- **COMPLETATO SUL BRANCH:** metadati del piano e sequenza Fast Start riallineati in `commercial-base.v1.json`.
- **DA COMPLETARE:** preparare/validare il manifest Knowledge e completare l'allineamento degli altri materiali commerciali prima dell'eventuale ingestione amministrativa autorizzata.
- **NON ESEGUITO:** ingestione Supabase e approvazione documenti; nessun workspace Zinzino creato.
- Nessun token AI, deploy Netlify o merge eseguito.


## 18 novembre 2026 — ultima correzione test import Zinzino
- Corretto il messaggio finale di `scripts/test-nextway-zinzino-knowledge-import.mjs`: il manifest contiene 7 documenti, non 8.
- Aggiunto controllo statico che impedisce duplicati nei nomi file del manifest.
- Il test continua a controllare metadati, file presenti/non vuoti, limiti dimensione, JWT, approvazione pending e assenza di privilegi service_role nell'azione Admin.
- Modifica registrata sul branch `feat/nextway-setter-knowledge-context-20261118`; esecuzione locale Node.js non disponibile in questa sessione, quindi non dichiarare il test eseguito.
- Nessuna ingestione, workspace, merge, deploy o chiamata AI effettuati.


## PREPARAZIONE AMMINISTRATIVA IMPORT KNOWLEDGE ZINZINO — 18 NOVEMBRE 2026

- Creato `docs/companies/zinzino/knowledge/ADMIN-IMPORT-HANDOFF.md`: procedura amministrativa controllata, prerequisiti, lotto esatto di 7 documenti, criteri di arresto, gestione retry e controlli successivi.
- Il passaggio chiarisce che importazione e approvazione sono operazioni distinte: tutti i documenti devono rimanere `pending` fino a un'approvazione amministrativa esplicita.
- Esclusi dal lotto i documenti inglesi draft/review-required e il materiale Customer Rewards UK non validato per l'Italia.
- Verifica GitHub Actions sul commit precedente al documento di handoff: run 1151, job `validate`, SUCCESS. Lo step dedicato `Validate Zinzino Knowledge bulk import contract` è SUCCESS; anche gli step di sicurezza Knowledge ingest/upload e type-check delle Edge Functions sono SUCCESS.
- Questo esito risolve il precedente controllo di esecuzione: il test è stato effettivamente eseguito in CI su GitHub Actions, non soltanto letto o verificato staticamente tramite API.
- Il commit corrente della PR #58 al momento del controllo era `c1fabb045e24219b0a579d69007e04567f16c9ad`; il run 1151 è associato esattamente a tale SHA.
- **Stato importazione:** PREPARAZIONE AMMINISTRATIVA COMPLETATA; IMPORTAZIONE NON ESEGUITA. Workspace `zinzino-italia` non creato/attivato; nessun documento/chunk caricato; nessuna approvazione.
- Nessun merge, deploy Netlify, chiamata OpenAI o consumo di token/crediti.


### Rettifica stato esecuzione test — 18 novembre 2026
La nota precedente che indicava il test come non eseguito localmente descriveva correttamente l'assenza di un'esecuzione sul Mac, ma non teneva conto della successiva esecuzione automatica CI. Il test `Validate Zinzino Knowledge bulk import contract` è stato eseguito con esito SUCCESS nella GitHub Actions run 1151 sul commit `c1fabb045e24219b0a579d69007e04567f16c9ad`. Pertanto: **test automatizzato CI COMPLETATO E VERIFICATO**; test locale sul Mac non eseguito e non necessario per attestare l'esito CI.


## 18 novembre 2026 — Correzione bootstrap Owner workspace

- Diagnosi confermata su Supabase: la Edge Function `nextway-workspace-admin` rifiutava ogni membership `active` su workspace `draft`; l'errore osservato dall'utente era generato dal backend.
- Workspace Zinzino Italia: `zinzino-italia`, ID `b4b79015-ea09-46f5-9d37-501bd3895cad`, resta `draft`; nessuna membership presente al momento della diagnosi.
- Indici DB verificati: vincolo univoco `(workspace_id,user_id)` e indice parziale `nextway_workspace_one_owner_uidx`, che impedisce più Owner invited/active per workspace.
- Patch sul branch `feat/nextway-setter-knowledge-context-20261118`:
  - bootstrap ammesso solo per il proprio profilo dell'amministratore autenticato;
  - ruolo obbligatorio `workspace_owner`;
  - workspace deve essere `draft`;
  - deve esistere una membership precedente in stato `invited`;
  - email dell'utente deve essere confermata;
  - tutti gli altri casi di membership active continuano a richiedere workspace active;
  - attivazione workspace rifiutata se non esiste un Owner con membership `active`.
- Test statico aggiunto: `scripts/test-nextway-workspace-admin-bootstrap.mjs`; registrato nel workflow `.github/workflows/nextway-static-validation.yml`.
- Commit patch: `6d7084a1397248d37e9f2cbfb99899df3a8381ad`.
- Commit test: `c61473bfa231b704234e254ab094df4ba8ac7b94`.
- Commit workflow: `e12866ab465f586258395b4a182b51e86ce99ece`.
- Verifica contenuti GitHub post-commit: guardie bootstrap, invito preliminare, Owner attivo richiesto per attivazione workspace e registrazione test nel workflow presenti.
- CI: nessun workflow run/status associato al commit `e12866ab465f586258395b4a182b51e86ce99ece` al momento dell'ultima interrogazione; test automatico quindi **non ancora verificato**.
- Non eseguiti deploy Edge Function, migrazioni DB, merge PR, deploy Netlify, attivazione workspace o chiamate AI. PR #58 resta aperta e draft.
- Sequenza operativa dopo la verifica CI e il successivo rilascio autorizzato: creare membership Owner in stato `invited`; attivare la stessa membership come Owner (solo per l'amministratore autenticato); quindi attivare il workspace.


### Aggiornamento completamento bootstrap Owner — 18 novembre 2026, ore 10:50

- Corretto il test di regressione preesistente `scripts/test-nextway-prospect-central-memory-integration.mjs`, che richiedeva la vecchia condizione di blocco assoluto e non contemplava l'eccezione bootstrap strettamente limitata all'Owner iniziale.
- Corretto anche il dizionario IT/EN: `Importa pacchetto Zinzino (7 documenti)` → `Import Zinzino package (7 documents)`.
- GitHub Actions run **44289097565**: `SUCCESS` sul commit `d6bc116e9bb957f14d5567dcd7a74f5c94369940`. Tutti i 70 step completati, inclusi test Owner bootstrap, localizzazione IT/EN, regressione workspace e type-check Deno della Edge Function `nextway-workspace-admin`.
- Edge Function `nextway-workspace-admin` distribuita su Supabase progetto `obqwbtlltxjfeirstsya`: versione **5**, stato `ACTIVE`, `verify_jwt=true`, SHA-256 `8c8fa3b50985192ef738897389517951a18673fa73ade81fa89c139126283359`.
- Verifica post-deploy del sorgente live: presenti la guardia bootstrap Owner e il controllo che impedisce l'attivazione del workspace senza Owner active.
- Verifica DB successiva al deploy: workspace `zinzino-italia` ancora `draft`; membership totali 0; Owner attivi 0. Nessuna modifica ai dati di produzione.
- La PR #58 resta aperta, draft e non merged. Head corrente al momento dell'aggiornamento: `d28c7deb41d4ff9de97130ae76836b61a6b7583f`. Il codice della Edge Function e i test inclusi nella run SUCCESS sono invariati rispetto al commit validato; i commit successivi riguardano il solo workflow e documentazione/controlli.
- Non eseguiti merge, deploy Netlify, migrazioni SQL, chiamate AI o test su utenti reali.
- **Azione manuale ancora necessaria nella UI autenticata**: creare la membership Owner in stato `invited` per il proprio profilo; quindi modificarla in `active` (ora consentito dal bootstrap autenticato); infine attivare il workspace. L'invito è un record interno e non invia email.
- Non tentare di attivare il workspace prima che la membership Owner sia activ

## AGGIORNAMENTI SUCCESSIVI CONSERVATI DA MAIN

AGGIORNAMENTO SERALE — STATO LIVE E PR #57/#58 — 18-11-2026, ORE 19:24

### Perimetro, fonti e distinzione delle evidenze
- Aggiornamento basato su letture GitHub e Supabase effettuate il 18-11-2026 alle 19:24 Europe/Rome. Il progetto Supabase è stato interrogato esclusivamente in lettura; i log GitHub Actions sono stati consultati senza rilanciare workflow.
- HEAD di `main` osservato: `163852dc11400bd971ca9d4921e8c2a421d1a7dd` (`163852d`), commit documentale del mattino. Il commit combinato di stato GitHub non ha restituito status check associati a questo SHA; le evidenze CI sotto riportate appartengono ai branch PR, non a `main`.
- La precedente rilevazione del 18 novembre che riportava 0 workspace, 0 membership, sole 3 migrazioni e `nextway-workspace-admin` v3 è superata dai controlli live delle 19:24 qui registrati. Non usare quei valori precedenti come stato corrente.
- Nessuna modifica a codice applicativo, database, Edge Functions, impostazioni, segreti, configurazioni o deploy è stata eseguita in questo aggiornamento. Le variazioni live sono state soltanto osservate; questa verifica non attribuisce l'azione o l'autore che le ha prodotte.

### GitHub: PR e validazione automatizzata
- PR #58, `feat/nextway-setter-knowledge-context-20261118`: **OPEN, DRAFT, NOT MERGED**. Head osservato `03b667dcdd121eecec66862d1efb74bc9d5b2e9f`; confronto con `main`: 114 commit avanti, 0 indietro. Il diff comprende modifiche a AI Setter, Knowledge Ingest/Upload, workspace-admin, migrazione di ricerca Knowledge bilingue, localizzazione IT/EN, test e documentazione. Il contenuto del branch non è quindi parte di `main`.
- GitHub Actions `NEXTWAY static validation`, run #1177, ID `44289262709`, sul commit head della PR #58: **SUCCESS**. Il job `validate` e tutti gli step riportati risultano completati con successo. I log confermano, tra gli altri: test statico workspace/Owner bootstrap; contratto di recupero Knowledge dal Setter; contratto localizzazione IT/EN; controlli workspace-scoped, audience-scoped, lingua-specifici, approved-only, validità, sanitizzazione e limiti; type-check Deno di AI Setter, Knowledge Ingest, Knowledge Upload, conversion provisioning, workspace-admin e search. Nei log risultano inoltre 68/68 controlli statici sul flusso conversione workspace e 6/6 test unitari sul ciclo invito Partner.
- La run #1177 dimostra il superamento dei controlli automatizzati del branch, non un collaudo end-to-end della UI live o un test con utenti reali. La PR resta draft e non integrata.
- PR #57, `fix/nextway-workspace-admin-conversion-guards-20261118`: **OPEN, DRAFT, NOT MERGED**. Head `53918a39b5f9e923f995c754ee0d77b73638c391`; la run osservata sul commit, #1073 (ID `44261580710`), è **SUCCESS**. La PR riguarda le guardie statiche di sicurezza per email confermata, membership invited, integrità conversione e conservazione dell'invitante.
- La PR #10 resta aperta e non mergeable; riguarda la riduzione delle ricerche prospect ripetute e non è il passaggio di allineamento workspace/Knowledge.

### Supabase live: stato aggiornato
- Progetto `nextway-platform`, ref `obqwbtlltxjfeirstsya`, regione `eu-west-1`: **ACTIVE_HEALTHY**.
- Conteggi letti direttamente: `nextway_workspaces` = 1; `nextway_workspace_memberships` = 1; `nextway_workspace_prompts` = 0; `nextway_workspace_prospect_criteria` = 0; `nextway_knowledge_documents` = 0; `nextway_knowledge_chunks` = 0; `nextway_leads` = 1.
- Il workspace `zinzino-italia` / “Zinzino Italia” risulta **active**. La membership associata risulta `workspace_owner` con stato **active**. È quindi verificato che il bootstrap Owner e l'attivazione workspace sono ora completati sul database live. La query non ha identificato chi abbia eseguito l'ultima attivazione né il momento esatto dell'operazione.
- Il workspace attivo non è ancora popolato: nessun prompt, criterio di prospect o documento/chunk Knowledge risulta presente. Non dichiarare quindi completata l'operatività documentale o la governance AI del workspace.
- Migration tracking: ora risultano 9 registrazioni:
  - `20261117114333` — `20261117130000_fix_nextway_set_lead_updated_at_search_path`;
  - `20261117123426` — `fix_nextway_admin_and_ai_analysis_search_paths`;
  - `20261117132435` — `nextway_lead_commercial_audience`;
  - `20261118074515` — `nextway_conversion_request_workspace_snapshot`;
  - `20261118074524` — `nextway_conversion_workspace_finalization`;
  - `20261118074531` — `nextway_partner_conversion_cancellation`;
  - `20261118074537` — `nextway_setter_stale_output_trigger_workspace_fix`;
  - `20261118074914` — `nextway_workspace_scoped_rls`;
  - `20261118080714` — `nextway_knowledge_bilingual_search`.
- Il registro è quindi passato da 3 a 9 versioni rispetto alla precedente lettura. La riconciliazione completa file-migrazione → oggetti effettivi (tabelle, colonne, indici, trigger, policy, grant e definizioni RPC) resta **DA COMPLETARE**; la sola presenza nel registro non sostituisce il confronto delle definizioni live.

### Edge Functions live
- `nextway-workspace-admin`: **ACTIVE v5**, `verify_jwt=true`, SHA-256 sorgente `8c8fa3b50985192ef738897389517951a18673fa73ade81fa89c139126283359`. La versione live include la lista CORS predefinita con localhost:8000 e il dominio Pages, oltre alle origini configurate; il valore del secret `NEXTWAY_ALLOWED_ORIGINS` non è stato letto.
- `nextway-knowledge-ingest`: **ACTIVE v2**, `verify_jwt=true`.
- `nextway-knowledge-upload`: **ACTIVE v2**, `verify_jwt=true`.
- `nextway-ai-setter`: **ACTIVE v3**, `verify_jwt=false`. La PR #58 contiene modifiche al sorgente AI Setter per il recupero Knowledge, ma la descrizione della PR dichiara che questa versione modificata non è stata distribuita. Non dichiarare il collegamento Knowledge Base → AI Setter operativo sul live.
- `nextway-search`: **ACTIVE v3**, `verify_jwt=true`.
- `nextway-conversion-provisioning`: **ACTIVE v3**, `verify_jwt=true`.
- `hyper-api`: **ACTIVE v5**, `verify_jwt=true`.
- È inoltre presente una funzione con slug `rapid-function`, nome visualizzato `nextway-ai-setter`, **ACTIVE v8**, `verify_jwt=true`. Va mantenuta distinta dalla funzione con slug `nextway-ai-setter` v3: la relazione tra i due endpoint non è stata determinata in questa verifica.

### Stato per componente
- Workspace Zinzino creato e attivo; membership Owner active: **COMPLETATO E VERIFICATO** sul database live.
- `nextway-workspace-admin` v5: **COMPLETATO E VERIFICATO** quanto a versione/stato live e hash; i test statici del branch sono PASS.
- Knowledge Ingest e Upload v2: **COMPLETATO E VERIFICATO** quanto al deployment live. Importazione e approvazione dei documenti: **DA COMPLETARE** (0 documenti e 0 chunk).
- Migrazioni conversione, workspace-scoped RLS e ricerca Knowledge bilingue: **COMPLETATO E VERIFICATO** quanto alla presenza nel migration tracking; verifica completa delle definizioni DB: **DA COMPLETARE**.
- Prompt e criteri workspace: **DA COMPLETARE** (nessun record presente).
- Recupero Knowledge nell'AI Setter: **ESEGUITO MA NON VERIFICATO sul live**; contratto statico PASS nel branch PR #58, ma funzione live `nextway-ai-setter` ancora v3 e PR non merged.
- Localizzazione UI IT/EN: **ESEGUITO MA NON VERIFICATO sul live**; test statico PASS nel branch PR #58, ma codice non ancora integrato in `main`.
- Verifica visiva desktop/mobile e test end-to-end: **DA COMPLETARE** dopo la finestra e l'autorizzazione di rilascio.
- Merge PR #57/#58, deploy frontend Netlify e ulteriori modifiche live: **BLOCCATO/RINVIATO** secondo i vincoli già registrati; nessuna di queste operazioni è stata eseguita in questo aggiornamento.

### Prossimo passo operativo
1. Proseguire il punto 1 con la riconciliazione read-only delle 9 migrazioni registrate rispetto ai file del repository e alle definizioni effettive di policy, trigger, indici, grant e RPC.
2. Dopo la riconciliazione, completare la revisione tecnica della PR #58 e definire un piano di rilascio separato per AI Setter/Knowledge/UI IT-EN. Non eseguire merge, migrazioni o deploy senza autorizzazione esplicita e senza rispettare il vincolo temporale già registrato.
3. Solo dopo il rilascio autorizzato: popolare il workspace con contenuti approvati e configurazioni; quindi eseguire test end-to-end e verifica visiva.

### Registro cronologico MASTER
- 18-11-2026 19:24 Europe/Rome — nuova lettura read-only GitHub/Supabase: PR #57/#58, Actions #1073/#1177 e log #1177; 9 migrazioni registrate; workspace Zinzino active con Owner active; funzioni workspace-admin v5 e Knowledge ingest/upload v2 live; AI Setter live v3; nessun documento/chunk o prompt/criterio. Aggiornato esclusivamente MASTER_NEXTWAY.md; nessuna modifica runtime.


## AGGIORNAMENTO SERALE — CONTINUITÀ OPERATIVA — 19-11-2026, ORE 19:06 EUROPE/ROME

### Perimetro e metodo
- Verifica effettuata il 19-11-2026 alle 19:06 Europe/Rome tramite letture GitHub e Supabase. Database, repository e workflow sono stati consultati in sola lettura.
- Le informazioni riportate qui sotto come verificate derivano dalle risposte live disponibili in questa sessione. Le altre ricostruzioni storiche restano quelle già documentate nel MASTER; non sono state presunte letture di conversazioni non accessibili.
- Nessuna modifica a codice applicativo, migrazioni, database, Edge Functions, impostazioni, segreti, configurazioni o deploy.

### GitHub — branch main e repository
- HEAD di `main`: `4474db32712d95a730f3432271f55671cde20400` (`4474db3`), commit del 18-11-2026 alle 18:31:13 UTC, messaggio `Update MASTER NEXTWAY live status and PR validation — 2026-11-18`.
- La cronologia GitHub consultata non mostra commit successivi a `4474db3`. Il commit è stato aperto e verificato: modifica esclusivamente `MASTER_NEXTWAY.md`, con 62 aggiunte e nessuna cancellazione. Nessuna modifica applicativa su `main` rilevata dopo quel commit.
- Albero ricorsivo corrente: 264 elementi, non troncato; 46 file di migrazione SQL, sei entrypoint Edge Function e un workflow NEXTWAY static validation. Il conteggio descrive il repository su `main`, non lo stato del deployment.
- PR aperte rilevate, tutte ancora **OPEN / DRAFT / NOT MERGED**:
  - #58 `Integrate workspace-scoped Knowledge Base context into AI Setter`, head `03b667dcdd121eecec66862d1efb74bc9d5b2e9f`;
  - #57 `Add NEXTWAY workspace conversion security regression guards`, head `53918a39b5f9e923f995c754ee0d77b73638c391`;
  - #10 `Avoid repeated NEXTWAY prospect searches and wasted search units`, head `3bcb541`.
- La PR #58 contiene il lavoro di recupero Knowledge nel contesto AI Setter e localizzazione IT/EN, ma non è integrata in `main`. La PR #57 aggiunge controlli statici di regressione per le guardie di conversione; non è integrata. La PR #10 riguarda la riduzione delle ricerche prospect ripetute.
- Il connettore GitHub ha reso accessibili commit, albero, PR, workflow, job e log; non è stato necessario presumere accesso al Mac locale o a chat non disponibili.

### GitHub Actions — workflow e log
- Workflow `.github/workflows/nextway-static-validation.yml` recuperato da `main`, blob SHA `6e0db69966e6a00c61f024ca5be4631cdb28a217`. Il workflow usa permessi `contents: read`, trigger push e pull_request con filtri sui percorsi e un job `validate`.
- Ultima run disponibile nell'elenco consultato: NEXTWAY static validation run #1177, ID `44289262709`, sul branch della PR #58; conclusione **SUCCESS**. Il job `validate` (ID `134749903094`) risulta completato con successo e i 67 step numerati di validazione/type-check risultano tutti completati con successo.
- Log del job recuperati. Coprono, tra gli altri: audit e privacy CRM, sicurezza provisioning e Edge Functions, rate limit/idempotenza, Knowledge SQL/Ingest/Upload/import, multi-workspace, workspace-admin e bootstrap Owner, CORS, associazione dati e membership, RLS workspace-scoped, generazione AI Setter, conversioni/inviti/cancellazioni, UI, configurazione commerciale Zinzino, prospect pipeline e type-check Deno delle sei funzioni.
- La run #1177 è riferita al merge commit temporaneo della PR #58 (`d4eeded0204c74f99b5d0d89a3c98da5570fa2aa`), non a un nuovo commit di `main`. È prova del superamento dei controlli automatici su quel branch, non di test runtime Supabase, collaudo end-to-end o operatività live del nuovo codice.
- Nell'elenco delle run non risultano esecuzioni successive al 18-11-2026. Non sono stati rilanciati workflow né eseguiti test locali in questa sessione.

### Supabase live — stato e dati verificati
- Progetto `nextway-platform`, ref `obqwbtlltxjfeirstsya`, regione `eu-west-1`: stato **ACTIVE_HEALTHY**; PostgreSQL 17.11.
- Snapshot read-only dei conteggi:
  - `nextway_workspaces`: 1;
  - `nextway_workspace_memberships`: 1;
  - `nextway_workspace_prompts`: 0;
  - `nextway_workspace_prospect_criteria`: 0;
  - `nextway_knowledge_documents`: 0;
  - `nextway_knowledge_chunks`: 0;
  - `nextway_leads`: 1.
- Workspace `zinzino-italia` / “Zinzino Italia”: **active**, `language_code = it`, `market_country = NULL`. Il valore nullo di `market_country` è un dato live osservato e va chiarito rispetto alla configurazione commerciale prevista; non è stato corretto.
- Membership associata: ruolo `workspace_owner`, stato `active`. La query di schema ha confermato che le colonne effettive della tabella membership includono `workspace_id`, `user_id`, `workspace_role` e `membership_status` (non `profile_id`).
- Migration tracking: le registrazioni restano 9, senza nuove versioni rispetto all'ultima verifica documentata del 18-11-2026. La lista dettagliata è riportata nella sezione del 18-11-2026. La riconciliazione file-migrazione → definizioni effettive di tabelle, colonne, indici, trigger, policy, grant e RPC resta **DA COMPLETARE**.
- La verifica live conferma che il workspace è attivo ma non ancora popolato con prompt, criteri di prospect o documenti/chunk Knowledge. Il singolo Lead presente non equivale a un collaudo commerciale completo.

### Edge Functions live
Elenco letto nuovamente da Supabase; tutte risultano `ACTIVE`:
- `nextway-workspace-admin`: v5, `verify_jwt=true`, hash sorgente `8c8fa3b50985192ef738897389517951a18673fa73ade81fa89c139126283359`.
- `nextway-ai-setter`: v3, `verify_jwt=false`.
- `nextway-knowledge-ingest`: v2, `verify_jwt=true`.
- `nextway-knowledge-upload`: v2, `verify_jwt=true`.
- `nextway-search`: v3, `verify_jwt=true`.
- `nextway-conversion-provisioning`: v3, `verify_jwt=true`.
- `hyper-api`: v5, `verify_jwt=true`.
- È presente anche lo slug `rapid-function`, nome visualizzato `nextway-ai-setter`, v8, `verify_jwt=true`; resta distinto dallo slug `nextway-ai-setter` v3. La relazione funzionale tra i due endpoint non è stata determinata in questa verifica.
- La presenza live delle funzioni Knowledge Ingest/Upload non dimostra che il workspace sia già alimentato o che l'AI Setter live recuperi i documenti. Il recupero Knowledge proposto nella PR #58 non è ancora parte di `main` e non risulta distribuito come nuova versione dell'AI Setter live.

### Stato per componente
- Workspace Zinzino e membership Owner attivi: **COMPLETATO E VERIFICATO** sul database live.
- Progetto Supabase disponibile e sano: **COMPLETATO E VERIFICATO** al momento della lettura.
- `nextway-workspace-admin` v5 e funzioni Knowledge Ingest/Upload v2: **COMPLETATO E VERIFICATO** quanto a presenza e versione live; non equivale a collaudo completo di tutti i flussi.
- AI Setter live v3: **COMPLETATO E VERIFICATO** quanto a versione e configurazione `verify_jwt=false`; recupero Knowledge e localizzazione della PR #58: **DA COMPLETARE sul live**.
- Knowledge Base: funzioni di upload/ingest presenti, ma documenti e chunk live = 0: popolamento e approvazione **DA COMPLETARE**.
- Prompt e criteri del workspace: **DA COMPLETARE** (0 record).
- `market_country` del workspace nullo: **DA CHIARIRE / DA COMPLETARE** rispetto alla configurazione commerciale prevista.
- Riconciliazione completa delle 9 migrazioni con gli oggetti DB: **DA COMPLETARE**.
- PR #57 e #58: **DA COMPLETARE** (aperte, draft, non integrate); CI della PR #58: **COMPLETATO E VERIFICATO** per la run #1177 e i relativi log.
- Test end-to-end, verifica UI live e collaudo con utenti: **DA COMPLETARE**, nel rispetto dei vincoli di rilascio già registrati.

### Errori e correzioni diagnostiche
- Una prima query read-only ha usato il nome colonna `profile_id` per la membership; la lettura di `information_schema.columns` ha chiarito che il campo effettivo è `user_id`, con ruolo/stato in `workspace_role` e `membership_status`. La query è stata corretta; nessun dato o schema è stato modificato.
- Nessun errore di piattaforma o di deployment è stato dedotto da questa correzione diagnostica.

### Prossimo passo operativo preciso
1. Continuare la riconciliazione read-only delle 9 migrazioni registrate, confrontando ogni file SQL con le definizioni live di tabelle/colonne, indici, trigger, policy, grant e RPC.
2. Chiarire perché `market_country` è nullo nel workspace Zinzino e quale fonte/configurazione debba governarlo; nessuna correzione automatica.
3. Confrontare il sorgente live AI Setter v3 con il ramo PR #58 per definire l'allineamento Knowledge/UI IT-EN, senza merge o deploy.
4. Rispettare il vincolo di non effettuare deploy, merge, migrazioni o test con utenti reali prima del 4-12-2026, salvo nuova autorizzazione esplicita.

### Registro cronologico MASTER
- 19-11-2026 19:06 Europe/Rome — verificati HEAD main invariato a `4474db3`, commit precedente limitato al MASTER, PR #57/#58/#10 ancora aperte e draft, workflow e log Actions #1177 con job validate SUCCESS, progetto Supabase ACTIVE_HEALTHY, 9 migrazioni, workspace Zinzino active con Owner active, `market_country` nullo, conteggi Knowledge/prompts/criteri a zero e versioni Edge Functions live. Aggiornato esclusivamente `MASTER_NEXTWAY.md`; nessuna modifica runtime.

## AGGIORNAMENTO SERALE — 20-11-2026, ORE 19:45 EUROPE/ROME

### Perimetro e metodo
- Verifica eseguita in sola lettura tramite connettori GitHub e Supabase effettivamente disponibili. Non sono state consultate chat non accessibili né presunti file locali del Mac.
- Nessuna modifica a codice applicativo, database, migrazioni, Edge Functions, impostazioni, segreti, configurazioni o deployment. L'unica modifica di questa sessione è l'aggiornamento documentale del presente file.

### GitHub — stato di main e pull request
- Ultimo commit osservato su `main`: `ec9bf53ce03fb046e2c6156bb40a75ff8fbfc586`, 19-11-2026 18:10:05 UTC, messaggio `Update MASTER NEXTWAY nightly status — 2026-11-19`. Il diff del commit contiene esclusivamente `MASTER_NEXTWAY.md` (81 aggiunte, nessuna cancellazione).
- Il precedente commit `4474db32712d95a730f3432271f55671cde20400` è l'ultimo commit applicativo/documentale precedente a `ec9bf53`; nella cronologia recente consultata non risultano commit applicativi successivi. Il codice su `main` non mostra quindi avanzamenti successivi al 18-11-2026 nel perimetro verificato.
- Blob del MASTER recuperato prima di questo aggiornamento: `31db660b945619ebcd7c76e717f6ad3c5b4a615f`.
- Pull request #58 `Integrate workspace-scoped Knowledge Base context into AI Setter` e #57 `Add NEXTWAY workspace conversion security regression guards` risultano ancora OPEN dall'endpoint issue GitHub. Anche #10 `Avoid repeated NEXTWAY prospect searches and wasted search units` risulta OPEN. Il connettore issue non espone in questa lettura i campi completi di draft/mergeability; lo stato draft documentato in precedenza non è stato riconfermato autonomamente.
- La PR #58 include modifiche a AI Setter, UI/localizzazione, test e la migrazione `supabase/migrations/20261118080714_nextway_knowledge_bilingual_search.sql`. La PR #57 include `MASTER_NEXTWAY.md` e `scripts/test-nextway-workspace-admin-security.mjs`.

### GitHub Actions — workflow e log
- Workflow `.github/workflows/nextway-static-validation.yml` su `main`, blob `6e0db69966e6a00c61f024ca5be4631cdb28a217`; permessi dichiarati `contents: read`, job `validate` su `ubuntu-latest`.
- Run #1177 (ID `44289262709`), associata al commit della PR #58, conclusione SUCCESS: tutti i 67 step numerati risultano completati con successo. Il log completo del job è stato recuperato.
- Run #1073 (ID `44261580710`), associata al commit della PR #57, conclusione SUCCESS: tutti i 65 step numerati risultano completati con successo.
- Il log #1177 contiene un warning non bloccante sulla deprecazione di Node.js 20 usato internamente da `actions/checkout@v4` e `actions/setup-node@v4`, con runner che forza Node.js 24. Da pianificare l'aggiornamento delle action quando compatibile.
- Le due run sono controlli automatici sui rispettivi commit/branch PR, non test runtime del database né prova di deploy del codice PR. Il connettore disponibile restituisce run associate ai commit PR e non un inventario completo di tutte le run del repository; non si dichiara quindi assenza assoluta di altre run.

### Supabase — progetto, dati e migration tracking
- Progetto `nextway-platform`, ref `obqwbtlltxjfeirstsya`, regione `eu-west-1`, stato `ACTIVE_HEALTHY`, PostgreSQL 17.11.
- Conteggi read-only: `nextway_workspaces` 1; `nextway_workspace_memberships` 1; `nextway_leads` 1; `nextway_workspace_prompts` 0; `nextway_workspace_prospect_criteria` 0; `nextway_knowledge_documents` 0; `nextway_knowledge_chunks` 0.
- Workspace `zinzino-italia` / `Zinzino Italia`: `active`, lingua `it`, `market_country = NULL`. Membership Owner: `workspace_owner`, `active`. Il mercato nullo resta da chiarire; nessun valore è stato scritto.
- Migration tracking live: 9 registrazioni: `20261117114333`, `20261117123426`, `20261117132435`, `20261118074515`, `20261118074524`, `20261118074531`, `20261118074537`, `20261118074914`, `20261118080714`.
- Verifica strutturale read-only degli effetti principali: funzione `nextway_set_lead_updated_at` con `search_path=pg_catalog, public`; `nextway_is_platform_admin` e overload smallint di `nextway_save_ai_analysis` con search_path fissato; colonna e constraint `commercial_audience` su Lead e RPC commerciale presenti.
- Conversioni: `workspace_id`, indice e policy workspace-scoped sulle richieste presenti; RPC di creazione richiesta presente. Tabella `nextway_client_workspace_attributions`, indice, RLS e RPC di lettura/finalizzazione presenti. Colonne di annullamento, constraint di stato e RPC di cancellazione presenti.
- AI Setter generation: funzione `nextway_clear_stale_workspace_setter_output` e trigger sulla tabella workspace presenti. Le tabelle `nextway_client_workspace_attributions` e `nextway_setter_workspace_generation_requests` hanno RLS attiva, zero policy e nessun privilegio diretto SELECT/INSERT/UPDATE/DELETE per anon, authenticated o service_role; il modello è chiuso all'accesso diretto e dipende dai percorsi controllati previsti.
- RLS attiva sulle tabelle workspace, membership, Lead, attività, audit, conversione, Knowledge documents/chunks, attribuzioni cliente e richieste di generazione Setter. `FORCE ROW LEVEL SECURITY` risulta false sulle tabelle controllate. Le tabelle operative principali presentano le policy owner/admin e workspace-scope attese; attribuzioni e richieste Setter non hanno policy né grant diretti.
- Ricerca Knowledge bilingue live: colonna `search_vector_en`, indice GIN inglese e constraint lingua `it/en` presenti. La RPC a 5 argomenti con `p_workspace_id` è `SECURITY INVOKER`, ha `search_path=pg_catalog, public`, filtra workspace, membership, documenti approvati/validi e lingua, e concede EXECUTE ad `authenticated` soltanto. Il vecchio overload a 4 argomenti senza workspace è ancora presente ma non concede EXECUTE ad anon, authenticated o service_role.
- Riconciliazione ancora aperta: i valori `version` del ledger non coincidono sempre con i timestamp dei file SQL sorgente. Esempi verificati: `20261117114333` ha name `20261117130000_fix_nextway_set_lead_updated_at_search_path`, mentre il file su main è prefissato `20261117114333`; `20261117132435` corrisponde per nome alla migrazione commerciale il cui file su main è prefissato `20261117170000`; le quattro migrazioni conversione registrate il 18-11 corrispondono per nome ai file `20261113120000`–`20261113150000`; la policy workspace-scoped registrata come `20261118074914` corrisponde per nome al file `20261111230000`.
- Ulteriore divergenza: il file `20261118080714_nextway_knowledge_bilingual_search.sql` non è recuperabile da `main` (404), ma è elencato tra i file modificati della PR #58; il ledger live contiene `20261118080714` e gli oggetti SQL live corrispondono alla patch della PR. Questo è un disallineamento tra stato database, branch PR e `main`, non una richiesta di riapplicare la migrazione.
- Alcuni file SQL su `main` conservano commenti che li definiscono preparatori/candidati e vietano l'applicazione, mentre il ledger e gli oggetti live mostrano gli effetti presenti. Le note e i timestamp vanno riconciliati con la cronologia reale prima di qualunque futura migrazione. Non applicare o riparare il ledger in questa fase.

### Edge Functions — allineamento live e sorgenti
- Elenco live Supabase: `nextway-workspace-admin` ACTIVE v5 (`verify_jwt=true`); `nextway-ai-setter` ACTIVE v3 (`verify_jwt=false`); `nextway-knowledge-ingest` ACTIVE v2 (`verify_jwt=true`); `nextway-knowledge-upload` ACTIVE v2 (`verify_jwt=true`); `nextway-search` ACTIVE v3 (`verify_jwt=true`); `nextway-conversion-provisioning` ACTIVE v3 (`verify_jwt=true`); `hyper-api` ACTIVE v5 (`verify_jwt=true`); slug `rapid-function`, nome visualizzato `nextway-ai-setter`, ACTIVE v8 (`verify_jwt=true`), distinto dall'altro slug.
- `nextway-workspace-admin` live v5 ha hash sorgente `8c8fa3b50985192ef738897389517951a18673fa73ade81fa89c139126283359`; il file `main` ha blob `303bf5bb7c1b8adc84237c7387f81bbc1d7c09dd`. I due sorgenti non sono identici (25.599 contro 24.158 caratteri).
- Nel sorgente live v5 sono presenti l'eccezione di bootstrap per il proprio Owner su workspace draft e il requisito di membership `invited` prima dell'attivazione. Questi due controlli non compaiono nel sorgente `main`. Entrambi i sorgenti contengono invece conferma email, integrità della conversione Partner, conservazione dell'invitante e origini CORS statiche localhost/Cloudflare Pages.
- La patch del test nella PR #57 copre conferma email, membership invited, integrità conversione e conservazione invitante, ma non contiene un'asserzione specifica per l'eccezione bootstrap Owner presente nel live v5. L'allineamento sorgente/test resta DA COMPLETARE.
- La variabile segreta `NEXTWAY_ALLOWED_ORIGINS` non è stata letta; la allowlist CORS effettiva a runtime non è quindi confermata. Nessun segreto è stato consultato o riportato.
- Il recupero Knowledge nell'AI Setter non è dichiarato operativo sul live: la funzione live resta v3; le modifiche di integrazione e localizzazione della PR #58 non risultano integrate in `main` né verificate come nuova versione live. Con zero documenti e chunk, il workspace non ha comunque contenuti Knowledge da recuperare.

### Log Supabase — ultime 24 ore
- Il query log disponibile ha restituito 72 record `pgbouncer_logs` e 7 record `postgres_logs`, tutti con severity `LOG` nei record Postgres osservati.
- Non è comparsa una sorgente `edge_logs` o `function_edge_logs` nel raggruppamento consultato. Non è quindi possibile certificare l'assenza di errori Edge Functions sulla base di questo stream; nessun errore Edge è stato inventato o dedotto.

### Stato per componente
- Progetto Supabase ACTIVE_HEALTHY, workspace Zinzino e membership Owner active: **COMPLETATO E VERIFICATO** per stato e presenza.
- Presenza strutturale degli effetti principali delle 9 migrazioni (colonne, constraint, indici, policy, funzioni, trigger e privilegi controllati): **COMPLETATO E VERIFICATO** per gli oggetti interrogati in sola lettura.
- Corrispondenza esatta file SQL ↔ versione/nome ledger ↔ definizione completa live, incluse le divergenze dei commenti e la migrazione bilingue presente nella PR ma non in main: **DA COMPLETARE**.
- `nextway-workspace-admin` v5 live: **COMPLETATO E VERIFICATO** quanto a presenza/versione/hash; allineamento con sorgente `main` e copertura del bootstrap nei test: **DA COMPLETARE**.
- Knowledge Ingest/Upload v2 live: **COMPLETATO E VERIFICATO** quanto a presenza/versione; popolamento documenti/chunk e approvazione: **DA COMPLETARE**.
- Ricerca Knowledge SQL IT/EN workspace-scoped: **COMPLETATO E VERIFICATO** quanto agli oggetti e ai privilegi live; collegamento effettivo al contesto AI Setter live: **DA COMPLETARE**.
- Run Actions #1177 e #1073: **COMPLETATO E VERIFICATO** come test automatici riusciti sui rispettivi branch PR; non costituiscono test runtime o collaudo end-to-end.
- Log Edge Functions: **BLOCCATO** per assenza di una sorgente Edge nel risultato del query log consultato.

### Prossimo passo operativo preciso
1. Chiudere la riconciliazione migrazioni con una matrice definitiva file → nome/versione ledger → oggetti live, chiarendo in particolare i timestamp non coincidenti e il file bilingue presente nella PR #58 ma assente da `main`; nessuna modifica al ledger.
2. Allineare documentalmente e nei test il sorgente `nextway-workspace-admin` live v5 con `main`, aggiungendo copertura esplicita dell'eccezione bootstrap Owner; nessun merge o deploy in questa fase.
3. Solo dopo il punto 1, confrontare il sorgente live AI Setter v3 con la PR #58 e preparare il piano per il collegamento Knowledge; non eseguire merge, migrazioni o deploy prima del 4-12-2026 salvo nuova autorizzazione esplicita.

### Registro cronologico MASTER
- 20-11-2026 19:45 Europe/Rome — nuova lettura read-only GitHub/Supabase: HEAD `main` a `ec9bf53` (commit solo documentale); PR #58/#57/#10 OPEN; Actions #1177/#1073 SUCCESS; 9 migrazioni live con effetti strutturali verificati e discrepanze file/versione ancora da risolvere; workspace Zinzino active con Owner active; ricerca Knowledge IT/EN presente nel DB ma sorgente migrazione solo nella PR #58; `nextway-workspace-admin` live v5 non identica al file `main`; Edge log non esposti dal query stream consultato. Aggiornato esclusivamente `MASTER_NEXTWAY.md`; nessuna modifica runtime.

## Aggiornamento 23 novembre 2026 — correzione import Knowledge Base Zinzino

- PR #58, branch `feat/nextway-setter-knowledge-context-20261118`.
- Corretto lo stile del pulsante `Importa pacchetto Zinzino (7 documenti)`: ora usa lo stile primario, evitando che appaia come comando secondario disabilitato.
- Introdotto un timeout di 30 secondi per le richieste amministrative, il caricamento del manifest, il recupero dei sette file e le singole chiamate di ingestione. In caso di mancata risposta, l'operazione termina con errore leggibile e il pulsante viene riabilitato nel blocco `finally`.
- Rafforzata la validazione preventiva del manifest: richiede `approval_status=pending` e `deduplicate_by_content_sha256=true`, oltre ai sette documenti previsti.
- Test `scripts/test-nextway-zinzino-knowledge-import.mjs` aggiornato per verificare stile/descrizione del pulsante, timeout e policy del manifest.
- Commit: `84f3e23158260517d6409d3ac9006a5db1328169`, `ebacfb83b23e44620fb678212d4cec763f490ebb`, `669985d953b81f6dbb5b13660c57d1be88f7f6ad`.
- GitHub Actions run 1192 (push) SUCCESS e run 1193 (pull_request) SUCCESS sul commit `669985d953b81f6dbb5b13660c57d1be88f7f6ad`; controlli automatici completati.
- PR #58 resta aperta e draft, non integrata in `main`; branch riallineato (`behind_by=0`, `mergeable=true`).
- Nessuna modifica Supabase, nessun documento importato/approvato, nessuna chiamata OpenAI, nessun deploy Netlify o consumo di crediti.
- **Da completare:** prova visiva e clic end-to-end nel browser locale con sessione `platform_admin`; verificare il riepilogo di 7 documenti e lo stato `pending`. L'importazione reale resta subordinata all'autorizzazione esplicita e ai prerequisiti del workspace.


## AGGIORNAMENTO OPERATIVO — KNOWLEDGE BASE, GOVERNANCE E AI SETTER — 2 DICEMBRE 2026

### Knowledge Base Zinzino — completamento e approvazione
- Importazione effettuata dall'interfaccia Admin: 7 documenti esaminati, 7 nuovi pending, 0 duplicati, nessuna approvazione automatica durante l'import.
- Successiva approvazione amministrativa dei 7 documenti nel workspace `zinzino-italia`: tutti `approved`, associati al profilo platform_admin / workspace_owner.
- Verifica DB read-only: 7 documenti approvati, 8 chunk non vuoti, hash SHA-256 presenti, fonti di riferimento registrate; nessun documento privo di chunk.
- Smoke test della RPC `nextway_search_knowledge` con contesto autenticato simulato: recupero riuscito per i moduli Cliente (`customer_catalog`, `customer_product_education`) e Partner (`partner_program`, `partner_compensation_reference`, `partner_compensation_rules`). Nessun dato di altri workspace restituito.
- Stato: **COMPLETATO E VERIFICATO** per importazione, approvazione, indicizzazione e retrieval SQL.

### Governance workspace — prompt e criteri
- Creato e attivato il prompt `zinzino_setter_core`, versione 1: istruzioni operative Cliente/Partner, posizionamento, tono, fonti, limiti su salute/compensi, privacy, revisione umana e divieto di invio automatico.
- Creati e attivati i criteri `zinzino_prospect_qualification`, versione 1: cinque segmenti Partner, percorso Cliente, livelli qualitativi di interesse, condizioni per l'approfondimento Zoom e divieto di scoring/inferenze non documentate.
- RPC `nextway_get_active_setter_governance` verificata: restituisce 1 prompt attivo e 1 configurazione criteri attiva per il workspace Zinzino.
- Stato: **COMPLETATO E VERIFICATO**.

### AI Setter — deploy e collegamento Knowledge
- Distribuita la funzione `nextway-ai-setter` versione 7, ACTIVE, `verify_jwt=false` come da configurazione esistente; il codice esegue controllo esplicito del Bearer token tramite `auth.getUser` e verifica i permessi del workspace tramite RPC.
- Distribuita `nextway-workspace-admin` versione 9, ACTIVE, `verify_jwt=true`.
- Distribuita `nextway-knowledge-ingest` versione 4, ACTIVE, `verify_jwt=true`.
- Le tre funzioni includono l'origine stabile della Preview Cloudflare `https://feat-nextway-setter-knowledg.misura-test-benessere.pages.dev`, preservando le origini già autorizzate.
- AI Setter: retrieval limitato al workspace, audience, moduli configurati, lingua e soli documenti approvati/validi; estratti sanitizzati e limitati.
- Supporto inglese: la lingua della bozza resta quella selezionata. Finché non esistono documenti EN approvati, il retrieval prova prima EN e, se non trova risultati, usa i documenti IT approvati dello stesso workspace. Il codice passa al modello il codice lingua della fonte per una traduzione fedele. Le quattro schede EN presenti come draft/review-required nel repository non sono state importate né approvate.
- Nessuna chiamata OpenAI eseguita; nessun token/credito AI consumato. Il test di generazione end-to-end reale resta **DA COMPLETARE** perché comporta una chiamata API a pagamento.

### CI, Preview e vincoli di rilascio
- PR #58: **OPEN, DRAFT, NOT MERGED**, base `main`. Ultimo commit funzionale e di test browser: `083f8bac578fb41667ddc2436164c86d3998fa2d`; i commit successivi di questo aggiornamento sono documentali.
- GitHub Actions run 1271 e 1272 sul commit `5e666e`: **SUCCESS**.
- Cloudflare Pages Preview sul commit `5e666e`: deploy **SUCCESS**. URL commit-specifico: `https://1a0c0617.misura-test-benessere.pages.dev`. URL stabile di branch: `https://feat-nextway-setter-knowledg.misura-test-benessere.pages.dev`.
- Nessun merge su `main`; nessun deploy Netlify in produzione. La Preview Cloudflare è un ambiente di prova.
- Nessun Lead creato/acquisito, nessun contatto, messaggio, invito o conversione eseguiti.

### Prossimi controlli indispensabili
1. Verifica manuale browser sulla Preview stabile: login, area Admin, elenco documenti approvati, accesso al Setter e cambio lingua IT/EN.
2. Test runtime di generazione AI solo dopo conferma del budget API disponibile; non eseguito in questa fase per non consumare token.
3. Verifica end-to-end di ricerca → identificazione → deduplicazione → qualificazione → archivio centrale → CRM → attività commerciali, senza creare Lead reali o inviare comunicazioni.
4. Rilascio produzione Netlify solo dopo il 4-12-2026 e con approvazione esplicita separata.



### Verifica browser Preview Cloudflare — 2 dicembre 2026
- Workflow GitHub Actions `NEXTWAY Preview browser diagnostic`, run #2, commit `083f8bac578fb41667ddc2436164c86d3998fa2d`: **SUCCESS**.
- Test eseguito con Chromium/Playwright sulla Preview stabile `https://feat-nextway-setter-knowledg.misura-test-benessere.pages.dev/nextway-ai.html`.
- HTTP 200; pagina finale `/nextway-ai`; titolo `NEXTWAY AI | Area operativa`; root `#nw-cloud` presente.
- Campi email e password presenti, visibili, abilitati, non readonly; click e compilazione accettati. I valori diagnostici fittizi sono stati cancellati subito; nessun tentativo di login o invio credenziali.
- Console errors: 0; page errors: 0; failed requests: 0. Esito complessivo **PASS**.
- GitHub Actions static validation run #1274 sullo stesso commit: **SUCCESS**.
- La verifica browser certifica il caricamento della pagina e l'interazione con i campi login; non certifica l'autenticazione effettiva, la generazione AI o il flusso commerciale end-to-end.
- Nessuna chiamata OpenAI, nessun token AI, nessun Lead o messaggio reale creato.

### Verifica browser Preview Cloudflare — desktop e mobile — 2 dicembre 2026
- Workflow GitHub Actions `NEXTWAY Preview browser diagnostic`, run #3, ID `46887837300`, commit `244e0fbbac2c7632a4d93c4b734924f3196f851b`: **SUCCESS**.
- Job `browser-diagnostic`, ID `143483585351`: **SUCCESS**. Installazione Playwright completata e diagnostica eseguita sulla Preview stabile `https://feat-nextway-setter-knowledg.misura-test-benessere.pages.dev/nextway-ai.html`.
- Desktop: HTTP 200; pagina finale `/nextway-ai`; campi email/password presenti, visibili e interattivi, non readonly.
- Mobile: viewport 390 × 844, emulazione touch; HTTP 200; campi email/password presenti, visibili, interattivi e non readonly.
- Per entrambi i contesti: nessun errore di interazione; console errors e page errors vuoti; dati diagnostici fittizi rimossi al termine; esito complessivo del test **PASS**.
- Il test certifica caricamento e interazione dei campi, non autenticazione reale, generazione AI o processo commerciale end-to-end.
- PR #58 resta **OPEN, DRAFT, NOT MERGED**, base `main`. Nessun merge, nessun deploy Netlify produzione, nessuna chiamata OpenAI o consumo token AI, nessun Lead o messaggio reale creato.
- Prossimo passaggio: prova manuale dell'utente con autenticazione reale nella Preview e verifica dell'apertura dell'area operativa; la generazione AI reale resta subordinata all'autorizzazione specifica al consumo dei token.

## AGGIORNAMENTO OPERATIVO — VERIFICA FUNZIONALE E INVENTARIO LIVE — 2 DICEMBRE 2026

### GitHub Actions e copertura dei test
- PR #58, branch `feat/nextway-setter-knowledge-context-20261118`: resta OPEN, DRAFT, NOT MERGED, base `main`.
- Head corrente prima di questo aggiornamento: `3de1515a6087f0bc6201731e0608afe5487cf2c0`.
- Static validation run #1277, ID `46887851686`, sul commit funzionale `244e0fbbac2c7632a4d93c4b734924f3196f851b`: **SUCCESS**. Tutti gli step di validazione osservati risultano SUCCESS, inclusi contratti sicurezza Edge/RLS, Lead workspace-aware, governance e retrieval Knowledge Setter, localizzazione IT/EN, classificazione, deduplicazione, identità/memoria centrale, pipeline di acquisizione, revisione manuale, sincronizzazione CRM e type-check delle Edge Functions.
- Static validation successiva sul commit documentale `3de1515`, run ID `46889309699`: **SUCCESS**.
- Nessun test ha invocato la generazione OpenAI; nessun token AI consumato.

### Stato Supabase — verifica esclusivamente read-only
- Progetto `nextway-platform` (`obqwbtlltxjfeirstsya`): `ACTIVE_HEALTHY`, PostgreSQL 17.11.
- Workspace presenti: uno solo, `zinzino-italia` / `Zinzino Italia`, stato `active`; una membership attiva.
- Conteggi workspace: 0 Lead, 7 documenti Knowledge approvati, 8 chunk associati, 1 prompt attivo e 1 configurazione criteri attiva.
- Non risulta un workspace di test dedicato. Il controllo è stato eseguito senza inserire, modificare o cancellare dati.
- La checklist di rilascio richiede un workspace di test dedicato e record sintetici per il collaudo non-AI end-to-end. Non creare record di test nel workspace operativo Zinzino; il test transazionale CRM resta **BLOCCATO** finché non è disponibile un ambiente/workspace di test autorizzato.

### Edge Functions — rilevazione di una funzione legacy duplicata
- Funzioni operative aggiornate confermate ACTIVE: `nextway-ai-setter` v7 (`verify_jwt=false`, autenticazione Bearer e autorizzazioni applicative nel codice), `nextway-workspace-admin` v9, `nextway-knowledge-ingest` v4, `nextway-knowledge-upload` v2, `nextway-search` v4 e `nextway-conversion-provisioning` v3.
- È presente anche uno slug distinto `rapid-function`, visualizzato nel pannello con nome `nextway-ai-setter`, v8 ACTIVE e `verify_jwt=true`. Il suo sorgente live è diverso dal Setter attuale: non contiene integrazione con governance workspace né retrieval Knowledge, usa `OPENAI_API_KEY`, non implementa rate limiting nel codice esaminato e imposta CORS wildcard. Contiene comunque una verifica utente tramite `auth.getUser` e usa la chiave anon per le query soggette a RLS.
- Ricerca dei riferimenti nei file frontend del branch: nessun riferimento a `rapid-function`; il Setter frontend chiama lo slug `nextway-ai-setter`.
- Nei log funzione disponibili per le ultime 24 ore non risultano invocazioni di `rapid-function` né di `nextway-ai-setter`; sono visibili chiamate a workspace-admin e knowledge-ingest. Questa osservazione è limitata alla finestra log consultata e non prova l'assenza di chiamate storiche.
- Nessuna chiamata alla funzione legacy è stata eseguita e nessun token è stato consumato. La funzione non è stata modificata o rimossa: il suo eventuale ritiro richiede prima una verifica di dipendenze esterne/vecchi client e una procedura controllata. Stato: **DA COMPLETARE prima del rilascio produzione**.

### Decisione operativa
- Test automatici statici e contrattuali: **COMPLETATO E VERIFICATO**.
- Stato workspace, Knowledge e governance: **COMPLETATO E VERIFICATO** tramite letture SQL.
- Test non-AI end-to-end con record sintetici: **BLOCCATO** per assenza di workspace dedicato; non utilizzare Zinzino operativo.
- Verifica/decommissionamento della funzione legacy `rapid-function`: **DA COMPLETARE**.
- Autenticazione manuale e apertura area operativa Preview: confermate dall'utente il 2 dicembre 2026.
- Nessun merge su `main`, nessun deploy Netlify produzione, nessun Lead o messaggio reale creato, nessun invito/conversione, nessun consumo di token AI.

### Chiusura verifica ambienti di test e dipendenze legacy
- Elenco Supabase Development Branches: nessun branch di sviluppo disponibile (`branches=[]`). La creazione di un branch Supabase può generare costi di compute; non è stata richiesta né eseguita per rispettare il vincolo di spesa aggiuntiva zero.
- Verificato anche `nextway-setter.js` su `main`: chiama `/functions/v1/nextway-ai-setter`; nessun riferimento allo slug legacy `rapid-function`. Lo stesso vale per il file sul branch PR #58.
- Non essendoci un ambiente database di test senza costi né un workspace di test dedicato, il test SQL transazionale CRM e l'end-to-end non-AI restano **BLOCCATI**. Non sono stati eseguiti sul workspace operativo Zinzino.
- Nessuna modifica runtime effettuata in questo passaggio.

### Dismissione controllata di `rapid-function` — analisi conclusiva — 2 dicembre 2026
- Identità confermata: slug `rapid-function`, function ID `2f36a7e6-c0b7-421d-ba9d-c849471fb335`, nome visualizzato `nextway-ai-setter`, versione 8, stato ACTIVE, `verify_jwt=true`.
- Il sorgente live contiene 330 righe e un solo file `index.ts`. Verifica statica: valida il Bearer token con `auth.getUser`, recupera conversazioni e messaggi tramite RLS, chiama `https://api.openai.com/v1/responses` usando `OPENAI_API_KEY` e inserisce un messaggio generato in `nextway_setter_messages`. Non è quindi una semplice funzione inattiva: se invocata, può consumare token OpenAI e scrivere messaggi nella tabella conversazioni.
- Il frontend attuale su `main` e sul branch PR #58 richiama esclusivamente `/functions/v1/nextway-ai-setter`; non sono stati trovati riferimenti frontend allo slug legacy `rapid-function`.
- Nei log funzione consultabili non risultano righe attribuite al function ID legacy; la finestra/retention dei log disponibili non consente però di certificare che non sia mai stato usato da client esterni.
- Il repository GitHub del progetto è pubblico. Per non pubblicare codice runtime legacy potenzialmente sensibile, non è stato copiato il sorgente della funzione in `MASTER_NEXTWAY.md` o in altri file pubblici. Non è stato creato un duplicato attivo come falsa misura di backup.
- La documentazione Supabase Management API conferma che la rimozione è un'operazione `DELETE /v1/projects/{ref}/functions/{function_slug}`, richiede scope `edge_functions:write` e cancella la funzione; non è una disattivazione reversibile. Riferimento: https://supabase.com/docs/reference/api/v1-delete-a-function
- Gli strumenti Supabase attualmente disponibili in questa sessione permettono di elencare, leggere e distribuire Edge Functions, ma non espongono un'azione di cancellazione. Non è disponibile qui un canale Management API con scope `edge_functions:write`; non è stato tentato alcun workaround con token o chiavi di servizio.
- Decisione: **BLOCCATO — dismissione effettiva non eseguita**. Prima della cancellazione servono un backup privato del sorgente live (inclusi eventuali file di configurazione; al momento il solo file restituito è `index.ts`), la verifica/approvazione degli eventuali client esterni e un canale Management API autorizzato. Dopo l'archiviazione si potrà cancellare lo slug esatto `rapid-function` e verificare che lo slug non compaia più nell'elenco; il nuovo `nextway-ai-setter` v7 deve restare intatto.
- Nessun deploy o modifica runtime, nessuna chiamata OpenAI, nessuna scrittura DB, nessun token AI consumato.


## PROTEZIONE BUDGET AI SETTER — 2 DICEMBRE 2026

### Governance economica Supabase
- Create `nextway_ai_budget_config` e `nextway_ai_usage_events`; RLS abilitata e accesso diretto revocato.
- Budget mensile iniziale: USD 5,00; prenotazione prudenziale: USD 0,05 per tentativo provider (massimo 100 tentativi conteggiati nel mese).
- Modello consentito: `gpt-4o-mini`; modello diverso rifiutato finché non viene aggiornata la configurazione economica.
- Il costo effettivo è stimato dai token di input/output e dai token cached restituiti da OpenAI; la quota prudenziale resta il valore conteggiato dal tetto mensile.
- Ogni tentativo è conteggiato anche se il provider restituisce errore: scelta conservativa per impedire retry non limitati.
- RPC `nextway_reserve_ai_budget`: prenotazione atomica prima della chiamata OpenAI, vincolata a un claim Setter autentico e a una singola prenotazione per chiave idempotente.
- RPC `nextway_record_ai_usage` registra le metriche token senza ridurre la quota prudenziale.
- RPC `nextway_get_ai_budget_status` e `nextway_set_ai_monthly_budget` riservate a `platform_admin`; budget modificabile tra USD 0,05 e USD 500 e non riducibile sotto le prenotazioni già registrate.
- Migrazioni applicate a Supabase e registrate:
  - `20261202145436` — budget, ledger, RPC e valori iniziali.
  - `20261202145625` — vincolo su claim Setter e unicità della prenotazione per request id.
- Verifica live: budget USD 5, prenotazione USD 0,05, modello `gpt-4o-mini`, RLS attiva su entrambe le tabelle, indice univoco presente, `authenticated` può invocare le RPC previste, `anon` non può; 0 eventi di consumo.

### AI Setter e retry
- `nextway-ai-setter` riserva la quota prima di `https://api.openai.com/v1/responses` e blocca la generazione quando la prenotazione non è consentita.
- Registra `input_tokens`, `output_tokens` e `cached_tokens` quando restituiti dal provider.
- Il modello live è inizialmente vincolato a `gpt-4o-mini`; la PR propone l'aggiornamento a `gpt-6-luna` tramite migrazione separata. Nessun cambio live automatico.
- Il frontend rinnova la chiave idempotente dopo errori recuperabili; mantiene la chiave solo per conflitti 409 di generazione già in corso.
- Nessuna chiamata OpenAI eseguita durante l'implementazione; nessun credito acquistato o fatturazione modificata.

### Stato e limiti
- PR #59: https://github.com/servellodm-a11y/misura-test-benessere/pull/59 — OPEN, DRAFT, base `feat/nextway-setter-knowledge-context-20261118`; non integrata.
- COMPLETATO E VERIFICATO: migrazioni live, budget iniziale, RLS, indice univoco, autorizzazioni anon/authenticated, struttura ledger.
- COMPLETATO E VERIFICATO: CI statica run 46909062465 SUCCESS (inclusi test budget, sintassi Setter e type-check Deno); workflow mirato budget run 46909029094 SUCCESS.
- COMPLETATO E VERIFICATO: Edge Function `nextway-ai-setter` distribuita v8 ACTIVE, `verify_jwt=false` invariato; sorgente live confrontato byte-per-byte con il file PR (36.091 byte), inclusi controllo budget e telemetria token.
- DA COMPLETARE: avvisi operativi 50/80/100% e visualizzazione amministrativa; al momento esiste il monitoraggio via RPC, non notifiche email/push o pannello UI.
- Nessun merge su `main`, nessun deploy Netlify, nessun acquisto crediti OpenAI.


### AGGIORNAMENTO MODELLO AI SETTER — GPT-6 LUNA (2 DICEMBRE 2026)

- Autorizzazione utente: aggiornare esclusivamente il branch della PR #59; nessun deploy, merge, modifica live Supabase o acquisto crediti.
- Modello proposto: `gpt-6-luna`, modello ufficialmente documentato da OpenAI come efficiente per attività mirate ad alto volume e compatibile con Responses API.
- Prezzi standard documentati: input USD 0,10 / 1M token; cached input USD 0,01 / 1M; output USD 0,50 / 1M.
- La prenotazione prudenziale USD 0,05 resta invariata. Il contesto del Setter è limitato da campi, storico e chunk approvati; la RPC di telemetria rifiuta input oltre 200.000 token. La prenotazione copre fino a 200.000 token input non cached e 1.200 token output ai prezzi standard correnti (circa USD 0,0206).
- Nuova migrazione proposta `20261202170000_nextway_ai_setter_gpt6_luna.sql`: aggiorna modello e snapshot prezzi, mantiene budget USD 5 e prenotazione USD 0,05.
- Edge Function proposta: default e allowlist aggiornati a `gpt-6-luna`; Responses API e limite output 1.200 invariati.
- Migrazione e codice restano solo nel branch PR #59 fino a nuova autorizzazione. La configurazione live continua a indicare `gpt-4o-mini` e la Edge Function live resta v8.
- Validazione CI statica da eseguire dopo il commit; nessuna chiamata OpenAI o consumo token previsto.


### RILASCIO LIVE GPT-6 LUNA AI SETTER — 2 DICEMBRE 2026

- Autorizzazione utente ricevuta per applicare la migrazione Supabase e distribuire la Edge Function.
- Migrazione applicata con successo: versione DB `20261202150815`, nome `nextway_ai_setter_gpt6_luna`.
- Verifica SQL read-only: modello `gpt-6-luna`; budget mensile USD 5,00; prenotazione USD 0,05; prezzi standard registrati input USD 0,10/M, cached input USD 0,01/M, output USD 0,50/M; budget enabled; 0 eventi di consumo.
- Edge Function `nextway-ai-setter` distribuita in versione **9 ACTIVE**; `verify_jwt=false` invariato, con autenticazione Bearer e autorizzazione workspace verificate nel codice.
- Sorgente live confrontato byte-per-byte con il file del branch PR #59: **36.089 byte, exactMatch=true**; default e guard modello sono `gpt-6-luna`.
- Nessuna chiamata OpenAI eseguita durante il rilascio; nessun token consumato e nessuna bozza generata.
- Nessun acquisto crediti o modifica della fatturazione OpenAI.
- Nessun merge su `main`; PR #59 resta OPEN, DRAFT, NOT MERGED.
- Nessun deploy Netlify.
- Smoke test autenticato di generazione ancora da eseguire: credito API OpenAI precedentemente verificato pari a USD 0,00. Non tentare generazioni finché il credito non viene ripristinato e l'utente non autorizza il test.
