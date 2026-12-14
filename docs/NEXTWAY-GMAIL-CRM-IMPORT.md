# NEXTWAY — Importazione manuale Gmail nello storico CRM

## Comportamento
- Gmail mantiene lo scope OAuth gmail.readonly; non vengono aggiunti permessi di invio, modifica o creazione bozze.
- La lettura continua a restituire solo thread che contengono messaggi in entrata da indirizzi già associati manualmente ai Lead.
- Ogni thread visualizza un selettore Lead e un comando esplicito **Registra nello storico**.
- L'operatore sceglie il Lead corretto prima di ogni registrazione.
- Nel CRM viene creata un'attività di tipo email con oggetto, mittente, destinatario, data dichiarata, numero messaggi e snippet limitato a 500 caratteri.
- Non viene scaricato o memorizzato il corpo integrale dell'email, né vengono modificati i dati Gmail.
- Il thread ID viene conservato come riferimento tecnico e una chiave univoca per proprietario impedisce importazioni duplicate, anche se si seleziona un altro Lead in un secondo tentativo.
- La timeline CRM etichetta chiaramente la voce come importazione manuale Gmail in sola lettura.

## Rilascio
La migrazione SQL aggiunge due colonne opzionali e un indice univoco parziale a nextway_lead_activities. La migrazione è candidata: non applicarla a Supabase production finché non viene autorizzata separatamente.
