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

Il test statico dedicato verifica i gate di identità/categoria/data, i tre percorsi, i canali, i limiti delle bozze e l'assenza di chiamate di rete o scritture CRM: **15 asserzioni superate**.

- GitHub Actions `NEXTWAY static validation`: **SUCCESS**, run [#46931529617](https://github.com/servellodm-a11y/misura-test-benessere/actions/runs/46931529617).
- Cloudflare Pages Preview: **SUCCESS**, commit `bd2a962`; preview di branch `https://feat-nextway-commercial-prop.misura-test-benessere.pages.dev/nextway-ai.html`.
- Playwright desktop e mobile: **PASS**, HTTP 200, campi login presenti/interattivi, nessun errore console/pagina o richiesta fallita; run [#46931925981](https://github.com/servellodm-a11y/misura-test-benessere/actions/runs/46931925981).
- La verifica manuale autenticata del percorso commerciale e l'eventuale uso delle bozze restano a carico dell'operatore; i test automatici non usano credenziali né inviano messaggi.
