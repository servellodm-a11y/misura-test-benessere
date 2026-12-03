# NEXTWAY — ripresa dopo il ripristino della sessione

## Comportamento

Quando l'utente avvia manualmente la sincronizzazione, NEXTWAY conserva un checkpoint locale associato al suo profilo e ai fingerprint dei record autorizzati.

Se la pagina viene ricaricata mentre la sessione Supabase è ancora valida, l'evento `INITIAL_SESSION` pianifica la verifica del checkpoint con `queueMicrotask`, così la chiamata a Supabase avviene dopo il callback di autenticazione. Il login interattivo continua a richiamare la stessa procedura.

La ripresa:
- è limitata all'utente proprietario del checkpoint;
- include soltanto record ancora presenti e invariati rispetto al fingerprint autorizzato;
- usa la stessa procedura di sincronizzazione e gli stessi controlli di idoneità;
- conserva il checkpoint in caso di errori o conferme centrali pendenti;
- rimuove il checkpoint soltanto dopo il completamento.

Non viene creata una nuova autorizzazione: il checkpoint deriva esclusivamente dal precedente clic esplicito su **Sincronizza archivio locale**. Nessun messaggio viene inviato e nessuna operazione commerciale esterna viene eseguita.

## Limiti del test

Il test automatico verifica il contratto statico del ripristino sessione e la presenza delle protezioni. Non simula un browser autenticato contro Supabase e non prova un'interruzione reale della rete. Il collaudo autenticato resta necessario prima del rilascio.

## Costi e produzione

La modifica non effettua chiamate OpenAI o Tavily, non modifica Supabase e non esegue deploy in produzione.

La protezione anti-concorrenza viene acquisita sincronicamente all'ingresso della funzione, prima della prima attesa asincrona. Questo evita che il ripristino iniziale della sessione e il controllo esplicito della sessione già presente avviino due riprese sovrapposte.


### Ulteriori protezioni del checkpoint

L'impronta del record include anche `is_test`, `archived_at`, `status` e `category_manual_confirmed`: se uno di questi valori cambia durante una sospensione, il vecchio checkpoint non autorizza la versione modificata. I record archiviati sono esclusi sia dalla creazione di nuovi checkpoint sia dalla scrittura CRM, anche durante una ripresa. La modifica resta locale al branch e richiede i normali controlli CI; non modifica dati Supabase.
