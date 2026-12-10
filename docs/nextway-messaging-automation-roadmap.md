# NEXTWAY — motore di messaggistica e automazione

**Stato:** prima base tecnica isolata, solo simulazione.  
**Nessun invio reale è implementato o abilitato.**

## Obiettivo

Portare NEXTWAY da un generatore di bozze e promemoria a un sistema orchestrato che possa, in una fase successiva e dopo autorizzazione, gestire primo contatto, risposte, follow-up, classificazione conversazioni e aggiornamento CRM.

Il motore deve restare multi-workspace e separare:
- il contatto commerciale (cliente o partner);
- il canale di comunicazione;
- la prova dell'autorizzazione al contatto;
- la sequenza e il suo stato;
- il provider tecnico che potrebbe eseguire l'invio.

## Prima tranche inclusa in questa PR

Il modulo nextway-messaging.js fornisce funzioni pure e senza dipendenze per:
- validare il job e l'autorizzazione associata;
- accodare un job con chiave idempotente e controllo duplicati;
- simulare i job arrivati a scadenza, senza contattare provider;
- annullare i messaggi pendenti quando arriva una risposta, un opt-out, un esito negativo, un appuntamento o una sospensione;
- riepilogare lo stato della coda.

La simulazione marca i job come simulated, non sent. Il modulo espone dispatchEnabled: false e non contiene chiamate HTTP, SDK o credenziali.

## Contratto minimo di autorizzazione

Ogni job deve includere un oggetto authorization con:
- status: approved;
- basis: base giuridica/permesso valutato e registrato;
- purpose: direct_marketing;
- channels: elenco esplicito dei canali autorizzati;
- reviewed_at: data della verifica;
- evidence_ref: riferimento alla prova conservata;
- revoked_at: assente o nullo;
- expires_at: facoltativo, ma se presente deve essere futuro.

Questi campi sono un gate tecnico prudenziale, non una valutazione automatica della liceità. La base giuridica, l'informativa, le regole ePrivacy/GDPR, il contesto B2B/B2C, i diritti dell'interessato e le policy del singolo canale dovranno essere verificati prima di abilitare qualsiasi provider.

## Collegamento CRM e pianificazione sequenze — fase successiva inclusa nella PR

Il bridge nextway-messaging-crm.js legge in sola consultazione le conversazioni e le attività CRM. La candidatura richiede workspace, conversazione attiva, Lead non archiviato, identità confermata, categoria CRM valida, data di verifica e revisione umana persistita (manual_reviewed_at e manual_reviewed_by). Non scrive sul CRM e non crea automaticamente messaggi.

Il motore espone planSequence per pianificare un primo contatto e fino a quattro follow-up. Ogni singolo testo deve avere approvazione umana esplicita, data e autore; ogni job deve superare il gate di autorizzazione del canale. La pianificazione rifiuta in modo atomico i duplicati, usa chiavi idempotenti ed è solo simulata. La coda resta in memoria e non è persistente: questa funzione è un contratto di pianificazione, non un dispatcher operativo.

## Regole di arresto

Una risposta, una richiesta di non essere più contattati, un esito negativo, un appuntamento, una sospensione manuale, l'archiviazione o la disqualifica del Lead annullano tutti i job non terminali della stessa persona e workspace.

L'opt-out dovrà inoltre alimentare una lista di soppressione persistente, condivisa tra le sequenze del workspace, prima dell'attivazione dell'invio reale.

## Architettura futura — non inclusa in questa PR

1. **Registro autorizzazioni e preferenze:** raccolta, provenienza, scopo, canali, revoca e retention.
2. **Coda persistente:** claim atomico, lease, retry limitati, idempotenza e dead-letter queue.
3. **Adapter provider:** interfacce isolate per provider ufficiali; nessun scraping o automazione non autorizzata delle interfacce consumer.
4. **Webhook in ingresso:** verifica firma, deduplicazione eventi, normalizzazione di risposte, consegna e opt-out.
5. **Orchestratore sequenze:** finestre temporali, limiti di frequenza, quiet hours, stop conditions e timezone del workspace.
6. **Classificazione conversazionale:** inizialmente regole deterministiche; eventuale AI solo dopo autorizzazione separata e budget esplicito.
7. **CRM audit trail:** registrazione di tentativi, esiti, risposte e prossima azione.

### Priorità canali

- **Email:** primo candidato tecnico, tramite provider/API autorizzato e gestione di bounce, unsubscribe e soppressioni.
- **WhatsApp:** solo WhatsApp Business Platform, con template e finestre di conversazione conformi.
- **Facebook/Instagram:** solo API Meta disponibili per il caso d'uso e nel rispetto delle relative finestre e autorizzazioni.
- **LinkedIn:** nessun bot o automazione non autorizzata; mantenere assistenza alla preparazione e invio manuale finché non esiste un accesso API ufficiale approvato per il caso d'uso.
- **SMS:** solo provider autorizzato e con verifica preventiva di consenso e regole applicabili.

## Criteri per abilitare invii reali in futuro

Nessun invio sarà abilitato finché non saranno soddisfatti tutti i punti:
- provider e canale scelti e autorizzati;
- credenziali gestite fuori dal repository;
- policy legale e prova di autorizzazione validate;
- lista di soppressione persistente e testata;
- idempotenza e protezione dai duplicati verificate;
- webhook firmati e retry sicuri;
- limiti di frequenza e interruttore globale di emergenza;
- test su provider sandbox o ambiente isolato;
- autorizzazione esplicita dell'utente per il rilascio operativo.

## Vincoli di questa implementazione

- Nessuna migrazione o scrittura Supabase.
- Nessuna Edge Function modificata o distribuita.
- Nessuna chiamata OpenAI, Tavily o provider di messaggistica.
- Nessun token, credito, servizio a pagamento o nuovo segreto.
- Nessun messaggio reale, email, WhatsApp, SMS o DM inviato.
- Nessun deploy e nessun merge automatico.
