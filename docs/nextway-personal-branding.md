# NEXTWAY Personal Branding — separazione funzionale

## Scopo
La funzione Personal Branding gestisce identità professionale, contenuti editoriali, bozze e destinazioni social dell'utente. È separata dal motore commerciale NEXTWAY.

## Confine con il motore commerciale
- Il motore commerciale continua a ricercare, profilare, qualificare e gestire Lead secondo il workspace aziendale attivo.
- I criteri commerciali, i target e i processi di conversione restano specifici per ciascuna azienda.
- Personal Branding non legge i Lead, non modifica i workspace e non influenza la qualificazione commerciale.

## Regole editoriali social
I contenuti pubblici dell'utente sono trasversali e orientati alla reputazione professionale:
- esperienza nel Network Marketing e imprenditorialità;
- costruzione organizzativa, leadership e lavoro di squadra;
- metodo, formazione e supporto;
- AI, agenti AI, CRM, piattaforme e innovazione tecnologica.

Esclusioni permanenti per i social:
- promozione di prodotti o aziende specifiche;
- salute, prevenzione, benessere e integratori;
- promesse di guadagno o risultati garantiti.

Queste esclusioni riguardano il Personal Branding e non alterano la ricerca commerciale per workspace, che conserva i target specifici dell'azienda selezionata.

## Destinazioni e pubblicazione
Le bozze indicano esplicitamente la destinazione (profilo Facebook personale, Pagina Facebook, LinkedIn personale, Instagram personale). Il sistema salva le bozze e consente di copiarle. Nessun contenuto viene pubblicato automaticamente da questa funzione.

La modifica effettiva del nome, della biografia, della copertina o dell'immagine di una Pagina Meta richiede un passaggio separato nell'interfaccia Meta e approvazione dell'utente. I valori proposti in NEXTWAY sono bozze e non modificano la Pagina pubblica.

## Persistenza e sicurezza
Le impostazioni e le bozze sono salvate nelle tabelle `nextway_personal_branding_settings` e `nextway_personal_branding_posts`, con RLS e accesso limitato al proprietario autenticato.
