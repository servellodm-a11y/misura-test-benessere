# NEXTWAY — Preparazione integrazione TEST → ambiente ufficiale

**Stato:** documento operativo di preparazione. Non autorizza merge in `main`, deploy, migrazioni su produzione, trasferimenti dati o attivazione di provider.

## 1. Sorgenti e ambienti

| Elemento | TEST | Ufficiale |
|---|---|---|
| Account NEXTWAY | `mimmo.servello@gmail.com` | `servello.dm@gmail.com` |
| Supabase project ref | `kwpnigyjwjmiijaaatzr` | `obqwbtlltxjfeirstsya` |
| Branch codice | `feat/nextway-central-home-navigation` | `main` |
| Uso | sviluppo e verifica | ambiente ufficiale |

La configurazione runtime deve mantenere la regola già presente: preview Cloudflare/Netlify → Supabase TEST; dominio ufficiale → Supabase ufficiale. Non copiare chiavi private o token OAuth nel repository.

## 2. Punto di partenza del pacchetto TEST

- Branch TEST: `feat/nextway-central-home-navigation`
- Head al momento della preparazione: `fd4dd44051a3d47f25f76c8057f99c75669e4b75`
- PR #171 resta draft e punta al branch precedente #170; la catena di PR #162–#171 è una sequenza di branch dipendenti. Non tentare di integrare una singola PR intermedia in produzione.
- Il branch TEST contiene le integrazioni operative fino alla PR #192, inclusi notifiche, Dashboard, analisi/ricerca collegate all'archivio, deep link CRM, Centro comunicazioni e agenda.

## 3. Sequenza obbligatoria prima dell'ambiente ufficiale

1. **Congelare il riferimento TEST:** registrare SHA del branch e non integrare ulteriori modifiche durante il trasferimento.
2. **Preparare un branch d'integrazione separato da `main`:** portare il pacchetto TEST in tale branch e risolvere eventuali conflitti. Nessuna modifica diretta a `main`.
3. **Rivedere la catena completa #162–#171:** mantenere l'ordine delle dipendenze; verificare che non entrino commit estranei al pacchetto NEXTWAY.
4. **Confrontare le migrazioni:** il branch TEST contiene 93 file SQL in `supabase/migrations`. Confrontare i nomi/hash con `supabase_migrations.schema_migrations` del progetto ufficiale. Applicare soltanto migrazioni mancanti, in ordine cronologico, dopo verifica di compatibilità e backup. Non riapplicare migrazioni già presenti.
5. **Verificare configurazione Supabase ufficiale:** URL e publishable key pubbliche corrette; RLS attiva; policy e grants; Edge Functions; secrets server-side; bucket/storage; cron/dispatcher. Non copiare il database TEST né i record di test.
6. **Riconfigurare OAuth per l'ambiente ufficiale:** callback URL, redirect allowlist, client ID/secret e permessi Gmail/LinkedIn/Meta. I token TEST non si trasferiscono e non vanno riutilizzati.
7. **Mappare gli account:** autenticare separatamente `servello.dm@gmail.com`; non copiare UUID o sessioni dell'account TEST. Ricreare/associare i dati del profilo e Personal Branding al proprietario ufficiale con una procedura esplicita e controllata.
8. **Trasferire solo configurazioni approvate:** profilo professionale, Personal Branding, campagne e bozze pertinenti. Escludere record tecnici, Lead di test, notifiche, token, sessioni e dati personali non autorizzati. Non importare Lead reali senza approvazione specifica.
9. **Mantenere disattivati i dispatcher:** nessun invio Gmail, messaggio, pubblicazione LinkedIn/Meta o automazione esterna durante il passaggio.
10. **Test finale in ambiente ufficiale non pubblicato:** login dell'account ufficiale, lettura profilo, isolamento account, navigazione, RLS e funzioni in sola lettura. Fermarsi prima di attivare provider o pubblicare.

## 4. Funzioni deliberatamente non attivate

- Gmail resta in sola lettura. Il trasporto di invio Gmail è esplicitamente non implementato/disabilitato.
- I messaggi multicanale vengono preparati/registrati, non trasmessi.
- Il dispatcher di pubblicazione LinkedIn programmata resta disattivato in TEST.
- Facebook personale è manuale; Meta non deve pubblicare senza autorizzazione.
- Nessuna funzione AI deve essere attivata se comporta costi/crediti non approvati.

Questi elementi non sono da considerare difetti da aggirare durante l'integrazione: sono barriere intenzionali. L'eventuale attivazione futura richiede una decisione separata e specifica.

## 5. Criteri di completamento dell'integrazione

- [ ] Branch d'integrazione separato da `main`, con diff revisionato.
- [ ] Inventario migrazioni TEST/ufficiale confrontato e piano SQL approvato.
- [ ] Secrets e OAuth ufficiali configurati senza riuso di token TEST.
- [ ] Account ufficiale autenticato e distinto dall'account TEST.
- [ ] Dati profilo/Personal Branding trasferiti con mappatura owner verificata.
- [ ] RLS e isolamento account confermati.
- [ ] Dispatcher, invii e pubblicazioni ancora disattivati.
- [ ] Nessun merge in `main` e nessun deploy pubblico senza autorizzazione esplicita.

## 6. Vincoli

Questo documento è una checklist, non un'autorizzazione. Qualsiasi operazione su Supabase ufficiale, account ufficiale, dati reali, OAuth, provider esterni, `main` o produzione deve essere eseguita soltanto nella fase autorizzata. Fino ad allora, il lavoro resta confinato a TEST.
