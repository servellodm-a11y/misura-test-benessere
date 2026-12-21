# NEXTWAY — Instagram API con Unified Login

## Perché un connettore separato

La nuova app Meta **NEXTWAY AI Social** è stata creata con il caso d'uso Instagram e richiede il flusso **Instagram API with Unified Login**. Questo flusso usa Facebook Login for Business e restituisce un Business Integration System User Access Token (SUAT/BISU), diverso dal token utente Facebook del vecchio connettore.

La documentazione ufficiale Meta descrive questa sequenza: creare una configurazione Facebook Login for Business, registrare il redirect HTTPS, usare il relativo `config_id` nel login URL, scambiare il `code` server-side e recuperare gli account condivisi tramite `/me/assigned_instagram_accounts`.

Fonti:
- https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-unified-login/
- https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-unified-login/get-started
- https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-unified-login/authentication
- https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-unified-login/permissions

## Separazione delle integrazioni

- **NEXTWAY AI (app originale):** resta destinata al collegamento Facebook Page con il precedente flusso Facebook Login.
- **NEXTWAY AI Social (nuova app):** usa Instagram API with Unified Login e collega account Instagram professionali condivisi dal portfolio.
- I due token e i due archivi server-side sono separati. Il token Unified Login non viene interpretato come token Facebook Page e non viene usato per accedere a Pagine.
- La connessione Unified Login non legge messaggi, non pubblica, non modifica o risponde ai commenti e non gestisce inserzioni.

## Permessi

La configurazione deve richiedere soltanto `instagram_basic`, necessario per leggere il profilo e i media Instagram. Non selezionare `instagram_manage_messages`, `instagram_content_publish`, `instagram_manage_comments`, `ads_read` o `ads_management` per il perimetro iniziale. La documentazione Meta indica che il default di una nuova configurazione può includere permessi ulteriori: rimuoverli prima di salvare.

## Endpoint e sicurezza

- `nextway-instagram-unified-oauth-start`: richiede JWT NEXTWAY, verifica profilo attivo, genera state casuale monouso con hash e scadenza di 10 minuti; compone il login URL con `client_id`, `config_id`, `redirect_uri`, `response_type=code` e state.
- `nextway-instagram-unified-oauth-callback`: endpoint pubblico, consuma lo state una sola volta, scambia il code server-side, legge `client_business_id` e `/me/assigned_instagram_accounts`, cifra il token AES-GCM.
- `nextway-instagram-unified-oauth-status`: richiede JWT NEXTWAY e restituisce soltanto business ID, config ID, date e account Instagram condivisi.
- Token e dati sensibili sono accessibili soltanto al service role; nessun token viene restituito al browser o scritto nei log.
- Tabelle dedicate con RLS attiva e accesso revocato a `anon` e `authenticated`.

## Segreti server richiesti in TEST

Da configurare solo dopo la revisione della configurazione Meta e l'approvazione esplicita dell'attivazione:
- `NEXTWAY_INSTAGRAM_UNIFIED_APP_ID`
- `NEXTWAY_INSTAGRAM_UNIFIED_APP_SECRET`
- `NEXTWAY_INSTAGRAM_UNIFIED_CONFIG_ID` (ID configurazione, non segreto)
- `NEXTWAY_INSTAGRAM_UNIFIED_REDIRECT_URI`
- `NEXTWAY_INSTAGRAM_UNIFIED_TOKEN_ENCRYPTION_KEY` (Base64 di 32 byte casuali)
- `NEXTWAY_INSTAGRAM_UNIFIED_RETURN_URL` (solo URL UI TEST)
- `NEXTWAY_INSTAGRAM_UNIFIED_API_VERSION` (default `v27.0`)

Redirect callback:
`https://kwpnigyjwjmiijaaatzr.supabase.co/functions/v1/nextway-instagram-unified-oauth-callback`

Nessun segreto va condiviso in chat o inserito nel repository.

## Stato

Implementazione iniziale del connettore in branch dedicato. La migration non è applicata e le Edge Functions non sono distribuite. Nessuna connessione Instagram reale, nessun accesso a Lead/CRM, nessuna pubblicazione e nessuna modifica in produzione.
