(function(){
  "use strict";
  function init(){
    if(document.getElementById("nw-editorial-agent")||window.NEXTWAY_DEMO_MODE)return;
    const anchor=document.querySelector(".wrap")||document.querySelector("main");
    if(!anchor||!window.NEXTWAY_CLOUD||!window.NEXTWAYEditorialRenderer)return;
    const section=document.createElement("section");
    section.id="nw-editorial-agent";
    section.style.cssText="margin:22px 0;font:14px system-ui;color:#172033";
    section.innerHTML=`
      <style>
        #nw-editorial-agent .nwe-card{background:#fff;border:1px solid #dce4ef;border-radius:14px;padding:18px;margin:12px 0}
        #nw-editorial-agent .nwe-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
        #nw-editorial-agent .nwe-muted{font-size:12px;color:#657187;line-height:1.55}
        #nw-editorial-agent .nwe-status{padding:10px;background:#f2f5fa;border-radius:8px;margin-top:10px;white-space:pre-wrap}
        #nw-editorial-agent button{border:0;border-radius:8px;padding:10px 13px;background:#2457d6;color:#fff;font-weight:700;cursor:pointer;margin:8px 6px 0 0}
        #nw-editorial-agent button.secondary{background:#edf1f7;color:#24344d}
        #nw-editorial-agent input{display:block;width:100%;padding:10px;border:1px solid #cbd5e1;border-radius:8px;font:inherit;margin-top:5px}
        #nw-editorial-agent img{display:block;width:100%;max-width:560px;height:auto;border-radius:10px;border:1px solid #dce4ef;margin-top:12px}
        @media(max-width:700px){#nw-editorial-agent .nwe-grid{grid-template-columns:1fr}}
      </style>
      <div class="nwe-card">
        <h2 style="margin-top:0">Editorial Agent · configurazione TEST</h2>
        <p class="nwe-muted">Pianificazione e preparazione dei contenuti. In questa fase non vengono effettuate pubblicazioni, invii o chiamate a servizi AI a pagamento.</p>
        <div class="nwe-grid">
          <div><strong>Frequenza</strong><p>Ogni 48 ore</p></div>
          <div><strong>Orario</strong><p>12:30 · Europe/Rome</p></div>
          <div><strong>Budget aggiuntivo</strong><p>0,00 €</p></div>
          <div><strong>Immagini</strong><p>Grafiche originali SVG/PNG generate localmente</p></div>
        </div>
        <p><strong>Canali selezionati</strong></p>
        <ul><li>Facebook personale · bozza/manuale</li><li>Facebook Page NEXTWAY AI · API da autorizzare</li><li>LinkedIn personale · API collegata, pubblicazione disabilitata</li><li>LinkedIn Page NEXTWAY AI · permessi da verificare</li></ul>
        <p class="nwe-muted">Instagram non è incluso nella configurazione editoriale confermata. La pubblicazione resta disabilitata su tutti i canali.</p>
        <button id="nwe-save" type="button">Salva configurazione in TEST</button>
        <p id="nwe-settings-status" class="nwe-status" role="status" aria-live="polite">Caricamento configurazione…</p>
      </div>
      <div class="nwe-card">
        <h3 style="margin-top:0">Anteprima grafica senza costi</h3>
        <label for="nwe-preview-title"><strong>Tema dell'immagine</strong></label>
        <input id="nwe-preview-title" maxlength="180" value="Metodo, persone e innovazione per costruire un progetto solido">
        <button id="nwe-preview-square" type="button">Anteprima 1080 × 1080</button>
        <button id="nwe-preview-wide" class="secondary" type="button">Anteprima 1200 × 627</button>
        <p class="nwe-muted">Il generatore crea una grafica vettoriale originale, non una fotografia realistica. Non utilizza API esterne o crediti AI.</p>
        <div id="nwe-preview-output" aria-live="polite"></div>
      </div>`;
    anchor.appendChild(section);
    const $=id=>section.querySelector("#"+id);
    const channels=["facebook_page","linkedin_personal","linkedin_page","facebook_personal"];
    const defaults={
      cadence_hours:48,local_time:"12:30:00",timezone:"Europe/Rome",
      selected_channels:channels,image_mode:"svg_template",
      additional_budget_eur:0,publishing_enabled:false,
      human_approval_required:true,
      content_pillars:[
        "Opportunità imprenditoriale","Network marketing professionale",
        "Agent AI","Formazione","Crescita e seconda attività",
        "Innovazione e sviluppo","Fare impresa evoluta","Digitale",
        "Dietro le quinte di NEXTWAY AI","Domande frequenti"
      ],
      excluded_topics:["Promozione di prodotti o aziende specifiche","Salute e prevenzione","Benessere e integratori","Promesse di guadagno"]
    };
    let activeContext=null;
    function status(message){$("nwe-settings-status").textContent=message;}
    async function getContext(){
      const active=await window.NEXTWAY_CLOUD.active();
      if(!active||!active.c||!active.s||!active.s.user)throw new Error("Accedi a NEXTWAY per utilizzare l'Editorial Agent.");
      return active;
    }
    async function load(){
      try{
        activeContext=await getContext();
        const {data,error}=await activeContext.c.from("nextway_editorial_settings").select("*").eq("owner_profile_id",activeContext.s.user.id).maybeSingle();
        if(error)throw error;
        if(!data){status("Configurazione approvata pronta da salvare nel database TEST.");return;}
        const matches=data.cadence_hours===48&&String(data.local_time).slice(0,5)==="12:30"&&data.timezone==="Europe/Rome"&&data.publishing_enabled===false&&Number(data.additional_budget_eur)===0&&channels.every(c=>data.selected_channels.includes(c));
        status(matches?"Configurazione TEST caricata e coerente con le decisioni approvate.":"Configurazione TEST caricata: verifica i parametri prima di procedere.");
      }catch(error){status("Lettura non riuscita: "+(error.message||"errore"));}
    }
    async function save(){
      $("nwe-save").disabled=true;
      try{
        activeContext=activeContext||await getContext();
        const row=Object.assign({},defaults,{owner_profile_id:activeContext.s.user.id,updated_at:new Date().toISOString()});
        const {error}=await activeContext.c.from("nextway_editorial_settings").upsert(row,{onConflict:"owner_profile_id"});
        if(error)throw error;
        status("Configurazione salvata in Supabase TEST. Pubblicazione disabilitata; nessun contenuto inviato.");
      }catch(error){status("Salvataggio non riuscito: "+(error.message||"errore"));}
      finally{$("nwe-save").disabled=false;}
    }
    async function preview(format){
      const title=$("nwe-preview-title").value.trim();
      const output=$("nwe-preview-output");
      output.textContent="Generazione grafica locale in corso…";
      try{
        const blob=await window.NEXTWAYEditorialRenderer.renderPngBlob({format,title,pillar:"NEXTWAY AI · METODO E INNOVAZIONE",brand:"NEXTWAY AI"});
        const url=URL.createObjectURL(blob);
        output.replaceChildren();
        const image=document.createElement("img");
        image.alt="Anteprima grafica PNG NEXTWAY AI";
        image.onload=()=>URL.revokeObjectURL(url);
        image.onerror=()=>{URL.revokeObjectURL(url);output.textContent="Impossibile visualizzare l'anteprima PNG.";};
        image.src=url;
        output.append(image);
      }catch(error){output.textContent="Anteprima non disponibile: "+(error.message||"errore");}
    }
    $("nwe-save").addEventListener("click",save);
    $("nwe-preview-square").addEventListener("click",()=>preview("square"));
    $("nwe-preview-wide").addEventListener("click",()=>preview("landscape"));
    load();
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
})();