(function(){
'use strict';
function init(){
 if(window.NEXTWAY_DEMO_MODE)return;
 const root=document.getElementById('nw-personal-branding');
 if(!root||root.querySelector('#nwb-meta-connection')||!window.NEXTWAY_CLOUD)return;
 const card=document.createElement('section');
 card.id='nwb-meta-connection';
 card.className='nwb-card';
 card.innerHTML='<h3 style="margin-top:0">Collegamento Meta · Facebook Page e Instagram professionale</h3><p class="nwb-muted">Collega in sola lettura le Pagine Facebook che gestisci e gli account Instagram professionali collegati. Il profilo Facebook personale e gli account Instagram consumer non sono accessibili tramite questo flusso.</p><p class="nwb-muted">In questa fase NEXTWAY legge soltanto l’elenco degli asset gestiti e i permessi concessi. Non pubblica, non modifica post e non legge messaggi.</p><button id="nwb-meta-connect" type="button">Collega account Meta</button> <button id="nwb-meta-refresh" class="secondary" type="button">Aggiorna collegamento</button><div id="nwb-meta-status" class="nwb-status" role="status" aria-live="polite">Verifica collegamento Meta…</div><div id="nwb-meta-assets" class="nwb-guide" aria-live="polite"></div>';
 const identity=root.querySelector('#nwb-identity-guide');
 if(identity)root.insertBefore(card,identity);else root.append(card);
 const status=card.querySelector('#nwb-meta-status');
 const assets=card.querySelector('#nwb-meta-assets');
 async function context(){
  const active=await window.NEXTWAY_CLOUD.active();
  if(!active||!active.c||!active.s||!active.s.user)throw new Error('Accedi a NEXTWAY per gestire i collegamenti social.');
  return active;
 }
 function showAssets(rows){
  assets.replaceChildren();
  if(!rows.length){assets.textContent='Nessuna Pagina Facebook o account Instagram professionale collegato trovato.';return;}
  const heading=document.createElement('strong');heading.textContent='Asset gestiti rilevati';assets.append(heading);
  const list=document.createElement('ul');
  for(const item of rows){
   const li=document.createElement('li');
   const type=item.asset_type==='facebook_page'?'Facebook · Pagina gestita':'Instagram · Account professionale';
   li.textContent=type+' — '+(item.username?'@'+item.username+' · ':'')+item.name;
   if(item.asset_type==='facebook_page'&&Array.isArray(item.page_tasks)&&item.page_tasks.length)li.textContent+=' · attività: '+item.page_tasks.join(', ');
   list.append(li);
  }
  assets.append(list);
 }
 async function load(){
  status.textContent='Lettura dello stato del collegamento…';assets.replaceChildren();
  try{
   const {c}=await context();
   const {data,error}=await c.functions.invoke('nextway-meta-oauth-status',{body:{}});
   if(error)throw error;
   if(!data||data.connected!==true){status.textContent='Meta non collegato. Per iniziare serve la configurazione server dell’app Meta e il relativo redirect OAuth.';showAssets([]);return;}
   const scopes=Array.isArray(data.granted_scopes)?data.granted_scopes:[];
   status.textContent='Collegato'+(data.display_name?' come '+data.display_name:'')+'. Permessi concessi: '+(scopes.join(', ')||'nessuno riportato')+'. Nessuna pubblicazione è abilitata.';
   showAssets(Array.isArray(data.assets)?data.assets:[]);
  }catch(error){status.textContent='Stato Meta non disponibile: '+(error.message||'errore di connessione');}
 }
 card.querySelector('#nwb-meta-connect').addEventListener('click',async()=>{
  const button=card.querySelector('#nwb-meta-connect');button.disabled=true;status.textContent='Preparazione del collegamento Meta…';
  try{
   const {c}=await context();
   const {data,error}=await c.functions.invoke('nextway-meta-oauth-start',{body:{}});
   if(error)throw error;
   if(!data||typeof data.authorization_url!=='string'||!data.authorization_url.startsWith('https://www.facebook.com/'))throw new Error(data?.error||'URL di autorizzazione non valido.');
   window.location.assign(data.authorization_url);
  }catch(error){status.textContent='Collegamento non avviato: '+(error.message||'errore');button.disabled=false;}
 });
 card.querySelector('#nwb-meta-refresh').addEventListener('click',load);
 const result=new URLSearchParams(window.location.search).get('meta_oauth');
 if(result){
  const messages={connected:'Collegamento Meta completato.',authorization_failed:'Autorizzazione Meta non completata.',authorization_state_invalid:'Richiesta scaduta o non valida.',nextway_account_inactive:'Account NEXTWAY non attivo.',server_configuration_missing:'Configurazione server Meta da completare.',token_exchange_failed:'Meta non ha convalidato l’autorizzazione.',asset_discovery_failed:'Non è stato possibile recuperare gli asset gestiti.',connection_storage_failed:'Non è stato possibile salvare il collegamento.'};
  status.textContent=messages[result]||'Esito del collegamento Meta: '+result;
  const clean=new URL(window.location.href);clean.searchParams.delete('meta_oauth');window.history.replaceState({},'',clean.toString());
 }
 load();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();