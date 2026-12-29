# NEXTWAY — Monitoraggio interazioni e opportunità

## Obiettivo

Individuare, quando l'accesso è lecito e tecnicamente consentito, commenti pubblici che contengono una richiesta esplicita di informazioni o un interesse espresso verso una collaborazione. Il commentatore può diventare una scheda provvisoria, collegata al prospect, al post e al commento che hanno generato il segnale.

Il prospect è l'autore del contenuto; il commentatore è una possibile nuova identità. Non confondere i due soggetti e non perdere il legame di provenienza.

## Flusso funzionale

1. Selezionare un prospect già individuato e verificato, con URL del profilo pubblico.
2. Registrare uno o più post pubblici pertinenti, con URL e piattaforma.
3. Acquisire commenti solo tramite API ufficiali autorizzate per l'account/contenuto oppure tramite revisione assistita di una pagina pubblica aperta dall'operatore. Non eseguire scraping indiscriminato, aggiramento di login, rate limit o controlli di accesso.
4. Classificare i segnali espliciti: collaborazione; richiesta di informazioni su prodotto/servizio; non pertinente; incerto.
5. Creare una scheda provvisoria del commentatore solo se il contenuto è pertinente e l'identità è sufficientemente distinguibile. Se non è possibile verificare l'identità, mantenere il commento come segnale non identificato senza inventare nominativi.
6. Collegare la scheda al prospect originario, al post e al commento; conservare URL fonte, piattaforma, data osservata, data del commento quando disponibile e metodo di acquisizione.
7. Richiedere verifica umana della fonte originale, identità, contesto e pertinenza.
8. Consentire l'acquisizione nel CRM solo con azione manuale esplicita, controllo duplicati e autorizzazione workspace. Nessun contatto automatico.

## Ricerca in gruppi, community, blog e forum pubblici

La ricerca integrata deve includere anche contenuti pubblici indicizzati provenienti da:
- gruppi e community pubbliche di network marketing, vendita diretta e team building;
- community di professionisti, imprenditori e lavoro autonomo;
- gruppi, blog e forum pubblici su salute, benessere, nutrizione, fitness e stile di vita;
- discussioni pubbliche e commenti in cui una persona formula una richiesta esplicita di informazioni o collaborazione.

Le query possono usare motori di ricerca e fonti pubblicamente indicizzate (ad esempio pagine pubbliche Facebook/LinkedIn, Reddit, forum e piattaforme blog come Medium, WordPress, Blogspot e Substack, oltre a community pubbliche come Quora). L'indicizzazione non garantisce che l'intero contenuto sia consultabile: l'operatore deve aprire la fonte originale e verificare accessibilità, data, contesto e autore. La ricerca non deve tentare di entrare in gruppi chiusi, recuperare contenuti dietro login non autorizzato o estrarre in massa membri/commenti.

Per ogni risultato conservare la provenienza (piattaforma, nome gruppo/community quando visibile, URL della discussione o articolo, autore quando pubblicamente identificabile, data e breve estratto pertinente). Distinguere:
- autore di un post/articolo;
- persona che commenta o pone una domanda;
- organizzazione, pagina o amministratore del gruppo;
- semplice partecipante senza segnale pertinente.

Non considerare l'appartenenza a un gruppo come prova di interesse commerciale. Non trasformare una domanda generale o una discussione sanitaria in un profilo cliente. Sono utilizzabili soltanto richieste volontarie e pertinenti; non raccogliere diagnosi, patologie, terapie, referti, condizioni o altri dati sanitari. Per i contenuti wellness dare priorità a professionisti, collaborazioni e richieste non sensibili. Nessuna risposta, messaggio o contatto automatico.

## Modello dati implementato in TEST

La migration `20261226130000_nextway_interaction_opportunity_signals.sql` è stata applicata esclusivamente al progetto Supabase TEST `kwpnigyjwjmiijaaatzr`. Non è stata applicata all'ambiente ufficiale. La tabella e i relativi vincoli descritti sotto sono quindi presenti in TEST.

- source_prospect_identity_id: riferimento all'identità archiviata del prospect autore; `source_prospect_url` conserva l'URL canonico verificato.
- source_post_url, source_post_id e platform.
- comment_url o comment_external_id; `comment_excerpt`; commented_at; observed_at.
- commenter_display_name e commenter_profile_url, solo se resi disponibili dalla fonte autorizzata.
- signal_type: collaboration_interest, customer_information_request, not_relevant, uncertain.
- evidence_excerpt e collection_method: manual_public_review oppure official_api.
- identity_verification_status: unverified, verified, rejected, not_identifiable.
- review_status: pending, approved, rejected.
- crm_lead_id: nullo fino all'acquisizione manuale.

La tabella impone inoltre vincoli di workspace, provenienza, deduplicazione e coerenza della revisione. Il collegamento a un Lead è consentito soltanto con segnalazione approvata e identità verificata.

Non raccogliere categorie particolari di dati personali, informazioni sanitarie, opinioni sensibili, messaggi privati o dati non necessari. Limitare il testo conservato a un estratto pertinente; definire retention prima dell'attivazione.

## Limiti per piattaforma

### Facebook

Le API ufficiali consentono l'accesso ai commenti entro i permessi e gli asset per cui l'app/utente dispone di autorizzazione. L'accesso a commenti di post su profili personali o di terzi non è generalizzato. Un profilo pubblico non è automaticamente leggibile via Graph API.

### Instagram

Le API di comment management e i webhook riguardano i media dell'account professionale autorizzato e le relative autorizzazioni. Non consentono un monitoraggio indiscriminato dei commenti su account professionali di prospect terzi.

### LinkedIn

L'accesso ai commenti dipende dai permessi/prodotti approvati e dal contesto membro/organizzazione. Non progettare la funzione contando su permessi di lettura generalizzati dei commenti di membri terzi.

### Revisione pubblica assistita

Quando un'API non è disponibile, l'operatore può aprire il post pubblico e segnalare manualmente un commento. NEXTWAY può aiutare a classificare il testo inserito e creare una scheda provvisoria, senza estrarre automaticamente contenuti da pagine non autorizzate.

## Sicurezza e governance

- Nessun nuovo OAuth scope o collegamento account senza autorizzazione esplicita.
- Nessun invio, risposta, like, follow, messaggio o pubblicazione.
- Nessun accesso a contenuti privati, gruppi chiusi, inbox o dati ottenuti aggirando controlli.
- Verifica workspace e permessi prima di ogni lettura/salvataggio.
- Deduplicazione separata tra prospect autore e commentatore.
- Provenienza immutabile: prospect → post → commento → scheda provvisoria → eventuale Lead CRM.
- Log dell'operatore, della fonte e dell'esito della revisione.
- La classificazione automatica è un suggerimento, non prova di disponibilità commerciale o consenso al contatto.

## Criteri di accettazione per l'implementazione

1. Un commento con richiesta esplicita di collaborazione viene classificato come potenziale collaboratore, senza contattare il commentatore.
2. Una domanda esplicita sul prodotto/servizio presentato viene classificata come potenziale cliente, senza inferire condizioni di salute o bisogni sensibili.
3. Un commento generico, una reazione o un commento ambiguo non genera una scheda Lead.
4. Ogni scheda conserva il collegamento al prospect autore, al post e al commento.
5. L'identità non verificabile resta non identificata/non verificata.
6. La duplicazione viene controllata rispetto alla memoria centrale e al CRM prima dell'acquisizione.
7. L'acquisizione CRM richiede revisione e conferma umana esplicita.
8. I test coprono permessi insufficienti, fonte non accessibile, commento eliminato, identità ambigua, duplicato e workspace non autorizzato.

## Stato operativo

- **Migration TEST:** applicata e registrata nel progetto Supabase TEST `kwpnigyjwjmiijaaatzr`.
- **Tabella:** `public.nextway_interaction_opportunity_signals` presente in TEST, con RLS attiva, policy e trigger verificati.
- **Edge Function TEST:** `nextway-interaction-signals` distribuita e attiva (versione 2). La funzione accetta la variabile server personalizzata `NEXTWAY_SERVICE_ROLE_KEY` e, in alternativa, la variabile standard `SUPABASE_SERVICE_ROLE_KEY`; la chiave resta esclusivamente lato server.
- **Interfaccia:** endpoint autenticato e UI manuale presenti in `nextway-evidenze.html`; il pannello invoca la funzione per caricamento, registrazione, revisione e collegamento CRM. Il flusso applicativo completo non è ancora stato collaudato end-to-end.
- **Identità di prova:** presente nell'archivio il record `NEXTWAY TEST PROSPECT 20261211` (`test_only=true`), nel workspace `NEXTWAY Test Sync 11-12-2026`, stato `acquired`; può essere usato come prospect sorgente per il collaudo senza creare un nuovo prospect.
- **Lead di prova:** creato in TEST il Lead isolato `NEXTWAY TEST LEAD — PROVA COLLEGAMENTO` (ID `eed12900-a61f-43c6-b4be-1410d091a976`, `is_test=true`), collegato esclusivamente al prospect tecnico e marcato come non contattabile.
- **Test database:** eseguito un collaudo transazionale in TEST: creazione di una segnalazione sintetica, approvazione, verifica identità e collegamento al Lead tecnico; la segnalazione temporanea è stata eliminata al termine. Verificata la relazione CRM senza lasciare segnali di prova.
- **Test UI/Edge Function:** il click-through autenticato UI→Edge Function→database non è ancora stato eseguito end-to-end. Il collaudo SQL non dimostra l'esecuzione dell'handler HTTP né il funzionamento del click nell'interfaccia.
- **Test automatici:** asserzioni statiche aggiornate per riflettere il Lead tecnico esistente e il collaudo DB; l'esecuzione dello script Node resta da effettuare.
- **Dati:** nessun Lead reale è stato modificato; il solo Lead creato è quello tecnico `is_test=true`. Nessuna segnalazione fittizia è rimasta nella tabella al termine del collaudo.
- **Ambiente ufficiale:** nessuna migration, Edge Function o pubblicazione è stata eseguita.

La funzione Edge è attiva in TEST (versione 2), ma il suo handler non è stato ancora invocato direttamente in un test HTTP autenticato. La raccolta resta manuale e limitata a contenuti pubblici verificati dall'operatore, senza promettere copertura universale delle piattaforme. L'approvazione richiede la verifica dell'identità; il collegamento al CRM è un'azione separata e manuale. Nessun contatto, messaggio o pubblicazione viene avviato automaticamente.
