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

## Limiti e rilascio

- Migrazione candidata: `20261202190000_nextway_ai_setter_identity_gate.sql`.
- Nessuna migrazione applicata al database live.
- Nessuna Edge Function live aggiornata.
- Nessuna chiamata OpenAI o Tavily eseguita.
- Nessun messaggio inviato.
- La prova autenticata e la generazione reale restano subordinate al credito API e all'autorizzazione dell'utente.
