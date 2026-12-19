# NEXTWAY messaging — database design e matrice RLS

**Stato:** schema e RPC implementati nelle migrazioni della PR #161 e applicati in TEST. Questo documento descrive il modello realizzato; non è uno script SQL da eseguire.

Migrazioni:
- `20261210085117_nextway_messaging_core.sql`
- `20261210085740_nextway_messaging_rpcs.sql`
- `20261211170000_nextway_messaging_lead_scoped_queue_snapshot.sql`

## 1. Modello relazionale realizzato

Le tabelle sono in `public`, con RLS attiva e GRANT minimi. Le scritture passano dalle RPC transazionali; il client autenticato non dispone di scrittura diretta sulle tabelle di messaggistica.

- **nextway_messaging_authorizations**: autorizzazione versionata per workspace, Lead, scopo e canali; conserva prova, revisore, validità e dati di revoca.
- **nextway_messaging_sequences**: sequenza collegata a Lead, conversazione e specifica autorizzazione.
- **nextway_messaging_jobs**: testi approvati, canale, data, chiave idempotente e stato; nessuna credenziale provider.
- **nextway_messaging_events**: eventi normalizzati e deduplicati per workspace/provider/chiave.
- **nextway_messaging_audit**: registro delle azioni, dell'attore e della motivazione.

I vincoli composti workspace/ID impediscono di associare un Lead, una conversazione, un'autorizzazione o una sequenza appartenenti a workspace differenti. I record legacy senza workspace restano fuori dal motore.

## 2. Accesso e sicurezza

- Le policy usano `nextway_has_workspace_access` con membership attiva e ruoli ammessi.
- Le autorizzazioni sono leggibili soltanto da owner/admin/manager; audit da owner/admin.
- Sequenze, job ed eventi sono leggibili dai ruoli operativi ammessi nel workspace.
- Le scritture sono riservate alle RPC; nessun GRANT di scrittura diretto a `authenticated` e nessun accesso ad `anon`.
- I wrapper RPC pubblici sono `SECURITY INVOKER`; le funzioni privilegiate risiedono in `nextway_private`, schema non esposto, con `search_path = ''`, verifica di `auth.uid()` e controllo del workspace.
- Le identità di revisore e revocante sono ricavate dalla sessione autenticata.
- La snapshot della coda richiede workspace e Lead e restituisce soltanto i record di quel Lead. L'overload workspace-wide è stato rimosso.

## 3. Regole transazionali implementate

1. **save_authorization:** crea una nuova autorizzazione approvata; non consente al browser di attribuire la revisione a un altro utente.
2. **revoke_authorization:** registra la revoca e sopprime job/sequenze non terminali legati a quella autorizzazione. Le autorizzazioni di altri canali restano indipendenti.
3. **enqueue_sequence:** ricontrolla idoneità del Lead, workspace, approvazione umana, autorizzazione attiva per canale, orari e idempotenza; inserisce sequenza e job in una transazione.
4. **record_inbound_event:** accetta solo eventi manuali finché non esisterà un webhook firmato; deduplica gli eventi. Risposta, opt-out, esito negativo e appuntamento sopprimono la coda pendente. L'opt-out revoca tutte le autorizzazioni attive del Lead.
5. **queue_snapshot:** restituisce una vista minimizzata e limitata al singolo Lead.
6. **Lead lifecycle:** trigger transazionali sopprimono la coda quando il Lead viene archiviato, escluso, marcato Non interessato o convertito; nuovi record di autorizzazione e sequenza sono rifiutati per Lead in stato terminale.
6. **claim/dispatch:** non implementati nell'adapter; il browser non può reclamare o inviare job.

## 4. Test di sicurezza e integrità

Il workflow PostgreSQL dedicato usa un database effimero e verifica:
- identità derivata dal server e permessi workspace;
- separazione tra Lead e workspace;
- revoca selettiva per autorizzazione;
- opt-out globale e impossibilità di accodare di nuovo senza nuova autorizzazione;
- deduplicazione eventi;
- rollback completo in caso di job non valido;
- snapshot limitata al Lead;
- RLS per viewer e divieto di scrittura diretta;
- rifiuto esplicito di `dispatch_enabled=true`.

L'esito dei test deve essere letto sul commit più recente; la presenza del test nel repository non equivale da sola a un'esecuzione CI riuscita.

## 5. Vincoli operativi

Questa implementazione non abilita provider, webhook, invii, claim o dispatcher. Le migrazioni della PR #161 sono limitate a TEST. Nessuna modifica o deploy in produzione è incluso; ogni rilascio richiede approvazione esplicita separata.
