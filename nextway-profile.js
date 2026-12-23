(function(){
'use strict';
function init(){
 if(document.getElementById('nextway-personal-profile'))return;
 const header=document.querySelector('header');if(!header)return;
 const root=document.createElement('section');root.id='nextway-personal-profile';
 root.style.scrollMarginTop='16px';
 root.innerHTML=`<style>
 #nextway-personal-profile{max-width:1160px;margin:18px auto;padding:0 18px;font:14px system-ui;color:#172033}
 #nextway-personal-profile .np-card{background:#fff;border:1px solid #dce4ef;border-radius:12px;padding:16px;margin:12px 0}
 #nextway-personal-profile .np-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
 #nextway-personal-profile label{display:block;font-size:13px;font-weight:650;margin:8px 0}
 #nextway-personal-profile input{display:block;width:100%;padding:10px;border:1px solid #cbd5e1;border-radius:8px;font:inherit;margin-top:4px}
 #nextway-personal-profile button{border:0;border-radius:8px;padding:10px 13px;background:#2457d6;color:#fff;font-weight:700;cursor:pointer;margin:8px 5px 0 0}
 #nextway-personal-profile .np-muted{color:#657187;font-size:12px}
 #nextway-personal-profile .np-status{padding:9px;background:#f2f5fa;border-radius:8px;margin-top:10px;white-space:pre-wrap}
 @media(max-width:700px){#nextway-personal-profile .np-grid{grid-template-columns:1fr}}
 </style>
 <div class="np-card"><h2 style="margin:0 0 6px">Profilo personale e recapiti</h2>
 <p class="np-muted">Un'unica anagrafica centrale per i riferimenti professionali di NEXTWAY. Il profilo è privato e accessibile solo al tuo account autenticato.</p>
 <form id="np-form"><div class="np-grid">
 <label>Nome e cognome<input name="display_name" maxlength="120" autocomplete="name"></label>
 <label>Email professionale<input name="public_email" type="email" maxlength="254" autocomplete="email"></label>
 <label>Ruolo / qualifica professionale<input name="professional_role" maxlength="180" autocomplete="organization-title"></label>
 <label>Città e provincia (facoltative)<input name="professional_city" maxlength="120" autocomplete="address-level2"></label>
 <label>Telefono professionale<input name="professional_phone" type="tel" maxlength="40" autocomplete="tel"></label>
 <label>WhatsApp professionale<input name="professional_whatsapp" type="tel" maxlength="40" placeholder="+39…"></label>
 <label>Presentazione professionale<textarea name="professional_bio" maxlength="1800" rows="4" style="display:block;width:100%;padding:10px;border:1px solid #cbd5e1;border-radius:8px;font:inherit;margin-top:4px"></textarea></label>
 <label>LinkedIn · URL profilo<input name="linkedin_url" type="url" maxlength="500" placeholder="https://www.linkedin.com/in/..."></label>
 <label>Facebook · URL profilo<input name="facebook_url" type="url" maxlength="500" placeholder="https://www.facebook.com/..."></label>
 <label>Instagram · URL profilo<input name="instagram_url" type="url" maxlength="500" placeholder="https://www.instagram.com/..."></label>
 <label>Sito web pubblico<input name="website_url" type="url" maxlength="500" placeholder="https://www.tuosito.it"></label>
 <label>Calendly · prenotazione Zoom<input name="calendly_url" type="url" maxlength="500" value="https://calendly.com/mimmo_servello"></label>
 </div><button id="np-save" type="submit">Salva profilo</button><button id="np-load" type="button" style="background:#edf1f7;color:#24344d">Ricarica dati</button><button id="np-import" type="button" style="background:#edf1f7;color:#24344d">Recupera dati già salvati</button></form>
 <div class="np-status" id="np-status" role="status" aria-live="polite">Accedi dalla Connessione centrale per gestire il profilo.</div>
 <p class="np-muted"><strong>Privacy:</strong> inserisci soltanto recapiti professionali. Il telefono e WhatsApp sono conservati nel profilo privato e non vengono pubblicati automaticamente né usati per inviare messaggi. Il collegamento Calendly sarà utilizzabile per proporre appuntamenti quando il Lead manifesta interesse.</p>
 </div>`;
 header.insertAdjacentElement('afterend',root);
 // Mount the shared NEXTWAY sign-in panel inside the central profile section.
 // The cloud script can initialize before or after this module; both orders are supported.
 const mountAuthPanel=()=>{
  const connection=document.getElementById('nw-cloud');
  if(!connection||!['/area-profilo/','/nextway-profile.html'].includes(location.pathname))return false;
  connection.hidden=false;
  connection.removeAttribute('hidden');
  connection.style.display='block';
  connection.classList.add('nw-auth-only');
  root.insertAdjacentElement('afterbegin',connection);
  return true;
 };
 mountAuthPanel();
 window.addEventListener('nextway:cloud-ready',mountAuthPanel);
 if(['/area-profilo/','/nextway-profile.html'].includes(location.pathname))root.scrollIntoView({block:'start',behavior:'auto'});
 const form=root.querySelector('#np-form'),status=root.querySelector('#np-status'),save=root.querySelector('#np-save'),loadButton=root.querySelector('#np-load'),importButton=root.querySelector('#np-import');
 const setStatus=value=>status.textContent=value;
 async function load({manual=false}={}){
  if(loadButton.disabled)return;
  loadButton.disabled=true;
  const originalLabel=loadButton.textContent;
  loadButton.textContent=manual?'Caricamento…':'Attendi…';
  setStatus(manual?'Ricaricamento del profilo dal database centrale in corso…':'Caricamento iniziale del profilo dal database centrale…');
  try{
   const api=window.NEXTWAY_CLOUD;if(!api?.getPersonalProfile)throw new Error('Connessione centrale non ancora pronta. Ricarica la pagina tra qualche secondo.');
   const data=await api.getPersonalProfile();
   for(const key of ['display_name','public_email','professional_role','professional_city','professional_phone','professional_whatsapp','professional_bio','linkedin_url','facebook_url','instagram_url','website_url','calendly_url'])form.elements[key].value=data[key]||'';
   setStatus(data._exists?(manual?'Profilo ricaricato correttamente dal database centrale.':'Profilo disponibile dal database centrale.'):'Nessun profilo centrale ancora salvato per questo account. Puoi recuperare i dati precedenti oppure compilare il modulo e salvarlo.');
  }catch(error){
   const message=error&&error.message?error.message:String(error);
   setStatus((manual?'Ricaricamento non riuscito: ':'Caricamento iniziale non riuscito: ')+message);
   throw error;
  }finally{
   loadButton.disabled=false;
   loadButton.textContent=originalLabel;
  }
 }
 async function importLegacy(){
  if(importButton.disabled)return;
  importButton.disabled=true;
  try{
   const api=window.NEXTWAY_CLOUD;if(!api?.active)throw new Error('Connessione centrale non disponibile.');
   const {c,s}=await api.active();
   const {data:legacy,error}=await c.from('nextway_personal_branding_settings').select('full_name,professional_role,professional_city,professional_website,professional_email,professional_phone,professional_whatsapp,professional_bio,personal_facebook_url,linkedin_profile_url,instagram_profile_url').eq('owner_profile_id',s.user.id).maybeSingle();
   if(error)throw error;
   if(!legacy){setStatus('Non risultano dati precedenti da recuperare.');return;}
   const map={display_name:'full_name',professional_role:'professional_role',professional_city:'professional_city',professional_phone:'professional_phone',professional_whatsapp:'professional_whatsapp',professional_bio:'professional_bio',public_email:'professional_email',website_url:'professional_website',facebook_url:'personal_facebook_url',linkedin_url:'linkedin_profile_url',instagram_url:'instagram_profile_url'};
   const pending=[];
   for(const [centralKey,legacyKey] of Object.entries(map)){
    const field=form.elements[centralKey],value=String(legacy[legacyKey]||'').trim();
    if(field&&!String(field.value||'').trim()&&value){pending.push({field,value});}
   }
   if(!pending.length){setStatus('Nessun campo centrale vuoto da completare: i dati esistenti sono stati mantenuti.');return;}
   if(!window.confirm('Sono disponibili '+pending.length+' valori dal vecchio Personal Branding. Verranno copiati soltanto nei campi centrali vuoti; nessun dato sarà salvato finché non premi “Salva profilo”. Procedere?'))return;
   pending.forEach(item=>{item.field.value=item.value;});
   setStatus(pending.length+' campi recuperati nel modulo. Controllali e premi “Salva profilo” per confermare il salvataggio.');
  }catch(error){setStatus('Recupero non riuscito: '+(error?.message||String(error)));}
  finally{importButton.disabled=false;}
 }
 importButton.addEventListener('click',importLegacy);
 form.addEventListener('submit',async event=>{
  event.preventDefault();save.disabled=true;setStatus('Salvataggio in corso…');
  try{const data=Object.fromEntries(new FormData(form).entries());await window.NEXTWAY_CLOUD.savePersonalProfile(data);setStatus('Profilo personale salvato in modo sicuro.');}
  catch(error){setStatus('Salvataggio non riuscito: '+error.message);}
  finally{save.disabled=false;}
 });
 loadButton.addEventListener('click',()=>load({manual:true}).catch(()=>{}));
 const api=window.NEXTWAY_CLOUD;if(api?.getPersonalProfile)load().catch(()=>{});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();