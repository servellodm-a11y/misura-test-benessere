# NEXTWAY — Importatore ufficiale Zinzino

## Scopo
Acquisire i documenti PDF pubblicamente collegati alle pagine prodotto ufficiali Zinzino e inserirli nella Knowledge Base del workspace `zinzino-italia`.

## Flusso
1. Un amministratore seleziona il workspace Zinzino Italia e inserisce l'URL HTTPS di una pagina prodotto Zinzino, il nome del prodotto, lingua, mercato e destinatario.
2. La Edge Function verifica sessione e ruolo `platform_admin`, workspace attivo e URL della pagina sul dominio ufficiale.
3. Legge la pagina pubblica e individua link PDF con host consentiti: `zinzinowebstorage.blob.core.windows.net`, `www.zinzino.com`, `zinzino.com`.
4. Scarica al massimo 10 PDF per esecuzione (12 MB ciascuno), verifica la firma PDF ed estrae testo senza OCR.
5. Archivia il PDF nello Storage `nextway-knowledge`, invia il testo alla funzione Knowledge Ingest e collega il file al record.
6. L'ingestione deduplica per hash del contenuto. I nuovi documenti entrano sempre in stato `pending`; i duplicati non vengono ricreati.
7. L'amministratore rivede e approva i singoli materiali dalla Knowledge Base.

## Sicurezza e limiti
- Solo pagine prodotto HTTPS su `zinzino.com`; i PDF devono provenire dai domini Zinzino esplicitamente autorizzati.
- Redirect finali verificati; nessun URL arbitrario, IP privato o host esterno accettato.
- Importazione riservata a un account `platform_admin` attivo e al workspace Zinzino Italia attivo.
- Nessuna approvazione automatica, nessuna generazione AI, nessun invio a Lead.
- Solo PDF con testo estraibile; i PDF scansiti che richiedono OCR sono segnalati come errore.
- Massimo 10 PDF per esecuzione e 12 MB per file. Ripetere l'operazione non crea duplicati perché l'ingestione confronta SHA-256 del testo.
- I certificati sono classificati come documenti generali con argomento `certification`; le schede prodotto sono classificate `product_sheet`.
- Lingua, mercato, prodotto e destinatario sono forniti dall'amministratore per ogni pagina; la data/versione non viene inventata se non è leggibile in modo affidabile dal documento.
- L'importatore non esegue scansioni generiche del sito, non consulta portali partner e non accede ad aree riservate.

## Uso
Nella pagina Amministrazione, sezione 4 Knowledge Base, selezionare Zinzino Italia e inserire una pagina prodotto ufficiale. L'importazione mostra l'esito per ogni PDF trovato. Tutti i nuovi record restano pending.
