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

## Modello dati candidato (migration preparata, non applicata)

La migration candidata `20261226130000_nextway_interaction_opportunity_signals.sql` traduce il modello concettuale nei seguenti campi. Non è stata applicata a TEST né all'ambiente ufficiale.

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

## Stato

Implementazione preparatoria: migration SQL candidata non applicata; endpoint autenticato e UI manuale di inserimento/revisione presenti nella branch, non distribuiti. La ricerca community è limitata a fonti pubbliche indicizzate e consultabili; la revisione dei commenti resta assistita/manuale o tramite API ufficiali autorizzate. Nessuna modifica database, OAuth, lettura automatica di commenti, acquisizione CRM o deploy è stato eseguito. Prima dell'attivazione servono verifica CI, revisione schema/migration e autorizzazione esplicita, senza promettere copertura universale delle piattaforme.