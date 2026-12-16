# NEXTWAY — ricognizione operativa e blocchi di collaudo

Data: 16 dicembre 2026  
Branch di lavoro: `fix/nextway-messaging-empty-state-20261216`  
Ambito: inventario iniziale repository, PR #153 e confronto read-only dei progetti Supabase.

## 1. Decisione operativa

La priorità è rendere verificabile il flusso commerciale essenziale prima di aggiungere altri canali. Non iniziare nuove integrazioni social. Conservare il percorso manuale di preparazione/copia del messaggio e approvazione umana; nessun invio automatico.

## 2. Stato Git e rilascio

- PR #153 `Fix NEXTWAY messaging CRM empty-state crash`: aperta, draft, non merged.
- Base della PR: `main@640df0c7cc376905c54f926a6485ce46b82fda2c`.
- La correzione UI aggiunge la scheda `cards[8]` della coda persistente alla colonna centrale dell'inbox.
- La funzione `Copia testo` è collocata nel rendering dei job e resta disponibile solo per bozze programmate/in pausa con testo; non invia messaggi.
- Commit di lavoro più recente al momento dell'aggiornamento: `448357a4aa72e7ab99f1d679b8946258860b7b37`.
- Nessun merge, deploy di produzione o modifica al database di produzione effettuati in questa ricognizione.

## 3. CI osservata

Sul commit `5161cf71859f32f283db30108aa621bf33350069` entrambi i workflow fallivano:
- `NEXTWAY static validation`: il test UI/preview falliva.
- `NEXTWAY messaging contract`: il test UI/preview falliva.

Sul commit `d848af26932eb898577a6221760f9c43fe3bfd87`:
- `NEXTWAY messaging contract`: SUCCESS.
- `NEXTWAY static validation`: falliva allo step `Test NEXTWAY public runtime config bootstrap`, perché il test generale continuava a richiedere Preview visual-only mentre la configurazione della PR era stata cambiata per collegarla al database test.

Decisione correttiva: mantenere Preview senza backend fino a quando il database test non sarà riconciliato e collaudabile. Il commit `691b49f` aveva riallineato il test al contratto visual-only, ma il file di configurazione non era stato effettivamente aggiornato e il workflow statico è quindi fallito ancora. La configurazione Preview è stata poi corretta nel commit `448357a` a `environment: 'blocked'`, con URL e chiave vuoti. I workflow per `448357a` non risultano ancora disponibili; il contratto è coerente nei file riletti, ma la CI resta DA VERIFICARE.

## 4. Stato Supabase — confronto read-only

Progetti:
- Produzione: `nextway-platform` / `obqwbtlltxjfeirstsya`, stato ACTIVE_HEALTHY.
- Test: `nextway-test` / `kwpnigyjwjmiijaaatzr`, stato ACTIVE_HEALTHY.

Il progetto test non è un clone strutturale completo della produzione:
- Il registro migrazioni test contiene una baseline sintetica, migrazioni con timestamp di bootstrap e riparazioni manuali del 16 dicembre.
- La produzione ha una cronologia differente e più recente per i moduli Gmail e registro contatti.
- Nel test sono presenti le tabelle pubbliche `nextway_gmail_connections`, `nextway_gmail_oauth_states`, `nextway_lead_email_contacts` e `nextway_contact_points`; alcune sono state create con riparazioni manuali.
- La produzione contiene inoltre lo schema privato `nextway_private` con `gmail_accounts`, `gmail_approvals`, `gmail_send_attempts`, `gmail_send_credentials` e `gmail_send_oauth_states`. Queste tabelle non risultano nel progetto test.
- Le Edge Functions elencate nel progetto test sono 6; la produzione ne elenca 14, incluse le funzioni Gmail. Non assumere che il test abbia tutte le funzioni runtime richieste.
- Le colonne delle tabelle pubbliche Gmail/contact confrontate risultano allineate nei campi esaminati; questo non certifica vincoli, indici, RLS, funzioni, trigger, grants o comportamento runtime.

Conclusione: il progetto test è un ambiente parziale, non uno staging completo. Non collegare la Preview al progetto test finché non è completata una riconciliazione delle dipendenze e dei componenti effettivamente necessari al flusso MVP.

## 5. Componenti applicativi presenti nel repository

Il repository contiene pagine e moduli separati per:
- ricerca e acquisizione prospect;
- gestione Lead, evidenze pubbliche e memoria identità;
- CRM, attività e follow-up;
- AI Setter e Knowledge Base;
- configurazione commerciale/workspace;
- Centro comunicazioni, persistenza, adapter e moduli Gmail;
- amministrazione e gestione workspace.

La presenza di codice e test statici non prova che ogni percorso sia operativo nel browser o che le Edge Functions e le migrazioni corrispondenti siano attive nel progetto corretto.

## 6. Sequenza di lavoro vincolante

1. Stabilizzare PR #153: attendere e verificare CI; mantenere Preview visual-only; non fare merge o deploy senza autorizzazione specifica.
2. Ricostruire una matrice delle dipendenze per il flusso MVP: ricerca → Lead → evidenze → revisione → CRM → bozza messaggio → copia manuale → attività/follow-up.
3. Riconciliare il database test con le sole strutture richieste da quel flusso, distinguendo migrazioni repository, migrazioni effettivamente registrate e riparazioni manuali. Nessuna applicazione automatica di migrazioni.
4. Verificare le Edge Functions necessarie e le relative versioni/configurazioni, senza esporre o modificare secrets.
5. Solo dopo i punti precedenti, abilitare la Preview sul database test e fare un collaudo browser end-to-end con Lead sintetico e nessun invio.
6. Valutare Gmail e gli altri canali solo dopo il completamento del flusso manuale; social fuori dal perimetro corrente.

## 7. Vincoli

- Nessun credito/token AI.
- Nessun servizio a pagamento senza approvazione.
- Nessun dato di produzione copiato nello staging.
- Nessuna modifica al DB produzione, nessun invio reale, nessun OAuth Gmail send.
- Nessun merge o deploy di produzione senza nuova autorizzazione specifica.
- Non dichiarare una funzione completata sulla sola base di test statici o codice presente.

## 8. Stato sintetico

| Area | Stato |
|---|---|
| Diagnosi PR #153 e causa dei test falliti | COMPLETATO E VERIFICATO |
| Correzione del contratto Preview visual-only sul branch | ESEGUITA, CI DA VERIFICARE |
| Correzione UI coda e copia manuale | ESEGUITA, browser E2E DA VERIFICARE |
| Database test come staging completo | BLOCCATO / DA RICONCILIARE |
| Flusso commerciale end-to-end browser | DA COMPLETARE |
| Integrazioni social | SOSPESE, NON INIZIARE |
| Produzione | NON MODIFICATA |

