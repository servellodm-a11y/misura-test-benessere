# NEXTWAY — collegamento Meta in sola lettura

## Scopo

Questa tranche aggiunge il collegamento OAuth ufficiale a Meta per rilevare:
- Pagine Facebook che l'utente gestisce e per cui Meta restituisce un Page access token;
- account Instagram professionali (Business o Creator) collegati a una di quelle Pagine.

Il flusso non abilita pubblicazione, modifica dei post, lettura dei messaggi o automazioni.

## Canali e limiti

| Canale | Stato |
|---|---|
| Facebook · profilo personale | Gestione manuale; non viene collegato tramite questa API |
| Facebook · Pagina gestita | Collegamento Meta in sola lettura |
| Instagram · account professionale Business/Creator collegato a una Pagina | Collegamento Meta in sola lettura |
| Instagram · account consumer personale | Non supportato dall'API usata |

Meta documenta che la pubblicazione su una Pagina richiede un Page access token e permessi come `pages_manage_posts`; Instagram Content Publishing richiede un account professionale e il permesso `instagram_content_publish`. Questi permessi non vengono richiesti in questa fase. La lettura di contenuti pubblici di Pagine non gestite richiede un'approvazione separata (Page Public Content Access); questo connettore non abilita la raccolta generalizzata di contenuti di prospect.

Fonti ufficiali:
- https://developers.facebook.com/docs/graph-api/reference/page/feed/
- https://developers.facebook.com/docs/graph-api/reference/page/
- https://www.postman.com/meta/instagram/documentation/6yqw8pt/instagram-api

## Permessi minimi richiesti

Il flusso chiede:
- `pages_show_list`
- `pages_read_engagement`
- `instagram_basic`

Non richiede:
- `pages_manage_posts`
- `instagram_content_publish`
- `pages_read_user_content`
- permessi Messenger o messaggistica.

L'accesso effettivo dipende dai permessi concessi, dai ruoli dell'utente sulla Pagina e dall'approvazione/Access Level dell'app Meta. Prima di un uso fuori dai ruoli di sviluppo dell'app, Meta può richiedere Advanced Access e App Review.

## Configurazione server richiesta

Da impostare esclusivamente nell'ambiente Supabase TEST, dopo autorizzazione:
- `NEXTWAY_META_APP_ID`
- `NEXTWAY_META_APP_SECRET`
- `NEXTWAY_META_REDIRECT_URI` — deve coincidere esattamente con il callback registrato nell'app Meta: `https://<project-ref>.supabase.co/functions/v1/nextway-meta-oauth-callback`
- `NEXTWAY_META_RETURN_URL` — pagina NEXTWAY HTTPS che riceve il parametro `meta_oauth`
- `NEXTWAY_META_TOKEN_ENCRYPTION_KEY` — Base64 di esattamente 32 byte casuali, distinta dalle chiavi LinkedIn
- `NEXTWAY_META_API_VERSION` — default `v27.0`
- normali credenziali Supabase server-side già usate dalle Edge Functions.

Nessun segreto va inserito nel repository o nel browser.

## Sicurezza e dati

- Start OAuth richiede sessione NEXTWAY valida e profilo attivo.
- Lo state OAuth è casuale, hashato, monouso e scade dopo 10 minuti.
- Il callback consuma lo state prima di scambiare il codice.
- I token Meta e Page sono cifrati AES-GCM e restano accessibili solo alle Edge Functions tramite service role.
- Lo status restituisce soltanto nome account, permessi, tipo asset e attività Page; non restituisce token o ciphertext.
- Gli asset sono limitati alle Pagine restituite da `/me/accounts` e agli account Instagram professionali collegati.
- Nessuna chiamata viene fatta dal browser direttamente a Graph API.
- Nessun Lead o workspace commerciale viene letto o modificato.
- Nessuna pubblicazione è implementata o attivata.

## Stato del rilascio

Il codice e la migration sono in una PR separata. La migration non è applicata a Supabase TEST o PRODUZIONE e le Edge Functions non sono distribuite. Prima del test OAuth reale servirà configurare l'app Meta e i redirect server-side in TEST, senza condividere segreti in chat.


## Consultazione dei contenuti gestiti

La tranche successiva aggiunge una funzione autenticata di anteprima, attivata soltanto quando l'utente seleziona **Mostra ultimi contenuti** su una Pagina Facebook o su un account Instagram professionale già collegato.

- Facebook Page: legge il feed tramite l'endpoint Graph `/{page-id}/posts`.
- Instagram professionale: legge i media tramite `/{ig-user-id}/media`.
- Limite: massimo 25 elementi per richiesta; nessuna paginazione automatica.
- La funzione verifica sessione e profilo attivo e cerca l'asset usando sia il suo ID sia l'ID del proprietario NEXTWAY autenticato.
- I token vengono decifrati soltanto lato server e non vengono mai restituiti al browser.
- La chiamata Graph usa endpoint fissi, `appsecret_proof`, timeout e redirect disabilitati.
- L'anteprima mostra testo, data, tipo media e link originale verificato. Non scarica media e non segue link di paginazione.
- I contenuti sono restituiti al browser per la sola visualizzazione: `stored: false`. Non vengono scritti nel database, nell'archivio evidenze o nel CRM.
- Non sono richiesti permessi di pubblicazione, messaggistica o gestione dei post.
- La lettura effettiva dipende da accesso, ruolo, permessi concessi e livello dell'app Meta. Gli errori di autorizzazione vengono mostrati senza esporre token o dettagli sensibili.

La funzione e l'interfaccia sono codice in PR; non sono distribuite e non possono funzionare finché la migration e le funzioni OAuth precedenti non saranno autorizzate e configurate in TEST.


## Quadro operativo unificato dei canali

La scheda Personal Branding mostra ora lo stato dei cinque canali in modo esplicito:
- Facebook personale: gestione manuale.
- Facebook Page gestita: collegata in sola lettura solo se l'asset è restituito da Meta; altrimenti gestione manuale.
- LinkedIn personale: gestione manuale.
- Instagram professionale: collegato in sola lettura solo se l'asset Business/Creator è restituito da Meta; altrimenti gestione manuale.
- Instagram consumer personale: gestione manuale e non supportato dal flusso OAuth Meta.

Per ogni canale è disponibile un collegamento alla piattaforma. La pubblicazione resta manuale su tutti i canali: il collegamento Meta non abilita la pubblicazione e non invia contenuti. Se lo stato Meta non è verificabile, l'interfaccia lo dichiara senza presentarlo come scollegato.
