# NEXTWAY — Flusso prospect automatizzato

## Obiettivo

Ridurre il lavoro ripetitivo nel percorso Ricerca → Identificazione → Deduplicazione → Qualificazione → Archivio centrale → CRM → Attività commerciali. Il sistema può automatizzare raccolta, confronto, archiviazione locale, preparazione delle bozze e ripresa di operazioni già autorizzate. Le decisioni identitarie, commerciali e di contatto restano sotto controllo umano.

## Gate obbligatorio per il CRM

Un prospect può essere sincronizzato solo quando sono presenti tutte le condizioni:
1. categoria CRM valida (`potential_partner`, `final_customer`, `wellness_professional`) confermata dall'operatore;
2. identità individuale confermata esplicitamente;
3. data di verifica valida nel formato ISO `YYYY-MM-DD`;
4. nome, URL della fonte, fonte ed evidenza pubblica presenti.

Le categorie suggerite dall'AI non equivalgono a una conferma umana. La cattura dalla ricerca crea un record locale `research_result`. La qualificazione commerciale è un passaggio distinto: per impostare `Qualificato` servono punteggio minimo 50 e revisione umana esplicita tramite RPC. Lo stesso gate viene applicato alla risoluzione dei conflitti.

## Ricerca e acquisizione locale

- Ricerca web autenticata per workspace, segmento e mercato.
- Raccolta di fonti, evidenze e recapiti professionali pubblici quando disponibili.
- Normalizzazione URL, deduplicazione e confronto con la memoria identità del workspace e con i Lead CRM.
- Dopo una ricerca completata, NEXTWAY archivia le evidenze nel workspace e, solo se i controlli centrali riescono, acquisisce automaticamente nell'archivio locale i risultati idonei come `research_result`.
- Duplicati già acquisiti, identità ambigue, risultati non idonei e record precedentemente esclusi restano bloccati.
- L'acquisizione automatica è locale: non crea/sincronizza Lead CRM, non qualifica persone e non invia messaggi.
- La coda di revisione consente di controllare fino a 100 record per pagina, aprire le fonti e confermare identità e categoria per più nominativi in un'unica operazione. I suggerimenti AI restano indicazioni e non approvazioni.

## Sincronizzazione e ripresa autorizzata

- La sincronizzazione controlla l'idoneità, usa riconciliazione per URL esatto e owner, protegge gli aggiornamenti con confronto versione e non sovrascrive conflitti.
- Dopo ogni record viene salvato un checkpoint locale, così l'associazione con un Lead cloud già creato non viene persa in caso di refresh.
- Quando l'operatore avvia esplicitamente la sincronizzazione, NEXTWAY salva uno snapshot dei soli record già idonei o con conferma centrale pendente.
- Se pagina o connessione si interrompono, il batch viene ripreso al successivo accesso autenticato.
- Il checkpoint è associato all'utente e conserva ID e impronta dei campi identitari e commerciali autorizzati. Se un record cambia dopo l'autorizzazione, viene escluso dalla ripresa.
- La ripresa non aggiunge nuovi record al batch, non avvia nuove ricerche, non crea nuove autorizzazioni e non invia messaggi.
- Errori temporanei e conferme centrali pendenti mantengono il checkpoint per un tentativo successivo. Conflitti, record non idonei e record di test restano esclusi.

## Attività commerciali e follow-up

- Coda follow-up con scadenze ordinate, apertura diretta della scheda, completamento o annullamento dei promemoria.
- Bozze locali modificabili e copiabili in base all'esito registrato: nessuna risposta, informazioni richieste, interesse o ricontatto concordato.
- Date suggerite: +1 giorno per informazioni richieste, +2 per mancata risposta/interesse, +3 per ricontatto concordato; nessuna data proposta per un esito di non interesse. La data resta modificabile e viene registrata solo quando l'utente salva l'attività.
- Nessun messaggio viene inviato automaticamente e nessun appuntamento Zoom viene prenotato automaticamente.

## Verifiche e stato

- Il gate CRM, la coda batch, i follow-up e la gestione conflitti hanno superato le verifiche statiche/CI precedenti.
- La nuova acquisizione automatica locale e la ripresa autorizzata hanno test statici dedicati inseriti nella suite GitHub Actions.
- La CI più recente disponibile durante questa revisione è riferita a un commit precedente e non è un esito valido per l'head attuale. Il nuovo head richiede una CI verde prima di dichiarare completata la verifica.
- La prova browser autenticata dell'intero flusso aggiornato, inclusa un'interruzione reale e il successivo ripristino, resta da eseguire.

## Costi e limiti

- Nessuna chiamata OpenAI o Tavily eseguita durante queste modifiche.
- Nessun credito AI o unità di ricerca consumati.
- Nessuna modifica Supabase, Edge Function live, Netlify o produzione.
- Nessun Lead, messaggio o invito creato/inviato automaticamente.
- Le proposte commerciali personalizzate e l'integrazione con i canali di invio richiedono una fase successiva di implementazione e collaudo, con autorizzazione umana per ogni invio.
