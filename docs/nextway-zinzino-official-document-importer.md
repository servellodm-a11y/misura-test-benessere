# NEXTWAY — Importatore ufficiale Zinzino

## Scopo
Acquisire i documenti PDF pubblicamente collegati alle pagine prodotto ufficiali Zinzino e inserirli nella Knowledge Base del workspace `zinzino-italia`.

## Flusso
1. Un amministratore seleziona il workspace Zinzino Italia e inserisce l'URL HTTPS di una pagina prodotto Zinzino, il nome del prodotto, lingua, mercato e destinatario.
2. La Edge Function verifica sessione e ruolo `platform_admin`, workspace attivo e URL della pagina sul dominio ufficiale.
3. Legge la pagina pubblica e individua link PDF con host consentiti: `zinzinowebstorage.blob.core.windows.net`, `www.zinzino.com`, `zinzino.com`.
4. Scarica al massimo 10 PDF per esecuzione (12 MB ciascuno) e verifica firma, redirect e dimensione.
5. Se il PDF contiene testo estraibile, archivia l'originale nello Storage `nextway-knowledge` e invia il testo alla funzione Knowledge Ingest.
6. Se il PDF è valido ma non contiene testo estraibile, archivia comunque l'originale e crea un record `pending` con `extraction_status=unavailable`, senza inventare testo e senza creare chunk. L'hash SHA-256 dei byte originali evita duplicati.
7. La revisione amministrativa mostra il collegamento al PDF originale e la nota di estrazione. I documenti senza testo restano non approvabili finché non è disponibile una versione testuale verificabile.
8. I documenti con testo estratto continuano a usare la deduplicazione per hash del contenuto; tutti i nuovi documenti restano `pending` e i duplicati non vengono ricreati.

## Sicurezza e limiti
- Solo pagine prodotto HTTPS su `zinzino.com`; i PDF devono provenire dai domini Zinzino esplicitamente autorizzati.
- Redirect finali verificati; nessun URL arbitrario, IP privato o host esterno accettato.
- Importazione riservata a un account `platform_admin` attivo e al workspace Zinzino Italia attivo.
- Nessuna approvazione automatica, nessuna generazione AI, nessun invio a Lead.
- PDF validi senza testo estraibile: l’originale viene conservato in Storage, marcato `unavailable` e lasciato `pending`; non viene eseguito OCR né creato testo sostitutivo. Questi record non partecipano alla ricerca e non possono essere approvati finché non è disponibile testo verificabile.
- Massimo 10 PDF per esecuzione e 12 MB per file. Ripetere l'operazione non crea duplicati perché l'ingestione confronta SHA-256 del testo.
- I certificati sono classificati come documenti generali con argomento `certification`; le schede prodotto sono classificate `product_sheet`.
- Lingua, mercato, prodotto e destinatario sono forniti dall'amministratore per ogni pagina; la data/versione non viene inventata se non è leggibile in modo affidabile dal documento.
- L'importatore non esegue scansioni generiche del sito, non consulta portali partner e non accede ad aree riservate.

## Uso
Nella pagina Amministrazione, sezione 4 Knowledge Base, selezionare Zinzino Italia e inserire una pagina prodotto ufficiale. L'importazione mostra l'esito per ogni PDF trovato. Tutti i nuovi record restano pending.
