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
 #nextway-global-navigation{position:sticky;top:0;z-index:1000;width:min(1160px,calc(100% - 36px));margin:0 auto 12px;padding:10px 12px;display:flex;flex-wrap:wrap;gap:7px;align-items:center;background:#fff;border:1px solid #dce4ef;border-radius:0 0 12px 12px;box-shadow:0 5px 16px #172a4512}
 #nextway-global-navigation a{display:inline-block;white-space:nowrap;padding:8px 10px;border-radius:8px;background:#edf2fa;color:#233650;text-decoration:none;font:600 12px system-ui}
 #nextway-global-navigation a[aria-current="page"]{background:#e2eaff;color:#173f9d;box-shadow:inset 0 0 0 1px #b8cafa}
 #nextway-global-navigation a:focus-visible{outline:3px solid #6b91ed;outline-offset:2px}
 @media(max-width:760px){#nextway-global-navigation{width:100%;margin:0 0 10px;padding:8px 10px;border-radius:0;flex-wrap:nowrap;overflow-x:auto;overscroll-behavior-x:contain}#nextway-global-navigation a{font-size:12px;padding:8px 9px;flex:0 0 auto}}
 </style>
 <a href="/nextway-home.html">Home</a>
 <a href="/nextway-ai.html">Gestione Lead</a>
 <a href="/nextway-motore-ricerca.html">Motore ricerca</a>
 <a href="/nextway-ricerca.html">Ricerca assistita</a>
 <a href="/nextway-analisi.html">Analisi Lead</a>
 <a href="/nextway-evidenze.html">Evidenze</a>
 <a href="/nextway-dashboard.html">Dashboard</a>
 <a href="/nextway-calendar.html">Calendario</a>
 <a href="/area-personal-branding/">Personal Branding</a>
 <a href="/area-profilo/">Profilo e recapiti</a>
 <a href="/nextway-ai.html#nw-setter">Comunicazioni / AI Setter</a>
 <a href="/nextway-admin.html">Amministrazione</a>`;
 const currentPath=location.pathname;
 const currentHash=location.hash;
 nav.querySelectorAll('a').forEach(link=>{
  const target=new URL(link.href,location.href);
  if(target.pathname!==currentPath)return;
  if(target.hash){
   if(target.hash===currentHash)link.setAttribute('aria-current','page');
  }else if(!currentHash){
   link.setAttribute('aria-current','page');
  }
 });
 header.insertAdjacentElement('afterend',nav);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();