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


## Calendario editoriale

La sezione Personal Branding include una vista mensile dei contenuti con promemoria pianificati.

- Mostra i contenuti per giorno, ora, canale, formato e stato.
- Consente di navigare tra i mesi e selezionare un giorno per leggere gli elementi previsti.
- Legge esclusivamente le righe del proprietario autenticato e limita la query al mese visualizzato.
- Riutilizza il campo `scheduled_at` già presente nelle bozze: non richiede una nuova migration.
- La vista mostra le campagne e le bozze per data; non invia notifiche e non pubblica. Il registro delle pubblicazioni separa i contenuti confermati manualmente e mostra il canale e la data registrata (`published_at`); la registrazione è una dichiarazione dell'utente, non una verifica automatica sul social.
- Per bozze non ancora pubblicate o archiviate è possibile spostare manualmente il promemoria, con conferma esplicita e nuova data futura. L'aggiornamento è limitato al record del proprietario autenticato.
- Il salvataggio dei promemoria continua a richiedere l'azione esplicita dell'utente nella bozza.

Il calendario non è un calendario di pubblicazione automatica: gli stati e gli orari sono promemoria editoriali, mentre l'eventuale pubblicazione e la sua registrazione restano manuali.
