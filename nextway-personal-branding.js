(function(){
'use strict';
function init(){
 if(document.getElementById('nw-personal-branding')||window.NEXTWAY_DEMO_MODE)return;
 const anchor=document.querySelector('.wrap')||document.querySelector('main');
 if(!anchor||!window.NEXTWAY_CLOUD)return;
 const section=document.createElement('section');
 section.id='nw-personal-branding';
 section.style.cssText='margin:20px 0;font:14px system-ui;color:#172033';
 section.innerHTML=`
 <style>
 #nw-personal-branding .nwb-card{background:#fff;border:1px solid #dce4ef;border-radius:14px;padding:18px;margin:12px 0}
 #nw-personal-branding .nwb-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
 #nw-personal-branding label{display:block;font-size:13px;font-weight:650;margin:9px 0}
 #nw-personal-branding input,#nw-personal-branding textarea,#nw-personal-branding select{display:block;width:100%;padding:10px;border:1px solid #cbd5e1;border-radius:8px;font:inherit;margin-top:5px}
 #nw-personal-branding textarea{min-height:84px;resize:vertical}
 #nw-personal-branding button{border:0;border-radius:8px;padding:10px 13px;background:#2457d6;color:#fff;font-weight:700;cursor:pointer;margin:8px 6px 0 0}
 #nw-personal-branding button.secondary{background:#edf1f7;color:#24344d}
 #nw-personal-branding .nwb-muted{font-size:12px;color:#657187;line-height:1.5}
 #nw-personal-branding .nwb-status{padding:10px;background:#f2f5fa;border-radius:8px;margin-top:10px;white-space:pre-wrap}
 #nw-personal-branding .nwb-pill{display:inline-block;background:#edf2fa;border-radius:20px;padding:4px 9px;margin:3px;font-size:11px}
 #nw-personal-branding .nwb-post{border-top:1px solid #e6ebf2;padding:12px 0}
 @media(max-width:760px){#nw-personal-branding .nwb-grid{grid-template-columns:1fr}}
 </style>
 <div class="nwb-card">
  <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
   <div><h2 style="margin:0 0 5px">NEXTWAY · Personal Branding</h2><p class="nwb-muted" style="margin:0">Reputazione, contenuti e identità social. Separato dai workspace e dalla gestione commerciale dei Lead.</p></div>
   <span class="nwb-pill">AREA AUTONOMA</span>
  </div>
  <div class="nwb-grid">
   <div>
    <h3>Identità professionale</h3>
    <label>Nome brand<input id="nwb-brand-name" maxlength="120"></label>
    <label>Headline<input id="nwb-headline" maxlength="240"></label>
    <label>Posizionamento<textarea id="nwb-positioning" maxlength="1500"></textarea></label>
    <label>Biografia social<textarea id="nwb-social-bio" maxlength="1000" placeholder="Biografia trasversale, senza riferimenti a prodotti o aziende specifiche"></textarea></label>
   </div>
   <div>
    <h3>Profili e Pagina gestita</h3>
    <label>Facebook personale · URL<input id="nwb-personal-url" type="url"></label>
    <label>Nome Pagina attuale<input id="nwb-page-name" maxlength="120"></label>
    <label>URL Pagina Facebook<input id="nwb-page-url" type="url"></label>
    <label>Nuovo nome proposto per la Pagina<input id="nwb-proposed-page-name" maxlength="120"></label>
    <label>Nuova biografia proposta<textarea id="nwb-proposed-page-bio" maxlength="1000"></textarea></label>
   </div>
  </div>
  <div><strong>Temi editoriali ammessi</strong><div id="nwb-pillars"></div><strong>Esclusioni permanenti per i social</strong><div id="nwb-exclusions"></div></div>
  <button id="nwb-save-settings" type="button">Salva impostazioni Personal Branding</button>
  <button id="nwb-copy-bio" class="secondary" type="button">Copia biografia proposta</button>
  <p id="nwb-settings-status" class="nwb-status" role="status" aria-live="polite">Caricamento configurazione…</p>
 </div>
 <div class="nwb-card">
  <h3 style="margin-top:0">Bozze social · destinazione indipendente</h3>
  <p class="nwb-muted">Ogni bozza è assegnata a un canale preciso. Il sistema non pubblica né invia automaticamente.</p>
  <div class="nwb-grid">
   <label>Destinazione<select id="nwb-destination"><option value="facebook_personal">Facebook · profilo personale</option><option value="facebook_page">Facebook · Pagina gestita</option><option value="linkedin_personal">LinkedIn · profilo personale</option><option value="instagram_personal">Instagram · profilo personale</option></select></label>
   <label>Titolo interno<input id="nwb-title" maxlength="160" placeholder="Titolo per archivio"></label>
  </div>
  <label>Testo contenuto<textarea id="nwb-content" maxlength="5000" placeholder="Esperienza, metodo, leadership, AI, innovazione, tecnologia…"></textarea></label>
  <div class="nwb-grid"><label>Promemoria editoriale (facoltativo)<input id="nwb-scheduled-at" type="datetime-local"></label><label style="display:flex;align-items:center;gap:8px"><input id="nwb-editorial-confirm" type="checkbox" style="width:auto">Confermo: contenuto trasversale, senza aziende, prodotti o temi esclusi.</label></div>
  <button id="nwb-save-draft" type="button">Salva bozza</button>
  <button id="nwb-refresh-posts" class="secondary" type="button">Aggiorna archivio</button>
  <div id="nwb-posts" class="nwb-muted">Nessuna bozza caricata.</div>
  <p id="nwb-post-status" class="nwb-status" role="status" aria-live="polite">Le bozze restano in NEXTWAY finché non decidi di utilizzarle.</p>
 </div>`;
 anchor.insertBefore(section,anchor.firstChild);
 const $=id=>section.querySelector('#'+id);
 let busy=false;
 const pillars=['Esperienza e visione imprenditoriale','Network Marketing professionale e costruzione team','Metodo, formazione e duplicazione','Intelligenza artificiale e agenti AI','CRM, piattaforme e innovazione tecnologica','Leadership, organizzazione e crescita personale'];
 const exclusions=['Promozione di prodotti o aziende specifiche','Salute e prevenzione','Benessere e integratori','Promesse di guadagno o risultati garantiti'];
 function say(id,msg){$(id).textContent=msg;}
 async function context(){const active=await window.NEXTWAY_CLOUD.active();if(!active||!active.c||!active.s||!active.s.user)throw new Error('Accedi a NEXTWAY per utilizzare il Personal Branding.');return active;}
 function values(){return {owner_profile_id:null,brand_name:$('nwb-brand-name').value.trim(),headline:$('nwb-headline').value.trim(),positioning:$('nwb-positioning').value.trim(),social_bio:$('nwb-social-bio').value.trim(),personal_facebook_url:$('nwb-personal-url').value.trim(),managed_page_name:$('nwb-page-name').value.trim(),managed_page_url:$('nwb-page-url').value.trim(),proposed_page_name:$('nwb-proposed-page-name').value.trim(),proposed_page_bio:$('nwb-proposed-page-bio').value.trim(),content_pillars:pillars,excluded_social_topics:exclusions,updated_at:new Date().toISOString()};}
 function fill(row){$('nwb-brand-name').value=row.brand_name||'Domenico Servello';$('nwb-headline').value=row.headline||'Imprenditore nel Network Marketing · Builder internazionale · Formatore · Innovatore';$('nwb-positioning').value=row.positioning||'';$('nwb-social-bio').value=row.social_bio||'';$('nwb-personal-url').value=row.personal_facebook_url||'https://www.facebook.com/profile.php?id=100004907748714';$('nwb-page-name').value=row.managed_page_name||'VITA IN equilibrio';$('nwb-page-url').value=row.managed_page_url||'https://www.facebook.com/profile.php?id=61589129320218&sk=about';$('nwb-proposed-page-name').value=row.proposed_page_name||'Domenico Servello | Network Marketing & Innovazione';$('nwb-proposed-page-bio').value=row.proposed_page_bio||'Oltre 30 anni nel Network Marketing. Condivido esperienze, metodo, formazione e innovazione per aiutare le persone a sviluppare un’attività professionale con il supporto di tecnologia, AI e strumenti concreti. Nessuna promessa facile: competenze, lavoro e crescita condivisa.';}
 function renderTags(id,items){$(id).replaceChildren(...items.map(value=>{const el=document.createElement('span');el.className='nwb-pill';el.textContent=value;return el;}));}
 async function loadSettings(){const {c,s}=await context();const {data,error}=await c.from('nextway_personal_branding_settings').select('*').eq('owner_profile_id',s.user.id).maybeSingle();if(error)throw error;if(data){fill(data);}else{fill({});}renderTags('nwb-pillars',pillars);renderTags('nwb-exclusions',exclusions);say('nwb-settings-status',data?'Configurazione Personal Branding caricata.':'Configurazione iniziale pronta: salva per registrarla nel tuo account.');}
 async function saveSettings(){if(busy)return;busy=true;$('nwb-save-settings').disabled=true;try{const {c,s}=await context();const row=values();row.owner_profile_id=s.user.id;const {error}=await c.from('nextway_personal_branding_settings').upsert(row,{onConflict:'owner_profile_id'});if(error)throw error;say('nwb-settings-status','Impostazioni Personal Branding salvate. Nessuna modifica è stata apportata a Facebook.');}catch(e){say('nwb-settings-status','Salvataggio non riuscito: '+e.message);}finally{busy=false;$('nwb-save-settings').disabled=false;}}
 async function loadPosts(){const {c,s}=await context();const {data,error}=await c.from('nextway_personal_branding_posts').select('*').eq('owner_profile_id',s.user.id).order('created_at',{ascending:false}).limit(30);if(error)throw error;const list=$('nwb-posts');list.replaceChildren();if(!data||!data.length){list.textContent='Nessuna bozza presente.';return;}data.forEach(row=>{const item=document.createElement('article');item.className='nwb-post';const head=document.createElement('strong');head.textContent=(row.destination_label||row.destination)+' · '+(row.status||'draft');item.append(head);if(row.scheduled_at){const when=document.createElement('p');when.className='nwb-muted';when.textContent='Promemoria: '+new Date(row.scheduled_at).toLocaleString('it-IT',{dateStyle:'medium',timeStyle:'short'});item.append(when);}if(row.title){const title=document.createElement('p');title.textContent=row.title;item.append(title);}const body=document.createElement('p');body.textContent=row.content;item.append(body);if(row.status!=='published'&&row.status!=='archived'){const actions=document.createElement('div');const copy=document.createElement('button');copy.className='secondary';copy.textContent='Copia testo';copy.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(row.content);say('nwb-post-status','Testo copiato. Pubblica manualmente sul canale selezionato.');}catch{say('nwb-post-status','Copia non disponibile: seleziona e copia il testo.');}});actions.append(copy);const published=document.createElement('button');published.textContent='Registra come pubblicato';published.addEventListener('click',async()=>{if(!window.confirm('Confermi di aver pubblicato personalmente questo contenuto sul canale selezionato?'))return;try{const {c,s}=await context();const {error}=await c.from('nextway_personal_branding_posts').update({status:'published',published_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq('id',row.id).eq('owner_profile_id',s.user.id);if(error)throw error;await loadPosts();say('nwb-post-status','Pubblicazione registrata manualmente.');}catch(e){say('nwb-post-status','Aggiornamento non riuscito: '+e.message);}});actions.append(published);item.append(actions);}list.append(item);});}
 const blockedSocialTerms=/\b(salute|health|benessere|wellness|prevenzione|integratori|zinzino|balance\s?oil|omega[- ]?3|supplementi|patologie|malattie|diagnosi|terapia|medicale|clinico|nutrizione|alimentazione|fitness|dimagrimento|farmaco|vitamine)\b/i;
 async function saveDraft(){const content=$('nwb-content').value.trim();if(!content){say('nwb-post-status','Inserisci il testo della bozza.');return;}if(blockedSocialTerms.test(content)){say('nwb-post-status','Bozza bloccata: contiene riferimenti esclusi (salute, benessere, prevenzione, prodotti o marchi già riconosciuti).');return;}if(!$('nwb-editorial-confirm').checked){say('nwb-post-status','Conferma che il contenuto è trasversale e non cita aziende, prodotti o temi esclusi.');return;}const rawDate=$('nwb-scheduled-at').value;const scheduledAt=rawDate?new Date(rawDate):null;if(rawDate&&(!Number.isFinite(scheduledAt.getTime())||scheduledAt.getTime()<=Date.now())){say('nwb-post-status','Il promemoria deve avere una data e ora future.');return;}try{const {c,s}=await context();const dest=$('nwb-destination').value;const labels={facebook_personal:'Facebook · profilo personale',facebook_page:'Facebook · Pagina gestita',linkedin_personal:'LinkedIn · profilo personale',instagram_personal:'Instagram · profilo personale'};const {error}=await c.from('nextway_personal_branding_posts').insert({owner_profile_id:s.user.id,destination:dest,destination_label:labels[dest],title:$('nwb-title').value.trim(),content,status:scheduledAt?'scheduled':'draft',scheduled_at:scheduledAt?scheduledAt.toISOString():null});if(error)throw error;$('nwb-content').value='';$('nwb-title').value='';$('nwb-scheduled-at').value='';$('nwb-editorial-confirm').checked=false;await loadPosts();say('nwb-post-status',scheduledAt?'Promemoria editoriale salvato. NEXTWAY non pubblicherà automaticamente.':'Bozza salvata nell’archivio Personal Branding. Nessuna pubblicazione effettuata.');}catch(e){say('nwb-post-status','Salvataggio non riuscito: '+e.message);}}
 $('nwb-save-settings').addEventListener('click',saveSettings);$('nwb-save-draft').addEventListener('click',saveDraft);$('nwb-refresh-posts').addEventListener('click',()=>loadPosts().then(()=>say('nwb-post-status','Archivio aggiornato.')).catch(e=>say('nwb-post-status',e.message)));$('nwb-copy-bio').addEventListener('click',async()=>{try{await navigator.clipboard.writeText($('nwb-proposed-page-bio').value);say('nwb-settings-status','Biografia copiata. Incollala su Facebook solo dopo averla approvata.');}catch{say('nwb-settings-status','Copia non disponibile: seleziona il testo della biografia.');}});
 loadSettings().catch(e=>say('nwb-settings-status',e.message));loadPosts().catch(e=>say('nwb-post-status',e.message));
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();