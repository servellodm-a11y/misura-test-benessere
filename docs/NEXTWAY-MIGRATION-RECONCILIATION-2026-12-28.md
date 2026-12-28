# NEXTWAY — riconciliazione migrazioni TEST / ufficiale

**Rilevazione:** 28 dicembre 2026  
**Branch:** `feat/nextway-integrated-client-partner-search`  
**Stato:** analisi read-only preparatoria. Nessuna migration applicata o riparata.

## Esito sintetico

- Nel branch sono presenti 119 file SQL in `supabase/migrations/`.
- È stata rilevata e corretta una collisione: due file con versione `20261219120000`. La migrazione Gmail per l'idempotenza delle attività usa ora `20261219120001_nextway_gmail_activity_source_idempotency.sql`.
- I nomi/versioni registrati nei due database non corrispondono in modo uno-a-uno ai nomi dei file del branch. Il semplice `supabase db push` non deve quindi essere considerato un percorso di rilascio verificato.
- La verifica dei ledger è stata effettuata in sola lettura tramite elenco migrazioni: TEST 123 voci; ufficiale 59 voci. I conteggi descrivono i ledger al momento della rilevazione, non certificano la completezza dello schema.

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
