# NEXTWAY — architettura del Centro comunicazioni unificato

**Stato:** proposta tecnica in bozza.  
**Ambito:** preparazione dell'integrazione dei canali; nessun provider collegato e nessun invio reale.

## 1. Punto di partenza verificato nel codice

Il repository contiene già:
- motore di pianificazione `nextway-messaging.js`;
- collegamento CRM in sola lettura `nextway-messaging-crm.js`;
- persistenza di autorizzazioni, sequenze ed eventi `nextway-messaging-persistence.js`;
- interfaccia `nextway-messaging-ui.js`;
- migrazioni SQL e test di contratto dedicati.

Il motore e il livello di persistenza impongono `dispatchEnabled: false` e rifiutano il dispatch. La presenza delle migrazioni nel repository non dimostra che siano state applicate al database: questa PR non presume né modifica lo stato del database.

## 2. Obiettivo funzionale

Un unico Centro comunicazioni collegato al Lead e alla relativa conversazione, con:
- cronologia unificata degli eventi in ingresso e in uscita;
- canale, direzione, data, stato e riferimento alla fonte;
- bozze e follow-up contestualizzati alle evidenze professionali verificate;
- approvazione umana prima di ogni contatto;
- sincronizzazione CRM tracciabile;
- arresto immediato delle sequenze in caso di risposta, opt-out, esito negativo, appuntamento o sospensione.

Il Centro deve distinguere sempre tra **bozza**, **approvato**, **accodato**, **simulato**, **inviato** e **consegnato**. Non deve mai mostrare un messaggio come inviato quando è soltanto pianificato o simulato.

## 3. Contratto degli adapter

Ogni integrazione deve essere isolata dietro un adapter con un contratto uniforme. L'adapter non decide se un contatto è lecito e non può aggirare i gate del motore.

Interfaccia logica prevista:

- `capabilities()`: restituisce le funzioni realmente supportate e i limiti del canale.
- `connectivityStatus()`: restituisce solo lo stato della connessione, senza esporre segreti.
- `prepareOutbound(message)`: prepara una richiesta, senza trasmetterla.
- `sendApproved(message, authorizationContext)`: in futuro, unico punto di invio, disponibile solo quando il dispatcher globale e il provider sono esplicitamente abilitati.
- `normalizeInbound(event)`: converte eventi verificati nel formato interno comune.
- `verifyWebhook(request)`: verifica firma e provenienza per gli eventi webhook, ove il provider lo supporti.

Il dispatcher deve verificare nuovamente autorizzazione, canale autorizzato, approvazione del testo, opt-out, stato del Lead, idempotenza, limiti di frequenza e interruttore globale. In assenza di uno solo dei requisiti, il risultato è un blocco esplicito, non un tentativo di invio.

Ogni adapter deve dichiarare esplicitamente se supporta invio, lettura, webhook, allegati e messaggi template. Una capacità non dichiarata è considerata non disponibile.

## 4. Canali e modalità ammesse

| Canale | Prima modalità prevista | Vincoli e limiti |
|---|---|---|
| Gmail | Lettura autorizzata e bozze | OAuth esplicito; nessun invio nella prima fase |
| Facebook | Assistenza e API ufficiali per Pagine idonee | Permessi Meta e tipologia di account da verificare |
| Instagram | Assistenza e API ufficiali per account professionali idonei | Permessi Meta, finestre e limiti API |
| WhatsApp personale | Uso manuale assistito | Nessuna API standard per automatizzare un account personale |
| WhatsApp Business | Valutazione separata di Business Platform / Coexistence | Idoneità del numero e disponibilità da verificare; template e regole Meta |
| LinkedIn | Preparazione e registrazione manuale | Nessuna automazione di DM personali; usare solo API ufficiali con permessi effettivamente concessi |
| Telefono cellulare | Registro manuale chiamate e promemoria; click-to-call se disponibile | Nessuna lettura automatica del registro chiamate presunta; dipende da sistema operativo e permessi |
| SMS | Non attivo nella prima fase | Provider, costi, autorizzazioni e regole da approvare separatamente |

Il canale `manual` resta sempre disponibile come modalità di ripiego: NEXTWAY prepara il testo e registra l'esito che l'operatore inserisce, senza simulare una connessione al servizio esterno.

## 5. Sequenza di realizzazione

### Fase A — fondazioni senza provider
- definire il modello comune di conversazione e messaggio;
- definire il registro degli adapter e le capacità dichiarate;
- implementato `nextway-messaging-adapters.js` con registro provider e adapter manuale/mock senza chiamate di rete;
- aggiunto `scripts/test-nextway-messaging-adapters.mjs` per verificare preparazione bozze, eventi manuali non verificati e blocco dell'invio;
- mantenere il dispatcher globale disabilitato (vincolo verificato da test dedicati).

### Fase B — Gmail in sola lettura
- aggiunto `nextway-messaging-gmail-readonly.js` come contratto preparatorio, senza connessione o chiamate di rete;
- dichiarato come scope minimo previsto `gmail.readonly`; stato sempre `oauth_pending_read_only` finché l’utente non autorizza il collegamento;
- il modulo rifiuta lettura senza account autorizzato, creazione bozze e invio; non gestisce né conserva token;
- restano da realizzare OAuth esplicito e lettura effettiva, con successiva autorizzazione dell’utente.

L'attivazione OAuth richiederà una successiva autorizzazione specifica e l'intervento dell'utente sul consenso Google.

### Fase C — Meta
- verificare account, Pagine, permessi e review richiesti;
- introdurre webhook con verifica firma e deduplicazione;
- limitare il perimetro alle API ufficiali effettivamente autorizzate.

### Fase D — WhatsApp Business e LinkedIn
- valutare separatamente idoneità WhatsApp Business e Coexistence;
- mantenere WhatsApp personale e LinkedIn in modalità assistita/manuale finché non esiste un accesso ufficiale autorizzato per il caso d'uso.

### Fase E — telefono e assistente conversazionale
- registro chiamate e follow-up, senza presumere accesso al telefono;
- classificazione iniziale deterministica;
- eventuale AI soltanto con autorizzazione separata, budget esplicito e controllo umano.

## 6. Modello comune degli eventi

Ogni evento normalizzato deve conservare almeno:
- `workspace_id`, `lead_id`, `conversation_id`;
- `channel`, `direction`, `event_type`;
- `occurred_at`, `recorded_at`;
- `provider`, `provider_event_id` (quando disponibile);
- `source_reference` e stato di verifica della fonte;
- stato di consegna, se realmente attestato dal provider;
- riferimento all'approvazione e all'autorizzazione, per gli eventi in uscita.

Gli eventi non verificati o inseriti manualmente devono essere etichettati come tali. Non devono essere presentati come webhook o risposte lette automaticamente.

## 7. Sicurezza, privacy e controlli

- Isolamento rigoroso per workspace e Lead.
- Segreti solo in un futuro secret store autorizzato; mai nel repository o nel browser.
- OAuth con scope minimi, revoca e disconnessione verificabili.
- Webhook autenticati, deduplicati e protetti da replay.
- Opt-out e soppressione persistente prima di qualunque invio.
- Retention, minimizzazione e accesso ai contenuti secondo policy esplicite.
- Nessun scraping, automazione di interfacce consumer o aggiramento delle policy dei canali.
- Nessuna diagnosi o informazione sanitaria sensibile usata per personalizzare messaggi commerciali.
- Ogni passaggio automatico deve essere auditabile e interrompibile.

## 8. Criteri di accettazione della prima tranche

1. Il registro adapter espone solo capacità dichiarate.
2. L'adapter manuale/mock non effettua richieste HTTP, non usa SDK e non invia.
3. Il dispatcher resta disabilitato anche in caso di errore o configurazione incompleta.
4. Nessun messaggio è marcato come inviato o consegnato senza conferma verificata del provider.
5. Gli eventi duplicati non producono doppie conversazioni o doppie attività.
6. Risposta, opt-out, esito negativo e appuntamento fermano i follow-up pendenti.
7. I test usano esclusivamente Lead e messaggi sintetici.
8. Nessun account reale viene collegato durante i test.

## 9. Storico conversazioni per Lead — prima tranche implementata

La UI riunisce in una timeline le fonti già disponibili, senza introdurre nuove tabelle o migrazioni:
- messaggi in coda, mostrati come **programmati · non inviati**;
- eventi della tabella `nextway_messaging_events`, distinti come inserimenti manuali non verificati;
- attività CRM da `nextway_lead_activities`, incluse telefonate, messaggi, email, incontri e note;
- filtri per canale e direzione, con ordinamento cronologico decrescente;
- inserimento manuale di un'interazione o chiamata, associata al Lead selezionato e al suo proprietario CRM.

Le chiamate sono soltanto registrazioni manuali: nessun accesso al registro del telefono, nessuna registrazione audio. Le attività manuali riportano nel dettaglio il canale, la direzione e l'etichetta **non verificato**. Gli eventi inbound già presenti non vengono arricchiti con contenuti inventati. Le voci di coda non vengono mai presentate come inviate.

La lettura resta limitata ai Lead caricati dal CRM e alle policy RLS già esistenti. La registrazione manuale riusa le policy di inserimento già presenti su `nextway_lead_activities`. La migrazione inclusa in questa PR introduce una RPC dedicata allo snapshot della coda, vincolata a workspace e Lead; il codice della migrazione è sottoposto a revisione e non è stato applicato ad alcun database.

## 10. Esclusioni di questa PR

- Nessuna migrazione applicata né scrittura eseguita su Supabase. La PR contiene una migrazione SQL da revisionare per lo snapshot della coda con ambito Lead.
- Nessuna modifica o distribuzione di Edge Function.
- Nessun deploy, merge o rilascio in produzione.
- Nessun account Gmail, Meta, WhatsApp o LinkedIn collegato.
- Nessun messaggio, email, SMS o DM inviato.
- Nessun servizio a pagamento, segreto, token o credito AI.
- Nessun Lead reale usato per test.

L'attivazione di ogni provider, l'accesso a contenuti reali, le modifiche al database e l'eventuale invio richiederanno autorizzazioni separate.
