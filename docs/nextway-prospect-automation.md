# NEXTWAY — Flusso prospect automatizzato

## Obiettivo

Ridurre al minimo il lavoro manuale: la piattaforma raccoglie e consolida le evidenze, confronta le identità con archivio e CRM, prepara la revisione in blocco e riprende le operazioni interrotte senza duplicare dati. Il CRM resta protetto da una conferma umana esplicita.

## Regola CRM introdotta in questa revisione

Un prospect non può essere sincronizzato nel CRM se manca anche una sola delle seguenti condizioni:

1. categoria CRM assegnata manualmente: `potential_partner`, `final_customer` o `wellness_professional`;
2. identità individuale impostata esplicitamente su `confirmed`;
3. data di verifica valida nel formato ISO `YYYY-MM-DD`;
4. nome, URL della fonte, fonte ed evidenza pubblica presenti.

La classificazione automatica della ricerca non assegna una categoria CRM e non conferma l'identità. Un prospect non ancora verificato resta nell'archivio locale e non viene inserito nel CRM. La qualificazione commerciale resta un passaggio distinto: per impostare `Qualificato` continuano a essere richiesti identità confermata, punteggio minimo 50 e revisione umana esplicita tramite RPC.

## Automazione già disponibile e da riutilizzare

- Ricerca web autenticata per workspace, segmento e mercato.
- Raccolta di fonti, evidenze e recapiti professionali pubblici quando disponibili.
- Normalizzazione URL e deduplicazione locale.
- Confronto con memoria identità centrale e Lead CRM.
- Archiviazione dei risultati come osservazioni non acquisite.
- Sincronizzazione idempotente, controllo versioni, gestione conflitti e ripresa dei record rimasti dirty.
- Conferma dell'acquisizione nella memoria centrale solo dopo l'effettiva presenza del Lead CRM e i controlli server-side.

## Lavori da completare nella stessa iniziativa

- Coda unica di revisione in blocco: conferma identità, data e categoria dalla stessa vista, con salvataggio atomico e senza aprire ogni scheda.
- Raccolta automatica dei risultati e delle evidenze nel workspace selezionato, senza trasferimenti manuali tra schermate.
- Stato persistente per ogni fase, tentativi e ripresa idempotente dopo refresh/interruzione.
- Preparazione automatica di bozze e follow-up con date suggerite; nessun invio automatico senza autorizzazione.
- Test di regressione per batch, resume, duplicati, errori temporanei e separazione workspace.

## Limiti di questa consegna

Questa revisione applica e testa il blocco CRM per identità non confermate e date di verifica mancanti/non valide. Non dichiara completata la coda batch o l'automazione completa della raccolta: tali parti richiedono implementazione e test dedicati prima di considerare il flusso pronto all'uso.

## Costi e sicurezza

- Nessuna chiamata OpenAI o Tavily eseguita dai test.
- Nessun credito AI o unità di ricerca consumati.
- Nessuna modifica Supabase, Edge Function live, Netlify o produzione.
- Nessun messaggio o invito inviato.
- Le bozze restano soggette ad approvazione umana.
