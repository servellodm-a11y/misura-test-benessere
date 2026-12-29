(function () {
  'use strict';
  const ENDPOINT = '/functions/v1/nextway-ai-setter';

  function init() {
    if (document.getElementById('nw-setter')) return;
    const cloud = window.NEXTWAY_CLOUD;
    const anchor = document.getElementById('nw-cloud');
    if (!cloud || !anchor) return;

    const panel = document.createElement('section');
    panel.id = 'nw-setter';
    panel.style.cssText = 'max-width:1160px;margin:18px auto;padding:0 18px;font:14px system-ui;color:#172033';
    panel.innerHTML = `
      <style>
        #nw-setter .nwst-box{background:#fff;border:1px solid #dce4ef;border-radius:12px;padding:16px;margin:10px 0}
        #nw-setter .nwst-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
        #nw-setter label{display:block;font-weight:650;font-size:13px;margin:8px 0}
        #nw-setter input,#nw-setter select,#nw-setter textarea{display:block;width:100%;padding:10px;border:1px solid #ccd5e2;border-radius:8px;font:inherit;margin-top:4px}
        #nw-setter input[type=checkbox]{display:inline-block;width:auto;padding:0;margin:0 8px 0 0}
        #nw-setter button{border:0;border-radius:8px;padding:10px 13px;background:#2457d6;color:white;font-weight:700;cursor:pointer;margin:6px 6px 6px 0}
        #nw-setter button.secondary{background:#e8efff;color:#1746a2;border:1px solid #9db6ed}
        #nw-setter button:disabled{opacity:.55;cursor:not-allowed}
        #nw-setter .nwst-muted{color:#657187;font-size:12px}
        #nw-setter .nwst-status{margin:10px 0;padding:10px;background:#f4f7fb;border-radius:8px;white-space:pre-wrap}
        #nw-setter .nwst-draft{display:block;width:100%;box-sizing:border-box;white-space:pre-wrap;overflow-wrap:anywhere;background:#f8faff;border:1px solid #dce4ef;padding:14px;border-radius:8px;min-height:150px;resize:vertical;font:inherit;color:#172033}#nw-setter textarea.nwst-draft{width:100%;min-height:140px;resize:vertical}
        #nw-setter .nwst-message{border:1px solid #dce4ef;border-radius:9px;padding:12px;margin:9px 0;background:#f8fafc}
        #nw-setter .nwst-message[data-direction="outgoing"]{background:#edf4ff}
        #nw-setter .nwst-message p{white-space:pre-wrap;overflow-wrap:anywhere;margin:7px 0}
        @media(max-width:650px){#nw-setter .nwst-grid{grid-template-columns:1fr}}
      </style>
      <div class="nwst-box">
        <h2 style="margin:0 0 6px">NEXTWAY AI Setter</h2>
        <p class="nwst-muted">Crea una scheda prospect e una conversazione, oppure seleziona una conversazione esistente. L'AI prepara una bozza: non invia messaggi.</p>
        <div class="nwst-grid">
          <label>Conversazioni già presenti
            <select id="nwst-conversation"><option value="">Seleziona una conversazione</option></select>
          </label>
          <label>Obiettivo della bozza
            <select id="nwst-goal">
              <option value="first_contact">Primo contatto</option>
              <option value="follow_up">Follow-up</option>
              <option value="reply">Rispondere a un messaggio</option>
              <option value="presentation">Presentare l'opportunità</option>
              <option value="appointment">Proporre un appuntamento</option>
            </select>
          </label>
          <label>Lingua della bozza
            <select id="nwst-language">
              <option value="it">Italiano</option>
              <option value="en">English</option>
            </select>
          </label>
        </div>
        <button id="nwst-refresh" class="secondary" type="button">Aggiorna conversazioni</button>
         <button id="nwst-open-lead" class="secondary" type="button" disabled hidden>Apri scheda Lead collegato</button>
        <button id="nwst-generate" type="button">Genera bozza dalla conversazione selezionata</button>
        <hr style="border:0;border-top:1px solid #e5eaf1;margin:16px 0">
        <h3>Nuovo prospect e prima bozza</h3>
        <form id="nwst-create">
          <label>Workspace operativo
            <select name="workspace_id" id="nwst-workspace">
              <option value="">Nessun workspace — percorso centrale riservato a platform_admin</option>
            </select>
          </label>
          <p class="nwst-muted">Per creare prospect condivisi, seleziona un workspace attivo. La creazione e la generazione richiedono ruolo workspace_owner, workspace_admin, workspace_manager o workspace_member; workspace_viewer è in sola lettura. Senza selezione, soltanto platform_admin può creare record centrali non assegnati.</p>
          <div class="nwst-grid">
            <label>Nome / identificativo pubblico *
              <input name="display_name" maxlength="120" required>
            </label>
            <label>Percorso commerciale *
              <select name="commercial_audience" required>
                <option value="">Seleziona Cliente o Partner</option>
                <option value="customer">Cliente — prodotti, Shop e abbonamenti</option>
                <option value="partner">Partner — kit, attività e piano compensi</option>
              </select>
            </label>
            <label>Categoria del prospect *
              <select name="category" required>
                <option value="">Seleziona categoria</option>
                <option value="potential_partner">Potenziale partner</option>
                <option value="final_customer">Cliente finale</option>
                <option value="wellness_professional">Professionista wellness</option>
              </select>
            </label>
            <label>Fonte / piattaforma *
              <input name="source_name" maxlength="200" placeholder="Es. LinkedIn, Facebook, sito web" required>
            </label>
            <label>URL pubblico verificabile *
              <input name="source_url" type="url" placeholder="https://..." required>
            </label>
          </div>
          <label>Evidenza pubblica e motivo di pertinenza *
            <textarea name="public_evidence" rows="3" maxlength="4000" required></textarea>
          </label>
          <label><input name="identity_confirmed" type="checkbox" required> Confermo di aver verificato personalmente che il profilo e la fonte pubblica corrispondono alla persona o attività corretta.</label>
          <p class="nwst-muted">La conferma registra la verifica umana e la data. Senza questa conferma non viene creato il Lead né avviata la generazione AI.</p>
          <div class="nwst-grid">
            <label>Canale
              <select name="channel">
                <option value="manual">Manuale</option>
                <option value="linkedin">LinkedIn</option>
                <option value="facebook">Facebook</option>
                <option value="whatsapp">WhatsApp</option>
                <option value="email">Email</option>
              </select>
            </label>
            <label>Obiettivo della conversazione
              <input name="objective" maxlength="500" value="Valutare il prospect e preparare il primo contatto">
            </label>
          </div>
          <button id="nwst-create-button" type="submit">Crea conversazione e genera bozza</button>
        </form>
        <div id="nwst-status" class="nwst-status" aria-live="polite">In attesa di accesso Supabase.</div>
      </div>
      <div class="nwst-box">
        <h3 style="margin-top:0">Bozza AI generata</h3>
        <div id="nwst-original-wrap" hidden><p class="nwst-muted"><strong>Testo originale AI</strong></p><div id="nwst-original" class="nwst-draft"></div></div>
        <label for="nwst-draft">Personalizza il messaggio proposto</label>
        <textarea id="nwst-draft" class="nwst-draft" rows="6" maxlength="10000" disabled placeholder="Qui apparirà il testo proposto dall'AI Setter."></textarea>
        <p id="nwst-meta" class="nwst-muted"></p>
        <button id="nwst-save" type="button" disabled>Salva versione personalizzata</button>
        <button id="nwst-copy" class="secondary" type="button" disabled>Copia testo personalizzato</button>
        <button id="nwst-restore" class="secondary" type="button" disabled>Ripristina bozza originale</button>
        <p class="nwst-muted">Il partner può personalizzare la bozza. Ogni versione viene registrata nello storico. La revisione e l'invio restano manuali: NEXTWAY non invia il messaggio.</p>
      </div>
      <div class="nwst-box">
        <h3 style="margin-top:0">Risposte ricevute e follow-up</h3>
        <p class="nwst-muted">Le risposte importate vengono associate alla conversazione. Le proposte di risposta restano bozze da controllare e copiare manualmente: nessun invio automatico.</p>
        <button id="nwst-refresh-messages" class="secondary" type="button">Aggiorna risposte</button>
        <div id="nwst-inbound-messages" aria-live="polite">Seleziona una conversazione per consultare i messaggi.</div>
        <div id="nwst-followups" aria-live="polite" class="nwst-muted">I promemoria di follow-up appariranno qui.</div>
      </div>`;
    anchor.insertAdjacentElement('afterend', panel);
    if (window.location.hash === '#nw-setter') {
      panel.tabIndex = -1;
      window.requestAnimationFrame(() => {
        panel.scrollIntoView({ behavior: 'auto', block: 'start' });
        panel.focus({ preventScroll: true });
      });
    }

    const $ = id => document.getElementById(id);
    const requestedConversationId = new URLSearchParams(window.location.search).get('setterConversationId') || '';
    const say = message => { $('nwst-status').textContent = message; };
    async function loadInboundMessages(conversationId) {
      const target = $('nwst-inbound-messages');
      if (!target) return;
      target.replaceChildren();
      if (!conversationId) {
        target.textContent = 'Seleziona una conversazione per consultare i messaggi.';
        return;
      }
      try {
        const { c, s } = await cloud.active();
        const { data, error } = await c.from('nextway_setter_messages')
          .select('id,direction,content,message_type,ai_generated,created_at,occurred_at,provider,intent_classification,intent_confidence,ai_analysis,ai_draft_status,opt_out_at,source_inbound_message_id,sent_at,approved_by')
          .eq('conversation_id', conversationId)
          .order('created_at', { ascending: true })
          .limit(100);
        if (error) throw error;
        if (!data || !data.length) {
          target.textContent = 'Nessuna risposta o messaggio registrato per questa conversazione.';
          return;
        }
        data.forEach(item => {
          const row = document.createElement('article');
          row.className = 'nwst-message';
          row.dataset.direction = item.direction || 'internal';
          const isDraft = item.direction === 'outgoing' && !item.sent_at && !item.approved_by;
          const heading = document.createElement('strong');
          heading.textContent = item.direction === 'incoming'
            ? 'Risposta ricevuta'
            : isDraft ? 'Bozza follow-up · da approvare' : item.direction === 'outgoing' ? 'Messaggio in uscita' : 'Nota interna';
          const meta = document.createElement('p');
          meta.className = 'nwst-muted';
          meta.textContent = [
            new Date(item.occurred_at || item.created_at).toLocaleString('it-IT'),
            item.provider ? 'Canale: ' + item.provider : '',
            item.intent_classification ? 'Intento: ' + item.intent_classification : '',
            item.ai_draft_status ? 'Stato bozza: ' + item.ai_draft_status : ''
          ].filter(Boolean).join(' · ');
          const body = document.createElement('p');
          body.textContent = String(item.content || '');
          row.append(heading, meta, body);
          if (item.opt_out_at) {
            const warning = document.createElement('p');
            warning.className = 'nwst-muted';
            warning.textContent = 'Richiesta di non essere ricontattato: i follow-up sono soppressi.';
            row.append(warning);
          } else if (isDraft && item.source_inbound_message_id) {
            const copy = document.createElement('button');
            copy.type = 'button';
            copy.className = 'secondary';
            copy.textContent = 'Copia bozza per revisione';
            copy.addEventListener('click', async () => {
              try {
                await navigator.clipboard.writeText(String(item.content || ''));
                say('Bozza copiata. Nessun messaggio è stato inviato.');
              } catch (_) {
                say('Copia non disponibile: seleziona il testo della bozza e copialo manualmente.');
              }
            });
            row.append(copy);
          }
          if (item.direction === 'outgoing' && !item.sent_at && !item.approved_by && !item.opt_out_at) {
            const sent = document.createElement('button');
            sent.type = 'button';
            sent.className = 'secondary';
            sent.textContent = 'Conferma invio manuale';
            sent.addEventListener('click', async () => {
              if (!window.confirm('Confermi di aver inviato manualmente questo testo sul social? NEXTWAY non invierà alcun messaggio.')) return;
              sent.disabled = true;
              try {
                const { c, s } = await cloud.active();
                const sentAt = new Date().toISOString();
                const { data: updated, error: updateError } = await c.from('nextway_setter_messages')
                  .update({ approved_by: s.user.id, sent_at: sentAt, ai_draft_status: 'sent_manually' })
                  .eq('id', item.id)
                  .eq('conversation_id', conversationId)
                  .is('sent_at', null)
                  .is('approved_by', null)
                  .select('id')
                  .maybeSingle();
                if (updateError) throw updateError;
                if (!updated) throw new Error('Il messaggio non risulta più in attesa di conferma.');
                const { error: conversationError } = await c.from('nextway_setter_conversations')
                  .update({ last_message_at: sentAt, updated_at: sentAt })
                  .eq('id', conversationId);
                if (conversationError) throw conversationError;
                const { data: pendingFollowups, error: pendingFollowupsError } = await c.from('nextway_setter_followups')
                  .select('id').eq('conversation_id', conversationId).eq('owner_profile_id', s.user.id).eq('status', 'pending').limit(1);
                if (pendingFollowupsError) throw pendingFollowupsError;
                if (!pendingFollowups || !pendingFollowups.length) {
                  const dueAt = new Date(new Date(sentAt).getTime() + 48 * 60 * 60 * 1000).toISOString();
                  const { error: followupError } = await c.from('nextway_setter_followups').insert({
                    conversation_id: conversationId, owner_profile_id: s.user.id, followup_type: 'follow_up', due_at: dueAt,
                    status: 'pending', instructions: 'Verificare se il contatto ha risposto. Se non ha risposto, valutare un follow-up personalizzato e sottoporlo ad approvazione umana. Nessun invio automatico.'
                  });
                  if (followupError) throw followupError;
                }
                say('Invio manuale registrato. Follow-up di controllo a 48 ore programmato come attività interna. NEXTWAY non ha trasmesso il messaggio.');
                await loadInboundMessages(conversationId);
              } catch (error) {
                say('Conferma non registrata: ' + (error.message || 'errore'));
                sent.disabled = false;
              }
            });
            row.append(sent);
          }
          if (item.ai_analysis && item.ai_analysis.suggested_action) {
            const action = document.createElement('p');
            action.className = 'nwst-muted';
            action.textContent = 'Azione consigliata: ' + String(item.ai_analysis.suggested_action);
            row.append(action);
          }
          target.append(row);
        });
        const followupHost = $('nwst-followups');
        if (followupHost) {
          followupHost.replaceChildren();
          const heading = document.createElement('h4');
          heading.textContent = 'Promemoria follow-up';
          followupHost.append(heading);
          const { data: followups, error: followupReadError } = await c.from('nextway_setter_followups')
            .select('id,followup_type,due_at,status,instructions,notified_at')
            .eq('conversation_id', conversationId)
            .eq('owner_profile_id', s.user.id)
            .order('due_at', { ascending: true })
            .limit(20);
          if (followupReadError) throw followupReadError;
          const latestSentAt = data.reduce((latest, message) => {
            if (message.direction !== 'outgoing' || !message.sent_at) return latest;
            const stamp = new Date(message.sent_at).getTime();
            return Number.isFinite(stamp) && stamp > latest ? stamp : latest;
          }, 0);
          const hasReplyAfterLastSent = latestSentAt > 0 && data.some(message => {
            if (message.direction !== 'incoming') return false;
            const stamp = new Date(message.occurred_at || message.created_at).getTime();
            return Number.isFinite(stamp) && stamp > latestSentAt;
          });
          const hasOptOut = data.some(message => Boolean(message.opt_out_at));
          const stageOf = followup => {
            const match = String(followup.instructions || '').match(/\[NEXTWAY_FOLLOWUP_STAGE:(2|3)\]/);
            return match ? Number(match[1]) : 1;
          };
          const existingStages = new Set((followups || []).map(stageOf));
          if (!followups || !followups.length) {
            const empty = document.createElement('p');
            empty.textContent = 'Nessun follow-up programmato.';
            followupHost.append(empty);
          } else {
            followups.forEach(followup => {
              const card = document.createElement('article');
              card.className = 'nwst-message';
              const title = document.createElement('strong');
              const displayedStage = stageOf(followup);
              const followupLabel = followup.followup_type !== 'follow_up'
                ? 'Attività'
                : displayedStage === 1 ? 'Primo controllo'
                  : displayedStage === 2 ? 'Secondo controllo' : 'Terzo e ultimo controllo';
              title.textContent = followupLabel + ' · ' + followup.status;
              const due = document.createElement('p');
              due.textContent = 'Scadenza: ' + new Date(followup.due_at).toLocaleString('it-IT');
              const notice = document.createElement('p');
              notice.textContent = followup.notified_at
                ? 'Notifica di scadenza inviata il ' + new Date(followup.notified_at).toLocaleString('it-IT')
                : (followup.status === 'pending' ? 'Notifica alla scadenza in attesa.' : 'Nessuna notifica di scadenza.');
              const note = document.createElement('p');
              note.textContent = String(followup.instructions || '').replace(/^\[NEXTWAY_FOLLOWUP_STAGE:[23]\]\s*/, '');
              card.append(title, due, notice, note);
              if (followup.status === 'completed' && followup.followup_type === 'follow_up'
                && !hasReplyAfterLastSent && !hasOptOut) {
                const currentStage = stageOf(followup);
                const nextStage = currentStage + 1;
                if (nextStage <= 3 && !existingStages.has(nextStage)) {
                  const schedule = document.createElement('button');
                  schedule.type = 'button';
                  schedule.className = 'secondary';
                  schedule.textContent = nextStage === 2
                    ? 'Nessuna risposta: programma 2° controllo'
                    : 'Nessuna risposta: programma 3° e ultimo controllo';
                  schedule.addEventListener('click', async () => {
                    if (!window.confirm('Confermi che non è arrivata una risposta e vuoi programmare il controllo successivo? Nessun messaggio sarà inviato.')) return;
                    schedule.disabled = true;
                    try {
                      const { c, s } = await cloud.active();
                      const { data: currentPending, error: pendingError } = await c.from('nextway_setter_followups')
                        .select('id')
                        .eq('conversation_id', conversationId)
                        .eq('owner_profile_id', s.user.id)
                        .eq('status', 'pending')
                        .limit(1);
                      if (pendingError) throw pendingError;
                      if (currentPending && currentPending.length) {
                        throw new Error('Esiste già un promemoria in attesa per questa conversazione.');
                      }
                      const { data: currentStages, error: stagesError } = await c.from('nextway_setter_followups')
                        .select('id,instructions')
                        .eq('conversation_id', conversationId)
                        .eq('owner_profile_id', s.user.id);
                      if (stagesError) throw stagesError;
                      if ((currentStages || []).some(item => stageOf(item) === nextStage)) {
                        throw new Error('Questo controllo risulta già programmato o completato.');
                      }
                      const hoursUntilDue = nextStage === 2 ? 72 : 120;
                      const dueAt = new Date(Date.now() + hoursUntilDue * 60 * 60 * 1000).toISOString();
                      const instruction = nextStage === 2
                        ? '[NEXTWAY_FOLLOWUP_STAGE:2] Secondo controllo: verificare se il contatto ha risposto. Se non ha risposto, valutare un ultimo follow-up personalizzato. Nessun invio automatico.'
                        : '[NEXTWAY_FOLLOWUP_STAGE:3] Terzo e ultimo controllo: verificare la situazione e decidere se archiviare o mantenere il contatto in gestione. Nessun invio automatico.';
                      const { error: insertError } = await c.from('nextway_setter_followups').insert({
                        conversation_id: conversationId,
                        owner_profile_id: s.user.id,
                        followup_type: 'follow_up',
                        due_at: dueAt,
                        status: 'pending',
                        instructions: instruction
                      });
                      if (insertError) throw insertError;
                      say(nextStage === 2
                        ? 'Secondo controllo programmato tra 72 ore. Nessun messaggio è stato inviato.'
                        : 'Terzo e ultimo controllo programmato tra 5 giorni. Nessun messaggio è stato inviato.');
                      await loadInboundMessages(conversationId);
                    } catch (error) {
                      say('Programmazione non riuscita: ' + (error.message || 'errore'));
                      schedule.disabled = false;
                    }
                  });
                  card.append(schedule);
                }
              }
              if (followup.status === 'pending') {
                ['completed', 'cancelled'].forEach(nextStatus => {
                  const action = document.createElement('button');
                  action.type = 'button';
                  action.className = 'secondary';
                  action.textContent = nextStatus === 'completed' ? 'Segna completato' : 'Annulla promemoria';
                  action.addEventListener('click', async () => {
                    action.disabled = true;
                    try {
                      const { data: updated, error: updateError } = await c.from('nextway_setter_followups')
                        .update({ status: nextStatus, completed_at: nextStatus === 'completed' ? new Date().toISOString() : null })
                        .eq('id', followup.id).eq('conversation_id', conversationId).eq('owner_profile_id', s.user.id).eq('status', 'pending')
                        .select('id').maybeSingle();
                      if (updateError) throw updateError;
                      if (!updated) throw new Error('Il promemoria è già stato aggiornato.');
                      say(nextStatus === 'completed' ? 'Follow-up segnato come completato.' : 'Follow-up annullato.');
                      await loadInboundMessages(conversationId);
                    } catch (error) {
                      say('Aggiornamento follow-up non riuscito: ' + (error.message || 'errore'));
                      action.disabled = false;
                    }
                  });
                  card.append(action);
                });
              }
              followupHost.append(card);
            });
          }
        }
      } catch (error) {
        target.textContent = 'Lettura messaggi non riuscita: ' + (error.message || 'errore');
      }
    }
    let lastDraft = '';
    let originalDraft = '';
    let lastDraftMessageId = '';
    let savedDraftContent = '';
    let isGenerating = false;
    let isCreating = false;
    let pendingRequestScope = '';
    let pendingRequestId = '';
    const PENDING_CREATE_KEY = 'nextway_setter_pending_create_v1';
    let pendingCreatedConversationId = '';
    let pendingCreatedGoal = 'first_contact';
    let pendingCreatedOwnerProfileId = '';
    let pendingCreatedLeadPayload = null;
    const PENDING_LEAD_CREATE_KEY = 'nextway_setter_pending_lead_create_v1';
    let pendingLeadCreateRequest = null;

    function isValidLeadCreatePayload(payload) {
      return payload && typeof payload === 'object'
        && typeof payload.display_name === 'string'
        && typeof payload.category === 'string'
        && ['customer','partner'].includes(payload.commercial_audience)
        && typeof payload.source_name === 'string'
        && typeof payload.source_url === 'string'
        && typeof payload.public_evidence === 'string'
        && typeof payload.objective === 'string'
        && typeof payload.channel === 'string'
        && (payload.identity_confirmed === undefined || typeof payload.identity_confirmed === 'boolean')
        && (payload.workspace_id === undefined || payload.workspace_id === null
          || (typeof payload.workspace_id === 'string'
            && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(payload.workspace_id)));
    }

    try {
      const saved = JSON.parse(sessionStorage.getItem(PENDING_LEAD_CREATE_KEY) || 'null');
      if (saved && typeof saved.request_id === 'string'
        && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(saved.request_id)
        && typeof saved.owner_profile_id === 'string'
        && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(saved.owner_profile_id)
        && typeof saved.request_hash === 'string'
        && /^[a-f0-9]{64}$/.test(saved.request_hash)
        && typeof saved.payload_json === 'string') {
        const savedPayload = JSON.parse(saved.payload_json);
        if (isValidLeadCreatePayload(savedPayload)) {
          pendingLeadCreateRequest = {
            owner_profile_id: saved.owner_profile_id,
            request_id: saved.request_id,
            request_hash: saved.request_hash,
            payload_json: saved.payload_json,
            payload: savedPayload
          };
        }
      }
    } catch (_) {
      pendingLeadCreateRequest = null;
    }

    async function sha256Hex(value) {
      if (!window.crypto || !crypto.subtle || !window.TextEncoder) {
        throw new Error('Impossibile creare una chiave sicura per la richiesta. Usa un browser aggiornato e riprova.');
      }
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
      return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
    }

    function restoreLeadCreatePayload(payload) {
      if (!payload || typeof payload !== 'object') return;
      Object.entries(payload).forEach(([name, value]) => {
        const field = $('nwst-create').elements.namedItem(name);
        if (field) {
          if (field.type === 'checkbox') field.checked = value === true;
          else field.value = value ?? '';
        }
      });
    }

    function restorePendingLeadCreateForm() {
      if (pendingLeadCreateRequest) restoreLeadCreatePayload(pendingLeadCreateRequest.payload);
      else if (pendingCreatedLeadPayload) restoreLeadCreatePayload(pendingCreatedLeadPayload);
    }

    async function prepareLeadCreateRequest(payload, ownerProfileId) {
      // Una richiesta sospesa appartiene al profilo che l'ha iniziata.
      if (pendingLeadCreateRequest && pendingLeadCreateRequest.owner_profile_id !== ownerProfileId) {
        throw new Error('Esiste una richiesta sospesa da un altro account. Accedi con il profilo originario per riprenderla.');
      }
      // Se una richiesta precedente non ha ricevuto risposta, si ripete
      // ESATTAMENTE il payload originale con la stessa chiave.
      if (pendingLeadCreateRequest) {
        restorePendingLeadCreateForm();
        return pendingLeadCreateRequest;
      }

      const payloadJson = JSON.stringify(payload);
      const request = {
        owner_profile_id: ownerProfileId,
        request_id: crypto.randomUUID(),
        request_hash: await sha256Hex(payloadJson),
        payload_json: payloadJson,
        payload: payload
      };
      // Persistenza obbligatoria prima della chiamata di rete.
      sessionStorage.setItem(PENDING_LEAD_CREATE_KEY, JSON.stringify({
        owner_profile_id: request.owner_profile_id,
        request_id: request.request_id,
        request_hash: request.request_hash,
        payload_json: request.payload_json
      }));
      pendingLeadCreateRequest = request;
      return request;
    }

    function clearPendingLeadCreateRequest() {
      pendingLeadCreateRequest = null;
      try { sessionStorage.removeItem(PENDING_LEAD_CREATE_KEY); } catch (_) {}
    }

    // Ripristina il contesto dopo un reload: l'ID e l'obiettivo vengono
    // conservati nella sessione del browser, non nei dati cloud condivisi.
    try {
      const savedPending = JSON.parse(sessionStorage.getItem(PENDING_CREATE_KEY) || 'null');
      if (savedPending && typeof savedPending.conversation_id === 'string'
        && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(savedPending.conversation_id)
        && typeof savedPending.owner_profile_id === 'string'
        && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(savedPending.owner_profile_id)
        && ['first_contact', 'follow_up', 'reply', 'presentation', 'appointment'].includes(savedPending.goal)) {
        pendingCreatedConversationId = savedPending.conversation_id;
        pendingCreatedGoal = savedPending.goal;
        pendingCreatedOwnerProfileId = savedPending.owner_profile_id;
        if (typeof savedPending.payload_json === 'string' && savedPending.payload_json) {
          try {
            const savedPayload = JSON.parse(savedPending.payload_json);
            if (isValidLeadCreatePayload(savedPayload)) pendingCreatedLeadPayload = savedPayload;
          } catch (_) {}
        }
      }
    } catch (_) {}

    function persistPendingCreate() {
      if (!pendingCreatedConversationId) return;
      try {
        sessionStorage.setItem(PENDING_CREATE_KEY, JSON.stringify({
          conversation_id: pendingCreatedConversationId,
          goal: pendingCreatedGoal,
          owner_profile_id: pendingCreatedOwnerProfileId,
          payload_json: pendingCreatedLeadPayload ? JSON.stringify(pendingCreatedLeadPayload) : ''
        }));
      } catch (_) {}
    }

    function clearPendingCreate() {
      pendingCreatedConversationId = '';
      pendingCreatedGoal = 'first_contact';
      pendingCreatedOwnerProfileId = '';
      pendingCreatedLeadPayload = null;
      try { sessionStorage.removeItem(PENDING_CREATE_KEY); } catch (_) {}
    }

    function updateCreateButtonLabel() {
      $('nwst-create-button').textContent = pendingCreatedConversationId
        ? 'Riprova generazione sulla conversazione creata'
        : 'Crea conversazione e genera bozza';
    }

    function getIdempotencyKey(conversationId, goal, language) {
      const scope = 'nextway_setter_idem:' + conversationId + ':' + goal + ':' + language;
      if (pendingRequestScope !== scope) {
        pendingRequestScope = scope;
        pendingRequestId = '';
      }
      if (!pendingRequestId) {
        try { pendingRequestId = sessionStorage.getItem(scope) || ''; } catch (_) {}
      }
      if (!pendingRequestId) {
        pendingRequestId = crypto.randomUUID();
        try { sessionStorage.setItem(scope, pendingRequestId); } catch (_) {}
      }
      return pendingRequestId;
    }

    function clearIdempotencyKey(conversationId, goal, language) {
      const scope = 'nextway_setter_idem:' + conversationId + ':' + goal + ':' + language;
      try { sessionStorage.removeItem(scope); } catch (_) {}
      if (pendingRequestScope === scope) pendingRequestId = '';
    }

    async function loadWorkspaces() {
      const { c } = await cloud.active();
      const select = $('nwst-workspace');
      const selected = select.value;
      const { data, error } = await c.from('nextway_workspaces')
        .select('id,name,workspace_key,status')
        .eq('status','active')
        .order('name', { ascending: true });
      if (error) throw error;

      const workspaces = Array.isArray(data) ? data : [];
      select.replaceChildren(new Option(
        workspaces.length ? 'Seleziona il workspace operativo' : 'Nessun workspace — solo platform_admin',
        ''
      ));
      workspaces.forEach(workspace => {
        const label = workspace.name + ' · ' + workspace.workspace_key;
        select.add(new Option(label, workspace.id));
      });
      if (selected && workspaces.some(workspace => workspace.id === selected)) {
        select.value = selected;
      } else if (workspaces.length === 1) {
        select.value = workspaces[0].id;
      }
      if (!workspaces.length) {
        say('Nessun workspace attivo accessibile. Solo platform_admin può creare record centrali non assegnati.');
      }
    }

    async function restorePendingCreatedLeadFromCloud() {
      if (!pendingCreatedConversationId || pendingCreatedLeadPayload) {
        if (pendingCreatedLeadPayload) restoreLeadCreatePayload(pendingCreatedLeadPayload);
        return Boolean(pendingCreatedLeadPayload);
      }
      const { c } = await cloud.active();
      const { data, error } = await c.from('nextway_setter_conversations')
        .select('id,objective,channel,lead:nextway_leads(display_name,category,commercial_audience,source_name,source_url,public_evidence,workspace_id)')
        .eq('id', pendingCreatedConversationId)
        .maybeSingle();
      if (error) throw error;
      const lead = Array.isArray(data?.lead) ? data.lead[0] : data?.lead;
      if (!lead) throw new Error('Lead collegato alla conversazione non trovato. I dati cloud non sono stati modificati.');
      pendingCreatedLeadPayload = {
        display_name: lead.display_name || '',
        category: lead.category || '',
        commercial_audience: lead.commercial_audience || '',
        source_name: lead.source_name || '',
        source_url: lead.source_url || '',
        public_evidence: lead.public_evidence || '',
        objective: data.objective || 'Valutare il prospect e preparare il primo contatto',
        channel: data.channel || 'manual',
        workspace_id: lead.workspace_id || null,
        identity_confirmed: true
      };
      persistPendingCreate();
      restoreLeadCreatePayload(pendingCreatedLeadPayload);
      return true;
    }

    async function loadConversations() {
      const { c } = await cloud.active();
      const { data, error } = await c.from('nextway_setter_conversations')
        .select('id,lead_id,status,objective,channel,lead:nextway_leads(display_name,source_name,source_url,public_evidence)')
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) throw error;
      const select = $('nwst-conversation');
      const openLeadButton = $('nwst-open-lead');
      const available = (data || []).filter(row => {
        const lead = Array.isArray(row.lead) ? row.lead[0] : row.lead;
        const source = String(lead?.source_name || '').trim().toUpperCase();
        const url = String(lead?.source_url || '').trim();
        const evidence = String(lead?.public_evidence || '');
        const technicalTest = source === 'TEST TECNICO NEXTWAY' && url === 'https://example.com/nextway-test' && evidence.includes("Record fittizio creato esclusivamente per verificare il funzionamento tecnico dell'AI Setter. Nessuna persona reale.");
        return !technicalTest && (row.id === requestedConversationId || !['closed', 'archived'].includes(String(row.status || '').toLowerCase()));
      });
      select.replaceChildren(new Option('Seleziona una conversazione', ''));
      available.forEach(row => {
        const lead = Array.isArray(row.lead) ? row.lead[0] : row.lead;
        const label = [lead?.display_name || row.objective || 'Conversazione', row.channel || 'manual', row.status || '', row.id.slice(0, 8)]
          .filter(Boolean).join(' · ');
        select.add(new Option(label, row.id));
      });
      const updateLeadLink = () => {
        const selected = available.find(row => row.id === select.value);
        openLeadButton.hidden = !selected?.lead_id;
        openLeadButton.disabled = !selected?.lead_id;
      };
      select.onchange = () => {
        updateLeadLink();
        loadSavedDraft(select.value).catch(error => say('Impossibile caricare la bozza: ' + error.message));
      };
      openLeadButton.onclick = () => {
        const selected = available.find(row => row.id === select.value);
        if (!selected?.lead_id) return;
        window.location.href = '/nextway-ai.html?openLead=' + encodeURIComponent(selected.lead_id);
      };
      updateLeadLink();
      if (requestedConversationId && available.some(row => row.id === requestedConversationId)) {
        select.value = requestedConversationId;
        updateLeadLink();
        await loadInboundMessages(requestedConversationId);
      }
      const excludedCount = (data || []).length - available.length;
      say(available.length
        ? 'Conversazioni utilizzabili caricate: ' + available.length + '.'
        : excludedCount
          ? 'Trovate ' + excludedCount + ' conversazioni, ma nessuna è utilizzabile: risultano archiviate, chiuse o appartenenti a test tecnici. Puoi creare una nuova conversazione dal modulo qui sotto.'
          : 'Nessuna conversazione presente. Puoi crearne una dal modulo qui sotto.');
      const requestedConversationId = new URLSearchParams(window.location.search).get('setterConversationId');
      if (requestedConversationId) {
        const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestedConversationId);
        const requested = isUuid && available.find(row => row.id === requestedConversationId);
        if (requested) {
          select.value = requested.id;
          updateLeadLink();
          await loadSavedDraft(requested.id);
          say('Conversazione aperta dal Calendario NEXTWAY. La bozza resta non approvata e non inviata.');
        } else {
          say('La conversazione indicata non è disponibile o non è accessibile con questo account.');
        }
      }
    }

    function clearDraftEditor(message) {
      lastDraft = '';
      lastDraftMessageId = '';
      originalDraft = '';
      savedDraftContent = '';
      $('nwst-draft').value = '';
      $('nwst-draft').disabled = true;
      $('nwst-original').textContent = '';
      $('nwst-original-wrap').hidden = true;
      $('nwst-meta').textContent = message || '';
      $('nwst-save').disabled = true;
      $('nwst-copy').disabled = true;
      $('nwst-restore').disabled = true;
    }

    function displaySavedDraft(row) {
      if (!row) {
        clearDraftEditor('Nessuna bozza AI non inviata disponibile per questa conversazione.');
        return;
      }
      lastDraftMessageId = row.id;
      originalDraft = row.original_content || row.content || '';
      lastDraft = row.content || '';
      savedDraftContent = lastDraft;
      $('nwst-original').textContent = originalDraft;
      $('nwst-original-wrap').hidden = false;
      $('nwst-draft').value = lastDraft;
      $('nwst-draft').disabled = false;
      $('nwst-meta').textContent = row.last_edited_at
        ? 'Bozza personalizzata · Autore: ' + (row.last_edited_by || 'non disponibile') + ' · Ultima modifica: ' + new Date(row.last_edited_at).toLocaleString()
        : 'Bozza AI originale · Non approvata · Non inviata';
      $('nwst-save').disabled = true;
      $('nwst-copy').disabled = !lastDraft;
      $('nwst-restore').disabled = !originalDraft;
    }

    async function loadSavedDraft(conversationId) {
      if (!conversationId) {
        clearDraftEditor('Seleziona una conversazione per visualizzare la bozza.');
        return;
      }
      const { c } = await cloud.active();
      const { data, error } = await c.from('nextway_setter_messages')
        .select('id,content,ai_generated,sent_at,original_content,last_edited_by,last_edited_at')
        .eq('conversation_id', conversationId)
        .eq('direction', 'outgoing')
        .eq('ai_generated', true)
        .is('sent_at', null)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      displaySavedDraft(data);
    }

    $('nwst-conversation').addEventListener('change', () => loadInboundMessages($('nwst-conversation').value));
    $('nwst-refresh-messages').addEventListener('click', () => loadInboundMessages($('nwst-conversation').value));

    async function generateDraft(conversationId, goal) {
      if (!conversationId) throw new Error('Seleziona o crea prima una conversazione.');
      if (isGenerating) return;
      isGenerating = true;
      say('Generazione della bozza in corso…');
      $('nwst-generate').disabled = true;
      $('nwst-create-button').disabled = true;
      let keepIdempotencyKey = false;
      try {
        const { s } = await cloud.active();
        const cfg = cloud.getConfig();
        const responseLanguage = $('nwst-language').value === 'en' ? 'en' : 'it';
        const requestId = getIdempotencyKey(conversationId, goal, responseLanguage);
        let response;
        try {
          response = await fetch(cfg.url + ENDPOINT, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': 'Bearer ' + s.access_token,
              'apikey': cfg.key
            },
            body: JSON.stringify({
              conversation_id: conversationId,
              goal: goal,
              response_language_code: responseLanguage,
              request_id: requestId
            })
          });
        } catch (networkError) {
          // The server may have completed and staged a paid generation even if
          // the browser never received the response. Keep the key for recovery.
          keepIdempotencyKey = true;
          throw networkError;
        }
        const payload = await response.json().catch(() => ({}));
        if (!response.ok || !payload.success) {
          // Preserve the key when the outcome may be unknown or the server/provider
          // failed after accepting the request. A retry can recover staged output.
          // Only the explicit already-reserved response clears it and asks for a
          // deliberate new request key after the operator reviews the ledger.
          keepIdempotencyKey = response.ok
            || response.status === 402
            || response.status === 429
            || response.status >= 500
            || (response.status === 409 && payload.error_code !== 'attempt_already_reserved');
          throw new Error(payload.error || ('Errore HTTP ' + response.status));
        }
        clearIdempotencyKey(conversationId, goal, responseLanguage);
        lastDraftMessageId = payload.message_id || '';
        originalDraft = payload.message || '';
        lastDraft = originalDraft;
        savedDraftContent = lastDraft;
        $('nwst-original').textContent = originalDraft;
        $('nwst-original-wrap').hidden = Boolean(!originalDraft);
        $('nwst-draft').value = lastDraft;
        $('nwst-draft').disabled = !lastDraftMessageId;
        $('nwst-meta').textContent = [
          'Strategia: ' + (payload.strategy || '—'),
          'Obiettivo: ' + (payload.objective || '—'),
          'Tono: ' + (payload.tone || '—'),
          'Prossimo passo: ' + (payload.next_step || '—'),
          'Bozza salvata · Non approvata · Non inviata'
        ].join('\n');
        $('nwst-save').disabled = true;
        $('nwst-copy').disabled = !lastDraft;
        say('Bozza generata e salvata. Puoi personalizzarla prima di copiarla. Nessun messaggio è stato inviato.');
      } catch (error) {
        if (!keepIdempotencyKey) {
          const failedLanguage = $('nwst-language').value === 'en' ? 'en' : 'it';
          clearIdempotencyKey(conversationId, goal, failedLanguage);
        }
        throw error;
      } finally {
        isGenerating = false;
        $('nwst-generate').disabled = false;
        $('nwst-create-button').disabled = false;
      }
    }

    const refreshButton = $('nwst-refresh');
    refreshButton.addEventListener('click', async () => {
      if (refreshButton.disabled) return;
      refreshButton.disabled = true;
      refreshButton.textContent = 'Aggiornamento…';
      refreshButton.setAttribute('aria-busy', 'true');
      say('Caricamento conversazioni…');
      try {
        await loadConversations();
      } catch (error) {
        say('Impossibile caricare le conversazioni: ' + error.message);
      } finally {
        refreshButton.disabled = false;
        refreshButton.removeAttribute('aria-busy');
        refreshButton.textContent = 'Aggiorna conversazioni';
      }
    });
    $('nwst-generate').addEventListener('click', async () => {
      try { await generateDraft($('nwst-conversation').value, $('nwst-goal').value); }
      catch (error) { say('Generazione non riuscita: ' + error.message); }
    });
    $('nwst-create').addEventListener('submit', async event => {
      event.preventDefault();
      if (isCreating) return;
      isCreating = true;
      const form = event.currentTarget;
      // Disattiva la validazione HTML automatica: il retry deve poter ripartire
      // anche se form.reset() ha svuotato i campi del nuovo prospect.
      // I campi obbligatori vengono validati manualmente solo nel percorso di creazione.
      form.noValidate = true;
      try {
        if (pendingCreatedConversationId) {
          const { s } = await cloud.active();
          if (pendingCreatedOwnerProfileId !== s.user.id) {
            throw new Error('La conversazione sospesa appartiene a un altro account. Accedi con il profilo originario per riprenderla.');
          }
          $('nwst-create-button').disabled = true;
          await restorePendingCreatedLeadFromCloud();
          await loadConversations();
          $('nwst-conversation').value = pendingCreatedConversationId;
          $('nwst-goal').value = pendingCreatedGoal;
          await generateDraft(pendingCreatedConversationId, pendingCreatedGoal);
          clearPendingCreate();
          clearPendingLeadCreateRequest();
          form.reset();
          updateCreateButtonLabel();
          return;
        }

        const formValues = Object.fromEntries(new FormData(form).entries());
        if (!pendingLeadCreateRequest) {
          const requiredFields = [
            ['display_name', 'nome / identificativo pubblico'],
            ['category', 'categoria del prospect'],
            ['source_name', 'fonte / piattaforma'],
            ['source_url', 'URL pubblico verificabile'],
            ['public_evidence', 'evidenza pubblica']
          ];
          const missing = requiredFields.find(([name]) => !String(formValues[name] || '').trim());
          if (missing) {
            say('Per creare un nuovo prospect, compila il campo obbligatorio: ' + missing[1] + '.');
            const field = form.elements.namedItem(missing[0]);
            if (field) field.focus();
            return;
          }
        }
        if (formValues.identity_confirmed !== 'on') {
          say('Conferma prima la verifica personale dell’identità e della fonte pubblica.');
          const field = form.elements.namedItem('identity_confirmed');
          if (field) field.focus();
          return;
        }
        const values = pendingLeadCreateRequest
          ? { ...pendingLeadCreateRequest.payload, identity_confirmed: true }
          : {
              display_name: formValues.display_name.trim(),
              category: formValues.category,
              commercial_audience: formValues.commercial_audience,
              source_name: formValues.source_name.trim(),
              source_url: formValues.source_url.trim(),
              public_evidence: formValues.public_evidence.trim(),
              objective: formValues.objective.trim() || 'Valutare il prospect e preparare il primo contatto',
              channel: formValues.channel,
              workspace_id: formValues.workspace_id || null,
              identity_confirmed: true
            };
        if (!/^https?:\/\//i.test(values.source_url)) {
          say('Inserisci un URL pubblico http o https valido.');
          return;
        }

        const { c, s } = await cloud.active();
        $('nwst-create-button').disabled = true;
        say(pendingLeadCreateRequest
          ? 'Ripresa della stessa richiesta di creazione…'
          : 'Preparazione della richiesta sicura…');
        const createRequest = await prepareLeadCreateRequest(values, s.user.id);
        say('Creazione prospect e conversazione…');
        const workspaceId = values.workspace_id || null;
        const rpcName = 'nextway_create_lead_with_conversation_commercial_v4';
        const rpcArgs = {
          p_request_id: createRequest.request_id,
          p_request_hash: createRequest.request_hash,
          p_workspace_id: workspaceId,
          p_commercial_audience: values.commercial_audience,
          p_display_name: values.display_name,
          p_category: values.category,
          p_source_name: values.source_name,
          p_source_url: values.source_url,
          p_public_evidence: values.public_evidence,
          p_objective: values.objective,
          p_channel: values.channel,
          p_identity_confirmed: values.identity_confirmed === true
        };
        const { data, error } = await c.rpc(rpcName, rpcArgs);
        if (error) throw error;
        const result = Array.isArray(data) ? data[0] : data;
        if (!result || !result.success || !result.conversation_id) throw new Error((result && result.error) || 'La RPC non ha restituito un ID conversazione.');

        // Conserva l'ID prima di ogni altra operazione: un errore successivo non deve
        // indurre l'utente a creare un secondo Lead/conversazione al retry.
        pendingCreatedConversationId = result.conversation_id;
        pendingCreatedGoal = $('nwst-goal').value;
        pendingCreatedOwnerProfileId = s.user.id;
        pendingCreatedLeadPayload = { ...values };
        persistPendingCreate();
        clearPendingLeadCreateRequest();
        updateCreateButtonLabel();
        say('Prospect e conversazione creati. Preparazione della bozza…');
        await loadConversations();
        $('nwst-conversation').value = pendingCreatedConversationId;
        $('nwst-goal').value = pendingCreatedGoal;
        await generateDraft(pendingCreatedConversationId, pendingCreatedGoal);
        clearPendingCreate();
        form.reset();
        updateCreateButtonLabel();
      } catch (error) {
        say(pendingCreatedConversationId
          ? 'Prospect e conversazione sono già stati creati. La bozza non è ancora pronta: premi “Riprova generazione” per riprendere la stessa conversazione, senza creare duplicati. Dettaglio: ' + error.message
          : 'Creazione non riuscita: ' + error.message);
      } finally {
        isCreating = false;
        $('nwst-create-button').disabled = false;
        updateCreateButtonLabel();
      }
    });
    $('nwst-draft').addEventListener('input', () => {
      const current = $('nwst-draft').value.trim();
      $('nwst-save').disabled = !lastDraftMessageId || !current || current.length > 10000 || current === savedDraftContent;
    });
    $('nwst-save').addEventListener('click', async () => {
      const content = $('nwst-draft').value.trim();
      if (!lastDraftMessageId || !content || content === savedDraftContent) return;
      $('nwst-save').disabled = true;
      try {
        const { c } = await cloud.active();
        const { data, error } = await c.rpc('nextway_update_setter_draft', {
          p_message_id: lastDraftMessageId,
          p_content: content
        });
        if (error) throw error;
        const result = Array.isArray(data) ? data[0] : data;
        if (!result || result.success !== true) throw new Error('Salvataggio della personalizzazione non confermato.');
        lastDraft = content;
        savedDraftContent = content;
        $('nwst-meta').textContent = 'Bozza personalizzata salvata · Revisione registrata · Non approvata · Non inviata';
        $('nwst-copy').disabled = false;
        $('nwst-restore').disabled = !originalDraft;
        say('Personalizzazione salvata. Nessun messaggio è stato inviato.');
      } catch (error) {
        say('Salvataggio della personalizzazione non riuscito: ' + error.message);
      } finally {
        $('nwst-save').disabled = $('nwst-draft').value.trim() === savedDraftContent || !lastDraftMessageId;
      }
    });
    $('nwst-draft').addEventListener('input', () => {
      lastDraft = $('nwst-draft').value;
      $('nwst-copy').disabled = !lastDraft.trim();
    });
    $('nwst-restore').addEventListener('click', () => {
      if (!originalDraft) return;
      $('nwst-draft').value = originalDraft;
      lastDraft = originalDraft;
      $('nwst-copy').disabled = false;
      $('nwst-save').disabled = originalDraft === savedDraftContent;
      say('Bozza originale ripristinata. Salva la modifica per registrarla nello storico.');
    });
    $('nwst-copy').addEventListener('click', async () => {
      const editedDraft = $('nwst-draft').value.trim();
      if (!editedDraft) return;
      try { await navigator.clipboard.writeText(editedDraft); say('Testo personalizzato copiato. L’invio resta manuale.'); }
      catch (_) { say('Copia automatica non disponibile. Seleziona il testo personalizzato e copialo manualmente.'); }
    });

    updateCreateButtonLabel();
    let startupStage = 'authentication';
    cloud.active().then(async ({ s }) => {
      startupStage = 'workspace';
      try { await loadWorkspaces(); }
      catch (error) { say('Impossibile caricare i workspace: ' + (error?.message || String(error))); }
      startupStage = 'conversations';
      await loadConversations();
      startupStage = 'session_restore';
      if ((pendingLeadCreateRequest && pendingLeadCreateRequest.owner_profile_id !== s.user.id)
        || (pendingCreatedConversationId && pendingCreatedOwnerProfileId !== s.user.id)) {
        $('nwst-create').reset();
        say('È presente un’attività sospesa da un altro account. Per proteggere i dati, il modulo non viene ripristinato: accedi con il profilo originario per completarla.');
        return;
      }
      if (pendingLeadCreateRequest) restorePendingLeadCreateForm();
      if (pendingCreatedConversationId) {
        if (!pendingCreatedLeadPayload) {
          try { await restorePendingCreatedLeadFromCloud(); }
          catch (error) { say('Conversazione conservata. Ripristino dei dati del Lead non riuscito: ' + (error?.message || String(error))); }
        } else {
          restoreLeadCreatePayload(pendingCreatedLeadPayload);
        }
        $('nwst-conversation').value = pendingCreatedConversationId;
        $('nwst-goal').value = pendingCreatedGoal;
        say('È presente una conversazione creata in precedenza senza bozza completata. Premi “Riprova generazione” per riprendere la stessa conversazione, senza crearne un’altra.');
      } else if (pendingLeadCreateRequest) {
        say('È presente una richiesta di creazione senza risposta confermata. Il modulo è stato ripristinato: premi di nuovo “Crea conversazione e genera bozza” per ripetere la stessa richiesta senza duplicare il Lead.');
      }
    }).catch(error => {
      const detail = error?.message || String(error || 'errore non specificato');
      if (startupStage === 'authentication') {
        say('Connessione centrale non disponibile per AI Setter. Verifica l’accesso e riprova. Dettaglio: ' + detail);
      } else if (startupStage === 'conversations') {
        say('Account connesso, ma caricamento delle conversazioni non riuscito. I dati non sono stati modificati. Dettaglio: ' + detail);
      } else {
        say('Account connesso, ma ripristino della sessione AI Setter non riuscito. I dati salvati sono conservati. Dettaglio: ' + detail);
      }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();