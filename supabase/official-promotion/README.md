# NEXTWAY — pacchetto di promozione verso l'ambiente ufficiale

Questo pacchetto è stato applicato in modo incrementale al database ufficiale il 29 dicembre 2026, dopo autorizzazione esplicita. Non è un comando di pubblicazione del frontend.

**Ambiente ufficiale:** progetto Supabase `obqwbtlltxjfeirstsya`.
**Ambiente TEST:** progetto Supabase `kwpnigyjwjmiijaaatzr`.

Le operazioni SQL previste nelle fasi B e C sono state applicate con 12 registrazioni migration ufficiali dedicate. Le verifiche postflight sono state eseguite. Non usare `db push` in blocco e non riallineare la cronologia con una riparazione automatica.

## Esito del confronto

- TEST: 141 migrazioni registrate, 68 tabelle pubbliche.
- Ufficiale: 59 migrazioni registrate, 60 tabelle pubbliche.
- Sei tabelle mancanti nell'ufficiale sono direttamente necessarie al perimetro PR #217: tre editoriali, due per l'inbox Meta e una per Calendly.
- Due ulteriori tabelle TEST-only (`nextway_linkedin_dispatch_settings`, `nextway_interaction_opportunity_signals`) appartengono ad altre linee di lavoro e sono fuori da questo pacchetto.
- `nextway_setter_messages` nell'ufficiale ha 13 colonne contro 31 in TEST: mancano 18 colonne.
- Mancano inoltre `nextway_setter_followups.notified_at` e `nextway_lead_activities.next_action_notified_at`.
- L'ufficiale possiede funzioni Gmail Send non presenti in TEST. Devono rimanere intatte.

## File

1. `00_preflight_read_only.sql` — inventario read-only e condizioni di ingresso.
2. `10_schema_compatibility.sql` — aggiunte additive per le 18 colonne Setter e i due timestamp CRM/Follow-up.
3. `20_security_compatibility.sql` — accesso Meta sicuro per la vista pubblica e policy di collegamento account.
4. `30_notification_reconciliation.sql` — categorie, notifiche inbound e funzioni di scadenza senza pianificare cron.
5. `40_scheduler_optional.sql` — soltanto pianificazione cron; non applicare finché `pg_cron` non è disponibile e non è stata autorizzata l'attivazione.
6. `90_postflight_read_only.sql` — verifiche finali read-only.
7. `50_calendly_crm_attribution.sql` — aggiunta successiva per collegare gli eventi Calendly al Lead CRM.

## Sequenza applicata il 29 dicembre 2026

**Fase A — preflight.** Eseguire `00_preflight_read_only.sql` sul progetto ufficiale e fermarsi se mancano prerequisiti o se i nomi dei vincoli non corrispondono.

**Fase B — schema base.** Applicare in ordine soltanto queste migrazioni canoniche del branch:
- `20261228144500_nextway_conversation_editorial_foundation.sql`
- `20261228153000_nextway_editorial_private_assets.sql`
- `20261228160000_nextway_editorial_authenticated_grants.sql`
- `20261228163000_nextway_meta_inbound_foundation.sql`
- `20261228164000_fix_meta_inbound_conversation_fk.sql`
- `20261228170000_nextway_setter_inbound_draft_link.sql`
- `20261228172000_harden_editorial_rls_roles.sql`
- `20261228174000_allow_zero_ai_budget_and_disable.sql`
- `20261228183000_nextway_calendly_webhook_inbox.sql`

Dopo aver creato la tabella Calendly, applicare anche `50_calendly_crm_attribution.sql` prima di distribuire la versione del webhook che usa `attributed_lead_id`.

Prima di queste migrazioni, applicare `10_schema_compatibility.sql` per completare anche i tre campi Setter preesistenti in TEST ma assenti nell'ufficiale e i marcatori di scadenza su follow-up/attività. Le aggiunte `IF NOT EXISTS` delle migrazioni canoniche non li sovrascrivono.

**Fase C — sicurezza e comportamento.** Dopo le migrazioni canoniche, applicare `20_security_compatibility.sql` e poi `30_notification_reconciliation.sql`. Il file 30 aggiunge anche `review_notified_at` e il relativo indice, oltre alle funzioni di notifica consolidate. Questi due file sostituiscono le parti sovrapposte delle migrazioni TEST elencate qui sotto.

**Non applicare separatamente** queste migrazioni TEST nell'ufficiale, perché le loro funzioni sono già consolidate nei file 10/20/30 oppure contengono cron non disponibile:
- `20261228180000_nextway_setter_followup_deep_links.sql`
- `20261228181000_nextway_setter_due_followup_notifications.sql`
- `20261228182000_nextway_defer_followup_notifications_until_due.sql`
- `20261229100000_nextway_meta_assets_safe_read_view.sql`
- `20261229110000_nextway_editorial_cycle_review_notifications.sql`
- `20261229120000_nextway_notification_read_scope_and_crm_activity_due.sql`
- `20261229130000_nextway_inbound_calendar_notifications.sql`
- `20261229140000_nextway_inbound_calendar_notification_reconciliation.sql`

**Fase D — scheduler.** Separata e facoltativa. Il confronto read-only ha rilevato che nell'ufficiale non sono presenti `pg_cron`, `pg_net` o `cron.job`. Le funzioni di notifica possono essere installate senza scheduler; le notifiche automatiche a scadenza non partiranno finché uno scheduler approvato non sarà disponibile. Non installare estensioni in questa fase.

**Fase E — postflight.** Eseguire `90_postflight_read_only.sql` e confrontare permessi, RLS, trigger e funzioni. Non trasferire dati di test, fixture, identità, token o credenziali.

## Protezioni obbligatorie

- Non cancellare, ricreare o sostituire `nextway_gmail_*` o altre funzioni ufficiali non pertinenti.
- Non concedere SELECT generale su `nextway_meta_assets`: contiene token cifrati.
- Nessun invio Gmail, messaggio, pubblicazione social o azione Calendly viene abilitato.
- La migrazione canonica `20261228174000_allow_zero_ai_budget_and_disable.sql` porta a zero e disabilita il budget AI con `id=1`; è una protezione intenzionale da includere solo nel passaggio ufficiale autorizzato.
- Nessuna migration, script o scheduler va eseguito in ufficiale senza autorizzazione esplicita separata.
- La cronologia migrazioni ufficiale ha nomi/versioni diversi. La registrazione della storia va riconciliata con un piano dedicato; non usare `db push` alla cieca.

## Stato

**COMPLETATO E VERIFICATO — DATABASE UFFICIALE**

- Fasi A, B, C ed E completate sul progetto ufficiale `obqwbtlltxjfeirstsya`.
- Tutte le sei tabelle mancanti, le 18 colonne Setter e i due marcatori di scadenza sono presenti.
- RLS Meta, grants per sole quattro colonne, vista `security_invoker`, trigger e funzioni di notifica verificati.
- Budget AI impostato a zero e disabilitato.
- Scheduler escluso: `pg_cron`, `pg_net` e `cron.job` restano assenti.
- Funzioni Gmail Send ufficiali preservate.
- Nessun merge, deploy, invio, pubblicazione o trasferimento di dati/credenziali TEST è stato eseguito.

La mappatura delle 12 versioni migration ufficiali è registrata in `supabase/NEXTWAY_OFFICIAL_RECONCILIATION.md`.


## Aggiornamento Calendly CRM attribution — 1 gennaio 2027

La PR #243 ha aggiunto al webhook e all'inbox la possibilità di associare una prenotazione al Lead CRM che ha generato il link Calendly. Il codice scrive il campo `attributed_lead_id`; la migration canonica è `20261231150000_nextway_calendly_crm_attribution.sql`.

Per mantenere allineata la procedura ufficiale è stato aggiunto `50_calendly_crm_attribution.sql`. Applicarlo sul progetto ufficiale **dopo** la creazione della tabella `nextway_calendly_webhook_events` (fase B, migration `20261228183000_nextway_calendly_webhook_inbox.sql) e **prima** di distribuire la versione del webhook che usa `attributed_lead_id`.

L'operazione è additiva: aggiunge la colonna UUID con vincolo verso `nextway_leads`, un indice parziale per proprietario/Lead/data e il commento descrittivo. Non modifica prenotazioni esistenti, Lead, conversazioni o impostazioni di invio.

Postflight read-only:
```sql
select column_name, data_type
from information_schema.columns
where table_schema = 'public'
  and table_name = 'nextway_calendly_webhook_events'
  and column_name = 'attributed_lead_id';

select indexname
from pg_indexes
where schemaname = 'public'
  and tablename = 'nextway_calendly_webhook_events'
  and indexname = 'nextway_calendly_webhook_events_attributed_lead_idx';
```

**Stato:** pacchetto SQL e test contrattuale preparati nel branch dedicato. La migration non è stata applicata al database ufficiale e il webhook non è stato ridistribuito. Non attivare scheduler o invii automatici.
