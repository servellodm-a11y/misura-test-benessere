(function(){
'use strict';
function mount(){
 const workspaceSelect=document.getElementById('workspace-select');
 if(!workspaceSelect||document.getElementById('nextway-feed-preview'))return;
 const panel=document.createElement('section');
 panel.id='nextway-feed-preview';
 panel.className='panel';
 const heading=document.createElement('h2');heading.textContent='Fonti RSS e Atom';
 const intro=document.createElement('p');intro.className='muted';intro.textContent='Consulta un feed pubblico e visualizza gli articoli disponibili. Questa funzione prepara soltanto un’anteprima: non crea prospect, non salva Lead e non avvia contatti.';
 const field=document.createElement('div');field.className='field';
 const label=document.createElement('label');label.htmlFor='nextway-feed-url';label.textContent='URL pubblico del feed';
 const input=document.createElement('input');input.id='nextway-feed-url';input.type='url';input.placeholder='https://esempio.it/feed.xml';input.autocomplete='url';input.required=true;
 field.append(label,input);
 const actions=document.createElement('div');actions.className='actions';
 const button=document.createElement('button');button.type='button';button.className='btn';button.textContent='Leggi feed';
 const status=document.createElement('p');status.className='muted';status.setAttribute('role','status');status.setAttribute('aria-live','polite');status.textContent='Seleziona un workspace e inserisci l’URL del feed.';
 const results=document.createElement('div');results.id='nextway-feed-results';
 actions.append(button);panel.append(heading,intro,field,actions,status,results);
 const anchor=workspaceSelect.closest('section.panel');
 if(anchor)anchor.insertAdjacentElement('afterend',panel);else document.querySelector('main')?.prepend(panel);
 button.addEventListener('click',async()=>{
  const feedUrl=input.value.trim(),workspaceId=workspaceSelect.value;
  if(!workspaceId){status.textContent='Seleziona prima un workspace autorizzato.';workspaceSelect.focus();return;}
  if(!/^https?:\/\//i.test(feedUrl)){status.textContent='Inserisci un URL pubblico http o https valido.';input.focus();return;}
  button.disabled=true;status.textContent='Lettura del feed in corso…';results.replaceChildren();
  try{
   const api=window.NEXTWAY_CLOUD;
   if(!api?.active)throw new Error('Sessione NEXTWAY non disponibile.');
   const {c}=await api.active();
   const {data,error}=await c.functions.invoke('nextway-feed-preview',{body:{workspace_id:workspaceId,feed_url:feedUrl}});
   if(error)throw error;
   if(!data||!Array.isArray(data.items))throw new Error(data?.error||'Risposta del feed non valida.');
   const summary=document.createElement('p');summary.className='muted';
   summary.textContent=(data.title||'Feed senza titolo')+' · '+data.item_count+' articoli · formato '+String(data.format||'sconosciuto').toUpperCase();
   results.append(summary);
   if(!data.items.length){const empty=document.createElement('p');empty.className='muted';empty.textContent='Il feed è valido ma non contiene articoli leggibili.';results.append(empty);}
   data.items.forEach(item=>{
    const card=document.createElement('article');card.className='query';
    const title=document.createElement('strong');title.textContent=String(item.title||'Articolo senza titolo');
    const meta=document.createElement('p');meta.className='muted';meta.textContent=String(item.published_at||'Data non indicata');
    const description=document.createElement('p');description.textContent=String(item.summary||'Nessun riepilogo disponibile');
    const link=document.createElement('a');link.href=String(item.url||'#');link.target='_blank';link.rel='noopener noreferrer';link.textContent='Apri fonte originale';
    card.append(title,meta,description,link);results.append(card);
   });
   status.textContent=String(data.note||'Anteprima completata. Nessun dato è stato salvato.');
  }catch(error){status.textContent='Impossibile leggere il feed: '+String(error?.message||error);}
  finally{button.disabled=false;}
 });
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();