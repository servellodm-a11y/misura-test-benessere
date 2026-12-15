# NEXTWAY — Registro unico dei recapiti

## Obiettivo

Un solo registro collega recapiti professionali, fonti pubbliche, stato di verifica, prospect in memoria centrale e Lead CRM. Non vengono creati contatti duplicati durante le rilevazioni ripetute della stessa identità.

## Modello dati

La tabella `public.nextway_contact_points` contiene:
- proprietario e workspace;
- identità prospect e/o Lead CRM collegati;
- tipo di recapito: email, telefono, WhatsApp, LinkedIn, Facebook, Instagram, sito web o altro profilo pubblico;
- valore originale e valore normalizzato per il confronto;
- provenienza: fonte pubblica oppure inserimento manuale;
- URL, titolo e snippet della fonte;
- stato: `unverified`, `verified` o `rejected`;
- date di prima e ultima rilevazione e dati della verifica.

Le email già associate manualmente ai Lead nella precedente tabella Gmail vengono copiate nel nuovo registro come recapiti verificati. La tabella precedente non viene cancellata.

## Flusso

1. Il motore di ricerca raccoglie i recapiti pubblici già rilevati e li archivia come non verificati, conservando la fonte.
2. La sincronizzazione è idempotente: una nuova rilevazione aggiorna la stessa voce, senza creare duplicati per la stessa identità.
3. Quando un prospect viene acquisito nel CRM, i recapiti vengono collegati al Lead corrispondente. Se un recapito manuale esiste già, la verifica manuale viene preservata.
4. Nel Centro comunicazioni si possono consultare, aggiungere, confermare, rifiutare o rimuovere i recapiti del Lead.
5. Gmail consulta soltanto indirizzi email con stato `verified` e collegati a un Lead. Rimane in sola lettura.

## Recupero dei recapiti già archiviati

La migrazione di recupero trasferisce nel registro unico i recapiti pubblici già presenti nella memoria centrale, mantenendoli collegati all'identità prospect e marcandoli `unverified`. Non modifica le righe CRM Lead. La migrazione è idempotente e non sovrascrive recapiti manuali o stati `verified` / `rejected` già presenti.

## Limiti e garanzie

- Un recapito rilevato da una pagina pubblica non è automaticamente considerato verificato o intestato alla persona.
- Un inserimento manuale o una conferma esplicita dell'utente marca il recapito come verificato.
- Il numero telefonico viene conservato come dato; non abilita chiamate.
- Il link WhatsApp viene conservato come canale di messaggistica; non abilita invii.
- Nessun messaggio viene inviato automaticamente.
- Non vengono introdotti provider di ricerca, scraping o servizi a pagamento.
- L'accesso è limitato al proprietario e ai permessi workspace/Lead previsti dalle policy RLS.

## Collaudo richiesto

Verificare con test automatici:
- isolamento per proprietario e workspace;
- deduplicazione per identità e recapito;
- conservazione dello stato verificato durante nuove rilevazioni;
- collegamento al Lead solo dopo acquisizione CRM;
- esclusione da Gmail di email non verificate;
- assenza di chiamate o invii automatici.
