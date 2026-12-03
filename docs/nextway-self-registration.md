# NEXTWAY — registrazione autonoma con conferma email

## Comportamento applicativo

- Il pannello Connessione centrale espone il comando **Crea account** accanto ad Accedi.
- La registrazione usa Supabase Auth `signUp` e reindirizza il link di conferma alla pagina operativa NEXTWAY della stessa origine.
- La password deve contenere almeno 8 caratteri; non viene salvata nel browser.
- La UI comunica l'invio della richiesta senza rivelare se un indirizzo email sia già registrato.
- Una sessione restituita immediatamente da `signUp` viene chiusa: la registrazione non deve autenticare l'utente senza il passaggio email previsto.
- Accesso, ripristino sessione e operazioni protette richiedono `email_confirmed_at` o `confirmed_at`.
- La registrazione non crea Lead, workspace, membership o ruoli amministrativi dal browser.

## Approvazione amministrativa obbligatoria

La registrazione autonoma non attiva un account operativo:

- Il trigger `handle_new_user` crea il profilo con `active=false`; il ruolo tecnico iniziale resta quello ordinario previsto dallo schema, ma non abilita l'operatività.
- La conferma email è necessaria ma non sufficiente.
- Un `platform_admin` già attivo può approvare l'account dal pannello Amministrazione, se l'email risulta confermata.
- L'approvazione imposta soltanto `profiles.active=true`. Non crea Lead, ruolo amministrativo, workspace o membership.
- Il percorso separato di conversione Partner verificata resta gestito dal provisioning amministrativo: il finalizzatore server-side può attivare il profilo dopo aver validato la richiesta e associato l'account Auth. La membership workspace resta comunque `invited` fino alla successiva attivazione prevista dal relativo flusso.
- La disattivazione blocca le operazioni protette anche lato server. Le funzioni di ricerca e AI Setter verificano direttamente lo stato del profilo; gli helper SQL di autorizzazione workspace e amministrazione richiedono un profilo attivo.
- Gli account amministrativi non possono essere modificati tramite la coda di approvazione; l'amministratore non può sospendere sé stesso da questa procedura.

La migrazione candidata `20261203100000_nextway_registration_approval.sql` aggiorna il trigger e gli helper di autorizzazione. Deve essere applicata soltanto dopo una specifica autorizzazione separata; non è stata applicata a produzione né al progetto NEXTWAY TEST, che resta sospeso.

## Prerequisiti Supabase Auth per il collaudo

Prima di provare il flusso su una Preview, un amministratore deve verificare nella configurazione Auth del progetto di test:

1. **Confirm email** attivo.
2. SMTP/email provider configurato e in grado di consegnare il messaggio.
3. URL di redirect della Preview aggiunto alla allow-list Auth, inclusa la destinazione `/nextway-ai.html`.
4. Il trigger di creazione profilo assegna ai nuovi account soltanto il ruolo ordinario previsto dal modello autorizzativo; nessuna assegnazione automatica di `platform_admin`, Owner o membership workspace.

Questa modifica non cambia le impostazioni Auth, SMTP, redirect allow-list, trigger, database o Edge Function del progetto Supabase live. Il progetto NEXTWAY TEST resta sospeso e conservato; non viene riattivato da questa modifica.

## Verifiche

I contratti statici `scripts/test-nextway-self-registration.mjs` e `scripts/test-nextway-registration-approval.mjs` controllano registrazione, conferma email, stato inattivo predefinito, approvazione amministrativa, controlli lato server e blocco delle funzioni protette.

Il test statico non sostituisce una registrazione end-to-end: il collaudo reale resta bloccato finché non esiste un ambiente autorizzato con Confirm email e redirect correttamente configurati.
