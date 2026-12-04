# NEXTWAY — piano di collaudo controllato del 4 dicembre 2026

## Scopo e perimetro

Questa procedura prepara i collaudi reali dei flussi NEXTWAY senza anticipare operazioni live non autorizzate.

Ordine obbligatorio:
1. ripristino sessione e sincronizzazione autorizzata;
2. AI Setter GPT-6 Luna e registro consumi;
3. ricerca web Tavily, soltanto dopo autorizzazione separata.

**Stato aggiornato al 4 dicembre 2026: collaudo browser BLOCCATO.** Il progetto Supabase `nextway-test` è stato accantonato e non deve essere riattivato o modificato. Le Preview elencate sotto sono riferimenti storici: non sono autorizzate per prove end-to-end finché non viene verificato in modo esplicito il loro backend. Non usare una Preview collegata a Supabase produzione per testare scritture, sincronizzazioni, AI o dati CRM.

## Preview storiche — non usare per il collaudo

Gli URL seguenti documentano distribuzioni precedenti e non costituiscono un ambiente di test attualmente autorizzato. La presenza di un deployment Cloudflare riuscito o di una CI positiva non certifica l'isolamento del backend:

- **Preview integrata PR #65** (include la catena PR #63 → #64 → #65): https://feat-nextway-setter-identity.misura-test-benessere.pages.dev/nextway-ai.html
  - Commit: `b6c40c72678a4c9cd6f45e060ae734a04876cf08`
  - Deploy: [Cloudflare Pages success](https://github.com/servellodm-a11y/misura-test-benessere/pull/65#issuecomment-7354843339)
  - CI Push: [SUCCESS](https://github.com/servellodm-a11y/misura-test-benessere/actions/runs/47055632611)
  - CI Pull Request: [SUCCESS](https://github.com/servellodm-a11y/misura-test-benessere/actions/runs/47055640541)
- **Preview PR #64** (ripresa sessione e sincronizzazione): https://feat-nextway-sync-resume-ses.misura-test-benessere.pages.dev/nextway-ai.html
  - Commit: `e4a3c12cb21a7b06b9aee618061cfe53af887110`
  - Deploy: [Cloudflare Pages success](https://github.com/servellodm-a11y/misura-test-benessere/pull/64#issuecomment-7353357746)
  - CI Push e Pull Request: SUCCESS.

**La precedente indicazione di usare la Preview PR #65 è superata e revocata.** Non accedere a tali URL per effettuare test che scrivono dati. Prima di riaprire i collaudi serve un backend isolato nuovo, oppure una procedura di test locale/mock che non raggiunga Supabase produzione. Nessuna prova browser autenticata o scrittura CRM è autorizzata da questa checklist.

## Regole di arresto

Interrompere il test e conservare le evidenze se:
- l'utente autenticato non coincide con il proprietario del checkpoint;
- il checkpoint non corrisponde esattamente ai record autorizzati;
- un record è cambiato dopo l'autorizzazione;
- la sessione non è valida o il workspace non è autorizzato;
- compare un errore di identità, RLS, RPC, budget o provider;
- il consumo previsto non è chiaro o il budget residuo non è sufficiente.

Non ripetere una chiamata AI fallita senza aver prima controllato registro consumi e stato della richiesta. Non ripetere una ricerca Tavily senza verificare prima se l'unità è stata contabilizzata.

## 1. Sessione autenticata e ripresa sincronizzazione

### Prerequisiti
- Preview verificata con PR #63 e #64 integrate nel ramo di test e con la PR #65 per il gate identità.
- Sessione Supabase autenticata dell'utente autorizzato.
- Workspace e permessi già presenti.
- Un ambiente di test isolato oppure un record tecnico dedicato, chiaramente identificato e non appartenente a una persona reale.
- Verifica preliminare in sola lettura di workspace, stato identità, data di verifica e flag `is_test`. Non modificare il flag per aggirare le protezioni: il motore esclude intenzionalmente i record `is_test`.
- Autorizzazione esplicita dell'utente alla singola scrittura di collaudo. Al momento non è ancora confermata la disponibilità di un record isolato idoneo nel workspace attivo: se la verifica preliminare non individua un record sicuro, la prova di sincronizzazione resta **BLOCCATA** finché non viene predisposto un ambiente/record di test isolato o autorizzato l'uso controllato di un record tecnico esistente.

### Sequenza
1. Verificare che il browser sia sulla preview attesa e annotare commit/URL.
2. Accedere con l'account autorizzato e verificare il workspace attivo.
3. Preparare il solo record di collaudo dedicato, con identità, fonte e categoria confermate manualmente.
4. Avviare una sincronizzazione manuale del solo record. Verificare che il checkpoint venga creato prima dell'elaborazione.
5. Interrompere il flusso con un ricaricamento controllato dopo che il checkpoint è stato scritto e prima che il completamento sia confermato. Non simulare interruzioni durante una scrittura se il browser mostra un'operazione ancora in corso.
6. Riaprire la preview nella stessa sessione autenticata.
7. Verificare che `INITIAL_SESSION` provochi una sola ripresa, che il pulsante resti disabilitato durante il lavoro e che non partano due sincronizzazioni concorrenti.
8. Verificare il risultato in CRM e memoria centrale, il proprietario, il workspace, il collegamento al record locale e lo stato del checkpoint.
9. Modificare una copia locale del record dopo aver creato un nuovo checkpoint e verificare che il fingerprint impedisca la sincronizzazione della versione modificata.

### Criteri di superamento
- Un solo inserimento CRM per il record autorizzato.
- Nessun record estraneo o modificato viene sincronizzato.
- Nessun duplicato per ripristino doppio o doppio callback.
- Errori e conferme centrali pendenti mantengono il checkpoint.
- Il checkpoint viene rimosso soltanto al completamento, oppure il record viene escluso con un esito esplicito che richiede revisione umana.
- Nessun messaggio o contatto esterno viene inviato.

## 2. AI Setter — GPT-6 Luna

### Prerequisiti
- Credito OpenAI effettivamente disponibile nell'account API.
- Budget NEXTWAY attivo e residuo sufficiente. Configurazione applicativa attesa: tetto mensile USD 5,00 e prenotazione prudenziale USD 0,05 per tentativo; il tetto applicativo non sostituisce i limiti di spesa OpenAI.
- Lead di collaudo nel workspace autorizzato, con identità confermata e data di verifica valida.
- Autorizzazione esplicita a una singola generazione reale.

### Sequenza
1. Prima della generazione, leggere in sola lettura budget, periodo, modello e conteggio eventi.
2. Verificare che il modello configurato sia `gpt-6-luna`.
3. Eseguire prima un controllo negativo su un Lead non verificato: la richiesta deve essere respinta prima del claim, della prenotazione budget e della chiamata al provider.
4. Verificare che il controllo negativo non abbia creato un evento di consumo né prenotato budget.
5. Solo dopo autorizzazione, eseguire una singola generazione sul Lead di collaudo verificato.
6. Verificare la risposta, l'evento di consumo, il modello, il costo registrato, la prenotazione riconciliata e il budget residuo.
7. Non effettuare retry automatici o manuali finché registro e stato della richiesta non sono stati riconciliati.

### Criteri di superamento
- Il Lead non verificato viene bloccato senza chiamata AI e senza consumo.
- Il Lead verificato genera una sola bozza.
- Il registro riporta modello, esito e consumo.
- Il budget non supera il limite configurato.
- Nessun messaggio viene inviato: l'output resta una bozza modificabile.

## 3. Ricerca web Tavily

### Prerequisiti
- Autorizzazione separata e specifica all'uso di unità Tavily.
- Workspace e segmento di ricerca autorizzati.
- Query singola, circoscritta e non riferita a categorie sensibili.
- Chiarezza sul numero massimo di risultati e sulle unità che il provider potrebbe addebitare.

### Sequenza
1. Leggere la configurazione e verificare che la chiave sia disponibile senza mostrarla o copiarla nei log.
2. Concordare una sola query e un solo mercato.
3. Eseguire una singola ricerca con il limite minimo necessario.
4. Verificare fonti, URL, deduplicazione, workspace, archivio locale e classificazione come `research_result`.
5. Verificare che nessun risultato venga promosso automaticamente a Lead CRM o dichiarato identità verificata.
6. Controllare l'eventuale consumo Tavily prima di autorizzare un'altra ricerca.

### Criteri di superamento
- Le fonti sono consultabili e pertinenti.
- I risultati sono salvati come materiale di ricerca da verificare.
- Duplicati e risultati non idonei non diventano Lead.
- Nessun contatto, messaggio o invito viene eseguito automaticamente.

## 4. Passaggio alla configurazione live

Il superamento dei collaudi non autorizza automaticamente il rilascio. Prima di ogni modifica live occorre una decisione separata e specifica:

- migrazione SQL candidata per il gate identità;
- aggiornamento della Edge Function `nextway-ai-setter`;
- eventuali ulteriori migrazioni o funzioni richieste dai risultati del collaudo.

Restano esclusi senza autorizzazione esplicita:
- merge delle PR;
- deploy Netlify o Cloudflare Pages in produzione;
- applicazione di migrazioni Supabase;
- deploy di Edge Function;
- invio di messaggi o inviti;
- contatti reali o conversioni.

## 5. Registro evidenze del collaudo

Per ogni prova annotare:
- data e ora;
- ambiente e URL preview;
- commit SHA;
- account/ruolo utilizzato (mai password o token);
- ID del solo record di collaudo;
- azione eseguita;
- esito atteso ed esito effettivo;
- ID evento di consumo, se applicabile;
- eventuale costo/consumo provider;
- checkpoint prima e dopo;
- screenshot o log privi di dati personali e segreti.

Esito finale di ogni prova: `SUPERATO`, `FALLITO`, `BLOCCATO DA PREREQUISITO` oppure `NON ESEGUITO`.


## 6. Isolamento dei record tecnici
- I record sintetici non sono prospect e non devono comparire nei conteggi, nella revisione rapida, nella sincronizzazione o nella selezione delle conversazioni AI Setter.
- La migrazione candidata aggiunge `nextway_leads.is_test`, marca esclusivamente il fixture identificato da nome, fonte, URL ed evidenza concordanti e archivia la relativa conversazione.
- Le richieste di generazione storiche collegate al fixture restano conservate per audit. Non vengono cancellate né trasformate in completate; il relativo registro non mostra prenotazioni AI e la conversazione archiviata non è selezionabile.
- Il client esclude i record tecnici dalla sincronizzazione e dalle viste operative; l'Edge Function li blocca server-side prima del claim, della prenotazione budget e della chiamata OpenAI.
- La migrazione e l'aggiornamento Edge Function restano candidati: nessuna modifica live è stata eseguita.
