# NEXTWAY — architettura integrazione Gmail con approvazione umana

**Stato:** specifica tecnica progettuale; invio reale NON implementato e NON abilitato.  
**Ambito:** un account Gmail autorizzato dall'operatore, invio di un singolo messaggio email a un Lead per volta.  
**Vincoli:** nessun token OAuth richiesto o acquisito in questa fase; nessun invio, nessuna modifica al database di produzione.

## 1. Decisione OAuth

- Richiedere esclusivamente `https://www.googleapis.com/auth/gmail.send` per l'invio.
- Non aggiungere `gmail.readonly`, `gmail.modify`, `mail.google.com` o altri scope non indispensabili.
- Il collegamento dell'account deve essere avviato dall'operatore e accompagnato da consenso esplicito.
- Prima del rilascio verificare in Google Cloud Console la classificazione effettiva dello scope, lo stato di verifica OAuth dell'app, il dominio verificato, le schermate di consenso, l'informativa privacy e gli eventuali requisiti Google applicabili.
- Il refresh token, se rilasciato, non deve mai essere restituito al browser, scritto nei log o salvato in chiaro in una tabella accessibile al client.
- Conservare credenziali e refresh token in un sistema di secret storage con cifratura e accesso server-only. La scelta concreta (Vault/secret manager) è un prerequisito da verificare sul progetto prima di implementare OAuth.

## 2. Componenti previsti

1. **UI NEXTWAY:** mostra account collegato, stato, messaggio e destinatario; richiede una nuova approvazione quando cambia anche un solo elemento del contenuto.
2. **OAuth start/callback server-side:** genera e verifica state monouso, associa la sessione OAuth all'utente autenticato e valida il callback. Nessun client secret nel browser.
3. **Endpoint di invio server-side:** accetta solo un identificativo di approvazione persistita; non accetta un payload libero di destinatario/corpo da inviare direttamente.
4. **Registro invii persistente:** conserva stato, idempotency key, hash del contenuto approvato, account mittente, riferimenti Lead/workspace, timestamp e risposta provider essenziale.
5. **Gmail API:** invoca `users.messages.send` soltanto dopo tutti i controlli server-side.

## 3. Gate obbligatori prima dell'invio

L'endpoint deve rivalidare, senza fidarsi dei soli controlli UI:

- sessione autenticata e ruolo autorizzato nel workspace;
- account Gmail collegato allo stesso operatore che approva;
- Lead esistente nel workspace, identità confermata e revisione umana registrata;
- recapito email verificato e coincidente esattamente con il destinatario approvato;
- autorizzazione al contatto valida, non revocata/scaduta, con finalità e canale email;
- base giuridica ed evidenza documentate, senza trattare la presenza dei campi come prova automatica di liceità;
- approvazione umana esplicita, recente, non riutilizzata e associata all'hash del messaggio completo;
- contenuto e intestazioni validi, senza header injection;
- nessun opt-out, risposta, soppressione o blocco intervenuto dopo l'approvazione;
- idempotency key unica e stato invio compatibile con una singola esecuzione.

L'approvazione deve essere vincolata almeno a: workspace, Lead, account mittente, destinatario, oggetto, corpo, canale e hash del MIME finale. Qualsiasi modifica invalida l'approvazione precedente.

## 4. Idempotenza e gestione degli esiti

La registrazione dell'intenzione di invio deve avvenire in transazione prima della chiamata a Gmail, con vincolo univoco sull'idempotency key nel relativo ambito.

Stati minimi:
- `approved`: contenuto approvato, non ancora preso in carico;
- `dispatching`: richiesta acquisita da un solo worker;
- `sent`: Gmail ha restituito un esito positivo e un message id;
- `failed`: errore certo che dimostra che il provider non ha accettato il messaggio;
- `uncertain`: timeout/interruzione dopo l'inizio della richiesta, senza prova certa dell'esito.

Regola critica: uno stato `uncertain` non deve essere reinviato automaticamente. Deve essere sottoposto a riconciliazione manuale per evitare duplicati. Non dichiarare consegna al destinatario: la risposta positiva di Gmail conferma l'accettazione dell'API, non la lettura o la consegna finale.

## 5. Sicurezza e privacy

- Tutte le chiamate Gmail avvengono esclusivamente server-side.
- Token OAuth e client secret non sono esposti a JavaScript, HTML, log, errori o risposte API.
- Verificare JWT, utente, workspace e permessi a ogni richiesta.
- RLS e funzioni SQL devono impedire accessi cross-workspace e cross-account.
- Non registrare il corpo integrale dell'email nel registro tecnico se non necessario; preferire hash e metadati minimi, con retention definita.
- Prevedere revoca del collegamento Gmail, cancellazione/revoca credenziali, audit accessi e gestione degli errori OAuth.
- Applicare GDPR/ePrivacy, informativa, opposizione/opt-out e policy Google prima di qualunque uso reale. La validazione tecnica non equivale a consulenza legale né certifica la liceità del contatto.

## 6. Piano di implementazione

**Fase A — specifica:** questa architettura e i requisiti di sicurezza.  
**Fase B — persistenza:** migration isolata per account provider, approvazioni immutabili e registro invii; test PostgreSQL CI; nessuna migration produzione.  
**Fase C — OAuth:** endpoint start/callback, secret storage, revoca e test con credenziali di test; nessun account reale collegato senza autorizzazione esplicita.  
**Fase D — invio disabilitato:** endpoint server-side che esegue tutti i gate ma usa un trasporto simulato; test di concorrenza, duplicati, revoca e timeout.  
**Fase E — attivazione controllata:** solo dopo ambiente isolato disponibile, revisione di sicurezza/privacy, verifica OAuth Google e autorizzazione esplicita dell'utente per collegare l'account e abilitare l'invio. Primo invio esclusivamente a un indirizzo di test controllato dall'utente.

## 7. Condizioni di blocco

Non implementare né attivare dispatch reale se:
- non esiste un secret storage sicuro e verificato;
- manca un database isolato per il collaudo;
- i gate di autorizzazione/approvazione non sono verificati server-side;
- l'app OAuth non soddisfa i requisiti Google applicabili;
- l'esito di un precedente tentativo è incerto;
- l'utente non ha autorizzato esplicitamente il collegamento dell'account e l'attivazione del canale.

## 8. Stato attuale

Il modulo `nextway-messaging-gmail-send.js` prepara MIME e valida i prerequisiti lato codice, ma `dispatchEnabled` resta `false`; `sendApproved` rifiuta l'invio e non effettua chiamate di rete. La presente specifica non cambia tale comportamento.

## 9. Persistenza server-side aggiunta nella tranche successiva

La migration `20261216110000_nextway_gmail_send_persistence.sql` introduce tre tabelle nello schema non esposto `nextway_private`:

- `gmail_accounts`: identità Google, proprietario, workspace, scope minimi concessi e stato di revoca. Non contiene access token, refresh token o client secret.
- `gmail_approvals`: destinatario, oggetto, corpo, hash SHA-256 del MIME, account mittente, autorizzazione, autore e data dell'approvazione. I campi che definiscono il contenuto sono immutabili; una modifica richiede una nuova approvazione.
- `gmail_send_attempts`: un solo tentativo per approvazione e chiave idempotente. Gli stati terminali sono `sent`, `failed` e `uncertain`; non è consentito riaprire o ripetere automaticamente un tentativo incerto.

Le tabelle hanno RLS attiva e privilegi revocati ai ruoli browser `anon` e `authenticated`; l'accesso è riservato al ruolo server `service_role`. È stato aggiunto un endpoint di preflight server-side, ma non un trasporto Gmail: i test CI usano un database PostgreSQL effimero.

## 10. Preflight server-side implementato

La migration `20261216120000_nextway_gmail_send_preflight.sql` aggiunge `public.nextway_gmail_send_preflight`, una funzione `SECURITY DEFINER` con esecuzione revocata ai ruoli browser e concessa soltanto a `service_role`. L'Edge Function `nextway-gmail-send-preflight`:

1. verifica il bearer token con Supabase Auth tramite `getUser()`;
2. verifica che il profilo NEXTWAY sia attivo;
3. invoca la funzione SQL usando il ruolo server;
4. restituisce soltanto l'esito dei controlli, senza esporre il testo del messaggio al browser.

La funzione SQL rivalida workspace, account mittente, scope Gmail send, autorizzazione email attiva, Lead non archiviato con identità confermata e revisione manuale, recapito email presente nel registro manuale del Lead, assenza di opt-out e assenza di tentativi precedenti.

**Il preflight non crea un tentativo e non invia.** Il risultato include sempre `dispatch_enabled: false`. Il successivo sviluppo dovrà aggiungere un'operazione atomica di claim del tentativo e solo dopo, con ambiente isolato e autorizzazioni esplicite, il trasporto Gmail.


## 11. Claim atomico e preparazione OAuth send

La migration `20261216130000_nextway_gmail_atomic_claim_oauth.sql` aggiunge:

- `nextway_gmail_claim_send_attempt`: blocca la riga dell'approvazione con `FOR UPDATE`, ripete il preflight, registra un solo tentativo e consuma l'approvazione nella stessa transazione. La funzione è eseguibile soltanto da `service_role`.
- `nextway_private.gmail_send_oauth_states`: conserva solo l'hash SHA-256 dello state OAuth, proprietario, workspace, redirect URI consentito, scope richiesti e scadenza. Nessun authorization code o token viene scritto in questa tabella. Lo state è univoco e monouso per la futura callback.

La funzione di claim restituisce sempre `dispatch_enabled: false`. Non è collegata all'Edge Function di preflight e non esiste ancora un endpoint che la invochi. Il trasporto Gmail resta assente.

**Separazione OAuth:** gli endpoint OAuth esistenti continuano a chiedere esclusivamente `gmail.readonly`. Questa tranche non li modifica e non aggiunge `gmail.send` al consenso esistente. La futura connessione di invio dovrà usare un flusso di consenso distinto, scope minimo `gmail.send` (più eventuali scope identità strettamente necessari), state monouso, callback con redirect URI esatto e credenziali server-side. Prima di realizzarlo occorre verificare la disponibilità e la configurazione di secret storage; non sono stati richiesti né inseriti segreti.

Test aggiunti nel PostgreSQL temporaneo CI: claim riuscito una sola volta, seconda richiesta bloccata, scope OAuth eccessivi rifiutati, state hash univoco e privilegi server-only.


## 12. Flusso OAuth dedicato Gmail send implementato nel branch

Sono stati aggiunti due endpoint distinti dal flusso Gmail read-only:

- `nextway-gmail-send-oauth-start`: richiede un JWT NEXTWAY valido, accetta il workspace richiesto, genera uno state casuale di 256 bit e chiede al database di registrare soltanto l'hash. La RPC verifica che l'utente abbia ruolo `workspace_owner` o `workspace_admin`. Lo scope richiesto è esattamente `openid`, `userinfo.email` e `gmail.send`.
- `nextway-gmail-send-oauth-callback`: endpoint pubblico Google OAuth callback, con state monouso, redirect URI confrontato con quello registrato, scambio server-side del codice, verifica dell'identità Google e controllo dell'insieme esatto degli scope concessi.

La callback cifra il refresh token con AES-256-GCM usando una chiave a 256 bit letta esclusivamente da `NEXTWAY_GMAIL_TOKEN_ENCRYPTION_KEY`. In Postgres viene conservato soltanto il ciphertext e il relativo IV nella tabella privata `gmail_send_credentials`; il client secret Google e la chiave di cifratura non sono nel repository, nel browser o nel database. L'access token non viene persistito. La chiave deve essere fornita attraverso Supabase Edge Function Secrets.

Nuove variabili server richieste:
- `GOOGLE_OAUTH_CLIENT_ID`
- `GOOGLE_OAUTH_CLIENT_SECRET`
- `NEXTWAY_GMAIL_SEND_REDIRECT_URI`
- `NEXTWAY_GMAIL_SEND_RETURN_URL`
- `NEXTWAY_GMAIL_TOKEN_ENCRYPTION_KEY` (32 byte codificati Base64)
- `NEXTWAY_SERVICE_ROLE_KEY` (segreto server; mai nel client)

La funzione di avvio usa `verify_jwt = true`; la callback usa `verify_jwt = false` perché Google non invia il JWT NEXTWAY, ma verifica lo state monouso tramite RPC server-only. Il flusso non invoca Gmail API per inviare messaggi e non abilita alcun dispatch. Gli endpoint sono soltanto nel branch/PR e non sono stati distribuiti.

La migration `20261216140000_nextway_gmail_send_oauth_credentials.sql` crea la tabella credenziali cifrate e tre RPC con privilegi separati: creazione state autenticata e vincolata al workspace; consumo state riservato a `service_role`; salvataggio connessione riservato a `service_role`.

Il collaudo statico e PostgreSQL CI include i privilegi, RLS, la separazione dei segreti, l'uso del solo scope Gmail send e l'assenza di chiamate a `users.messages.send`. Rimangono prerequisiti esterni: creare/configurare il client OAuth Google, verificare il dominio e la schermata di consenso, inserire i segreti in Supabase Edge Function Secrets e collaudare con un account Google di test. Non inserire mai questi valori in Git o in chat.


### Configurazione esterna richiesta prima del collaudo OAuth

Nel progetto Supabase, sezione **Edge Functions → Secrets**, il titolare del progetto dovrà configurare:

- `GOOGLE_OAUTH_CLIENT_ID`
- `GOOGLE_OAUTH_CLIENT_SECRET`
- `NEXTWAY_GMAIL_SEND_REDIRECT_URI`
- `NEXTWAY_GMAIL_SEND_RETURN_URL`
- `NEXTWAY_GMAIL_TOKEN_ENCRYPTION_KEY`

La funzione callback utilizza la chiave server Supabase già iniettata (`SUPABASE_SECRET_KEYS` o, nei progetti legacy, `SUPABASE_SERVICE_ROLE_KEY`); è previsto anche il fallback `NEXTWAY_SERVICE_ROLE_KEY` per installazioni che lo configurano esplicitamente. Non duplicare chiavi se non necessario.

La chiave AES deve essere generata con un generatore crittograficamente sicuro, deve rappresentare esattamente 32 byte in Base64 e deve essere conservata in un password manager e in Supabase Secrets. Non deve essere condivisa in chat, inserita in Git o inviata al browser.

In Google Cloud Console il client OAuth di tipo Web deve registrare come redirect URI autorizzato l'URL pubblico della Edge Function `nextway-gmail-send-oauth-callback` sul progetto Supabase scelto. L'URL di ritorno NEXTWAY deve essere HTTPS e appartenere a un dominio controllato. L'app Google deve essere configurata per lo scope sensibile `gmail.send`, con schermata di consenso, domini e verifica secondo i requisiti Google.

Questa configurazione non è stata eseguita: richiede accesso del proprietario alla console Google e ai segreti del progetto Supabase. Non è stato effettuato alcun deploy delle funzioni e non è stata applicata alcuna migration al database remoto.


La UI del Centro comunicazioni ora mostra due operazioni chiaramente distinte:
- **Collega Gmail**: consenso già esistente in sola lettura.
- **Autorizza Gmail per invio**: nuovo consenso separato, disponibile dopo aver selezionato una conversazione e quindi il workspace corretto.

Il secondo pulsante valida l'URL restituito da Google e gli scope previsti prima di reindirizzare l'operatore. Al ritorno, NEXTWAY mostra l'esito e rimuove il parametro OAuth dall'URL. Anche in caso di autorizzazione riuscita, la UI comunica esplicitamente che l'invio resta disabilitato. Nessun endpoint di invio è collegato al pulsante.
