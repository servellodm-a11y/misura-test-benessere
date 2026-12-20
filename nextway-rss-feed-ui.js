(function(){
'use strict';
const MAX_QUEUE_ITEMS=100;
let latestItems=[];
let activeClient=null;
let activeUserId='';
let activeWorkspaceId='';
let activeFeedUrl='';
let activeFeedTitle='';

function canonicalUrl(value){
 try{const url=new URL(String(value||''));if(!['http:','https:'].includes(url.protocol)||url.username||url.password)return '';url.hash='';return url.toString();}catch{return '';}
}
function queueStorageKey(){
 if(!activeUserId||!activeWorkspaceId)return '';
 return 'nextway_feed_evidence_review_v1:'+activeUserId+':'+activeWorkspaceId;
}
function readQueue(){
 const key=queueStorageKey();if(!key)return [];
 try{const value=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(value)?value.filter(item=>item&&canonicalUrl(item.url)).slice(0,MAX_QUEUE_ITEMS):[];}catch{return [];}
}
function writeQueue(items){
 const key=queueStorageKey();if(!key)throw new Error('Utente o workspace non disponibile.');
 localStorage.setItem(key,JSON.stringify(items.slice(0,MAX_QUEUE_ITEMS)));
}
function textNode(tag,className,value){
 const node=document.createElement(tag);if(className)node.className=className;node.textContent=String(value??'');return node;
}
function renderQueue(root,status){
 root.replaceChildren();
 const queue=readQueue();
 const heading=textNode('h3','', 'Coda evidenze da verificare · '+queue.filter(item=>item.status!=='reviewed').length+' in attesa');
 root.append(heading);
 const note=textNode('p','muted','Coda locale su questo browser, separata dal CRM e distinta per account e workspace. Non è sincronizzata con altri dispositivi. Le evidenze restano disponibili finché non vengono rimosse; “esaminata” non significa Lead verificato.');
 root.append(note);
 if(!queue.length){root.append(textNode('p','muted','Nessuna evidenza in coda.'));return;}
 queue.forEach((item,index)=>{
  const card=document.createElement('article');card.className='query';
  const state=item.status==='reviewed'?'Esaminata':'Da verificare';
  card.append(textNode('strong','',item.title||'Articolo senza titolo'));
  card.append(textNode('p','muted',state+' · '+(item.published_at||'Data non indicata')+' · '+(item.feed_title||'Feed RSS/Atom')));
  if(item.summary)card.append(textNode('p','',item.summary));
  const link=document.createElement('a');link.href=item.url;link.target='_blank';link.rel='noopener noreferrer';link.textContent='Apri fonte originale';card.append(link);
  const controls=document.createElement('div');controls.className='actions';
  if(item.status!=='reviewed'){
   const reviewed=document.createElement('button');reviewed.type='button';reviewed.className='btn alt';reviewed.textContent='Segna come esaminata';
   reviewed.addEventListener('click',()=>{
    const current=readQueue();const found=current.find(entry=>entry.url===item.url);
    if(found){found.status='reviewed';found.reviewed_at=new Date().toISOString();writeQueue(current);renderQueue(root,status);status.textContent='Evidenza contrassegnata come esaminata. Nessun Lead è stato creato.';}
   });controls.append(reviewed);
  }
  const remove=document.createElement('button');remove.type='button';remove.className='btn alt';remove.textContent='Rimuovi';
  remove.addEventListener('click',()=>{
   const current=readQueue().filter(entry=>entry.url!==item.url);writeQueue(current);renderQueue(root,status);status.textContent='Evidenza rimossa dalla coda locale.';
  });controls.append(remove);card.append(controls);root.append(card);
 });
}
async function resolveContext(workspaceId){
 const api=window.NEXTWAY_CLOUD;if(!api?.active)throw new Error('Sessione NEXTWAY non disponibile.');
 const active=await api.active();const client=active?.c;if(!client)throw new Error('Connessione NEXTWAY non disponibile.');
 const {data,error}=await client.auth.getUser();if(error||!data?.user?.id)throw new Error('Utente non autenticato.');
 activeClient=client;activeUserId=data.user.id;activeWorkspaceId=workspaceId;
}
function mount(){
 const workspaceSelect=document.getElementById('workspace-select');
 if(!workspaceSelect||document.getElementById('nextway-feed-preview'))return;
 const panel=document.createElement('section');panel.id='nextway-feed-preview';panel.className='panel';
 const heading=textNode('h2','', 'Fonti RSS e Atom');
 const intro=textNode('p','muted','Consulta un feed pubblico e visualizza gli articoli disponibili. Seleziona le singole evidenze da sottoporre a revisione: non vengono creati prospect, Lead o contatti.');
 const field=document.createElement('div');field.className='field';
 const label=document.createElement('label');label.htmlFor='nextway-feed-url';label.textContent='URL pubblico del feed';
 const input=document.createElement('input');input.id='nextway-feed-url';input.type='url';input.placeholder='https://esempio.it/feed.xml';input.autocomplete='url';input.required=true;
 field.append(label,input);
 const actions=document.createElement('div');actions.className='actions';
 const button=document.createElement('button');button.type='button';button.className='btn';button.textContent='Leggi feed';
 const addButton=document.createElement('button');addButton.type='button';addButton.className='btn alt';addButton.textContent='Aggiungi selezionati alla revisione';addButton.disabled=true;
 const status=textNode('p','muted','Seleziona un workspace e inserisci l’URL del feed.');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 const results=document.createElement('div');results.id='nextway-feed-results';
 const queueRoot=document.createElement('div');queueRoot.id='nextway-feed-review-queue';
 actions.append(button,addButton);panel.append(heading,intro,field,actions,status,results,queueRoot);
 const anchor=workspaceSelect.closest('section.panel');if(anchor)anchor.insertAdjacentElement('afterend',panel);else document.querySelector('main')?.prepend(panel);

 async function refreshQueue(){
  const workspaceId=workspaceSelect.value;if(!workspaceId){activeUserId='';activeWorkspaceId='';queueRoot.replaceChildren();return;}
  try{await resolveContext(workspaceId);renderQueue(queueRoot,status);}catch(error){queueRoot.replaceChildren();status.textContent='Coda non disponibile: '+String(error?.message||error);}
 }
 workspaceSelect.addEventListener('change',()=>{latestItems=[];results.replaceChildren();addButton.disabled=true;refreshQueue();});
 addButton.addEventListener('click',()=>{
  try{
   const selected=[...results.querySelectorAll('input[data-feed-index]:checked')].map(input=>latestItems[Number(input.dataset.feedIndex)]).filter(Boolean);
   if(!selected.length){status.textContent='Seleziona almeno un articolo.';return;}
   const current=readQueue(),known=new Set(current.map(item=>canonicalUrl(item.url)));
   let added=0;
   selected.forEach(item=>{
    const url=canonicalUrl(item.url);if(!url||known.has(url))return;
    current.unshift({id:url,title:String(item.title||'Articolo senza titolo').slice(0,300),url,summary:String(item.summary||'').slice(0,1200),published_at:String(item.published_at||'').slice(0,80),source_id:String(item.source_id||'').slice(0,300),feed_url:activeFeedUrl,feed_title:activeFeedTitle,status:'pending',created_at:new Date().toISOString(),reviewed_at:null});
    known.add(url);added++;
   });
   writeQueue(current);renderQueue(queueRoot,status);status.textContent=added+' evidenze aggiunte alla coda locale. I duplicati sono stati ignorati; nessun Lead è stato creato.';
   addButton.disabled=true;
  }catch(error){status.textContent='Salvataggio nella coda non riuscito: '+String(error?.message||error);}
 });
 button.addEventListener('click',async()=>{
  const feedUrl=input.value.trim(),workspaceId=workspaceSelect.value;
  if(!workspaceId){status.textContent='Seleziona prima un workspace autorizzato.';workspaceSelect.focus();return;}
  if(!/^https?:\/\//i.test(feedUrl)){status.textContent='Inserisci un URL pubblico http o https valido.';input.focus();return;}
  button.disabled=true;addButton.disabled=true;status.textContent='Lettura del feed in corso…';results.replaceChildren();
  try{
   await resolveContext(workspaceId);
   const {data,error}=await activeClient.functions.invoke('nextway-feed-preview',{body:{workspace_id:workspaceId,feed_url:feedUrl}});
   if(error)throw error;
   if(!data||!Array.isArray(data.items))throw new Error(data?.error||'Risposta del feed non valida.');
   activeFeedUrl=feedUrl;activeFeedTitle=String(data.title||'Feed RSS/Atom').slice(0,300);
   latestItems=data.items.filter(item=>canonicalUrl(item.url));
   const summary=textNode('p','muted',(data.title||'Feed senza titolo')+' · '+data.item_count+' articoli · formato '+String(data.format||'sconosciuto').toUpperCase()+'. Seleziona le evidenze utili.');
   results.append(summary);
   if(!latestItems.length)results.append(textNode('p','muted','Il feed è valido ma non contiene articoli leggibili.'));
   latestItems.forEach((item,index)=>{
    const card=document.createElement('article');card.className='query';
    const selectLabel=document.createElement('label');selectLabel.className='field';
    const checkbox=document.createElement('input');checkbox.type='checkbox';checkbox.dataset.feedIndex=String(index);checkbox.addEventListener('change',()=>{addButton.disabled=!results.querySelector('input[data-feed-index]:checked');});
    selectLabel.append(checkbox,document.createTextNode(' Inserisci questa evidenza nella coda di revisione'));card.append(selectLabel);
    card.append(textNode('strong','',item.title||'Articolo senza titolo'));
    card.append(textNode('p','muted',item.published_at||'Data non indicata'));
    if(item.summary)card.append(textNode('p','',item.summary));
    const link=document.createElement('a');link.href=canonicalUrl(item.url);link.target='_blank';link.rel='noopener noreferrer';link.textContent='Apri fonte originale';card.append(link);results.append(card);
   });
   status.textContent=String(data.note||'Anteprima completata. Nessun dato è stato salvato.');
   renderQueue(queueRoot,status);
  }catch(error){status.textContent='Impossibile leggere il feed: '+String(error?.message||error);}
  finally{button.disabled=false;}
 });
 refreshQueue();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();