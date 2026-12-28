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
  return Object.freeze({CHANNELS,PILLARS,CTAS,clean,hash,choosePillar,chooseCta,validateMaster,buildVariants,nextLocalNoon});
});
