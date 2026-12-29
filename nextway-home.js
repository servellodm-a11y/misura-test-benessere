(function(){
'use strict';
function init(){
 const config=window.NEXTWAY_PUBLIC_CONFIG;
 const button=document.getElementById('notificationBell');
 const panel=document.getElementById('notificationPanel');
 const content=document.getElementById('notificationContent');
 const countLabel=document.getElementById('notificationCount');
 const requestedArea=new URLSearchParams(location.search).get('area');
 const allowedAreas=['evidence','setter','admin','lead','personal_branding','calendar'];
 const selectedArea=allowedAreas.includes(requestedArea)?requestedArea:'';
 if(!button||!panel||!content)return;
 const setMessage=value=>{content.replaceChildren();const p=document.createElement('p');p.textContent=value;content.append(p);};
 button.addEventListener('click',()=>{const open=panel.hidden;panel.hidden=!open;button.setAttribute('aria-expanded',String(open));if(open)load();});
 if(!config?.supabaseUrl||!config?.supabasePublishableKey||!window.supabase?.createClient){
  setMessage('Connessione centrale non disponibile. Apri Gestione Lead e verifica la configurazione.');
  return;
 }
 const client=window.supabase.createClient(config.supabaseUrl,config.supabasePublishableKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
 const safeTarget=value=>typeof value==='string'&&(/^\/[a-z0-9._-]+\.html(?:#[a-z0-9_-]+)?$/i.test(value)||value==='/area-personal-branding/')?value:'/nextway-ai.html';
 const areaNames={evidence:'Evidenze',setter:'AI Setter',admin:'Amministrazione',lead:'Gestione Lead',crm:'Gestione Lead',personal_branding:'Personal Branding',calendar:'Calendario'};
 const panelTitle=panel.querySelector('strong');
 if(panelTitle&&selectedArea)panelTitle.textContent='Centro notifiche · '+areaNames[selectedArea];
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
   if(!session){location.replace('/nextway-accesso.html');return;}
   const {data:profile,error:profileError}=await client.from('profiles').select('active').eq('id',session.user.id).maybeSingle();
   if(profileError)throw profileError;
   if(profile?.active!==true){countLabel.textContent='0';setMessage('Il profilo non è ancora abilitato alle funzioni operative.');return;}
   let notificationQuery=client.from('nextway_notifications').select('id,owner_profile_id,area,event_type,title,body,target_url,source_table,source_id,created_at,read_at').eq('owner_profile_id',session.user.id);
   if(selectedArea)notificationQuery=selectedArea==='lead'?notificationQuery.in('area',['lead','crm']):notificationQuery.eq('area',selectedArea);
   const {data:rows,error}=await notificationQuery.order('created_at',{ascending:false}).limit(30);
   if(error)throw error;
   const notifications=rows||[];
   const {data:unreadRows,error:unreadError}=await client.from('nextway_notifications').select('area').eq('owner_profile_id',session.user.id).is('read_at',null).limit(500);
   if(unreadError)throw unreadError;
   let countQuery=client.from('nextway_notifications').select('id',{count:'exact',head:true}).eq('owner_profile_id',session.user.id).is('read_at',null);
   if(selectedArea)countQuery=selectedArea==='lead'?countQuery.in('area',['lead','crm']):countQuery.eq('area',selectedArea);
   const {count,error:countError}=await countQuery;
   if(countError)throw countError;
   countLabel.textContent=String(count||0);
   countLabel.setAttribute('aria-label',(count||0)+' notifiche non lette');
   const areas={};(unreadRows||[]).forEach(item=>{areas[item.area]=(areas[item.area]||0)+1;});
   Object.keys(areaNames).filter(area=>area!=='crm').forEach(area=>badgeFor(area,area==='lead'?(areas.lead||0)+(areas.crm||0):(areas[area]||0)));
   content.replaceChildren();
   if(!notifications.length){const empty=document.createElement('p');empty.textContent=selectedArea?'Non ci sono notifiche per quest’area.':'Non ci sono ancora notifiche. Le nuove attività reali compariranno qui.';content.append(empty);}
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
     let destination=safeTarget(item.target_url);
     const params=new URLSearchParams();
     if(item.source_table==='nextway_lead_activities'&&item.source_id){
      const activity=await client.from('nextway_lead_activities').select('lead_id').eq('id',item.source_id).eq('owner_profile_id',session.user.id).maybeSingle();
      if(activity.error){setMessage('Notifica letta, ma non è stato possibile recuperare l’attività CRM: '+activity.error.message);return;}
      if(activity.data?.lead_id){params.set('openLead',activity.data.lead_id);params.set('openActivity',item.source_id);destination='/nextway-ai.html';}
     }else if(item.source_table==='nextway_lead_public_evidence'&&item.source_id){
      const evidence=await client.from('nextway_lead_public_evidence').select('workspace_id').eq('id',item.source_id).eq('created_by',session.user.id).maybeSingle();
      if(evidence.error){setMessage('Notifica letta, ma non è stato possibile recuperare l’evidenza: '+evidence.error.message);return;}
      if(evidence.data?.workspace_id){params.set('evidenceId',item.source_id);params.set('workspaceId',evidence.data.workspace_id);destination='/nextway-evidenze.html';}
     }else if(item.source_table==='nextway_calendly_webhook_events'&&item.source_id){
      params.set('calendlyEventId',item.source_id);destination='/nextway-calendar.html';
     }else if(item.source_table==='nextway_lead_conversion_requests'&&item.source_id){
      params.set('conversionRequestId',item.source_id);destination='/nextway-admin.html';
     }else if(item.source_table==='nextway_personal_branding_posts'&&item.source_id){
      params.set('postId',item.source_id);destination='/area-personal-branding/';
     }else if(['nextway_setter_messages','nextway_setter_appointments','nextway_setter_followups'].includes(item.source_table)&&item.source_id){
      const sourceTable=item.source_table;
      const source=await client.from(sourceTable).select('conversation_id').eq('id',item.source_id).eq('owner_profile_id',session.user.id).maybeSingle();
      if(source.error){setMessage('Notifica letta, ma non è stato possibile recuperare la conversazione AI Setter: '+source.error.message);return;}
      if(source.data?.conversation_id)params.set('setterConversationId',source.data.conversation_id);
      destination='/nextway-ai.html';
     }
     const hashIndex=destination.indexOf('#');
     const hash=hashIndex>=0?destination.slice(hashIndex):'';
     if(hashIndex>=0)destination=destination.slice(0,hashIndex);
     const query=params.toString();location.href=destination+(query?'?'+query:'')+(item.source_table==='nextway_setter_messages'?'#nw-setter':hash);
    });
    row.append(open);content.append(row);
   });
   const refresh=document.createElement('button');refresh.type='button';refresh.className='nextway-notification-refresh';refresh.textContent='Aggiorna notifiche';refresh.addEventListener('click',load);content.append(refresh);
  }catch(error){countLabel.textContent='!';setMessage('Notifiche non disponibili: '+(error?.message||String(error)));}
  finally{button.disabled=false;}
 }
 if(selectedArea){panel.hidden=false;button.setAttribute('aria-expanded','true');}
 load();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();