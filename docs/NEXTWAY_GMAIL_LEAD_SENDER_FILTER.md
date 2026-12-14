# NEXTWAY — Gmail OAuth in sola lettura

## Perimetro implementato

- OAuth Google con il solo scope `https://www.googleapis.com/auth/gmail.readonly`.
- Avvio OAuth autenticato con JWT Supabase e profilo NEXTWAY attivo.
- `state` casuale monouso, hash SHA-256 nel database e scadenza di 10 minuti.
- Callback Google pubblica ma protetta dallo `state` monouso e dall'associazione al profilo che ha avviato il flusso.
- Access token e refresh token cifrati con AES-256-GCM prima della persistenza.
- Tabella connessioni non accessibile a `anon` o `authenticated`; accesso solo tramite Edge Functions server-side.
- Lettura fino a 30 conversazioni per richiesta, con metadati (mittente, destinatario, oggetto, data, snippet) e nessun corpo completo.
- Rinnovo del token server-side.
- Nessun endpoint di invio, modifica o creazione bozze Gmail.
- Centro comunicazioni con pulsante esplicito «Collega Gmail» e lettura manuale su click.
- Verifica dello stato connessione senza leggere la posta all'apertura della pagina.
- Visualizzazione dei soli metadati e snippet, senza importazione CRM o associazione automatica ai Lead.
- Gestione dell'esito OAuth e rimozione del parametro di callback dall'URL visibile.

## Variabili server richieste

Configurare esclusivamente nei Supabase Edge Function Secrets del progetto production corretto:

- `GOOGLE_OAUTH_CLIENT_ID`
- `GOOGLE_OAUTH_CLIENT_SECRET`
- `NEXTWAY_GMAIL_REDIRECT_URI`
- `NEXTWAY_GMAIL_RETURN_URL`
- `NEXTWAY_GMAIL_TOKEN_ENCRYPTION_KEY` — chiave casuale da 32 byte codificata Base64.
- `NEXTWAY_SERVICE_ROLE_KEY` — chiave service role già gestita dal progetto, mai esporla al browser.
- `SUPABASE_URL` e chiave publishable/anon, già previste dalle funzioni NEXTWAY.

Redirect URI Google da registrare, quando si configura OAuth:
`https://obqwbtlltxjfeirstsya.supabase.co/functions/v1/nextway-gmail-oauth-callback`

Il valore di `NEXTWAY_GMAIL_REDIRECT_URI` deve coincidere esattamente con quello registrato nella console Google. `NEXTWAY_GMAIL_RETURN_URL` deve essere un URL HTTPS fisso del sito NEXTWAY; non è accettato un redirect dinamico fornito dal browser.

## Attivazione controllata

1. Creare/configurare il client OAuth Google di tipo Web Application.
2. Registrare il redirect URI sopra indicato.
3. Configurare i secrets server; generare la chiave AES-256-GCM fuori da questa chat e non inviarla qui.
4. Applicare la migration solo dopo revisione e autorizzazione esplicita.
5. Deployare le tre Edge Functions solo dopo autorizzazione esplicita.
6. Il pulsante «Collega Gmail» e la lettura manuale sono predisposti nel Centro comunicazioni; diventano operativi dopo migration, secrets e deploy.
7. Collaudare con un account autorizzato; mostrare i metadati per revisione manuale prima di associarli a un Lead.

## Stato e limiti

Questa PR prepara il backend, ma non attiva la connessione: senza secrets, migration e deploy le funzioni non sono operative. Non sono state eseguite operazioni su Supabase remoto, non sono stati creati OAuth client o collegati account Google. L'integrazione non legge email automaticamente e non associa conversazioni ai Lead senza successiva approvazione operativa.


## Filtro Gmail limitato ai mittenti dei Lead

La lettura Gmail è limitata lato server agli indirizzi email registrati manualmente nella rubrica di un Lead NEXTWAY.

- La rubrica usa la tabella `nextway_lead_email_contacts`, con ownership legata al profilo e al Lead.
- L'utente seleziona un Lead attivo e aggiunge/rimuove un indirizzo email dopo averlo verificato.
- L'Edge Function Gmail legge gli indirizzi del proprietario, costruisce una query Gmail `from:{...}` e verifica nuovamente il mittente dei messaggi restituiti.
- Se non sono registrati indirizzi, non viene eseguita alcuna ricerca Gmail e l'interfaccia mostra zero conversazioni.
- Newsletter, notifiche e corrispondenza da mittenti non registrati non vengono restituiti all'interfaccia.
- Gli indirizzi alternativi di un Lead possono essere aggiunti manualmente.
- Nessuna associazione automatica al CRM e nessuna importazione nello storico; la sola lettura Gmail rimane invariata.

La migration e la nuova Edge Function richiedono revisione e deployment espliciti in produzione. Nessuna migration o deploy viene eseguito dalla PR.
