# NEXTWAY — contratto di persistenza della messaggistica

**Stato:** persistenza transazionale implementata nella PR #161 e applicata in TEST. L'interfaccia usa l'adapter RPC. Il dispatcher e ogni invio provider restano disabilitati.

## Migrazioni e componenti

- `20261210085117_nextway_messaging_core.sql`: tabelle autorizzazioni, sequenze, job, eventi e audit; vincoli multi-workspace; RLS e accesso diretto in sola lettura.
- `20261210085740_nextway_messaging_rpcs.sql`: funzioni transazionali per autorizzazioni, revoche, accodamento sequenze ed eventi.
- `20261211170000_nextway_messaging_lead_scoped_queue_snapshot.sql`: snapshot limitato al singolo Lead; rimosso l'overload che restituiva l'intera coda del workspace.
- `nextway-messaging-persistence.js`: adapter client; passa sempre `p_dispatch_enabled=false` e rifiuta claim e dispatch.
- `nextway-messaging-ui.js`: interfaccia CRM che richiama l'adapter per accodamento, revoca, registrazione eventi e lettura della coda.

## RPC operative

- `nextway_messaging_save_authorization(p_authorization jsonb, p_dispatch_enabled boolean)`: registra una nuova versione dell'autorizzazione. L'attore e la data di revisione sono derivati dal contesto autenticato lato server.
- `nextway_messaging_revoke_authorization(p_workspace_id uuid, p_authorization_id uuid, p_reason text, p_dispatch_enabled boolean)`: revoca senza cancellare la storia e sopprime i job e le sequenze non terminali legati a quella specifica autorizzazione.
- `nextway_messaging_enqueue_sequence(p_sequence jsonb, p_dispatch_enabled boolean)`: ricontrolla workspace, stato e idoneità del Lead, approvazione umana di ogni testo, autorizzazione attiva per il canale, timestamp e idempotenza; crea sequenza e job in un'unica transazione.
- `nextway_messaging_record_inbound_event(p_event jsonb, p_dispatch_enabled boolean)`: accetta in questa fase soltanto eventi inseriti manualmente, deduplica la chiave evento e registra l'audit. Risposta, opt-out, esito negativo e appuntamento sopprimono i job e le sequenze pendenti. L'opt-out revoca inoltre tutte le autorizzazioni attive del Lead, indipendentemente dal canale.
- `nextway_messaging_queue_snapshot(p_workspace_id uuid, p_lead_id uuid)`: restituisce soltanto job e sequenze del Lead richiesto, nel workspace autorizzato.

Le funzioni pubbliche sono wrapper `SECURITY INVOKER`; le operazioni privilegiate sono isolate nello schema non esposto `nextway_private`, con `search_path` fissato e verifiche di identità e membership. Non esiste un webhook provider attivo.

## Regole di arresto e soppressione

- La revoca singola agisce soltanto sulle sequenze collegate a quell'autorizzazione: autorizzazioni indipendenti di altri canali restano valide.
- L'opt-out è globale per il Lead: sopprime la coda pendente e revoca tutte le autorizzazioni direct-marketing attive, impedendo un nuovo accodamento finché non viene registrata una nuova autorizzazione umana.
- Risposta, esito negativo e appuntamento sopprimono i job/sequenze pendenti, ma non revocano automaticamente l'autorizzazione.
- Bounce e delivery failure vengono registrati e deduplicati; non vengono trattati come opt-out automatici.
- La deduplicazione degli eventi è per workspace, provider e chiave evento.
- Archiviazione, esclusione, Non interessato e conversione del Lead attivano un trigger transazionale che sopprime i job/sequenze pendenti. Trigger BEFORE INSERT bloccano nuove autorizzazioni e sequenze per Lead non idonei. La riga Lead serializza la transizione con l'accodamento.
- Le modifiche sono atomiche: un errore durante l'accodamento non lascia sequenze o job parziali.

## Confini di sicurezza

- Tutte le RPC ricevono `p_dispatch_enabled=false`; il database rifiuta qualsiasi valore diverso.
- Identità di revisore, revocante e autore derivano da `auth.uid()`, non da campi dichiarati dal browser.
- Le operazioni verificano membership e ruolo del workspace e l'associazione effettiva del Lead.
- La coda è leggibile tramite snapshot limitato al Lead; non è consentita scrittura diretta sulle tabelle di messaggistica da parte del client.
- Nessun client può reclamare job o marcare un messaggio come inviato.
- Il blocco lifecycle è implementato dalla migrazione `20261219140000_nextway_messaging_lead_terminal_stop.sql`.
- Nessun token o segreto provider è conservato nel browser o nelle tabelle della coda.

## Gate ancora chiusi

- `dispatch_enabled = false` in ogni chiamata.
- `claimDueJobs()` e `dispatch()` rifiutano sempre l'esecuzione.
- Nessun webhook pubblico/provider e nessun invio reale.
- Nessun rilascio in produzione: le modifiche restano nella PR #161 e nell'ambiente TEST fino ad approvazione separata.

## Test

- `node scripts/test-nextway-messaging-persistence.mjs`: test dell'adapter con client RPC simulato.
- `scripts/test-nextway-messaging-postgres.sql` eseguito dal workflow PostgreSQL dedicato: autorizzazioni, identità server-side, revoca selettiva, opt-out globale, deduplicazione, isolamento workspace/Lead, rollback transazionale, RLS e blocco dispatch.
- Il workflow `NEXTWAY messaging contract` include i test del contratto database. Verificare l'esito CI sul commit più recente prima di dichiarare verificato un nuovo cambiamento.

I test non richiedono crediti AI, provider o servizi a pagamento.
