(function(){
'use strict';
function init(){
 if(document.getElementById('nw-facebook-personal-calendar'))return;
 if(window.NEXTWAY_DEMO_MODE)return;
 const anchor=document.querySelector('.layout');
 if(!anchor)return;
 const root=document.createElement('section');
 root.id='nw-facebook-personal-calendar';
 root.style.cssText='max-width:1480px;margin:18px auto;padding:0 18px;font:14px system-ui;color:#172033';
 root.innerHTML=`
 <style>
 #nw-facebook-personal-calendar .nwf-card{background:#fff;border:1px solid #dce4ef;border-radius:14px;padding:17px;margin:12px 0}
 #nw-facebook-personal-calendar .nwf-grid{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(230px,.7fr);gap:14px}
 #nw-facebook-personal-calendar label{display:block;font-size:13px;font-weight:650;margin:9px 0}
 #nw-facebook-personal-calendar textarea,#nw-facebook-personal-calendar input{display:block;width:100%;padding:10px;border:1px solid #cbd5e1;border-radius:8px;font:inherit;margin-top:5px}
 #nw-facebook-personal-calendar textarea{min-height:120px;resize:vertical}
 #nw-facebook-personal-calendar button{border:0;border-radius:8px;padding:10px 13px;background:#2457d6;color:#fff;font-weight:700;cursor:pointer;margin:8px 6px 0 0}
 #nw-facebook-personal-calendar button.secondary{background:#edf1f7;color:#24344d}
 #nw-facebook-personal-calendar button:disabled{opacity:.55;cursor:wait}
 #nw-facebook-personal-calendar .nwf-muted{font-size:12px;color:#657187;line-height:1.5}
 #nw-facebook-personal-calendar .nwf-status{padding:10px;background:#f2f5fa;border-radius:8px;margin-top:10px;white-space:pre-wrap}
 #nw-facebook-personal-calendar .nwf-post{border-top:1px solid #e6ebf2;padding:13px 0}
 #nw-facebook-personal-calendar .nwf-post p{white-space:pre-wrap;overflow-wrap:anywhere}
 #nw-facebook-personal-calendar .nwf-tag{display:inline-block;padding:4px 8px;border-radius:20px;background:#edf2fa;font-size:11px;font-weight:750}
 @media(max-width:760px){#nw-facebook-personal-calendar .nwf-grid{grid-template-columns:1fr}}
 </style>
 <div class="nwf-card">
  <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
   <div><h2 style="margin:0 0 5px">Facebook personale · Calendario pubblicazioni</h2><p class="nwf-muted" style="margin:0">I post vengono pubblicati manualmente dal tuo profilo personale. NEXTWAY prepara, conserva e segnala la scadenza: non invia post a Facebook.</p></div>
   <span class="nwf-tag">PUBBLICAZIONE MANUALE</span>
  </div>
  <div class="nwf-grid">
   <div>
    <label>Testo del post<textarea id="nwf-content" maxlength="5000" placeholder="Scrivi o incolla il contenuto da pubblicare sul tuo profilo personale…"></textarea></label>
    <label>Data e ora programmate<input id="nwf-scheduled" type="datetime-local"></label>
    <button id="nwf-save-draft" class="secondary" type="button">Salva bozza</button>
    <button id="nwf-schedule" type="button">Programma promemoria</button>
   </div>
   <aside>
    <h3 style="margin:8px 0">Come funziona</h3>
    <p class="nwf-muted">Alla data scelta, il post compare tra quelli da pubblicare. Apri Facebook, incolla il testo e completa la pubblicazione dal tuo profilo. Solo dopo potrai registrare l'esito in NEXTWAY.</p>
    <button id="nwf-open-facebook" class="secondary" type="button">Apri Facebook personale</button>
    <button id="nwf-refresh" class="secondary" type="button">Aggiorna calendario</button>
    <div id="nwf-feedback" class="nwf-status" role="status" aria-live="polite">Accedi a NEXTWAY per utilizzare il calendario.</div>
   </aside>
  </div>
 </div>
 <div class="nwf-card"><h3 style="margin:0 0 8px">Bozze e pubblicazioni programmate</h3><div id="nwf-list" class="nwf-muted">Caricamento in attesa di accesso…</div></div>`;
 anchor.insertAdjacentElement('beforebegin',root);
 const $=id=>root.querySelector('#'+id),say=value=>{$('nwf-feedback').textContent=value};
 const localDate=new Date(Date.now()+60*60*1000);localDate.setMinutes(0,0,0);
 $('nwf-scheduled').value=new Date(localDate.getTime()-localDate.getTimezoneOffset()*60000).toISOString().slice(0,16);
 let busy=false;
 function esc(value){return String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));}
 function dateLabel(value){const d=new Date(value);return Number.isFinite(d.getTime())?new Intl.DateTimeFormat('it-IT',{dateStyle:'medium',timeStyle:'short',timeZone:'Europe/Rome'}).format(d):'Data non valida';}
 async function context(){const api=window.NEXTWAY_CLOUD;if(!api?.active)throw new Error('Connessione centrale non disponibile. Ricarica la pagina.');return api.active();}
 async function load(){
  const {c,s}=await context();
  const {data,error}=await c.from('nextway_facebook_personal_posts').select('id,content,scheduled_at,timezone,status,published_at,created_at').eq('owner_profile_id',s.user.id).order('scheduled_at',{ascending:true}).limit(100);
  if(error)throw error;
  render(data||[]);
 }
 function render(rows){
  const list=$('nwf-list');list.replaceChildren();
  if(!rows.length){list.textContent='Nessun post registrato.';return;}
  rows.forEach(row=>{
   const due=row.status==='scheduled'&&Date.parse(row.scheduled_at)<=Date.now();
   const item=document.createElement('article');item.className='nwf-post';
   const head=document.createElement('div');head.style.cssText='display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap';
   const when=document.createElement('strong');when.textContent=dateLabel(row.scheduled_at);
   const tag=document.createElement('span');tag.className='nwf-tag';tag.textContent=due?'DA PUBBLICARE':row.status==='scheduled'?'PROGRAMMATO':row.status==='published'?'PUBBLICATO':row.status==='cancelled'?'ANNULLATO':'BOZZA';
   head.append(when,tag);item.append(head);
   const body=document.createElement('p');body.textContent=row.content;item.append(body);
   const actions=document.createElement('div');
   if(['draft','scheduled'].includes(row.status)){
    const copy=document.createElement('button');copy.className='secondary';copy.textContent='Copia testo';copy.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(row.content);say('Testo copiato. Apri Facebook e pubblicalo dal tuo profilo personale.');}catch{say('Copia non disponibile: seleziona e copia il testo visualizzato.');}});actions.append(copy);
    const open=document.createElement('button');open.className='secondary';open.textContent='Apri Facebook';open.addEventListener('click',()=>window.open('https://www.facebook.com/','_blank','noopener,noreferrer'));actions.append(open);
    const published=document.createElement('button');published.textContent='Registra come pubblicato';published.addEventListener('click',async()=>{if(!window.confirm('Confermi di aver pubblicato personalmente questo post sul tuo profilo Facebook?'))return;await updateStatus(row.id,'published');});actions.append(published);
    const cancel=document.createElement('button');cancel.className='secondary';cancel.textContent='Annulla';cancel.addEventListener('click',async()=>{if(!window.confirm('Annullare questo promemoria?'))return;await updateStatus(row.id,'cancelled');});actions.append(cancel);
   }
   item.append(actions);list.append(item);
  });
 }
 async function updateStatus(id,status){
  try{const {c,s}=await context();const patch={status,updated_at:new Date().toISOString(),published_at:status==='published'?new Date().toISOString():null};const {error}=await c.from('nextway_facebook_personal_posts').update(patch).eq('id',id).eq('owner_profile_id',s.user.id);if(error)throw error;await load();say(status==='published'?'Pubblicazione registrata.':'Promemoria annullato.');}catch(error){say('Aggiornamento non riuscito: '+error.message);}
 }
 async function save(status){
  if(busy)return;const content=$('nwf-content').value.trim(),raw=$('nwf-scheduled').value;
  if(!content){say('Inserisci il testo del post.');return;}
  const scheduledAt=raw?new Date(raw):new Date();if(!Number.isFinite(scheduledAt.getTime())){say('Data e ora non valide.');return;}
  if(status==='scheduled'&&scheduledAt.getTime()<=Date.now()){say('Per programmare scegli una data futura.');return;}
  busy=true;$('nwf-save-draft').disabled=true;$('nwf-schedule').disabled=true;
  try{const {c,s}=await context();const {error}=await c.from('nextway_facebook_personal_posts').insert({owner_profile_id:s.user.id,content,scheduled_at:scheduledAt.toISOString(),timezone:'Europe/Rome',status});if(error)throw error;$('nwf-content').value='';await load();say(status==='draft'?'Bozza salvata.':'Promemoria programmato. La pubblicazione resta manuale su Facebook.');}
  catch(error){say('Salvataggio non riuscito: '+error.message);}
  finally{busy=false;$('nwf-save-draft').disabled=false;$('nwf-schedule').disabled=false;}
 }
 $('nwf-save-draft').addEventListener('click',()=>save('draft'));
 $('nwf-schedule').addEventListener('click',()=>save('scheduled'));
 $('nwf-refresh').addEventListener('click',()=>load().then(()=>say('Calendario aggiornato.')).catch(error=>say(error.message)));
 $('nwf-open-facebook').addEventListener('click',()=>window.open('https://www.facebook.com/','_blank','noopener,noreferrer'));
 load().then(()=>say('Calendario collegato al tuo account NEXTWAY.')).catch(error=>say(error.message));
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();