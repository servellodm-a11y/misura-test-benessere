# NEXTWAY social inbox and editorial automation — TEST

## Stato e perimetro

Questa integrazione è preparata nel branch `feat/nextway-conversation-editorial-automation-20261228` e nel progetto Supabase TEST `kwpnigyjwjmiijaaatzr`. Il webhook Meta non è ancora distribuito né attivo. Non sono stati inviati messaggi e non sono state pubblicate pagine o contenuti.

## Meta Messenger e Instagram Direct

La connessione Meta TEST attualmente registra questi scope:
- `pages_show_list`
- `instagram_basic`
- `instagram_manage_messages`
- `pages_read_engagement`
- `public_profile`

Per leggere le conversazioni Messenger di una Pagina Meta, la documentazione richiede un Page access token con task `MESSAGING` e i permessi `pages_manage_metadata`, `pages_read_engagement`, `pages_messaging`.

Per leggere le conversazioni Instagram Direct, la documentazione richiede un Page access token associato alla Pagina collegata all'account Instagram professionale, i permessi `instagram_basic`, `instagram_manage_messages`, `pages_manage_metadata` e un'app di proprietà di un business verificato.

Scope ancora mancanti rispetto alla connessione TEST: `pages_manage_metadata` e `pages_messaging`. La loro richiesta può richiedere App Review e verifica del business. Non aggiungere scope né ri-autorizzare l'account senza un passaggio esplicito nel pannello Meta.

Documentazione:
- https://developers.facebook.com/docs/graph-api/reference/page/conversations/
- https://developers.facebook.com/docs/messenger-platform/
- https://developers.facebook.com/docs/messenger-platform/instagram/

## Webhook Meta preparato

Funzione: `supabase/functions/nextway-meta-webhook/index.ts`

Configurazione futura:
- Deploy Edge Function con JWT verification disabilitata esclusivamente per il webhook pubblico Meta.
- Verifica HMAC SHA-256 dell'header `X-Hub-Signature-256` con `META_APP_SECRET`.
- Verifica GET del challenge con `META_WEBHOOK_VERIFY_TOKEN`.
- Secret server-side richiesti: `META_APP_SECRET`, `META_WEBHOOK_VERIFY_TOKEN`, `SUPABASE_SERVICE_ROLE_KEY`. Non esporli nel browser.
- Registrare la callback URL e i campi webhook nel pannello Meta solo dopo che i permessi sono stati approvati.

Il webhook non conserva il payload grezzo. Registra testo, identificativi necessari, timestamp e soli tipi di allegato; non memorizza URL privati degli allegati o token provider.

## Collegamento umano al CRM

Gli eventi non associati sono archiviati come `unmatched`. NEXTWAY non associa un mittente a una persona basandosi soltanto su un ID esterno. L'operatore deve:
1. verificare manualmente l'identità del mittente;
2. selezionare la conversazione CRM corretta;
3. confermare la corrispondenza;
4. importare i messaggi nella conversazione.

La classificazione iniziale è deterministica e senza chiamate a modelli AI: interesse, domanda tecnica, obiezione/dubbio, prezzo, richiesta di non essere ricontattato e risposta generica. Le proposte sono bozze non inviate. Le richieste di stop chiudono la conversazione e sopprimono le bozze non inviate.

Quando una domanda di qualifica è stata effettivamente inviata e registrata come invio manuale, una successiva manifestazione di interesse può produrre una bozza con il Calendly configurato nel profilo. Una richiesta esplicita di prenotazione può ricevere direttamente la bozza con Calendly. Il link non viene proposto al primo messaggio generico e nessuna prenotazione viene creata da NEXTWAY.

Il pulsante `Conferma invio manuale` registra soltanto che l'operatore ha già inviato il testo nel social. Non effettua alcuna trasmissione.

## Follow-up interni e notifiche

Quando l'operatore conferma di aver inviato manualmente una bozza, NEXTWAY crea al massimo un follow-up pendente per la conversazione, con scadenza a 48 ore. È un'attività interna: invita a verificare se è arrivata una risposta e, in assenza di risposta, a valutare una nuova bozza personalizzata da sottoporre ad approvazione umana.

Quando arriva una nuova risposta, i follow-up pendenti della conversazione vengono annullati. La richiesta di opt-out chiude inoltre la conversazione e sopprime le bozze non inviate. La sezione AI Setter mostra i follow-up e consente all'operatore di completarli o annullarli.

Le notifiche dei messaggi in ingresso aprono direttamente la conversazione interessata tramite `setterConversationId`. Le notifiche di follow-up e appuntamento aprono la stessa conversazione.

Il task viene creato subito con scadenza a 48 ore; la notifica di scadenza viene invece emessa soltanto quando `due_at <= now()`. Il job Supabase Cron `nextway-setter-followup-due-notifications` controlla ogni minuto le attività pendenti e non ancora notificate. Il trigger di creazione/riprogrammazione non emette notifiche anticipate; le notifiche del trigger restano riservate alle transizioni a `completed` o `cancelled`. La funzione di scadenza registra `notified_at`, usa `FOR UPDATE SKIP LOCKED` e impedisce duplicati. Nessun follow-up viene inviato automaticamente.

## Notifica automatica alla scadenza del follow-up

Nel database TEST è attivo il job Supabase Cron `nextway-setter-followup-due-notifications`, con frequenza di un minuto. Il job richiama `nextway_emit_due_setter_followup_notifications()`, che seleziona le attività pendenti già scadute e non ancora notificate, crea una notifica con deep link alla conversazione e valorizza `notified_at`.

L'indice parziale limita la scansione alle attività pendenti non ancora notificate. Il blocco `FOR UPDATE SKIP LOCKED` e il campo `notified_at` impediscono che esecuzioni concorrenti notifichino due volte la stessa attività. La funzione è `SECURITY DEFINER`, usa un `search_path` fisso e non è eseguibile dai ruoli anonimi o autenticati.

Collaudo TEST: una follow-up sintetica già scaduta ha generato la notifica `setter_followup_due` con collegamento alla conversazione; il job Cron ha registrato esito `succeeded`. Il record sintetico e la relativa notifica sono stati eliminati al termine del collaudo.

## Calendly webhook predisposto

Funzione: `supabase/functions/nextway-calendly-webhook/index.ts`

Eventi previsti: `invitee.created`, `invitee.canceled`, `invitee_no_show.created`, `invitee_no_show.deleted`.

- Verifica la firma `Calendly-Webhook-Signature` con HMAC-SHA256 sul testo grezzo `<timestamp>.<raw_body>`.
- Idempotenza su coppia evento + URI della risorsa Calendly; i retry vengono accettati senza duplicare i record.
- Per le riprogrammazioni conserva `old_invitee`, `new_invitee` e `rescheduled`: la cancellazione della vecchia prenotazione e la creazione della nuova restano eventi distinti e collegabili, anche se arrivano fuori ordine.
- La tabella owner-scoped `nextway_calendly_webhook_events` conserva soltanto URI, orari, stato e metadati minimi; non conserva payload grezzo, nome o email dell'invitato.
- Gli eventi restano `unmatched`: nessuna associazione automatica al Lead o alla conversazione. L'associazione CRM richiederà verifica umana.
- Secret futuri, esclusivamente nel progetto TEST: `NEXTWAY_CALENDLY_WEBHOOK_SIGNING_KEY`, `NEXTWAY_CALENDLY_OWNER_PROFILE_ID` e le credenziali Supabase server-side già previste.
- La funzione è predisposta con JWT verification disabilitata a livello di configurazione perché Calendly autentica il webhook con la propria firma; il controllo HMAC è obbligatorio nel codice.

Il pannello `nextway-calendly-inbox.js` in `nextway-ai.html` mostra gli eventi, consente il filtro per stato, l’associazione manuale dopo conferma dell’identità, l’apertura della conversazione, la rimozione dell’associazione e l’archiviazione come ignorato. Non effettua chiamate di invio né modifica gli appuntamenti Calendly.

Non è stata creata alcuna webhook subscription, non sono stati richiesti token o scope Calendly e la funzione non è stata distribuita. Per attivare la subscription serviranno token Calendly con `webhooks:write` e `scheduled_events:read`, URI dell'utente/organizzazione, callback HTTPS definitiva e signing key conservata al momento della creazione. Le notifiche di conferma e promemoria restano gestite da Calendly; NEXTWAY registrerà gli eventi e potrà preparare attività interne, senza inviare comunicazioni automatiche.

Documentazione ufficiale:
- https://developer.calendly.com/docs/webhooks/overview
- https://developer.calendly.com/docs/webhooks/handling-reschedules
- https://developer.calendly.com/api-docs/calendly-api/webhooks/create-webhook-subscription

## Altri canali

- LinkedIn personale: la connessione TEST include `w_member_social`, utilizzabile per la pubblicazione personale, non per leggere i messaggi privati. Il supporto alle API di messaggistica dipende da accessi/partner specifici.
- LinkedIn Page: la pubblicazione organizzazione richiede `w_organization_social` e il ruolo appropriato sulla Pagina; lo scope non è presente nella connessione attuale.
- Facebook personale: non è autorizzata la lettura o pubblicazione tramite le API della Pagina; resta un flusso manuale.
- WhatsApp Business: non risulta configurata una connessione WABA verificata con numero, token Cloud API e webhook. Non trattare il collegamento del profilo WhatsApp come integrazione WhatsApp Business.

Documentazione LinkedIn:
- https://learn.microsoft.com/en-us/linkedin/shared/authentication/getting-access
- https://learn.microsoft.com/en-us/linkedin/marketing/getting-started

## Editorial Agent

La generazione delle immagini PNG avviene localmente con SVG/Canvas, senza crediti AI. Il testo multicanale è composto da modelli deterministici a partire dal contenuto principale inserito dall'operatore; non viene presentato come generazione LLM. I cicli e le varianti sono salvati in TEST e marcati `ready_for_human_approval`. La pubblicazione resta bloccata.

## Criteri prima dell'attivazione

- Ottenere e verificare i permessi Meta mancanti.
- Configurare i secret soltanto nel progetto TEST.
- Distribuire la funzione webhook solo dopo approvazione esplicita del relativo deploy TEST.
- Eseguire un evento di test firmato, verificare idempotenza e collegamento umano.
- Verificare che un opt-out sopprima ogni bozza non inviata.
- Confermare che nessun endpoint di invio o pubblicazione venga invocato.
