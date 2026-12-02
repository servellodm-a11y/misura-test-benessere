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
- Sincronizzazione idempotente, controllo versioni e gestione conflitti; ogni record salva un checkpoint locale dopo l'operazione. Dopo refresh/interruzione, l'operatore può riprendere con il comando di sincronizzazione: i record già collegati al cloud non vengono reinseriti.
- Conferma dell'acquisizione nella memoria centrale solo dopo l'effettiva presenza del Lead CRM e i controlli server-side.

## Automazione locale già implementata nel branch

- Il Motore di ricerca offre un comando unico per acquisire tutti i risultati idonei nell'archivio locale; duplicati, risultati non idonei e identità bloccate restano esclusi.
- Dopo una ricerca completata, NEXTWAY esegue il confronto con la memoria centrale e archivia le evidenze nel workspace. Solo se entrambi i controlli centrali riescono, acquisisce automaticamente nell'archivio locale i risultati idonei come `research_result`; duplicati già acquisiti, identità ambigue, risultati non adatti e record precedentemente esclusi restano bloccati.
- L'acquisizione automatica è locale e non crea/sincronizza Lead CRM, non qualifica persone e non invia messaggi. La revisione umana di identità e categoria resta obbligatoria.
- La cattura massiva salva sempre `research_result`, senza inviare Lead al CRM e senza chiamate a OpenAI o Tavily aggiuntive.
- Coda nell'Archivio Lead con fino a 100 record per pagina, fonte apribile e suggerimento automatico mostrato solo come riferimento.
- L'operatore seleziona singolarmente identità e categoria per ciascun record e salva più decisioni in un'unica operazione locale.
- La categoria non è precompilata dal suggerimento AI; la coda non invia automaticamente record al CRM.
- I record cloud già sincronizzati e non modificati non vengono riproposti solo perché il flag locale non è presente.

## Automazione locale già implementata nel branch

- Il Motore di ricerca offre un comando unico per acquisire tutti i risultati idonei nell'archivio locale; duplicati, risultati non idonei e identità bloccate restano esclusi.
- La cattura massiva salva sempre `research_result`, senza inviare Lead al CRM e senza chiamate a OpenAI o Tavily aggiuntive.
- Coda nell'Archivio Lead con fino a 100 record per pagina, fonte apribile e suggerimento automatico mostrato solo come riferimento.
- L'operatore seleziona singolarmente identità e categoria per ciascun record e salva più decisioni in un'unica operazione locale.
- La categoria non è precompilata dal suggerimento AI; la coda non invia automaticamente record al CRM.
- I record cloud già sincronizzati e non modificati non vengono riproposti solo perché il flag locale non è presente.
- Coda follow-up con scadenze ordinate, apertura diretta della scheda, completamento o annullamento dei promemoria.
- Bozze locali di follow-up basate sull'esito registrato (nessuna risposta, informazioni richieste, interesse, ricontatto concordato), modificabili e copiabili senza invio automatico.
- Date suggerite nel modulo attività: +1 giorno per informazioni richieste, +2 per mancata risposta/interesse, +3 per ricontatto concordato; nessuna data proposta per un esito di non interesse. La data resta modificabile e viene registrata solo quando l'utente salva l'attività.
- Un esito esplicito di non interesse imposta il Lead su `Non interessato` e impedisce di proporre un nuovo ricontatto automatico.

## Lavori da completare nella stessa iniziativa

- Ripresa automatica in background dopo interruzione: al momento i checkpoint sono persistenti, ma la ripresa viene avviata dall'operatore tramite il comando di sincronizzazione, non da un job in background.
- Prova browser autenticata dell'intero flusso, inclusi revisione batch, agenda follow-up, bozze e salvataggio delle date suggerite.

## Verifiche

- GitHub Actions `NEXTWAY static validation`: **SUCCESS**, run #1342, commit `9131a41`.
- Test Lead sync: 36 controlli superati.
- Test risoluzione conflitti: 7 scenari mock superati.
- Test coda batch prospect: 18 asserzioni statiche superate.
- Test follow-up: 16 asserzioni statiche superate.
- Cloudflare Pages branch preview: deploy **SUCCESS** sul commit `9131a41`.
- La prova browser autenticata dell'interfaccia commerciale non è ancora stata eseguita.

## Limiti di questa consegna

Questa revisione implementa il gate CRM, la coda di revisione batch, i checkpoint di sincronizzazione e il supporto operativo per follow-up nel frontend. I test CI e il deploy della preview sono superati; la raccolta automatica end-to-end e la prova browser autenticata restano da completare prima di considerare il flusso pronto all'uso.

## Costi e sicurezza

- Nessuna chiamata OpenAI o Tavily eseguita dai test.
- Nessun credito AI o unità di ricerca consumati.
- Nessuna modifica Supabase, Edge Function live, Netlify o produzione.
- Nessun messaggio o invito inviato.
- Le bozze restano soggette ad approvazione umana.
