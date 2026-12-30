(function(){
'use strict';
function currentArea(){
 const path=location.pathname;
 if(path==='/area-personal-branding/'||path==='/area-personal-branding')return 'personal_branding';
 if(path==='/nextway-evidenze.html')return 'evidence';
 if(path==='/nextway-admin.html')return 'admin';
 if(path==='/nextway-ai.html'&&location.hash==='#nw-setter')return 'setter';
 if(path==='/nextway-calendar.html')return 'calendar';
 if(['/nextway-ai.html','/nextway-dashboard.html','/nextway-calendar.html','/nextway-analisi.html','/nextway-ricerca.html','/nextway-motore-ricerca.html'].includes(path))return 'lead';
 return '';
}
function init(){
 if(document.getElementById('nextway-global-navigation'))return;
 const header=document.querySelector('body > header');
 if(!header)return;
 const nav=document.createElement('nav');
 nav.id='nextway-global-navigation';
 nav.setAttribute('aria-label','Navigazione principale NEXTWAY');
 nav.innerHTML=`
 <style>
 #nextway-global-navigation{position:sticky;top:0;z-index:1000;width:min(1160px,calc(100% - 36px));margin:0 auto 12px;padding:10px 12px;display:flex;flex-wrap:wrap;gap:7px;align-items:center;background:#fff;border:1px solid #dce4ef;border-radius:0 0 12px 12px;box-shadow:0 5px 16px #172a4512}
 #nextway-global-navigation a{display:inline-flex;align-items:center;gap:5px;white-space:nowrap;padding:8px 10px;border-radius:8px;background:#edf2fa;color:#233650;text-decoration:none;font:600 12px system-ui}
 #nextway-global-navigation a[aria-current="page"]{background:#e2eaff;color:#173f9d;box-shadow:inset 0 0 0 1px #b8cafa}
 #nextway-global-navigation a:focus-visible{outline:3px solid #6b91ed;outline-offset:2px}
 #nextway-global-navigation .nextway-area-count{display:inline-flex;align-items:center;justify-content:center;min-width:18px;height:18px;padding:0 5px;border-radius:20px;background:#b42318;color:#fff;font-size:10px;font-weight:800}
 #nextway-global-navigation .nextway-area-count[hidden]{display:none}
 #nextway-global-navigation .nextway-area-bell{margin-left:auto;background:#fff;border:1px solid #b8cbed;color:#173f9d}
 @media(max-width:760px){#nextway-global-navigation{width:100%;margin:0 0 10px;padding:8px 10px;border-radius:0;flex-wrap:nowrap;overflow-x:auto;overscroll-behavior-x:contain}#nextway-global-navigation a{font-size:12px;padding:8px 9px;flex:0 0 auto}#nextway-global-navigation .nextway-area-bell{margin-left:0}}
 </style>
 <a href="/nextway-home.html">Home</a>
 <a href="/nextway-ai.html" data-notification-area="lead">Gestione Lead</a>
 <a href="/nextway-motore-ricerca.html" data-notification-area="lead">Motore ricerca</a>
 <a href="/nextway-ricerca.html" data-notification-area="lead">Ricerca assistita</a>
 <a href="/nextway-analisi.html" data-notification-area="lead">Analisi Lead</a>
 <a href="/nextway-evidenze.html" data-notification-area="evidence">Evidenze</a>
 <a href="/nextway-dashboard.html" data-notification-area="lead">Dashboard</a>
 <a href="/nextway-calendar.html" data-notification-area="calendar">Calendario</a>
 <a href="/area-personal-branding/" data-notification-area="personal_branding">Personal Branding</a>
 <a href="/area-profilo/">Profilo e recapiti</a>
 <a href="/nextway-ai.html#nw-setter" data-notification-area="setter">Comunicazioni / AI Setter</a>
 <a href="/nextway-admin.html" data-notification-area="admin">Amministrazione</a>`;
 const area=currentArea();
 if(area){
  const bell=document.createElement('a');
  bell.className='nextway-area-bell';
  bell.href='/nextway-home.html?area='+encodeURIComponent(area);
  bell.id='nextway-area-notifications';
  bell.setAttribute('aria-label','Apri le notifiche di '+({lead:'Gestione Lead',evidence:'Evidenze',setter:'AI Setter',admin:'Amministrazione',personal_branding:'Personal Branding',calendar:'Calendario'}[area]||'questa area'));
  bell.textContent='🔔 Notifiche ';
  const count=document.createElement('span');
  count.className='nextway-area-count';
  count.textContent='…';
  bell.append(count);
  nav.append(bell);
 }
 const currentPath=location.pathname,currentHash=location.hash;
 nav.querySelectorAll('a:not(.nextway-area-bell)').forEach(link=>{
  const target=new URL(link.href,location.href);
  if(target.pathname!==currentPath)return;
  if(target.hash){if(target.hash===currentHash)link.setAttribute('aria-current','page');}
  else if(!currentHash)link.setAttribute('aria-current','page');
 });
 header.insertAdjacentElement('afterend',nav);
 const areaNames={evidence:'Evidenze',setter:'AI Setter',admin:'Amministrazione',lead:'Gestione Lead',crm:'Gestione Lead',personal_branding:'Personal Branding',editorial:'Personal Branding',calendar:'Calendario'};
 const badgeFor=(key,total)=>{
  nav.querySelectorAll('[data-notification-area="'+key+'"]').forEach(link=>{
   let badge=link.querySelector('.nextway-area-count');
   if(!badge){badge=document.createElement('span');badge.className='nextway-area-count';link.append(badge);}
   badge.textContent=String(total);badge.hidden=!total;
   badge.setAttribute('aria-label',total+' notifiche non lette');
  });
  const bell=nav.querySelector('.nextway-area-bell');
  if(bell&&area===key){
   const badge=bell.querySelector('.nextway-area-count');
   if(badge){badge.textContent=String(total);badge.hidden=!total;badge.setAttribute('aria-label',total+' notifiche non lette');}
  }
 };
 async function loadAreaCounts(){
  const config=window.NEXTWAY_PUBLIC_CONFIG;
  if(!config?.supabaseUrl||!config?.supabasePublishableKey||!window.supabase?.createClient)return;
  try{
   const client=window.supabase.createClient(config.supabaseUrl,config.supabasePublishableKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
   const {data:{session},error:sessionError}=await client.auth.getSession();
   if(sessionError||!session)return;
   const {data:rows,error}=await client.from('nextway_notifications').select('area').eq('owner_profile_id',session.user.id).is('read_at',null).limit(500);
   if(error)throw error;
   const totals={};(rows||[]).forEach(item=>{totals[item.area]=(totals[item.area]||0)+1;});
   Object.keys(areaNames).filter(key=>!['editorial','crm'].includes(key)).forEach(key=>badgeFor(key,key==='personal_branding'?(totals.personal_branding||0)+(totals.editorial||0):key==='lead'?(totals.lead||0)+(totals.crm||0):(totals[key]||0)));
  }catch(error){
   const bell=nav.querySelector('.nextway-area-bell');
   if(bell){bell.title='Conteggio notifiche temporaneamente non disponibile';}
  }
 }
 if(window.supabase?.createClient&&window.NEXTWAY_PUBLIC_CONFIG)loadAreaCounts();
 else window.addEventListener('nextway:supabase-ready',loadAreaCounts,{once:true});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();