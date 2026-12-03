# NEXTWAY — registrazione autonoma con conferma email

## Comportamento applicativo

- Il pannello Connessione centrale espone il comando **Crea account** accanto ad Accedi.
- La registrazione usa Supabase Auth `signUp` e reindirizza il link di conferma alla pagina operativa NEXTWAY della stessa origine.
- La password deve contenere almeno 8 caratteri; non viene salvata nel browser.
- La UI comunica l'invio della richiesta senza rivelare se un indirizzo email sia già registrato.
- Una sessione restituita immediatamente da `signUp` viene chiusa: la registrazione non deve autenticare l'utente senza il passaggio email previsto.
- Accesso, ripristino sessione e operazioni protette richiedono `email_confirmed_at` o `confirmed_at`.
- La registrazione non crea Lead, workspace, membership o ruoli amministrativi dal browser.

## Prerequisiti Supabase Auth per il collaudo

Prima di provare il flusso su una Preview, un amministratore deve verificare nella configurazione Auth del progetto di test:

1. **Confirm email** attivo.
2. SMTP/email provider configurato e in grado di consegnare il messaggio.
3. URL di redirect della Preview aggiunto alla allow-list Auth, inclusa la destinazione `/nextway-ai.html`.
4. Il trigger di creazione profilo assegna ai nuovi account soltanto il ruolo ordinario previsto dal modello autorizzativo; nessuna assegnazione automatica di `platform_admin`, Owner o membership workspace.

Questa modifica non cambia le impostazioni Auth, SMTP, redirect allow-list, trigger, database o Edge Function del progetto Supabase live. Il progetto NEXTWAY TEST resta sospeso e conservato; non viene riattivato da questa modifica.

## Verifiche

Il contratto statico `scripts/test-nextway-self-registration.mjs` controlla la presenza del pulsante, l'uso di `signUp`, il redirect, la gestione della sessione immediata e i controlli di conferma email in login, listener Auth e operazioni protette.

Il test statico non sostituisce una registrazione end-to-end: il collaudo reale resta bloccato finché non esiste un ambiente autorizzato con Confirm email e redirect correttamente configurati.
