# NEXTWAY AI Setter — verifica identità obbligatoria

## Regola operativa

La creazione di un Lead tramite il modulo AI Setter richiede una conferma esplicita dell'operatore: il profilo e la fonte pubblica devono corrispondere alla persona o all'attività corretta. La categoria CRM deve essere selezionata esplicitamente; non è preselezionata.

La conferma viene registrata sul Lead come:
- `identity_check = confirmed`
- `verified_at = current_date`
- `status = Verificato`

Il nuovo RPC `nextway_create_lead_with_conversation_commercial_v4` richiede il parametro `p_identity_confirmed = true`. La vecchia RPC v3 resta soltanto come dettaglio interno richiamato dalla wrapper v4 con privilegi del proprietario; l'esecuzione diretta da parte di client `authenticated` viene revocata dalla migrazione. Il modulo aggiornato usa esclusivamente v4.

## Protezione lato server

L'Edge Function `nextway-ai-setter` rilegge identità e data dal database. Se l'identità non è confermata o la data non è una data ISO valida, restituisce HTTP 409 prima di:
- creare il claim idempotente della generazione;
- prenotare il budget AI;
- inviare richieste a OpenAI.

Il controllo vale anche per le conversazioni già esistenti: non è sufficiente spuntare la casella durante una nuova creazione.

## Idempotenza

Una ripetizione della stessa richiesta viene controllata prima di richiamare la vecchia procedura v3: non ripristina il percorso commerciale precedente e non sovrascrive una decisione umana successiva. Se il Lead risulta non verificato o il percorso Cliente/Partner è stato modificato, il replay viene bloccato e l'operatore deve controllare la scheda CRM.

Le richieste sospese precedenti conservano la propria chiave. Il modulo ripristina i campi e richiede nuovamente la conferma esplicita prima di ritentare.


## Knowledge Base e tentativi con budget

Quando il workspace prevede una ricerca nella Knowledge Base, un errore tecnico di una delle RPC di ricerca interrompe la generazione con HTTP 503 prima della prenotazione economica e della chiamata OpenAI. Una ricerca completata correttamente ma senza documenti pertinenti resta invece un risultato vuoto e non viene confusa con un errore infrastrutturale.

Il budget ammette una sola prenotazione per `request_id`. Se la stessa chiave ha già una prenotazione ma non esiste un output staged recuperabile, il server restituisce HTTP 409 con `error_code = attempt_already_reserved` quando il residuo permetterebbe un nuovo tentativo. La UI elimina la vecchia chiave per consentire, soltanto dopo aver mostrato l'avviso, una nuova richiesta esplicita. Il messaggio avverte che il tentativo precedente potrebbe essere stato fatturato e invita a controllare il registro consumi prima di riprovare.

La prenotazione prudenziale resta conteggiata nel tetto mensile anche se la registrazione delle metriche effettive restituisce errore: il Setter registra l'errore e non interrompe il salvataggio della bozza già ottenuta. Se il primo salvataggio temporaneo dell'output restituisce un errore o un risultato inatteso, il Setter ripete una sola volta la stessa RPC con la stessa chiave e lo stesso contenuto: la scrittura è idempotente e può recuperare sia un errore transitorio sia una risposta persa dopo il commit, senza invocare nuovamente OpenAI. Se anche il secondo tentativo fallisce, la prenotazione resta conteggiata e l'esito richiede verifica prima di un nuovo tentativo consapevole. In questo caso l'evento resta nello stato `reserved` e il costo effettivo/token usage può non essere disponibile nel dettaglio; il limite mensile continua comunque a conteggiare la prenotazione. Non viene effettuato un secondo tentativo OpenAI per recuperare la telemetria. La UI conserva la chiave anche quando la connessione cade, la risposta HTTP è 5xx, il provider restituisce 429 o il body di una risposta 2xx non è interpretabile. In questi casi l'esito può essere incerto: il successivo tentativo riutilizza la stessa chiave e recupera un output staged, oppure incontra la prenotazione già esistente senza generare una seconda chiamata a pagamento. La chiave viene cancellata soltanto quando il server segnala esplicitamente `attempt_already_reserved`, dopo l'avviso che richiede una decisione consapevole e la verifica del registro. Questa protezione impedisce una seconda prenotazione con la stessa chiave; non può annullare né determinare l'esito di una chiamata provider che si è interrotta dopo l'invio. Il nuovo tentativo usa una nuova chiave e una nuova prenotazione prudenziale.

## Limiti e rilascio

- Migrazione candidata: `20261202190000_nextway_ai_setter_identity_gate.sql`.
- Nessuna migrazione applicata al database live.
- Nessuna Edge Function live aggiornata.
- Nessuna chiamata OpenAI o Tavily eseguita.
- Nessun messaggio inviato.
- La prova autenticata e la generazione reale restano subordinate al credito API e all'autorizzazione dell'utente.
