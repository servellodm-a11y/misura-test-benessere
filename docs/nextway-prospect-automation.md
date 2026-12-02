# NEXTWAY — Flusso prospect automatizzato

## Obiettivo

Ridurre al minimo il lavoro manuale: la piattaforma raccoglie e consolida le evidenze, confronta le identità con archivio e CRM, prepara la revisione in blocco e riprende le operazioni interrotte senza duplicare dati. Il CRM resta protetto da una conferma umana esplicita.

## Regola CRM introdotta in questa revisione

Un prospect non può essere sincronizzato nel CRM se manca anche una sola delle seguenti condizioni:

1. categoria CRM `potential_partner`, `final_customer` o `wellness_professional` confermata esplicitamente dall'operatore;
2. identità individuale impostata esplicitamente su `confirmed`;
3. data di verifica reale e valida nel formato ISO `YYYY-MM-DD`;
4. nome, URL della fonte, fonte ed evidenza pubblica presenti.

Le categorie suggerite dall'AI sono conservate separatamente come suggerimenti e non diventano categorie CRM. La cattura dalla ricerca crea sempre un record locale `research_result` con categoria non confermata. Il flag locale `category_manual_confirmed` viene impostato solo dalla revisione umana e deve essere presente per superare il gate di sincronizzazione. Un prospect non ancora verificato resta nell'archivio locale e non viene inserito nel CRM. Lo stesso gate viene applicato anche alla risoluzione dei conflitti, così non è possibile aggirare la verifica scegliendo di sovrascrivere la versione cloud. La qualificazione commerciale resta un passaggio distinto: per impostare `Qualificato` continuano a essere richiesti identità confermata, punteggio minimo 50 e revisione umana esplicita tramite RPC.

## Automazione già disponibile e da riutilizzare

- Ricerca web autenticata per workspace, segmento e mercato.
- Raccolta di fonti, evidenze e recapiti professionali pubblici quando disponibili.
- Normalizzazione URL e deduplicazione locale.
- Confronto con memoria identità centrale e Lead CRM.
- Archiviazione dei risultati come osservazioni non acquisite.
- Sincronizzazione idempotente, controllo versioni, gestione conflitti e checkpoint locale dopo ogni record, così un'interruzione non perde l'associazione con il Lead cloud già creato.
- Conferma dell'acquisizione nella memoria centrale solo dopo l'effettiva presenza del Lead CRM e i controlli server-side.

## Automazione locale già implementata nel branch

- Il Motore di ricerca offre un comando unico per acquisire tutti i risultati idonei nell'archivio locale; duplicati, risultati non idonei e identità bloccate restano esclusi.
- La cattura massiva salva sempre `research_result`, senza inviare Lead al CRM e senza chiamate a OpenAI o Tavily aggiuntive.
- Coda nell'Archivio Lead con fino a 100 record per pagina, fonte apribile e suggerimento automatico mostrato solo come riferimento.
- L'operatore seleziona singolarmente identità e categoria per ciascun record e salva più decisioni in un'unica operazione locale.
- La categoria non è precompilata dal suggerimento AI; la coda non invia automaticamente record al CRM.
- I record cloud già sincronizzati e non modificati non vengono riproposti solo perché il flag locale non è presente.

## Lavori da completare nella stessa iniziativa

- Raccolta automatica dei risultati e delle evidenze nel workspace selezionato, senza trasferimenti manuali tra schermate.
- Stato persistente per ogni fase, tentativi e ripresa idempotente dopo refresh/interruzione.
- Bozze locali di follow-up basate sull'esito registrato (nessuna risposta, informazioni richieste, interesse, ricontatto concordato), modificabili e copiabili senza invio automatico.
- Date suggerite nel modulo attività in base all'esito: +1 giorno per informazioni richieste, +2 per mancata risposta/interesse, +3 per ricontatto concordato; nessun promemoria proposto per un esito di non interesse.
- Coda follow-up con azioni per aprire il Lead, preparare/copiare una bozza, completare o annullare il promemoria.
- Test di regressione per batch, resume, duplicati, errori temporanei e separazione workspace.

## Limiti di questa consegna

Questa revisione implementa il gate CRM, la coda di revisione batch e il supporto operativo per follow-up nel frontend. La coda e il gate non sono ancora certificati da CI o da una prova browser autenticata; l'esito automatico e runtime resta da verificare. La raccolta automatica end-to-end, la ripresa dopo interruzione e la pianificazione dei follow-up richiedono ulteriori implementazioni e test prima di considerare il flusso pronto all'uso.

## Costi e sicurezza

- Nessuna chiamata OpenAI o Tavily eseguita dai test.
- Nessun credito AI o unità di ricerca consumati.
- Nessuna modifica Supabase, Edge Function live, Netlify o produzione.
- Nessun messaggio o invito inviato.
- Le bozze restano soggette ad approvazione umana.
