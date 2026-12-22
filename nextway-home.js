(function(){
'use strict';
function init(){
 const config=window.NEXTWAY_PUBLIC_CONFIG;
 const button=document.getElementById('notificationBell');
 const panel=document.getElementById('notificationPanel');
 const content=document.getElementById('notificationContent');
 const countLabel=document.getElementById('notificationCount');
 if(!button||!panel||!content)return;
 const setMessage=value=>{content.replaceChildren();const p=document.createElement('p');p.textContent=value;content.append(p);};
 button.addEventListener('click',()=>{const open=panel.hidden;panel.hidden=!open;button.setAttribute('aria-expanded',String(open));if(open)load();});
 if(!config?.supabaseUrl||!config?.supabasePublishableKey||!window.supabase?.createClient){
  setMessage('Connessione centrale non disponibile. Apri Gestione Lead e verifica la configurazione.');
  return;
 }
 const client=window.supabase.createClient(config.supabaseUrl,config.supabasePublishableKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
 const safeTarget=value=>typeof value==='string'&&(/^\/[a-z0-9._-]+\.html(?:#[a-z0-9_-]+)?$/i.test(value)||value==='/area-personal-branding/')?value:'/nextway-ai.html';
 const areaNames={evidence:'Evidenze',setter:'AI Setter',admin:'Amministrazione',lead:'Gestione Lead',personal_branding:'Personal Branding'};
 const badgeFor=(area,count)=>{
  document.querySelectorAll('[data-notification-area="'+area+'"]').forEach(tile=>{
   let badge=tile.querySelector('.nextway-area-count');
   if(!badge){badge=document.createElement('span');badge.className='nextway-area-count';tile.append(badge);}
   badge.textContent=String(count);badge.hidden=!count;
   badge.setAttribute('aria-label',count+' notifiche non lette');
  });
 };
 async function load(){
  button.disabled=true;
  try{
   const {data:{session},error:sessionError}=await client.auth.getSession();
   if(sessionError)throw sessionError;
   if(!session){countLabel.textContent='Accedi';setMessage('Accedi da Gestione Lead per consultare le notifiche personali.');return;}
   const {data:profile,error:profileError}=await client.from('profiles').select('active').eq('id',session.user.id).maybeSingle();
   if(profileError)throw profileError;
   if(profile?.active!==true){countLabel.textContent='0';setMessage('Il profilo non è ancora abilitato alle funzioni operative.');return;}
   const {data:rows,error}=await client.from('nextway_notifications').select('id,area,event_type,title,body,target_url,created_at,read_at').eq('owner_profile_id',session.user.id).order('created_at',{ascending:false}).limit(30);
   if(error)throw error;
   const notifications=rows||[];
   const unread=notifications.filter(item=>!item.read_at);
   const {count,error:countError}=await client.from('nextway_notifications').select('id',{count:'exact',head:true}).eq('owner_profile_id',session.user.id).is('read_at',null);
   if(countError)throw countError;
   countLabel.textContent=String(count||0);
   countLabel.setAttribute('aria-label',(count||0)+' notifiche non lette');
   const areas={};unread.forEach(item=>{areas[item.area]=(areas[item.area]||0)+1;});
   Object.keys(areaNames).forEach(area=>badgeFor(area,areas[area]||0));
   content.replaceChildren();
   if(!notifications.length){const empty=document.createElement('p');empty.textContent='Non ci sono ancora notifiche. Le nuove attività reali compariranno qui.';content.append(empty);}
   else notifications.forEach(item=>{
    const row=document.createElement('article');row.className='nextway-notification'+(item.read_at?' is-read':'');
    const open=document.createElement('button');open.type='button';open.className='nextway-notification-open';
    const title=document.createElement('strong');title.textContent=item.title||'Notifica NEXTWAY';
    const meta=document.createElement('span');meta.className='nextway-notification-meta';meta.textContent=(areaNames[item.area]||'NEXTWAY')+' · '+new Date(item.created_at).toLocaleString('it-IT',{dateStyle:'short',timeStyle:'short'});
    const body=document.createElement('span');body.textContent=item.body||'';
    open.append(title,meta,body);open.addEventListener('click',async()=>{
     if(!item.read_at){
      const {error:updateError}=await client.from('nextway_notifications').update({read_at:new Date().toISOString()}).eq('id',item.id).eq('owner_profile_id',session.user.id);
      if(updateError){setMessage('Non è stato possibile aggiornare lo stato della notifica: '+updateError.message);return;}
     }
     location.href=safeTarget(item.target_url);
    });
    row.append(open);content.append(row);
   });
   const refresh=document.createElement('button');refresh.type='button';refresh.className='nextway-notification-refresh';refresh.textContent='Aggiorna notifiche';refresh.addEventListener('click',load);content.append(refresh);
  }catch(error){countLabel.textContent='!';setMessage('Notifiche non disponibili: '+(error?.message||String(error)));}
  finally{button.disabled=false;}
 }
 load();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();