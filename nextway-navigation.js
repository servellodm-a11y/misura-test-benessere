(function(){
'use strict';
function init(){
 if(document.getElementById('nextway-global-navigation'))return;
 const header=document.querySelector('body > header');
 if(!header)return;
 const nav=document.createElement('nav');
 nav.id='nextway-global-navigation';
 nav.setAttribute('aria-label','Navigazione principale NEXTWAY');
 nav.innerHTML=`
 <style>
 #nextway-global-navigation{position:relative;max-width:1160px;margin:12px auto 0;padding:10px 16px;display:flex;flex-wrap:wrap;gap:8px;align-items:center;background:#fff;border:1px solid #dce4ef;border-radius:12px}
 #nextway-global-navigation a{display:inline-block;padding:8px 11px;border-radius:8px;background:#edf2fa;color:#233650;text-decoration:none;font:600 13px system-ui}
 #nextway-global-navigation a[aria-current="page"]{background:#e2eaff;color:#173f9d}
 #nextway-global-navigation a:focus-visible{outline:3px solid #6b91ed;outline-offset:2px}
 #nw-notification-control{margin-left:auto;position:relative}
 #nw-notification-toggle{border:1px solid #cbd6e5;background:#fff;color:#20324b;border-radius:9px;padding:8px 11px;font:700 13px system-ui;cursor:pointer}
 #nw-notification-count{display:inline-block;min-width:20px;margin-left:5px;padding:2px 6px;border-radius:12px;background:#2457d6;color:#fff;text-align:center}
 #nw-notification-panel{position:absolute;right:0;top:calc(100% + 8px);z-index:1000;width:min(390px,calc(100vw - 32px));max-height:70vh;overflow:auto;background:#fff;border:1px solid #dce4ef;border-radius:12px;box-shadow:0 12px 32px rgba(20,35,60,.18);padding:12px;color:#172033}
 #nw-notification-panel[hidden]{display:none}
 #nw-notification-panel h3{margin:0;font:700 15px system-ui}
 #nw-notification-panel button{cursor:pointer}
 .nw-notification-item{display:block;width:100%;text-align:left;border:0;border-top:1px solid #e8edf4;background:#fff;padding:11px 4px;color:#172033}
 .nw-notification-item.unread{background:#f3f6ff}
 .nw-notification-item strong{display:block;font:700 13px system-ui}
 .nw-notification-item small{display:block;color:#657187;font:12px system-ui;margin-top:4px}
 #nw-notification-status{font:12px system-ui;color:#657187;margin:8px 0}
 @media(max-width:600px){#nextway-global-navigation{margin:8px 10px 0;padding:8px;gap:6px}#nextway-global-navigation a{font-size:12px;padding:8px}#nw-notification-control{margin-left:0}}
 </style>
 <a href="/nextway-ai.html">Gestione Lead</a>
 <a href="/nextway-motore-ricerca.html">Motore ricerca</a>
 <a href="/nextway-ricerca.html">Ricerca assistita</a>
 <a href="/nextway-analisi.html">Analisi Lead</a>
 <a href="/nextway-evidenze.html">Evidenze</a>
 <a href="/nextway-dashboard.html">Dashboard</a>
 <a href="/nextway-ai.html#nextway-personal-profile">Profilo e recapiti</a>
 <a href="/nextway-ai.html#nw-setter">Comunicazioni / AI Setter</a>
 <a href="/nextway-admin.html">Amministrazione</a>
 <div id="nw-notification-control">
  <button id="nw-notification-toggle" type="button" aria-expanded="false" aria-controls="nw-notification-panel">Notifiche <span id="nw-notification-count">0</span></button>
  <section id="nw-notification-panel" hidden aria-label="Centro notifiche">
   <div style="display:flex;align-items:center;justify-content:space-between;gap:8px"><h3>Centro notifiche</h3><button id="nw-notification-read-all" type="button" style="border:0;background:#edf2fa;border-radius:7px;padding:6px 8px;color:#233650;font:600 11px system-ui">Segna tutte come lette</button></div>
   <p id="nw-notification-status" role="status">Apri per caricare le notifiche.</p>
   <div id="nw-notification-list"></div>
  </section>
 </div>`;
 const current=location.pathname;
 nav.querySelectorAll('a').forEach(link=>{
  const target=new URL(link.href,location.href);
  if(target.pathname===current && (!target.hash || document.querySelector(target.hash)))link.setAttribute('aria-current','page');
 });
 const toggle=nav.querySelector('#nw-notification-toggle');
 const panel=nav.querySelector('#nw-notification-panel');
 const list=nav.querySelector('#nw-notification-list');
 const count=nav.querySelector('#nw-notification-count');
 const noteStatus=nav.querySelector('#nw-notification-status');
 const readAll=nav.querySelector('#nw-notification-read-all');
 let notificationRows=[];
 const areaNames={setter:'AI Setter',editorial:'Personal Branding',lead:'Gestione Lead',crm:'Attività CRM',calendar:'Calendario',system:'Sistema'};
 const safeTarget=value=>{const raw=String(value||'').trim();if(!raw.startsWith('/')||raw.startsWith('//')||raw.includes('\\'))return '/nextway-ai.html';try{const url=new URL(raw,location.origin);return url.origin===location.origin?url.pathname+url.search+url.hash:'/nextway-ai.html';}catch{return '/nextway-ai.html';}};
 function refreshCount(){const unread=notificationRows.filter(row=>!row.read_at).length;count.textContent=String(unread);count.setAttribute('aria-label',unread+' notifiche non lette');}
 function renderNotifications(){
  list.replaceChildren();refreshCount();
  if(!notificationRows.length){const empty=document.createElement('p');empty.className='small';empty.textContent='Nessuna notifica disponibile.';list.append(empty);return;}
  notificationRows.forEach(row=>{
   const button=document.createElement('button');button.type='button';button.className='nw-notification-item'+(row.read_at?'':' unread');
   const title=document.createElement('strong');title.textContent=row.title||'Notifica NEXTWAY';
   const body=document.createElement('small');body.textContent=(areaNames[row.area]||row.area||'NEXTWAY')+' · '+String(row.body||'').slice(0,320);
   const date=document.createElement('small');date.textContent=row.created_at?new Date(row.created_at).toLocaleString('it-IT'):'';
   button.append(title,body,date);
   button.addEventListener('click',async()=>{
    try{if(!row.read_at){const api=window.NEXTWAY_CLOUD;if(!api?.markNotificationRead)throw new Error('Servizio notifiche non ancora pronto.');await api.markNotificationRead(row.id);row.read_at=new Date().toISOString();refreshCount();}
     location.href=safeTarget(row.target_url);
    }catch(error){noteStatus.textContent='Apertura non riuscita: '+error.message;}
   });
   list.append(button);
  });
 }
 async function loadNotifications(){
  const api=window.NEXTWAY_CLOUD;
  if(!api?.getNotifications){noteStatus.textContent='Connessione NEXTWAY non ancora pronta. Riprova tra qualche secondo.';return;}
  noteStatus.textContent='Caricamento notifiche…';
  try{notificationRows=await api.getNotifications(60);renderNotifications();noteStatus.textContent=notificationRows.length+' notifiche caricate.';}
  catch(error){noteStatus.textContent='Notifiche non disponibili: '+error.message;list.replaceChildren();}
 }
 window.addEventListener('nextway:session-ready',()=>{if(!panel.hidden)loadNotifications();});
 toggle.addEventListener('click',async()=>{const open=panel.hidden;panel.hidden=!open;toggle.setAttribute('aria-expanded',String(open));if(open)await loadNotifications();});
 readAll.addEventListener('click',async()=>{try{const api=window.NEXTWAY_CLOUD;if(!api?.markAllNotificationsRead)throw new Error('Servizio notifiche non ancora pronto.');await api.markAllNotificationsRead();notificationRows.forEach(row=>{if(!row.read_at)row.read_at=new Date().toISOString();});renderNotifications();noteStatus.textContent='Tutte le notifiche sono state segnate come lette.';}catch(error){noteStatus.textContent='Aggiornamento non riuscito: '+error.message;}});
 document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!panel.hidden){panel.hidden=true;toggle.setAttribute('aria-expanded','false');toggle.focus();}});
 header.insertAdjacentElement('afterend',nav);

}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();