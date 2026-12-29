# NEXTWAY — Instagram API con Unified Login

## Collocazione nell'app

Il connettore è disponibile nell'area autonoma **Personal Branding**. Il modulo si monta dopo il caricamento del profilo Personal Branding e del collegamento Meta; non è collocato nell'area Gestione Lead.

Il collegamento Unified Login è separato dal precedente flusso Facebook Page:
- il collegamento Meta esistente gestisce le Pagine Facebook e gli account Instagram professionali collegati;
- Unified Login gestisce gli account Instagram professionali che il proprietario sceglie di condividere tramite la nuova configurazione Meta;
- i token e gli archivi server-side restano separati.

## Perimetro funzionale

NEXTWAY usa il connettore per:
- avviare l'autorizzazione Meta con il `config_id` previsto da Instagram API with Unified Login;
- scambiare il codice OAuth esclusivamente sul server;
- recuperare gli account Instagram professionali condivisi;
- mostrare stato e account collegati nell'area Personal Branding.

NEXTWAY non usa questo connettore per inviare o leggere messaggi, pubblicare contenuti, gestire commenti o inserzioni. La configurazione Meta può includere `instagram_manage_messages` perché richiesto dal flusso predefinito Meta: la presenza del permesso nel consenso non significa che l'applicazione chiami le API di messaggistica.

Non abilitare `instagram_content_publish`, `instagram_manage_comments`, `ads_read`, `ads_management`, `instagram_manage_insights` o `instagram_manage_events` per il perimetro iniziale.

## Sicurezza

- `nextway-instagram-unified-oauth-start`: richiede JWT NEXTWAY e profilo attivo; genera uno state casuale monouso, conservandone l'hash con scadenza.
- `nextway-instagram-unified-oauth-callback`: endpoint pubblico, valida e consuma lo state una sola volta, scambia il codice OAuth e cifra il token AES-GCM.
- `nextway-instagram-unified-oauth-status`: richiede JWT NEXTWAY e restituisce soltanto lo stato del collegamento e gli account condivisi.
- Il token cifrato resta server-side; le tabelle sono protette da RLS e non concedono accesso a `anon` o `authenticated`. Solo `service_role` può leggerle.

Configurazione locale Supabase:
- start: `verify_jwt = true`
- callback: `verify_jwt = false` (lo state monouso viene validato dalla funzione)
- status: `verify_jwt = true`

## Variabili server richieste

Da verificare/configurare nell'ambiente TEST prima di avviare un'autorizzazione reale:
- `NEXTWAY_INSTAGRAM_UNIFIED_APP_ID`
- `NEXTWAY_INSTAGRAM_UNIFIED_APP_SECRET`
- `NEXTWAY_INSTAGRAM_UNIFIED_CONFIG_ID`
- `NEXTWAY_INSTAGRAM_UNIFIED_REDIRECT_URI`
- `NEXTWAY_INSTAGRAM_UNIFIED_TOKEN_ENCRYPTION_KEY` (Base64 di 32 byte casuali)
- `NEXTWAY_INSTAGRAM_UNIFIED_RETURN_URL` (solo URL dell'interfaccia TEST)
- `NEXTWAY_INSTAGRAM_UNIFIED_API_VERSION`

Callback Supabase TEST:
`https://kwpnigyjwjmiijaaatzr.supabase.co/functions/v1/nextway-instagram-unified-oauth-callback`

Non inserire segreti nel repository o in chat.

## Stato al 27 dicembre 2026

- **Schema Supabase TEST: COMPLETATO E VERIFICATO.** La migration risulta già registrata in TEST come `20261221123354 / nextway_instagram_unified_login`. Le tre tabelle, gli indici, RLS e i privilegi server-only sono stati verificati in lettura.
- **Sorgente migration: ripristinata** con il prefisso versione già registrato nel database, così il repository conserva la definizione applicata senza creare una nuova migration.
- **Interfaccia e configurazione sorgente: in integrazione TEST** nell'area Personal Branding.
- **Edge Functions TEST: COMPLETATE E VERIFICATE.** I tre endpoint risultano già attivi su Supabase TEST; le impostazioni live `verify_jwt` sono rispettivamente true / false / true. Il contenuto delle tre funzioni attive coincide byte per byte con i file della branch di integrazione. In questo lavoro non è stato eseguito alcun nuovo deploy.
- **Autorizzazione OAuth reale: NON VERIFICATA in questa fase.** Non sono stati avviati flussi Meta, né letti o modificati i valori dei segreti server. Prima del test reale resta da verificare che le variabili richieste siano configurate correttamente nell'ambiente TEST.
