# NEXTWAY — riconciliazione migrazioni TEST / ufficiale

**Rilevazione:** 28 dicembre 2026  
**Branch:** `feat/nextway-integrated-client-partner-search`  
**Stato:** analisi read-only preparatoria. Nessuna migration applicata o riparata.

## Esito sintetico

**Indice riga per riga:** `docs/NEXTWAY-MIGRATION-LEDGER-MATRIX-2026-12-28.md` contiene la matrice dei 119 file del branch con le versioni ledger che hanno un nome coincidente in TEST e ufficiale. La corrispondenza è nominale, non equivale a una verifica SQL.


- Nel branch sono presenti 119 file SQL in `supabase/migrations/`.
- È stata rilevata e corretta una collisione: due file con versione `20261219120000`. La migrazione Gmail per l'idempotenza delle attività usa ora `20261219120001_nextway_gmail_activity_source_idempotency.sql`.
- I nomi/versioni registrati nei due database non corrispondono in modo uno-a-uno ai nomi dei file del branch. Il semplice `supabase db push` non deve quindi essere considerato un percorso di rilascio verificato.
- La verifica dei ledger è stata effettuata in sola lettura tramite elenco migrazioni: TEST 123 voci; ufficiale 59 voci. I conteggi descrivono i ledger al momento della rilevazione, non certificano la completezza dello schema.

## Blocco concreto notifiche AI Setter

La lettura SQL read-only dei due database ha rilevato lo stesso stato:

- I trigger `nextway_setter_appointment_notification` e `nextway_setter_followup_notification` sono presenti e abilitati sia in TEST sia nell'ambiente ufficiale.
- Il vincolo `nextway_notifications_source_table_check` in entrambi gli ambienti ammette ancora solo le sorgenti precedenti e non include `nextway_setter_appointments` né `nextway_setter_followups`.
- La migration `20261228120000_nextway_setter_notification_sources.sql` aggiorna esclusivamente l'allowlist del vincolo e il relativo commento; non crea record.
- La migration non risulta registrata nei ledger letti.

**Impatto:** quando un trigger AI Setter prova a creare una notifica con una delle due nuove sorgenti, il vincolo CHECK può rifiutare l'INSERT e far fallire l'intera transazione che ha modificato appuntamento o follow-up. Quindi il solo aggiornamento del routing UI non rende operativo il flusso.

**Collaudo isolato:** il workflow GitHub `NEXTWAY messaging contract` ha superato il test PostgreSQL dedicato: le due migration sono state applicate a un database CI usa-e-getta e sono state verificate quattro notifiche (due appuntamenti, due follow-up), owner e deep link. Questo prova il contratto SQL in un database isolato, non lo stato dei database remoti.

**Stato aggiornato 28/12/2026:** migration applicata in TEST con successo tramite Supabase. Il ledger registra `20261228125234 / nextway_setter_notification_sources_20261228`. Verifica post-applicazione: il CHECK include entrambe le nuove sorgenti e la query di controllo restituisce `new_sources_allowed = true`.

**Azione residua:** completare il test funzionale tramite il flusso applicativo reale di appuntamento/follow-up in TEST. L'applicazione nell'ambiente ufficiale resta esclusa e richiederà autorizzazione esplicita separata. Nessuna riga applicativa è stata inserita o modificata durante questa operazione.

## Differenze da preservare

### TEST

Il ledger TEST contiene migrazioni tecniche specifiche dell'ambiente, tra cui baseline e riparazioni `nextway_test_*`. Queste voci non devono essere trasferite nell'ambiente ufficiale.

Il ledger TEST registra già la migrazione logica `nextway_gmail_activity_source_idempotency` con versione `20261219120049`. Il branch contiene la stessa modifica SQL sotto il nuovo identificativo univoco `20261219120001`. Prima di qualsiasi applicazione occorre riconciliare la corrispondenza, evitando di trattarla come una nuova modifica funzionale.

Il ledger TEST non mostra una voce con nome esatto `nextway_contact_registry_backfill`. Sono presenti riparazioni del registro contatti specifiche TEST: non assumere che il backfill sia stato eseguito né ripeterlo senza controllare schema e dati.

### Ambiente ufficiale

Il ledger ufficiale registra già:
- `nextway_gmail_activity_source_idempotency` con versione `20261219143153`;
- `nextway_contact_registry_backfill` con versione `20261215084829`;
- le migrazioni ufficiali di allineamento schema e profilo, con versioni proprie.

Queste registrazioni dimostrano che alcune modifiche logiche sono già state applicate con versioni diverse da quelle del branch. La riconciliazione deve basarsi sul contenuto SQL e sullo stato effettivo degli oggetti, non soltanto sul nome del file.

## Procedura obbligatoria prima del rilascio

1. Congelare un commit di riferimento e acquisire un nuovo snapshot read-only dei ledger TEST e ufficiale.
2. Costruire una matrice per ogni file SQL del branch: versione file, nome, versione ledger TEST equivalente, versione ledger ufficiale equivalente, oggetti toccati, esito di confronto e azione proposta.
3. Per ogni migrazione già equivalente, documentare la corrispondenza e decidere esplicitamente come evitare una seconda esecuzione.
4. Per ogni migrazione assente, verificare prerequisiti, dipendenze, colonne/constraint esistenti, RLS, grants, trigger, indici, funzioni e compatibilità dei dati.
5. Separare le migrazioni esclusivamente TEST e quelle esclusivamente ufficiali. Non trasferire riparazioni, UUID, dati, token o segreti tra ambienti.
6. Eseguire una prova su un database isolato con baseline coerente; registrare esito SQL e controlli post-migrazione.
7. Solo dopo esito positivo, preparare un piano di rilascio per singolo gruppo di modifiche. Ogni applicazione reale richiede autorizzazione esplicita separata.

## Gate di arresto

Non applicare migrazioni se:
- una versione file è duplicata;
- la corrispondenza tra file e ledger non è documentata;
- un oggetto preesistente diverge dalla baseline attesa;
- una policy RLS, un grant o un trigger non ha un esito spiegato;
- un backfill può riscrivere dati senza una prova di idempotenza e preservazione dei valori verificati;
- manca un backup verificato o non è disponibile una procedura di ripristino.

## Limiti della rilevazione

Questa analisi ha letto i ledger e l'inventario dei file; non ha interrogato o modificato righe applicative, non ha confrontato ogni definizione SQL con lo schema live, non ha eseguito migrazioni, non ha fatto `migration repair`, `db push` o deploy. La matrice oggetto-per-oggetto e la prova PostgreSQL contro una baseline completa restano da completare.
