# NEXTWAY — evidenze pubbliche collegate ai Lead

## Stato di questa tranche

Questa tranche introduce:
- archivio relazionale per evidenze pubbliche collegate a un Lead e a un workspace;
- inserimento manuale di post, commenti, profili e articoli pubblici;
- revisione umana esplicita: soltanto le evidenze `verified` entrano nel contesto dell'AI Setter;
- uso delle evidenze verificate nella bozza Setter, senza invio automatico;
- test statico del contratto dati e dei principali guardrail.

Non introduce ancora un crawler o un motore di ricerca automatico dei social. Non esiste un metodo universale, gratuito e autorizzato per leggere post e commenti da tutte le piattaforme: API, login, autorizzazioni, limiti anti-automazione e condizioni d'uso variano. Non si deve simulare una raccolta automatica né aggirare le protezioni.

## Verifica di fattibilità delle fonti (11 dicembre 2026)

La ricerca di fonti ufficiali ha portato a questa matrice:

| Fonte | Accesso automatico | Vincoli rilevati | Decisione NEXTWAY |
|---|---|---|---|
| LinkedIn — post dei membri | API ufficiale disponibile solo per app e membri autorizzati | Il permesso `r_member_social` è ristretto; la documentazione Microsoft indica che non accetta nuove richieste di accesso al programma Member Post Management. | Non tentare scraping o accesso non autorizzato. Conservare link/estratti pubblici inseriti manualmente. |
| LinkedIn — pagine aziendali | API ufficiale per organizzazioni | Richiede prodotto API, permessi e ruolo autorizzato sulla pagina. | Fuori dal perimetro gratuito e generalista di questa tranche. |
| Facebook — profili personali | Graph API con permessi del proprietario | La lettura dei post personali richiede il consenso/permesso del proprietario; non consente una scansione generalizzata di profili terzi. | Nessuna raccolta automatica di profili personali. |
| Facebook — Pagine pubbliche | Graph API | Può richiedere Page Public Content Access, token e autorizzazioni/ruoli specifici. | Non disponibile come ricerca aperta universale. |
| Google Custom Search JSON API | Ricerca web programmatica | Richiede API key; chiusa ai nuovi clienti; i 100 risultati giornalieri gratuiti riguardano clienti esistenti, con tariffazione oltre quota. | Non adottare. |
| Bing Search APIs | Non più disponibili | Ritirate l'11 agosto 2025. | Non adottare. |
| Feed RSS/Atom pubblici | Sì, quando il sito pubblica un feed leggibile senza login | Copertura limitata ai siti che espongono il feed; non sostituisce la ricerca nei social. Va verificata la raggiungibilità e la sicurezza dell'URL. | Unica pista automatica gratuita da valutare per una successiva tranche, fonte per fonte. |
| Siti e articoli pubblici senza feed | Dipende dal sito | Non esiste un endpoint standard; accesso, robots, condizioni d'uso, anti-bot e CORS variano. | Link e contenuti restano inseribili manualmente; niente scraping che aggira protezioni. |

Riferimenti ufficiali consultati:
- LinkedIn Posts API: https://learn.microsoft.com/en-us/linkedin/marketing/community-management/shares/posts-api
- LinkedIn Community Management FAQ: https://learn.microsoft.com/en-us/linkedin/marketing/community-management/community-management-overview
- Meta Graph API — Post: https://developers.facebook.com/docs/graph-api/reference/post/
- Meta Graph API — Get Started: https://developers.facebook.com/docs/graph-api/get-started
- Google Custom Search JSON API: https://developers.google.com/custom-search/v1/overview
- Ritiro Bing Search APIs: https://learn.microsoft.com/en-us/lifecycle/announcements/bing-search-api-retirement

## Importazione RSS/Atom pubblica — prima versione

La pagina `nextway-evidenze.html` ora consente di inserire l'URL di un feed RSS/Atom pubblico e, su richiesta esplicita dell'utente, leggerne gli ultimi elementi:
1. l'utente seleziona il Lead e inserisce l'URL del feed;
2. il browser accetta soltanto URL HTTPS senza credenziali, porte personalizzate o host locali/IP letterali; sono esclusi anche alcuni domini comunemente usati per DNS rebinding;
3. la richiesta è eseguita dal browser con CORS, senza cookie/credenziali, senza redirect e senza inviare il referrer;
4. la lettura è limitata a 9 secondi e 1 MB;
5. vengono considerati al massimo 10 elementi recenti;
6. NEXTWAY conserva titolo, data, estratto e link alla fonte;
7. gli elementi importati sono marcati `pending`, con attendibilità iniziale bassa e segnale generico `other_public_context`: il sistema non deduce automaticamente intenzioni o bisogni;
8. una deduplicazione per URL o titolo/data evita gli inserimenti ripetuti più comuni;
9. soltanto dopo la revisione umana un'evidenza può diventare disponibile al Setter;
10. l'utente può rifiutare un contenuto non pertinente: il rifiuto viene tracciato con revisore e data;
11. se cambia qualsiasi contenuto sorgente (anche di un record pending o rejected), un trigger DB lo riporta a `pending`, azzera l'eventuale attestazione e richiede una nuova revisione.

### Limiti reali

Questa è un'importazione da un feed il cui URL è già noto, non un motore che scopre automaticamente i feed o cerca in tutti i social. Funziona solo se il sito espone un RSS/Atom pubblico e consente la lettura cross-origin (CORS). Molti siti non lo consentono: in quel caso NEXTWAY mostra un errore e resta disponibile l'inserimento manuale.

La richiesta parte soltanto quando l'utente preme il pulsante. Il fetch è client-side: non è stato aggiunto un endpoint server che accetti URL arbitrari e non è stata introdotta una funzione di scraping. I controlli sull'host riducono i rischi ma non costituiscono una garanzia assoluta contro ogni forma di DNS rebinding; per questo non è previsto un fetch server-side generalizzato. Non caricare feed di cui non si conosce la provenienza.

Il motore di ricerca generale NEXTWAY attualmente usa il provider Tavily e richiede `TAVILY_API_KEY`; non viene riutilizzato perché le ricerche esterne possono consumare crediti. Non vengono aggiunti provider a pagamento, chiavi API o chiamate AI per la raccolta.

## Schema

Tabella: `public.nextway_lead_public_evidence`.

Ogni record è legato a `workspace_id` e `lead_id`; conserva tipo fonte, URL, titolo/etichetta, data pubblicazione, data acquisizione, estratto breve, tipo segnale, nota di pertinenza, attendibilità e stato revisione.

I tipi di segnale ammessi sono limitati al contesto professionale e commerciale non sensibile:
- attività professionale;
- promozione di prodotti o servizi;
- interesse per collaborazioni;
- ricerca di opportunità professionali o seconda entrata dichiarata;
- sviluppo attività / ampliamento team;
- interazione pubblica su un argomento;
- altro contesto pubblico.

Non sono previsti tipi di segnale per diagnosi, sintomi o condizioni di salute. Non archiviare informazioni sanitarie personali o altri dati sensibili. Un contenuto pubblico su un argomento di benessere non autorizza a inferire una patologia o una vulnerabilità.

## Revisione e Setter

Un record appena inserito è sempre `pending`. Un membro autorizzato del workspace deve controllare la fonte, attestare esplicitamente che l'estratto non contiene dati sanitari personali o altre informazioni sensibili e poi confermarlo. Il database rifiuta la verifica se manca questa attestazione. L'AI Setter recupera soltanto record `verified`, fino a 8 evidenze recenti, e deve:
- riferirsi solo a dettagli effettivamente documentati;
- non inferire bisogni o intenzioni da un commento su un argomento;
- non usare condizioni di salute o vulnerabilità come leva commerciale;
- non presentare prodotti come soluzione a problemi di salute;
- evitare riferimenti a contenuti vecchi o non pertinenti.

La generazione resta soggetta al budget AI già configurato. I test di questa tranche non effettuano chiamate al provider AI.

## Costi e limiti operativi

Non si introducono servizi di ricerca a pagamento, crediti Tavily, API key di ricerca o token AI per la raccolta. Un eventuale lettore RSS dovrà rispettare le quote già incluse nel progetto Supabase e i limiti dei siti sorgente; non deve attivare piani a pagamento o overage. Il piano Free Supabase pubblica quote incluse per Edge Function invocations ed egress, ma il superamento delle quote e i limiti delle fonti vanno monitorati prima di un uso operativo.

## Deploy e prerequisiti operativi

Questa PR non applica migrazioni al database, non deploya Edge Functions e non pubblica il sito.

Prima di usare la pagina:
1. applicare la migrazione in un ambiente di test;
2. verificare RLS e autorizzazioni per ruoli ammessi e non ammessi;
3. verificare l'esposizione della tabella al Supabase Data API: per i progetti soggetti alla modifica del 2026-10-30, le nuove tabelle nello schema `public` non vengono esposte automaticamente;
4. deployare la Edge Function aggiornata solo dopo i test;
5. provare inserimento, revisione e lettura con account workspace di test.

La Edge Function AI Setter usa il ruolo `service_role` in sola lettura sulla tabella evidenze; gli utenti autenticati mantengono le operazioni previste dalle policy RLS. Qualsiasi modifica ai contenuti sorgente invalida l'eventuale revisione precedente e riporta il record in `pending`.

La pagina `nextway-evidenze.html` usa la sessione Supabase già presente nel browser e non crea una nuova modalità di autenticazione.


## Integrazione con l'isolamento Preview

La configurazione di isolamento Preview della PR #100 è stata integrata in `main` prima di questa tranche. La pagina Evidenze utilizza la stessa configurazione runtime: le Preview puntano a `nextway-test`, mentre il dominio pubblico principale mantiene il progetto production. Nessun segreto service-role è esposto al browser.
