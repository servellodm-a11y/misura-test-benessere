# NEXTWAY — Bozze di proposta commerciale locali

## Scopo

Preparare un primo messaggio professionale, modificabile e contestualizzato per un prospect verificato, senza generazione AI e senza invio automatico. Il modulo è un supporto alla preparazione del contatto: non sostituisce la valutazione commerciale dell'operatore.

## Condizioni di accesso

Il pulsante compare disabilitato finché non risultano soddisfatte tutte le condizioni:
- identità confermata;
- data di verifica valida (`YYYY-MM-DD`);
- categoria confermata manualmente;
- record diverso da `research_result`;
- record non tecnico, non archiviato e non escluso;
- stato diverso da `Non interessato`.

Il percorso commerciale viene scelto esplicitamente dall'operatore; non viene dedotto dal profilo o dalla professione.

## Percorsi disponibili

1. **Cliente** — messaggio informativo su prodotti, funzionamento, costi e condizioni, senza promesse di risultato.
2. **Professionista wellness** — proposta di confronto professionale, con rispetto delle competenze e senza sovrapposizione a valutazioni o indicazioni sanitarie.
3. **Partner** — presentazione di un'attività indipendente nel settore wellness, con riferimento a formazione, affiancamento e strumenti operativi. Il testo esclude promesse di guadagno garantito.

## Canali

- WhatsApp
- LinkedIn
- Email, con oggetto separato

La bozza è generata localmente da template deterministici usando solo nome e professione già presenti nel record. L'operatore può modificarla integralmente e copiarla.

## Limiti di sicurezza

- Nessuna chiamata OpenAI o altra AI.
- Nessuna chiamata di rete per generare il testo.
- Nessuna modifica al Lead o all'archivio.
- Nessuna registrazione automatica di attività o follow-up.
- Nessun invio di email, WhatsApp o messaggi LinkedIn.
- Nessuna promessa di guadagno o risultato sanitario.
- L'operatore deve verificare appropriatezza, canale e liceità del contatto prima di utilizzare il testo.

## Verifiche

Il test statico dedicato controlla i gate di identità/categoria/data, i tre percorsi, i canali, i limiti delle bozze e l'assenza di chiamate di rete o scritture CRM. La verifica CI e la prova browser sulla Preview devono essere completate prima di considerare la funzione pronta.
