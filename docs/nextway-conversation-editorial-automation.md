# NEXTWAY AI — Conversazioni social ed Editorial Agent

Data: 28 dicembre 2026  
Ambiente di lavoro: esclusivamente Supabase TEST e branch dedicato  
Stato: specifica funzionale approvata; nessun invio o pubblicazione abilitati

## 1. Decisioni confermate dall'utente

### AI Setter
- Autonomia graduale.
- Prima fase: ogni risposta è una bozza e richiede approvazione umana.
- Invio automatico disabilitato durante sviluppo e collaudo.
- Autonomia futura possibile soltanto dopo test, verifica dei permessi e autorizzazione esplicita separata.
- Obiettivo conversazionale: proporre una Zoom con Domenico quando l'interesse è sufficiente; non forzare l'appuntamento e rispettare rifiuti e opt-out.
- Calendly è recuperato dal profilo centrale; disponibilità e conferma prenotazione vanno verificate tramite integrazione o webhook affidabile.

### Editorial Agent
- Frequenza: un ciclo editoriale ogni 48 ore.
- Orario di riferimento: 12:30, fuso Europe/Rome.
- Canali selezionati: facebook_page, linkedin_personal, linkedin_page, facebook_personal.
- Immagini: preparazione automatica.
- Budget aggiuntivo: 0 EUR.
- Pubblicazione: DISABILITATA. Nessun post deve essere inviato durante sviluppo, test o preview.
- Ogni canale riceve una caption adattata; non sono ammessi copia-incolla identici.
- La configurazione non include Instagram in questa prima tranche editoriale.

## 2. Componenti esistenti da riutilizzare

- `nextway-ai-setter`: genera bozze con obiettivi first_contact, follow_up, reply, presentation e appointment; usa budget guard e modello configurato.
- `nextway_setter_conversations` e `nextway_setter_messages`: archivio conversazioni e messaggi collegati a Lead e proprietario.
- `nextway-messaging.js`: motore di pianificazione multicanale; il dispatch provider è disabilitato.
- Calendly URL recuperabile dal profilo centrale.
- Personal Branding: `nextway_personal_branding_settings`, `nextway_personal_branding_campaigns`, `nextway_personal_branding_posts`.
- Calendario editoriale esistente basato su `scheduled_at`.
- LinkedIn: OAuth personale, funzione di pubblicazione, tabella `nextway_linkedin_scheduled_posts` e worker schedulato.
- Meta: OAuth, asset Facebook Page/Instagram professionale e anteprima contenuti in sola lettura.
- Notifiche operative e attività Lead già disponibili.

## 3. AI Setter — flusso target

1. **Acquisizione inbound**: ricevere eventi webhook ufficiali o sincronizzazione autorizzata; verificare firma, timestamp, replay e proprietà dell'asset.
2. **Deduplicazione**: usare provider_message_id e chiave idempotente; un evento duplicato non crea un secondo messaggio o una seconda attività.
3. **Associazione CRM**: collegare il messaggio al canale, asset, conversazione e Lead verificato. Se il match è incerto, mettere in revisione manuale senza creare un nuovo Lead.
4. **Persistenza**: registrare direzione inbound, provider, ID esterno, timestamp, tipo contenuto, stato di consenso/opt-out e riferimento al webhook; non conservare payload superflui.
5. **Classificazione**: interesse, domanda tecnica, obiezione, dubbio, richiesta informazioni/listino, non interessato, opt-out, ghosting, prenotazione.
6. **Strategia**: definire obiettivo del singolo scambio, livello di interesse, rischio e prossima azione.
7. **Bozza**: generare una risposta breve, personalizzata e adeguata al canale, usando solo informazioni approvate dalla Knowledge Base e dal profilo.
8. **Revisione umana**: mostrare messaggio ricevuto, classificazione, motivazione, azione consigliata, bozza e fonti; approvazione esplicita prima di ogni invio.
9. **Calendly**: proporre il link solo quando pertinente; non inventare disponibilità o slot. Registrare prenotazione soltanto da conferma verificata.
10. **Post-appuntamento**: promemoria, riprogrammazione e no-show solo con evento/consenso verificato.

### Regole di conversazione
- Nessuna risposta deve inventare prezzi, caratteristiche, risultati, tempistiche o promesse.
- Non usare risposte deliberatamente evasive: rispondere in modo breve e corretto; proporre la call quando un approfondimento è utile.
- Non inviare documenti/listini automaticamente; l'operatore può allegarli manualmente dopo verifica.
- Opt-out, rifiuto, reclamo o richiesta di non essere ricontattato bloccano ogni sequenza futura.
- Sequenza iniziale per mancata risposta: giorno 0 primo contatto, giorno 3 richiamo, giorno 7 nuovo spunto, giorno 14 chiusura elegante; poi stop. Attivabile soltanto con base giuridica, canale e policy validi.
- Non inviare follow-up a chi ha risposto: l'evento inbound sospende la sequenza e passa la conversazione all'AI Setter.

## 4. Fattibilità e limiti dei canali inbound

### Meta — Facebook Page
La lettura delle conversazioni Page richiede Page access token, task MESSAGING e permessi Meta quali `pages_messaging`, `pages_manage_metadata` e `pages_read_engagement`; può essere necessaria App Review.
Stato TEST osservato: asset Page con task MESSAGING, ma i permessi concessi non includono `pages_messaging` e `pages_manage_metadata`. Quindi la lettura inbox non è ancora abilitata.

### Meta — Instagram professionale
Richiede account professionale collegato a una Pagina, Page token, task MESSAGING e permessi `instagram_basic`, `instagram_manage_messages`, `pages_manage_metadata`; l'app deve soddisfare i requisiti Meta di verifica e review.
Stato TEST osservato: `instagram_manage_messages` presente, ma `pages_manage_metadata` non risulta tra gli scope concessi. Il codice attuale non implementa ancora il webhook/inbox.

### Facebook personale
Non trattare i messaggi del profilo personale come inbox Page. La connessione Page non autorizza la lettura dei DM del profilo personale. Mantenere gestione manuale salvo disponibilità di una API ufficiale espressamente autorizzata.

### LinkedIn personale
L'attuale connessione ha `w_member_social`, che riguarda la pubblicazione, non l'accesso alla inbox dei messaggi. Non presumere accesso ai DM personali. L'accesso a API LinkedIn richiede prodotti/permessi e approvazioni specifiche.

### LinkedIn Page
LinkedIn Pages Messaging API è disponibile attraverso partner approvati e non va considerata automaticamente accessibile dall'app NEXTWAY. Verificare un percorso ufficiale/partner prima di pianificare sviluppo.

### WhatsApp
Nessun connettore WhatsApp Business è stato verificato nel progetto TEST. L'integrazione richiede WhatsApp Business Platform/Cloud API, account WABA, numero business, token, webhook e policy/template applicabili. Non collegare un numero personale per supposizione.

## 5. Editorial Agent — flusso target

1. Scheduler crea un ciclo ogni 48 ore alle 12:30 Europe/Rome.
2. Seleziona un pilastro ammesso rispettando lo storico: nessun pilastro oltre due pubblicazioni consecutive.
3. Crea un contenuto master e quattro adattamenti indipendenti per i canali selezionati.
4. Crea una risorsa visuale originale per il ciclo e verifica testo/immagine.
5. Registra ogni variante, canale, immagine, hash contenuto, data pianificata e stato.
6. Esegue controlli di qualità e duplicati sugli ultimi 30 giorni.
7. In caso di errore, mette in stato blocked/needs_revision e genera una notifica; non pubblica.
8. Mantiene pubblicazione disabilitata. La futura attivazione richiederà approvazione esplicita e gate per ciascun canale.
9. Dopo un'eventuale pubblicazione autorizzata, registra ID e URL del post e acquisisce analytics soltanto con scope disponibili.

### Canali editoriali e prerequisiti

- **Facebook Page**: pubblicazione possibile tramite Pages API con Page token, task CREATE_CONTENT e permessi `pages_manage_posts`, `pages_read_engagement`, `pages_show_list`. Stato attuale: task CREATE_CONTENT presente, ma scope di pubblicazione non verificati.
- **Facebook personale**: il flusso di pubblicazione automatica non è coperto dall'integrazione Page; mantenere bozza/copia manuale, senza browser automation o API non autorizzate.
- **LinkedIn personale**: scope `w_member_social` presente e scheduler esistente; verificare supporto media e mantenere il gate globale disabilitato.
- **LinkedIn Page**: richiede `w_organization_social` e ruolo adeguato sulla Pagina; scope non presente nello stato TEST osservato.
- **Immagini**: il modello dati corrente dei post Personal Branding non contiene un campo immagine. Occorre aggiungere metadati asset e storage protetto, con hash e associazione alle varianti.

### Budget zero e immagini
Nessun servizio AI a pagamento, credito OpenAI, API immagini a pagamento, ricerca a pagamento o servizio esterno a consumo può essere usato.
La prima implementazione deve usare un generatore deterministico di grafiche originali basato su template SVG/CSS e dati del post, senza costi API. Non promettere fotografie realistiche generate da AI a costo zero. Se in futuro si desiderano immagini fotorealistiche generative, servirà una decisione separata sul budget o un servizio già incluso e verificato come gratuito.

## 6. Architettura dati da progettare

### Conversazioni
Estendere il modello messaggi con campi minimi:
- provider e provider_message_id;
- provider_conversation_id;
- direction e occurred_at;
- asset/account destinatario;
- payload_type e attachment metadata minimizzati;
- webhook_event_id/idempotency_key;
- consent/legal_basis reference, opt_out_at;
- ingestion_status e review_status.

Indici univoci per provider + account + provider_message_id. RLS per proprietario e workspace; token e segreti esclusivamente server-side. Nessun messaggio grezzo o token nei log.

### Editoriale
Introdurre un'entità di ciclo editoriale e varianti per canale:
- cycle_id, pillar, master_topic, created_at;
- destination e destination_account_id;
- caption, CTA, hashtag, content_hash;
- asset_storage_path, mime_type, dimensions, image_hash;
- scheduled_at, timezone, status;
- quality_checks, duplicate_check_window;
- publish_authorized_by/at e published_external_id/url;
- analytics snapshot e timestamp di acquisizione.

Stati consigliati: draft, generated, quality_review, ready_for_human_approval, scheduled, blocked, published, failed, archived. In questa fase nessuna transizione verso published deve essere eseguibile.

## 7. Sicurezza e privacy
- Webhook con verifica firma e protezione replay.
- Token cifrati lato server; mai nel browser, nei log o nei commit.
- RLS e controllo proprietario/workspace su tutte le nuove tabelle.
- Minimizzazione dei dati e retention configurabile.
- Registro di consenso/base giuridica e prova del diritto di contatto; riscontro immediato di opt-out.
- Nessun messaggio automatico prima dell'approvazione umana.
- Nessuna automazione di login/browser per aggirare limiti API.
- Nessun accesso a inbox o pubblicazione senza permesso esplicito della piattaforma e dell'utente.

## 8. Gate di sviluppo e collaudo

### Fase A — fondazioni senza costi
- UI impostazioni Editorial Agent e calendario a 48 ore/12:30 Europe/Rome.
- Pipeline contenuti e varianti canale.
- Generatore SVG deterministico senza chiamate AI.
- Quality gate, deduplica e registro.
- Bozze AI Setter da messaggi inbound di test simulati, senza chiamate a modelli e senza invio.
- Test di contratto, RLS, idempotenza, opt-out e audit.


### Promemoria automatico di revisione editoriale — predisposto in TEST

La migration `20261229110000_nextway_editorial_cycle_review_notifications.sql` aggiunge un promemoria interno un'ora prima dell'orario pianificato del ciclo. Il job Cron controlla le scadenze ogni minuto, ma crea una notifica soltanto quando il ciclo:
- è in stato `ready_for_human_approval`;
- contiene tutte e quattro le varianti nello stesso stato;
- ha una configurazione proprietario attiva a 48 ore / Europe/Rome;
- mantiene `publishing_enabled=false` e `human_approval_required=true`.

La notifica apre l'area Editorial Agent. Un campo `review_notified_at`, il blocco `FOR UPDATE SKIP LOCKED` e la chiave evento univoca evitano duplicati. La funzione è eseguibile soltanto dal job database, non dai ruoli anonimi o autenticati.

Questo scheduler **non scrive contenuti, non genera immagini, non invia messaggi e non pubblica post**. La generazione dei cicli è gestita dal browser NEXTWAY, non dal job Cron.

### Preparazione automatica alla prima apertura utile

Quando la configurazione approvata è presente in TEST, il browser avvia il primo ciclo se l'archivio è vuoto e controlla le scadenze successive a ogni apertura di NEXTWAY:
- se l'ultimo ciclo è arrivato alla data pianificata e le impostazioni sono esattamente 48 ore / 12:30 / Europe/Rome, budget 0, pubblicazione disabilitata e approvazione umana obbligatoria, prepara il ciclo successivo;
- seleziona un template locale non usato nei quattro temi recenti;
- genera le quattro varianti e le quattro immagini PNG localmente, senza servizi AI o chiamate esterne;
- archivia il ciclo con stato `ready_for_human_approval`;
- usa un ID deterministico per proprietario e scadenza, così aperture ripetute non creano due cicli per lo stesso slot;
- non approva, non invia e non pubblica nulla.

**Limite operativo:** non è un processo background sempre attivo. Se NEXTWAY resta chiusa all'orario previsto, il ciclo viene preparato alla prima apertura successiva. Il promemoria Cron resta separato e segnala soltanto i cicli già presenti in revisione.

### Fase B — connettori ufficiali, solo dopo autorizzazioni
- Meta Page/Instagram webhook e inbox con scope approvati.
- LinkedIn publishing Page solo dopo scope e ruolo.
- WhatsApp solo dopo setup WABA e webhook.
- LinkedIn messaging solo se accesso ufficiale approvato/partner disponibile.
- Facebook personale resta manuale se non esiste un endpoint ufficiale supportato.

### Fase C — collaudo controllato
- Simulazioni con fixture sintetiche.
- Test end-to-end autenticati in TEST, senza contattare persone reali.
- Test pubblicazione in modalità dry-run.
- Nessuna pubblicazione reale e nessun deploy ufficiale.

## 9. Criteri di accettazione

- Nessun invio outbound possibile senza approvazione esplicita.
- Nessuna pubblicazione possibile finché il dispatch globale e i gate per canale restano disabilitati.
- Ogni risposta inbound si associa al Lead corretto o viene messa in revisione.
- Eventi duplicati non producono duplicati.
- Opt-out interrompe tutte le sequenze.
- Le bozze indicano motivazione, intento, azione e fonti.
- Il link Calendly compare soltanto quando pertinente e non inventa slot.
- Ogni ciclo editoriale produce quattro versioni distinte e un asset originale senza API a pagamento.
- Il calendario usa Europe/Rome, intervallo di 48 ore e orario 12:30.
- I controlli qualità bloccano i contenuti non conformi.
- Registro, calendario e stato di ogni variante sono consultabili.
- Tutti i test usano dati sintetici e non inviano messaggi/post reali.

## 10. Riferimenti ufficiali piattaforme

- Meta Page Conversations: https://developers.facebook.com/docs/graph-api/reference/page/conversations/
- Meta Message permissions: https://developers.facebook.com/docs/graph-api/reference/message/
- Meta Messenger Send API e finestra standard: https://developers.facebook.com/docs/messenger-platform/send-messages/
- Meta Page Feed publishing: https://developers.facebook.com/docs/graph-api/reference/page/feed/
- WhatsApp Business Platform: https://developers.facebook.com/documentation/business-messaging/whatsapp/overview/
- LinkedIn API access and partner programs: https://learn.microsoft.com/en-us/linkedin/shared/authentication/getting-access
- LinkedIn Posts API permissions and media: https://learn.microsoft.com/en-us/linkedin/marketing/community-management/shares/posts-api

## 11. Perimetro escluso

- Nessun merge in main.
- Nessun deploy frontend/Cloudflare/Netlify.
- Nessuna migration applicata o Edge Function distribuita in questa fase di specifica.
- Nessuna modifica al progetto Supabase ufficiale `obqwbtlltxjfeirstsya`.
- Nessun invio, nessuna pubblicazione e nessuna interazione con Lead reali.
- Nessun credito AI o servizio a pagamento.


### Proposte editoriali locali
L'Editorial Agent include un catalogo di 10 proposte originali e deterministiche. Quando le impostazioni TEST approvate sono già salvate, il primo ciclo viene creato alla prima apertura utile; i cicli successivi vengono preparati automaticamente dopo ogni scadenza. Tutti restano in attesa di approvazione umana. Non esiste pubblicazione autonoma.
