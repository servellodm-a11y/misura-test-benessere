# NEXTWAY — Libreria dei materiali commerciali

## Scopo
Estendere la Knowledge Base esistente senza creare un archivio parallelo. Ogni materiale resta associato al workspace, con approvazione umana obbligatoria prima di renderlo ricercabile dall'assistente.

## Tipologie
- **Scheda prodotto**: documento ufficiale, prodotto, mercato, lingua, versione e validità.
- **Evidenza scientifica**: DOI, autori, data di pubblicazione, fonte, sintesi e ambito della prova.
- **Video**: collegamento HTTPS, titolo, argomento, durata, pubblico e stato dei diritti d'uso.
- **Documento generale**: materiale formativo, FAQ o policy già supportati.

## Metadati
Il catalogo distingue cliente, partner o entrambi; prodotto finito, ingrediente o argomento generale; lingua e mercato. La distinzione tra evidenza sul prodotto finito e studi su singoli ingredienti deve essere sempre esplicita quando pertinente.

## Regole di revisione
1. I nuovi materiali entrano in stato `pending`.
2. Nessun materiale pending viene usato dalla ricerca della Knowledge Base.
3. I video con diritti non verificati o limitati non possono essere approvati.
4. Si registrano solo URL HTTPS.
5. Le fonti devono essere ufficiali o verificabili; DOI e dati bibliografici non vanno inventati.
6. Nessun claim terapeutico o promessa di risultato viene aggiunto dal sistema.
7. L'invio a un Lead resta una proposta con anteprima e conferma umana; non è automatico.

## Implementazione
La migrazione aggiunge metadati alla tabella Knowledge Base esistente. Le funzioni di ingestione ricevono e validano i metadati; l'interfaccia amministrativa supporta upload documenti e registrazione di video esterni. Nessun account o provider viene collegato.

## Limiti della prima versione
- Nessun download o copia automatica di video da piattaforme terze.
- Nessun OCR di PDF scansionati.
- Nessuna generazione AI o classificazione automatica.
- Nessun invio automatico a clienti o partner.
- I materiali caricati richiedono approvazione amministrativa.
