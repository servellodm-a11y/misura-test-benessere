# NEXTWAY — motore di messaggistica e automazione

**Stato:** pianificazione CRM e persistenza transazionale implementate in TEST. Invio provider e dispatcher disabilitati.

## Obiettivo

Portare NEXTWAY da un generatore di bozze e promemoria a un sistema orchestrato che, dopo autorizzazione e rilascio separato, possa gestire primo contatto, risposte, follow-up, classificazione conversazioni e aggiornamento CRM.

Il motore resta multi-workspace e separa contatto commerciale, canale, prova dell'autorizzazione, sequenza, job e provider.

## Funzioni implementate

- Pianificazione di un primo contatto e fino a quattro follow-up, con approvazione umana individuale dei testi.
- Validazione dell'identità, della revisione manuale, della categoria e dello stato del Lead prima di proporre il contatto.
- Persistenza atomica di autorizzazioni, sequenze e job tramite RPC PostgreSQL.
- Idempotenza per sequenza, job ed eventi.
- Revoca documentata con soppressione dei job collegati.
- Opt-out manuale globale per Lead: sopprime sequenze/job pendenti e revoca tutte le autorizzazioni direct-marketing attive.
- Stop condition per risposta, esito negativo e appuntamento: soppressione dei follow-up pendenti.
- Storico eventi e audit con identità derivata dalla sessione.
- Snapshot coda limitata al Lead selezionato.
- CRM follow-up: completamento e annullamento delle attività tramite adapter cloud centrale.
- Stop automatico lato database: archiviazione, esclusione, stato Non interessato e conversione sopprimono job e sequenze pendenti; trigger impediscono nuove autorizzazioni e sequenze finché il Lead resta in uno stato terminale.

## Regole di arresto

| Evento | Effetto sulla coda | Effetto sulle autorizzazioni |
|---|---|---|
| Revoca singola | Sopprime solo le sequenze collegate | Revoca quella autorizzazione |
| Opt-out | Sopprime tutte le sequenze/job pendenti del Lead | Revoca tutte le autorizzazioni attive |
| Risposta | Sopprime sequenze/job pendenti | Non revoca automaticamente |
| Esito negativo | Sopprime sequenze/job pendenti | Non revoca automaticamente |
| Appuntamento | Sopprime sequenze/job pendenti | Non revoca automaticamente |
| Bounce / delivery failure | Registra e deduplica l'evento; nessuna soppressione automatica | Nessuna revoca automatica |
| Lead archiviato, escluso, Non interessato o convertito | Trigger transazionale sopprime job e sequenze pendenti; il gate blocca nuove autorizzazioni e sequenze | Le autorizzazioni storiche restano registrate; la riattivazione non ripristina la coda soppressa |

Le funzioni di persistenza accettano eventi `manual` soltanto. Webhook e provider non sono abilitati; un evento manuale non va presentato come risposta ricevuta automaticamente dal canale.

## Architettura e confini attuali

- **CRM e planner:** interfaccia e moduli client per revisione, approvazione e pianificazione.
- **Database:** tabelle RLS e RPC transazionali in TEST; le scritture client-side dirette sulle tabelle di messaggistica sono negate.
- **Gmail:** lettura separata in sola lettura; eventuali funzioni di invio restano disabilitate.
- **LinkedIn:** calendario e coda dei post sono un flusso separato dalla messaggistica ai Lead.
- **Provider:** nessun invio automatico, webhook pubblico o dispatcher attivo.
- **AI:** nessuna chiamata AI richiesta dal motore di persistenza; nessun credito aggiuntivo utilizzato in questa tranche.

## Lavori ancora necessari prima di un rilascio operativo

1. Completare il test autenticato della UI nel Preview per autorizzazione, accodamento, snapshot, revoca ed eventi manuali.
2. Il runner PostgreSQL a due sessioni copre revoca/enqueue e transizione a Lead escluso durante enqueue; la migrazione blocca inoltre le nuove autorizzazioni e sequenze sui Lead terminali.
3. Completare il test autenticato UI delle transizioni Lead (archiviazione, esclusione, conversione); la UI ora espone lo storico degli arresti automatici ai ruoli autorizzati.
4. Definire la gestione delle preferenze e della soppressione persistente in relazione ai singoli canali e ai requisiti legali applicabili.
5. Selezionare provider ufficiali, implementare webhook firmati, limiti di frequenza, quiet hours, retry sicuri e dead-letter.
6. Effettuare revisione sicurezza e privacy, test sandbox e approvazione esplicita prima di qualsiasi invio reale.

## Gate permanenti di questa tranche

- `dispatch_enabled=false`; `claimDueJobs()` e `dispatch()` rifiutano l'esecuzione.
- Nessun messaggio reale, email, WhatsApp, SMS o DM inviato.
- Nessun webhook provider attivo.
- Nessun merge o deploy in produzione senza approvazione esplicita.
- Nessun servizio a pagamento, credito AI o nuovo segreto richiesto.
