# NEXTWAY messaging — database design e matrice RLS

**Stato: proposta tecnica non applicata.** Questo documento prepara la tranche SQL successiva. Non è una migration e non deve essere eseguito direttamente.

## 1. Fatti verificati sul database esistente

- `nextway_leads` contiene `id`, `owner_profile_id`, `workspace_id`, `manual_reviewed_at`, `manual_reviewed_by`, `archived_at`, `category` e `verified_at`. `workspace_id` è nullable per compatibilità con record legacy.
- `nextway_setter_conversations` contiene `id`, `lead_id`, `owner_profile_id`, `workspace_id`, `channel`, `status` e `last_message_at`. Anche qui `workspace_id` è nullable per record legacy.
- `nextway_lead_activities` è il registro attività CRM già presente.
- `nextway_workspace_memberships` contiene `workspace_id`, `user_id`, `workspace_role`, `membership_status`, `activated_at`; gli stati ammessi sono `invited`, `active`, `suspended`; i ruoli ammessi sono `workspace_owner`, `workspace_admin`, `workspace_manager`, `workspace_member`, `workspace_viewer`. La coppia workspace/utente è univoca.
- `nextway_workspace_memberships.user_id` punta a `auth.users(id)`. `public.profiles.id` punta a `auth.users(id)`; i campi applicativi denominati `owner_profile_id` delle tabelle Lead e conversazioni puntano a `public.profiles(id)`.
- Il controllo workspace esistente usa `nextway_has_workspace_access(uuid, text[])`; la definizione verificata richiede `auth.uid()`, profilo attivo, workspace attivo, membership `active` e ruolo ammesso. Riconosce i cinque ruoli sopra elencati.
- Sono già presenti helper `nextway_is_profile_active()` e `nextway_is_platform_admin()`. I tre helper verificati sono `SECURITY DEFINER`: non copiarne automaticamente il modello per le nuove funzioni.

## 2. Modello relazionale proposto

Tutte le tabelle sotto sono in `public` per coerenza con le relazioni esistenti, ma non devono essere esposte automaticamente alla Data API. La regola Supabase applicata dal 30 ottobre 2026 richiede opt-in esplicito per le nuove tabelle: nessun grant ad `anon`; concedere a `authenticated` soltanto ciò che serve dopo i test RLS. GRANT e RLS sono due livelli distinti: il primo abilita l'accesso alla tabella, il secondo limita le righe.

### Vincoli di integrità multi-workspace

- Le tabelle nuove devono avere `workspace_id NOT NULL`.
- I record legacy di Lead e conversazioni con `workspace_id IS NULL` restano fuori dal motore di messaggistica.
- Per garantire che un Lead o una conversazione appartengano davvero al workspace dichiarato, prevedere vincoli univoci composti `(workspace_id, id)` su `nextway_leads` e `nextway_setter_conversations`, poi foreign key composte dalle nuove tabelle. L'ID è già primary key: il vincolo composto serve a rendere referenziabile anche il workspace e non modifica i record legacy.
- Non affidare la coerenza multi-workspace soltanto al client o alla UI. I controlli RPC e RLS devono verificare lo stesso workspace.

### `nextway_messaging_authorizations`

- `id uuid primary key default gen_random_uuid()`
- `workspace_id uuid not null references nextway_workspaces(id)`
- `lead_id uuid not null`, con FK composta `(workspace_id, lead_id)` verso `nextway_leads(workspace_id, id)`
- `owner_profile_id uuid not null references public.profiles(id)`
- `purpose text not null`, `legal_basis text not null`, `channels text[] not null`
- `evidence_ref text not null` (riferimento, non copia indiscriminata del documento)
- `status text not null check (status in ('approved','revoked','expired','superseded'))`
- `reviewed_at timestamptz not null`, `reviewed_by uuid not null references public.profiles(id)`
- `valid_until timestamptz null`, `revoked_at timestamptz null`, `revoked_by uuid null references public.profiles(id)`, `revocation_reason text null`
- `created_at timestamptz not null default now()`
- Vincolo univoco `(workspace_id, id)` per le FK composte in sequenza.

Conservare la cronologia: una revoca aggiorna lo stato e aggiunge i dati di revoca; non cancellare la prova precedente. La nuova autorizzazione crea una nuova versione.

### `nextway_messaging_sequences`

- `id uuid primary key default gen_random_uuid()`
- `workspace_id uuid not null`, `lead_id uuid not null`, `conversation_id uuid null`
- FK composta `(workspace_id, lead_id)` verso `nextway_leads(workspace_id, id)`
- FK composta `(workspace_id, conversation_id)` verso `nextway_setter_conversations(workspace_id, id)`
- `authorization_id uuid not null`, con FK composta `(workspace_id, authorization_id)` verso `nextway_messaging_authorizations(workspace_id, id)`
- `sequence_key text not null`, `status text not null check (status in ('draft','scheduled','paused','completed','cancelled','suppressed'))`
- `timezone text not null`, `created_by uuid not null references public.profiles(id)`
- `created_at timestamptz not null default now()`, `updated_at timestamptz not null default now()`
- Vincolo univoco `(workspace_id, id)` per le FK composte dei job.

### `nextway_messaging_jobs`

- `id uuid primary key default gen_random_uuid()`
- `workspace_id uuid not null`, `lead_id uuid not null`, `sequence_id uuid not null`
- FK composta `(workspace_id, lead_id)` verso `nextway_leads(workspace_id, id)`
- FK composta `(workspace_id, sequence_id)` verso `nextway_messaging_sequences(workspace_id, id)`
- `step smallint not null check (step between 0 and 4)`, `channel text not null`
- `body text not null`, `body_hash text not null`
- `approved_by uuid not null references public.profiles(id)`, `approved_at timestamptz not null`
- `idempotency_key text not null`, `scheduled_at timestamptz not null`
- `status text not null check (status in ('scheduled','paused','suppressed','cancelled','sent','delivered','failed','dead_letter'))`
- `attempt_count integer not null default 0 check (attempt_count >= 0)`
- `lease_until timestamptz null`, `last_error_code text null`, `provider_message_id text null`
- Unique: `(workspace_id, idempotency_key)`; indice per `(workspace_id, status, scheduled_at)`.
- Mai conservare token/API key del provider in questa tabella.

### `nextway_messaging_events`

- `id uuid primary key default gen_random_uuid()`
- `workspace_id uuid not null`, `lead_id uuid not null`, con FK composta `(workspace_id, lead_id)` verso `nextway_leads(workspace_id, id)`
- `provider text not null`, `provider_event_key text not null`
- `event_type text not null check (event_type in ('reply','opt_out','negative','appointment','bounce','delivery_failure'))`
- `occurred_at timestamptz not null`, `received_at timestamptz not null default now()`
- `normalized_payload jsonb not null default '{}'::jsonb` (solo campi necessari; niente payload integrale non filtrato)
- Unique: `(provider, provider_event_key)`; indice per workspace/Lead/data.

### `nextway_messaging_audit`

- Registro append-only: `id`, `workspace_id`, `lead_id`, `actor_id uuid references public.profiles(id)`, `action`, `entity_type`, `entity_id`, `reason`, `created_at`.
- FK composta `(workspace_id, lead_id)` verso `nextway_leads(workspace_id, id)`.
- Nessun UPDATE/DELETE per il ruolo applicativo. Conservare solo dati necessari e definire una retention documentata.

## 3. Regole di accesso

Matrice preliminare, da verificare sui ruoli e sulle membership effettive:

| Operazione | Owner/Admin/Manager | Member | Viewer | anon |
|---|---:|---:|---:|---:|
| Leggere dati del workspace | Sì | Sì | Sì | No |
| Registrare/revocare autorizzazione | Sì | Da decidere in base al ruolo operativo | No | No |
| Creare sequenze e testi approvati | Sì | Sì, con approvazione umana | No | No |
| Modificare job pianificati | Sì | Solo proprie sequenze, prima dell'invio | No | No |
| Claim/dispatch provider | No dal browser | No dal browser | No | No |
| Leggere audit | Sì | Solo eventi consentiti del workspace | No o sola lettura limitata | No |

Policy RLS:
- Ogni riga deve avere `workspace_id NOT NULL`; nessuna riga globale o con workspace nullo.
- SELECT deve richiedere profilo attivo e membership attiva nel workspace, oltre a `nextway_has_workspace_access(workspace_id, ruoli_ammessi)` o a un controllo equivalente verificato.
- INSERT/UPDATE devono verificare sia il workspace sia l'attore (`auth.uid()`), con `WITH CHECK` sulle nuove righe.
- Revoca e audit non devono essere cancellabili dall'app.
- I viewer non possono creare o aggiornare.
- Non usare `user_metadata` per decidere ruoli.
- Le funzioni SQL non devono diventare un canale per aggirare RLS. Preferire `SECURITY INVOKER`; se una funzione privilegiata si dimostrasse inevitabile, spostarla in schema non esposto, fissare `search_path`, verificare `auth.uid()` nel corpo e revocare EXECUTE a `PUBLIC`, `anon` e, salvo necessità motivata, `authenticated`.
- Nessun GRANT a `anon`. Non presumere che una tabella nuova sia accessibile dalla Data API.

## 4. Contratto transazionale delle funzioni

Le RPC elencate nella PR #79 dovranno essere implementate come operazioni atomiche:

1. `save_authorization`: verifica workspace/Lead, ruolo e attore; salva una nuova versione; non consente al browser di attribuire l'approvazione a un altro utente.
2. `revoke_authorization`: registra revoca e sopprime i job non terminali nella stessa transazione.
3. `enqueue_sequence`: verifica autorizzazione attiva e valida per canale/scopo, Lead non archiviato, identità verificata e revisione manuale; inserisce sequenza e tutti i job in una transazione; l'indice univoco impedisce doppie pianificazioni.
4. `record_inbound_event`: deduplica provider/event key; opt-out, risposta negativa o appuntamento sopprimono i follow-up pendenti nella stessa transazione.
5. `queue_snapshot`: legge solo il workspace autorizzato e restituisce dati minimizzati.
6. Nessuna funzione `claim_due_jobs` in questa fase. Quando sarà autorizzata, il claim dovrà essere server-side con `FOR UPDATE SKIP LOCKED`, lease e numero tentativi limitato.

L'adapter della PR #79 invia `p_dispatch_enabled=false` in ogni RPC e rifiuta esplicitamente claim e dispatch: mantenere questo comportamento fino a una decisione separata.

## 5. Verifiche richieste prima della migration

- Verificare che gli helper workspace considerino soltanto membership attive e profili attivi.
- Verificare le foreign key composte e i vincoli univoci proposti; i record legacy con workspace nullo non devono poter essere agganciati.
- Preparare test SQL allow/deny per ogni tabella e ruolo: workspace A non può leggere/scrivere workspace B; viewer non scrive; utente non attivo negato; membership sospesa/invitata negata; anon negato; utente autenticato senza membership negato.
- Test transazionali: duplicato idempotency key, revoca con job pendenti, opt-out concorrente con enqueue, eventi webhook duplicati, rollback completo su errore.
- Test che nessuna funzione esegua provider dispatch o claim.
- Run Supabase Advisors security e performance; correggere ogni finding.
- Generare migration con il workflow Supabase CLI previsto; non applicarla al progetto operativo senza autorizzazione esplicita.

## 6. Vincoli economici e operativi

Questa tranche non crea Supabase Branch, non attiva servizi, non invia messaggi, non modifica il database operativo, non esegue deploy o merge e non usa crediti AI. La migration resta sospesa finché non è disponibile il flusso locale CLI richiesto per crearla e validarla correttamente.
