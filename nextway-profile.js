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
 #nextway-personal-profile input,#nextway-personal-profile textarea{display:block;width:100%;padding:10px;border:1px solid #cbd5e1;border-radius:8px;font:inherit;margin-top:4px;box-sizing:border-box} #nextway-personal-profile textarea{min-height:110px;resize:vertical}
 #nextway-personal-profile button{border:0;border-radius:8px;padding:10px 13px;background:#2457d6;color:#fff;font-weight:700;cursor:pointer;margin:8px 5px 0 0}
 #nextway-personal-profile .np-muted{color:#657187;font-size:12px}
 #nextway-personal-profile .np-status{padding:9px;background:#f2f5fa;border-radius:8px;margin-top:10px;white-space:pre-wrap}
 @media(max-width:700px){#nextway-personal-profile .np-grid{grid-template-columns:1fr}}
 </style>
 <div class="np-card"><h2 style="margin:0 0 6px">Profilo personale e recapiti</h2>
 <p class="np-muted">Un'unica anagrafica centrale per i riferimenti professionali di NEXTWAY. Il profilo è privato e accessibile solo al tuo account autenticato.</p>
 <form id="np-form"><div class="np-grid">
 <label>Nome visualizzato<input name="display_name" maxlength="120" autocomplete="name"></label>
 <label>Ruolo professionale<input name="professional_role" maxlength="120" placeholder="Es. Networker professionista"></label>
 <label>Attività / organizzazione<input name="organization_name" maxlength="160" placeholder="Nome dell’attività o dell’organizzazione"></label>
 <label>Email professionale<input name="public_email" type="email" maxlength="254" autocomplete="email"></label>
 <label>LinkedIn · URL profilo<input name="linkedin_url" type="url" maxlength="500" placeholder="https://www.linkedin.com/in/..."></label>
 <label>Facebook · URL profilo<input name="facebook_url" type="url" maxlength="500" placeholder="https://www.facebook.com/..."></label>
 <label>Instagram · URL profilo<input name="instagram_url" type="url" maxlength="500" placeholder="https://www.instagram.com/..."></label>
 <label>Sito web pubblico<input name="website_url" type="url" maxlength="500" placeholder="https://www.tuosito.it"></label>
 <label>Calendly · prenotazione Zoom<input name="calendly_url" type="url" maxlength="500" value="https://calendly.com/mimmo_servello"></label>
 <label style="grid-column:1/-1">Presentazione professionale<textarea name="professional_bio" maxlength="1200" placeholder="Descrivi in modo concreto la tua attività, il metodo e le persone che accompagni."></textarea></label>
 <label style="grid-column:1/-1">Firma da usare nelle bozze<textarea name="message_signature" maxlength="500" placeholder="Nome e cognome · ruolo · attività · eventuale recapito pubblico"></textarea></label>
 </div><button id="np-save" type="submit">Salva profilo</button><button id="np-load" type="button" style="background:#edf1f7;color:#24344d">Ricarica dati</button></form>
 <section class="np-card" id="np-draft-preview">
 <h3 style="margin:0 0 6px">Anteprima presentazione e firma</h3>
 <p class="np-muted">Prova la composizione usando il profilo centrale già salvato, senza creare un Lead, registrare attività o inviare messaggi.</p>
 <label style="display:flex;align-items:center;gap:8px;font-weight:600"><input id="np-include-bio" type="checkbox" style="width:auto;margin:0"> Includi anche la presentazione professionale</label>
 <button id="np-generate-preview" type="button">Genera anteprima</button>
 <button id="np-copy-preview" type="button" disabled style="background:#edf1f7;color:#24344d">Copia anteprima</button>
 <textarea id="np-preview-text" rows="10" readonly aria-label="Anteprima del messaggio generato" style="width:100%;margin-top:10px;padding:10px;border:1px solid #cbd5e1;border-radius:8px;font:inherit;white-space:pre-wrap"></textarea>
 <p class="np-muted" id="np-preview-status" role="status" aria-live="polite">Ricarica il profilo centrale e genera l’anteprima.</p>
 </section>
 <div class="np-status" id="np-status" role="status" aria-live="polite">Accedi dalla Connessione centrale per gestire il profilo.</div>
 <p class="np-muted"><strong>Telefono:</strong> non raccolto e non mostrato. <strong>WhatsApp:</strong> nessun numero o collegamento di chiamata pubblicato; la messaggistica resta subordinata a una futura integrazione autorizzata. Il collegamento Calendly sarà utilizzabile per proporre appuntamenti quando il Lead manifesta interesse.</p>
 </div>`;
 header.insertAdjacentElement('afterend',root);
 if(location.hash==='#nextway-personal-profile')root.scrollIntoView({block:'start',behavior:'auto'});
 const form=root.querySelector('#np-form'),status=root.querySelector('#np-status'),save=root.querySelector('#np-save'),loadButton=root.querySelector('#np-load');
 const setStatus=value=>status.textContent=value;
 const previewText=root.querySelector('#np-preview-text'),previewStatus=root.querySelector('#np-preview-status'),includeBio=root.querySelector('#np-include-bio'),generatePreview=root.querySelector('#np-generate-preview'),copyPreview=root.querySelector('#np-copy-preview');
 function generateProfilePreview(){
  const name=String(form.elements.display_name.value||'').trim();
  const role=String(form.elements.professional_role.value||'').trim();
  const organization=String(form.elements.organization_name.value||'').trim();
  const signature=String(form.elements.message_signature.value||'').trim()||[name,role,organization].filter(Boolean).join(' · ');
  const bio=String(form.elements.professional_bio.value||'').trim();
  const greeting=name?'Buongiorno, sono '+name+'.':'Buongiorno,';
  const introduction='Mi occupo di networking e sviluppo di opportunità professionali. Mi farebbe piacere un breve confronto, se il tema è pertinente ai suoi interessi.';
  const sections=[greeting,introduction];
  if(includeBio.checked&&bio)sections.push(bio);
  if(signature)sections.push(signature);
  previewText.value=sections.join('\n\n');
  copyPreview.disabled=!previewText.value;
  previewStatus.textContent='Anteprima generata dai dati attualmente caricati nel profilo. Nessun Lead creato, nessuna attività registrata e nessun messaggio inviato.';
 }
 copyPreview.addEventListener('click',async()=>{
  if(!previewText.value)return;
  try{
   if(navigator.clipboard?.writeText){
    try{await navigator.clipboard.writeText(previewText.value);}
    catch(clipboardError){
     previewText.focus();previewText.select();
     if(!document.execCommand('copy'))throw clipboardError;
    }
   }else{
    previewText.focus();previewText.select();
    if(!document.execCommand('copy'))throw new Error('Copia non disponibile in questo browser.');
   }
   previewStatus.textContent='Anteprima copiata negli appunti. Nessun messaggio è stato inviato.';
  }catch(error){
   previewText.focus();previewText.select();
   previewStatus.textContent='Copia automatica non riuscita. Il testo è selezionato: premi Ctrl+C (o ⌘C su Mac).';
  }
 });
 generatePreview.addEventListener('click',generateProfilePreview);
 includeBio.addEventListener('change',()=>{if(previewText.value)generateProfilePreview();});

 async function load({manual=false}={}){
  if(loadButton.disabled)return;
  loadButton.disabled=true;
  const originalLabel=loadButton.textContent;
  loadButton.textContent=manual?'Caricamento…':'Attendi…';
  setStatus(manual?'Ricaricamento del profilo dal database centrale in corso…':'Caricamento iniziale del profilo dal database centrale…');
  try{
   const api=window.NEXTWAY_CLOUD;if(!api?.getPersonalProfile)throw new Error('Connessione centrale non ancora pronta. Ricarica la pagina tra qualche secondo.');
   const data=await api.getPersonalProfile();
   for(const key of ['display_name','professional_role','organization_name','professional_bio','message_signature','public_email','linkedin_url','facebook_url','instagram_url','website_url','calendly_url'])form.elements[key].value=data[key]||'';
   setStatus(manual?'Profilo ricaricato correttamente dal database centrale.':'Profilo disponibile dal database centrale.');
  }catch(error){
   const message=error&&error.message?error.message:String(error);
   setStatus((manual?'Ricaricamento non riuscito: ':'Caricamento iniziale non riuscito: ')+message);
   throw error;
  }finally{
   loadButton.disabled=false;
   loadButton.textContent=originalLabel;
  }
 }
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