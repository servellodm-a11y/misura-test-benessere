# NEXTWAY — contratto di persistenza della messaggistica

**Stato:** adapter client predisposto e testato con mock. Non è collegato alla UI e non scrive sul progetto Supabase operativo.

## Perché usare RPC transazionali

La coda non deve essere scritta con una sequenza di insert client-side: sequenza e job devono essere creati in una singola transazione PostgreSQL, con vincolo univoco su workspace + idempotency key. Il claim concorrente dei job, quando verrà autorizzato un dispatcher, dovrà avvenire con una funzione SQL atomica e lease temporaneo. Il client non deve poter marcare autonomamente un job come inviato.

## Contratto RPC previsto

L'adapter `nextway-messaging-persistence.js` usa questi nomi, che **non esistono ancora nel database** e non vengono invocati dall'interfaccia:

- `nextway_messaging_save_authorization(p_authorization jsonb, p_dispatch_enabled boolean)`: registra una prova di autorizzazione versionata. Il server ricava `reviewed_by` da `auth.uid()`; il client non può attribuire la revisione a un altro utente.
- `nextway_messaging_revoke_authorization(p_workspace_id uuid, p_authorization_id uuid, p_reason text, p_dispatch_enabled boolean)`: revoca senza cancellare la storia. Il server ricava `revoked_by` da `auth.uid()` e sopprime i job non terminali collegati.
- `nextway_messaging_enqueue_sequence(p_sequence jsonb, p_dispatch_enabled boolean)`: valida approvazione umana per ogni testo, verifica autorizzazione attiva e scope workspace/Lead, quindi inserisce sequenza e job in modo atomico/idempotente.
- `nextway_messaging_record_inbound_event(p_event jsonb, p_dispatch_enabled boolean)`: deduplica il provider event key, registra risposta/opt-out/bounce e annulla i follow-up non terminali nella stessa transazione.
- `nextway_messaging_queue_snapshot(p_workspace_id uuid)`: restituisce un riepilogo filtrato dal workspace e dai permessi dell'utente.

Un futuro `nextway_messaging_claim_due_jobs` non è esposto dall'adapter in questa fase. Il claim dovrà restare server-side, con `FOR UPDATE SKIP LOCKED`, lease, tentativi limitati e dead-letter state. Nessun client browser deve poter reclamare job o inviarli.

## Validazione client e confini di fiducia

- Il client verifica i campi obbligatori, i canali ammessi, i timestamp, l'idempotenza locale e l'approvazione umana dichiarata.
- Il client elimina sempre `reviewed_by` e `revoked_by` dai payload: l'identità deve provenire dalla sessione autenticata nel database.
- La validazione client è soltanto ergonomica. Le RPC devono ripetere tutte le verifiche di sicurezza, identità, ruolo, stato del Lead, autorizzazione e idempotenza nel database.
- Ogni RPC riceve `p_dispatch_enabled=false`; le funzioni devono rifiutare qualsiasi valore diverso da false.

## Modello dati proposto

1. **authorizations**: autorizzazione per Lead/canale/scopo, evidence reference, stato, validità, revisore e revoca. Conservare versioni e revoche.
2. **sequences**: workspace, Lead, conversazione, chiave sequenza, stato e timezone.
3. **jobs**: workspace, Lead, sequenza, step, canale, testo approvato, approvatore, pianificazione, idempotency key, stato, lease e retry metadata.
4. **events**: eventi in ingresso deduplicati, provider event key, tipo, timestamp e payload normalizzato minimizzato.
5. **audit**: attore, azione, entità, timestamp e motivazione; append-only.

## Sicurezza e multi-workspace

- Tabelle in schema esposto: RLS obbligatoria e GRANT minimi; le policy devono verificare membership/ruolo del workspace, non il solo fatto che l'utente sia autenticato.
- Le funzioni RPC devono essere `SECURITY INVOKER` salvo motivazione documentata e audit dedicato; nessun uso di `SECURITY DEFINER` come scorciatoia.
- Le nuove tabelle `public` non sono esposte automaticamente alla Data API secondo la modifica Supabase del 30 ottobre 2026: l'esposizione va valutata esplicitamente, non concessa per default.
- Vincoli univoci per idempotenza e provider event key; foreign key coerenti e indici su workspace, stato e scheduled_at.
- Nessun segreto provider nel browser o nel repository.
- L'opt-out deve prevalere su qualunque sequenza o autorizzazione precedente.

## Gate ancora chiusi

- `dispatch_enabled = false` in ogni chiamata.
- `claimDueJobs()` e `dispatch()` rifiutano sempre l'esecuzione.
- Nessun webhook pubblico, provider, invio, modifica DB, migration o deploy in questa tranche.
- Prima della migration: generazione con Supabase CLI in ambiente locale, revisione SQL, test RLS allow/deny per ogni operazione, advisors e verifica schema. La migration non va applicata al progetto operativo senza autorizzazione separata.

## Test

Eseguire con Node 22:

```bash
node scripts/test-nextway-messaging-persistence.mjs
```

I test usano un client RPC simulato e verificano validazione, provenienza dell'identità lato server, revoca, deduplicazione lato contratto, approvazione umana e blocco assoluto del dispatcher. Non richiedono crediti, provider o servizi a pagamento.
