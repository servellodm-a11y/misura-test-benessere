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

- Il confronto `main...feat/nextway-central-home-navigation` restituisce **258 commit avanti e 1 indietro**, stato `diverged`.
- L'unico commit presente su `main` e non sul branch TEST è `9b438f2136836b66c1d50998d23e79ed3bff0472`. Modifica soltanto `scripts/test-nextway-search-archive-bridge.mjs` ed è figlio di `688c74343af213c37144a60ffd8f848f6f55fac4`.
- Non effettuare merge o cherry-pick automatico di questo commit: è un aggiornamento di test isolato e non costituisce una dipendenza funzionale del pacchetto NEXTWAY.
- Il branch TEST include la PR #193 (questo documento). Per un eventuale pacchetto di integrazione usare un branch dedicato e una revisione esplicita del diff; non modificare direttamente `main`.

### Migrazioni Supabase

- Registro Supabase TEST: **93 migrazioni applicate**.
- Registro Supabase ufficiale: **43 migrazioni applicate**.
- I registri non sono confrontabili contando soltanto le righe: TEST contiene migrazioni baseline e riparazioni specifiche dell'ambiente; alcune migrazioni hanno nomi/versioni diversi tra gli ambienti.
- Nel TEST sono presenti, tra le altre, le migrazioni funzionali recenti per Meta Page/Instagram OAuth, profilo professionale, notifiche centrali, eventi operativi, refresh notifiche, evidenze in revisione e deduplicazione. Non risultano nel registro ufficiale con gli stessi nomi/versioni.
- **Esito:** inventario da riconciliare migration-per-migration prima di ogni applicazione. Non eseguire le 50 migrazioni di differenza come blocco unico e non applicare automaticamente tutte le migrazioni del branch.

### Supabase Edge Functions

- TEST: **22** funzioni attive.
- Ufficiale: **19** funzioni attive.
- Presenti soltanto in TEST: `nextway-feed-preview`, `nextway-meta-oauth-start`, `nextway-meta-oauth-callback`, `nextway-meta-oauth-status`, `nextway-instagram-unified-oauth-start`, `nextway-instagram-unified-oauth-callback`, `nextway-instagram-unified-oauth-status`.
- Presenti soltanto nell'ufficiale: `nextway-gmail-send-oauth-start`, `nextway-gmail-send-oauth-callback`, `nextway-knowledge-source-import`.
- Le funzioni con lo stesso nome hanno versioni e hash che possono differire tra i due progetti. La presenza dello stesso slug non prova equivalenza del codice.
- **Esito:** confronto sorgente-per-sorgente, secrets e callback richiesto. Non distribuire in blocco le funzioni TEST sull'ufficiale: ciò potrebbe sovrascrivere funzioni ufficiali già operative, in particolare Gmail send.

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
