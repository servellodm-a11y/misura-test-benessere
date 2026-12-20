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
 #nextway-global-navigation{max-width:1160px;margin:12px auto 0;padding:10px 16px;display:flex;flex-wrap:wrap;gap:8px;align-items:center;background:#fff;border:1px solid #dce4ef;border-radius:12px}
 #nextway-global-navigation a{display:inline-block;padding:8px 11px;border-radius:8px;background:#edf2fa;color:#233650;text-decoration:none;font:600 13px system-ui}
 #nextway-global-navigation a[aria-current="page"]{background:#e2eaff;color:#173f9d}
 #nextway-global-navigation a:focus-visible{outline:3px solid #6b91ed;outline-offset:2px}
 @media(max-width:600px){#nextway-global-navigation{margin:8px 10px 0;padding:8px;gap:6px}#nextway-global-navigation a{font-size:12px;padding:8px}}
 </style>
 <a href="/nextway-ai.html">Gestione Lead</a>
 <a href="/nextway-motore-ricerca.html">Motore ricerca</a>
 <a href="/nextway-ricerca.html">Ricerca assistita</a>
 <a href="/nextway-analisi.html">Analisi Lead</a>
 <a href="/nextway-evidenze.html">Evidenze</a>
 <a href="/nextway-dashboard.html">Dashboard</a>
 <a href="/nextway-ai.html#nextway-personal-profile">Profilo e recapiti</a>
 <a href="/nextway-ai.html#nw-setter">Comunicazioni / AI Setter</a>
 <a href="/nextway-admin.html">Amministrazione</a>`;
 const current=location.pathname;
 nav.querySelectorAll('a').forEach(link=>{
  const target=new URL(link.href,location.href);
  if(target.pathname===current && (!target.hash || document.querySelector(target.hash)))link.setAttribute('aria-current','page');
 });
 header.insertAdjacentElement('afterend',nav);
 if(document.getElementById('workspace-select')&&!document.getElementById('nextway-rss-feed-ui-script')){
  const script=document.createElement('script');script.id='nextway-rss-feed-ui-script';script.src='/nextway-rss-feed-ui.js';document.head.append(script);
 }
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();