(function(root,factory){
  const api=factory();
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(root)root.NEXTWAYEditorialEngine=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  "use strict";
  const CHANNELS=Object.freeze(["facebook_page","linkedin_personal","linkedin_page","facebook_personal"]);
  const PILLARS=Object.freeze([
    "Opportunità imprenditoriale","Network marketing professionale","Agent AI",
    "Formazione","Crescita e seconda attività","Innovazione e sviluppo",
    "Fare impresa evoluta","Digitale","Dietro le quinte di NEXTWAY AI","Domande frequenti"
  ]);
  const EDITORIAL_TEMPLATES=Object.freeze([
    Object.freeze({id:"metodo-quotidiano",pillar:"Formazione",title:"Il metodo nelle azioni quotidiane",master:"Un obiettivo diventa concreto quando lo trasformiamo in azioni semplici e ripetibili. Prima si chiarisce il risultato che vogliamo raggiungere, poi si individuano le competenze da sviluppare e infine si organizza il lavoro in piccoli passi. La costanza non nasce dalla fretta: nasce da un metodo che possiamo seguire, osservare e migliorare nel tempo. Anche una revisione settimanale di ciò che ha funzionato e di ciò che va corretto può fare una grande differenza."}),
    Object.freeze({id:"relazioni-professionali",pillar:"Network marketing professionale",title:"Le relazioni prima dei risultati",master:"Nel lavoro in rete, una relazione professionale non si costruisce con messaggi copiati o pressioni. Si costruisce ascoltando, facendo domande pertinenti e rispettando tempi e scelte delle persone. La fiducia cresce quando ciò che proponiamo è chiaro e quando sappiamo anche riconoscere che una collaborazione potrebbe non essere adatta. La qualità delle relazioni è una responsabilità quotidiana, non una tecnica da applicare in fretta."}),
    Object.freeze({id:"agenti-ai",pillar:"Agent AI",title:"La tecnologia libera tempo",master:"Un agente digitale è utile quando svolge un compito preciso, segue regole verificabili e lascia alle persone le decisioni che richiedono giudizio. Può aiutare a ordinare informazioni, preparare una prima bozza o ricordare un'attività. Non sostituisce la responsabilità, l'ascolto e la verifica umana. Prima di introdurre uno strumento conviene quindi definire il processo, i limiti e il risultato concreto che vogliamo ottenere."}),
    Object.freeze({id:"competenze",pillar:"Crescita e seconda attività",title:"Competenze che aprono possibilità",master:"Valutare un nuovo percorso professionale richiede curiosità e concretezza. È utile partire dalle competenze che già possediamo, capire quali possiamo trasferire in un contesto diverso e individuare ciò che dobbiamo ancora imparare. Non servono promesse o scorciatoie: servono informazioni comprensibili, aspettative realistiche e la possibilità di valutare con calma se un progetto è coerente con i propri obiettivi e con il tempo disponibile."}),
    Object.freeze({id:"organizzazione",pillar:"Fare impresa evoluta",title:"Organizzare prima di accelerare",master:"Quando le attività aumentano, lavorare di più non è sempre la risposta. Spesso serve rendere visibili priorità, responsabilità e passaggi operativi. Una procedura semplice, un archivio ordinato e un momento fisso di revisione riducono le dispersioni e aiutano il gruppo a collaborare meglio. L'organizzazione non toglie autonomia: crea condizioni più chiare perché ogni persona possa contribuire con consapevolezza."}),
    Object.freeze({id:"strumenti-digitali",pillar:"Digitale",title:"Scegliere strumenti con criterio",master:"Uno strumento digitale non è un risultato in sé. Prima di adottarlo è bene chiedersi quale attività deve semplificare, quali dati utilizza, chi può accedervi e come si misura il beneficio. Se introduce passaggi inutili o rende meno chiaro il lavoro, non sta aiutando. La scelta migliore è spesso quella che risolve un'esigenza concreta, protegge le informazioni e può essere utilizzata con continuità da tutto il gruppo."}),
    Object.freeze({id:"leadership",pillar:"Formazione",title:"Leadership significa chiarezza",master:"Guidare un gruppo significa rendere comprensibili la direzione, le priorità e le responsabilità. Significa anche ascoltare le difficoltà, dare un riscontro utile e creare occasioni per imparare. La leadership non si misura soltanto nelle decisioni importanti, ma nella coerenza dei comportamenti quotidiani. Quando le persone comprendono il perché delle attività e ricevono strumenti adeguati, possono assumersi responsabilità in modo più autonomo."}),
    Object.freeze({id:"duplicazione",pillar:"Network marketing professionale",title:"Un metodo che si può condividere",master:"Un processo professionale deve essere abbastanza chiaro da poter essere spiegato e condiviso. Questo non significa rendere tutti uguali: significa definire alcuni passaggi essenziali, mostrare come applicarli e lasciare spazio allo stile personale. Documentare ciò che funziona, correggere ciò che crea confusione e accompagnare le persone nella pratica rende la formazione più concreta e il lavoro di squadra più sostenibile."}),
    Object.freeze({id:"innovazione",pillar:"Innovazione e sviluppo",title:"Innovare partendo dalle persone",master:"Innovare non significa aggiungere tecnologia a ogni attività. Significa osservare un'esigenza reale, mettere alla prova una soluzione e capire se migliora davvero l'esperienza delle persone. Un cambiamento utile è comprensibile, misurabile e sostenibile. Per questo ogni innovazione dovrebbe partire dall'ascolto, essere introdotta con gradualità e lasciare spazio alla valutazione dei risultati prima di diventare una nuova abitudine."}),
    Object.freeze({id:"visione",pillar:"Opportunità imprenditoriale",title:"Valutare un progetto con lucidità",master:"Un progetto imprenditoriale merita una valutazione lucida, non un entusiasmo imposto. Prima di scegliere è importante comprendere il modello operativo, le attività richieste, le competenze necessarie, i costi e il tempo da dedicare. Fare domande, confrontare le informazioni e prendersi il tempo per decidere sono comportamenti professionali. Una scelta consapevole parte sempre dalla possibilità di capire davvero ciò che si sta valutando."})
  ]);
  const CTAS=Object.freeze([
    "Quale aspetto approfondiresti? Scrivilo nei commenti.",
    "Se questo tema ti è utile, salva il post per ritrovarlo.",
    "Se vuoi confrontarti sul metodo, puoi scrivermi in privato.",
    "Condividi questo spunto con chi lavora nello sviluppo professionale.",
    "Qual è la tua esperienza su questo tema?"
  ]);
  const EXCLUDED=[
    /zinzino/i,/integrator[ei]/i,/prevenzione/i,/benessere/i,/salute/i,
    /guadagn[oi].{0,30}(?:garantit|sicuri|facili)/i,
    /entrate?.{0,25}garantit/i,/reddito.{0,25}garantit/i
  ];
  function clean(value,max=5000){
    return String(value??"").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g," ")
      .replace(/\s+/g," ").trim().slice(0,max);
  }
  function hash(value){
    const text=String(value??"");let h=2166136261;
    for(let i=0;i<text.length;i++){h^=text.charCodeAt(i);h=Math.imul(h,16777619);}
    return (h>>>0).toString(16).padStart(8,"0");
  }
  function choosePillar(history=[]){
    const recent=history.slice(0,2).map(x=>typeof x==="string"?x:x.pillar);
    return PILLARS.find(p=>recent.filter(x=>x===p).length<2)||PILLARS[0];
  }
  function chooseEditorialTemplate(history=[]){
    const recent=history.slice(0,4).map(x=>String(x.theme||"").toLowerCase());
    return EDITORIAL_TEMPLATES.find(item=>!recent.includes(item.title.toLowerCase()))||EDITORIAL_TEMPLATES[0];
  }
  function chooseCta(history=[]){
    const previous=history.slice(0,1).map(x=>typeof x==="string"?x:x.cta)[0];
    return CTAS.find(x=>x!==previous)||CTAS[0];
  }
  function validateMaster(master,pillar){
    const text=clean(master);
    const errors=[];
    if(text.length<80)errors.push("Il contenuto principale deve contenere almeno 80 caratteri.");
    if(text.length>2400)errors.push("Il contenuto principale supera 2.400 caratteri.");
    for(const rule of EXCLUDED)if(rule.test(text))errors.push("Contenuto non conforme alle esclusioni editoriali.");
    if(!PILLARS.includes(pillar))errors.push("Pilastro editoriale non riconosciuto.");
    return {ok:errors.length===0,errors,text,content_hash:hash(text.toLowerCase())};
  }
  function channelCaption(channel,master,cta){
    const body=clean(master,2400);
    const intro={
      facebook_page:"Un metodo chiaro rende più semplice trasformare le idee in azioni concrete.",
      linkedin_personal:"Nel lavoro e nello sviluppo professionale, il metodo conta quanto la visione.",
      linkedin_page:"In NEXTWAY AI crediamo in processi chiari, competenze e strumenti digitali al servizio delle persone.",
      facebook_personal:"Per me, un progetto professionale solido parte da metodo, chiarezza e attenzione alle persone."
    }[channel];
    const ending={
      facebook_page:cta,
      linkedin_personal:cta,
      linkedin_page:"Continuiamo a condividere strumenti e riflessioni per un modo più organizzato di fare impresa. "+cta,
      facebook_personal:cta
    }[channel];
    const caption=channel==="linkedin_personal"
      ? intro+"\n\n"+body+"\n\n"+ending
      : intro+"\n\n"+body+"\n\n"+ending;
    return caption;
  }
  function buildVariants(input){
    const data=input||{};
    const master=validateMaster(data.master_content,data.pillar);
    if(!master.ok)return {ok:false,errors:master.errors,variants:[]};
    const cta=clean(data.cta||chooseCta(data.previous_ctas),180);
    const hashtags={
      facebook_page:["#Innovazione","#Formazione","#NEXTWAYAI"],
      linkedin_personal:[],
      linkedin_page:["#Innovazione","#DigitalBusiness","#NEXTWAYAI"],
      facebook_personal:[]
    };
    const variants=CHANNELS.map(channel=>{
      const caption=channelCaption(channel,master.text,cta);
      const tags=hashtags[channel];
      const full=tags.length?caption+"\n\n"+tags.join(" "):caption;
      const errors=[];
      if(full.length>(channel.startsWith("linkedin")?3000:5000))errors.push("Testo oltre il limite operativo del canale.");
      for(const rule of EXCLUDED)if(rule.test(full))errors.push("Esclusione editoriale rilevata.");
      return {destination:channel,caption:full,cta,hashtags:tags,content_hash:hash(full.toLowerCase()),quality_checks:{passed:errors.length===0,errors}};
    });
    const failures=variants.flatMap(v=>v.quality_checks.errors.map(e=>v.destination+": "+e));
    return {ok:failures.length===0,errors:failures,master_hash:master.content_hash,variants};
  }
  function nextLocalNoon(baseDate,timezone="Europe/Rome",days=2){
    const date=new Date(baseDate);
    if(Number.isNaN(date.getTime()))throw new Error("invalid_base_date");
    const fmt=new Intl.DateTimeFormat("en-CA",{timeZone:timezone,year:"numeric",month:"2-digit",day:"2-digit"});
    const parts=Object.fromEntries(fmt.formatToParts(date).map(p=>[p.type,p.value]));
    const localDate=new Date(Date.UTC(Number(parts.year),Number(parts.month)-1,Number(parts.day)+days,12,30,0));
    const target={year:localDate.getUTCFullYear(),month:localDate.getUTCMonth()+1,day:localDate.getUTCDate(),hour:12,minute:30};
    let guess=localDate;
    for(let i=0;i<3;i++){
      const p=Object.fromEntries(new Intl.DateTimeFormat("en-CA",{timeZone:timezone,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(guess).map(x=>[x.type,x.value]));
      const asUtc=Date.UTC(Number(p.year),Number(p.month)-1,Number(p.day),Number(p.hour),Number(p.minute));
      const targetUtc=Date.UTC(target.year,target.month-1,target.day,target.hour,target.minute);
      guess=new Date(guess.getTime()+(targetUtc-asUtc));
    }
    return guess.toISOString();
  }
  return Object.freeze({CHANNELS,PILLARS,CTAS,EDITORIAL_TEMPLATES,clean,hash,choosePillar,chooseCta,chooseEditorialTemplate,validateMaster,buildVariants,nextLocalNoon});
});
