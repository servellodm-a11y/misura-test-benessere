# NEXTWAY — evidenze pubbliche collegate ai Lead

## Stato di questa tranche

Questa tranche introduce:
- archivio relazionale per evidenze pubbliche collegate a un Lead e a un workspace;
- inserimento manuale di post, commenti, profili e articoli pubblici;
- revisione umana esplicita: soltanto le evidenze `verified` entrano nel contesto dell'AI Setter;
- uso delle evidenze verificate nella bozza Setter, senza invio automatico;
- test statico del contratto dati e dei principali guardrail.

Non introduce ancora un crawler o un motore di ricerca automatico dei social. Non esiste un metodo universale, gratuito e autorizzato per leggere post e commenti da tutte le piattaforme: API, login, limiti anti-automazione e condizioni d'uso variano. Non si deve simulare una raccolta automatica né aggirare le protezioni. L'acquisizione automatica va aggiunta per singole fonti solo dopo aver verificato accessibilità pubblica, permessi, costi e stabilità. Il motore di ricerca generale NEXTWAY attualmente usa il provider Tavily e richiede `TAVILY_API_KEY`; non viene riutilizzato per questa funzione perché le ricerche esterne possono consumare crediti.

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

Non sono previsti tipi di segnale per diagnosi, sintomi o condizioni di salute. Non archiviare informazioni sanitarie personali o altri dati sensibili.

## Revisione e Setter

Un record appena inserito è sempre `pending`. Un membro autorizzato del workspace deve controllare la fonte, attestare esplicitamente che l'estratto non contiene dati sanitari personali o altre informazioni sensibili e poi confermarlo. Il database rifiuta la verifica se manca questa attestazione. L'AI Setter recupera soltanto record `verified`, fino a 8 evidenze recenti, e deve:
- riferirsi solo a dettagli effettivamente documentati;
- non inferire bisogni o intenzioni da un commento su un argomento;
- non usare condizioni di salute o vulnerabilità come leva commerciale;
- non presentare prodotti come soluzione a problemi di salute;
- evitare riferimenti a contenuti vecchi o non pertinenti.

La generazione resta soggetta al budget AI già configurato. I test di questa tranche non effettuano chiamate al provider AI.

## Deploy e prerequisiti operativi

Questa PR non applica migrazioni al database, non deploya Edge Functions e non pubblica il sito.

Prima di usare la pagina:
1. applicare la migrazione in un ambiente di test;
2. verificare RLS e autorizzazioni per ruoli ammessi e non ammessi;
3. verificare l'esposizione della tabella al Supabase Data API: per i progetti soggetti alla modifica del 2026-10-30, le nuove tabelle nello schema `public` non vengono esposte automaticamente;
4. deployare la Edge Function aggiornata solo dopo i test;
5. provare inserimento, revisione e lettura con account workspace di test.

La pagina `nextway-evidenze.html` usa la sessione Supabase già presente nel browser e non crea una nuova modalità di autenticazione.
