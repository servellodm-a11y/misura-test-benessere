(function(){
  "use strict";
  function init(){
    if(document.getElementById("nw-editorial-agent")||window.NEXTWAY_DEMO_MODE)return;
    const anchor=document.querySelector(".wrap")||document.querySelector("main");
    if(!anchor||!window.NEXTWAY_CLOUD||!window.NEXTWAYEditorialRenderer||!window.NEXTWAYEditorialEngine)return;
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
        #nw-editorial-agent button:disabled{opacity:.55;cursor:not-allowed}
        #nw-editorial-agent input,#nw-editorial-agent select,#nw-editorial-agent textarea{display:block;width:100%;box-sizing:border-box;padding:10px;border:1px solid #cbd5e1;border-radius:8px;font:inherit;margin-top:5px;background:#fff}
        #nw-editorial-agent textarea{min-height:145px;resize:vertical}
        #nw-editorial-agent img{display:block;width:100%;height:auto;border-radius:10px;border:1px solid #dce4ef;margin-top:12px}
        #nw-editorial-agent .nwe-variant{border:1px solid #dce4ef;border-radius:10px;padding:12px;margin-top:12px;min-width:0}
        #nw-editorial-agent .nwe-variant pre{white-space:pre-wrap;overflow-wrap:anywhere;font:13px/1.5 system-ui;color:#26364b}
        #nw-editorial-agent .nwe-history{padding:9px 0;border-top:1px solid #e8edf4}
        @media(max-width:700px){#nw-editorial-agent .nwe-grid{grid-template-columns:1fr}}
      </style>
      <div class="nwe-card">
        <h2 style="margin-top:0">Editorial Agent · configurazione ufficiale</h2>
        <p class="nwe-muted">Cadenza ogni 48 ore alle 12:30 (Europe/Rome). Con la configurazione ufficiale salvata, NEXTWAY avvia il primo ciclo e prepara i successivi alla prima apertura utile dopo ogni scadenza, usando template locali e immagini senza costi. Ogni ciclo resta in attesa di approvazione umana: nessuna pubblicazione o invio automatico.</p>
        <div class="nwe-grid">
          <div><strong>Frequenza</strong><p>Ogni 48 ore</p></div>
          <div><strong>Orario</strong><p>12:30 · Europe/Rome</p></div>
          <div><strong>Budget</strong><p>0,00 €</p></div>
          <div><strong>Immagini</strong><p>PNG originali, generati localmente</p></div>
        </div>
        <p><strong>Canali confermati</strong></p>
        <ul><li>Facebook Page NEXTWAY AI</li><li>LinkedIn personale</li><li>LinkedIn Page NEXTWAY AI</li><li>Facebook personale · bozza/manuale</li></ul>
        <p class="nwe-muted">Instagram non fa parte dei quattro canali editoriali attualmente approvati. La pubblicazione è disabilitata su tutti i canali.</p>
        <button id="nwe-save-settings" type="button" class="secondary">Salva configurazione</button>
        <p id="nwe-settings-status" class="nwe-status" role="status" aria-live="polite">Caricamento configurazione…</p>
      </div>
      <div class="nwe-card">
        <h3 style="margin-top:0">Nuovo ciclo editoriale</h3>
        <p class="nwe-muted">Inserisci il contenuto principale. NEXTWAY crea quattro versioni con introduzione e CTA differenziate, verifica le esclusioni e genera le immagini senza chiamate AI a pagamento.</p>
        <div class="nwe-grid">
          <label>Pilastro editoriale<select id="nwe-pillar"></select></label>
          <label>Titolo breve per l'immagine<input id="nwe-title" maxlength="180" placeholder="Massimo 7 parole nell'immagine"></label>
        </div>
        <label style="display:block;margin-top:12px">Contenuto principale<textarea id="nwe-master" maxlength="2400" placeholder="Scrivi un contenuto originale di almeno 80 caratteri. Non inserire promesse, prezzi o informazioni non verificate."></textarea></label>
        <div class="nwe-grid" style="margin-top:10px">
          <label>CTA del ciclo<input id="nwe-cta" maxlength="180" placeholder="Lascia vuoto per proporre una CTA non ripetuta"></label>
          <div><strong>Prossima pianificazione</strong><p id="nwe-next-slot">Calcolo dopo il caricamento dello storico.</p></div>
        </div>
        <button id="nwe-suggest-pillar" class="secondary" type="button">Proponi prossimo pilastro</button>
        <button id="nwe-prepare-suggestion" class="secondary" type="button">Prepara proposta editoriale pronta</button>
        <button id="nwe-build" type="button">Genera 4 bozze e immagini</button>
        <button id="nwe-save-cycle" type="button" disabled>Salva ciclo</button>
        <p id="nwe-cycle-status" class="nwe-status" role="status" aria-live="polite">Nessun ciclo creato.</p>
        <div id="nwe-preview-output"></div>
      </div>
      <div class="nwe-card">
        <h3 style="margin-top:0">Calendario e archivio editoriale</h3>
        <p class="nwe-muted">Mostra i cicli salvati nell'archivio ufficiale e il loro stato. Non esegue pubblicazioni.</p>
        <div id="nwe-history" aria-live="polite">Caricamento archivio…</div>
      </div>`;
    anchor.appendChild(section);
    const $=id=>section.querySelector("#"+id);
    const engine=window.NEXTWAYEditorialEngine,renderer=window.NEXTWAYEditorialRenderer;
    const channels=engine.CHANNELS;
    const defaults={
      cadence_hours:48,local_time:"12:30:00",timezone:"Europe/Rome",
      selected_channels:channels,image_mode:"svg_template",
      additional_budget_eur:0,publishing_enabled:false,
      human_approval_required:true,
      content_pillars:engine.PILLARS,
      excluded_topics:["Promozione di prodotti o aziende specifiche","Salute e prevenzione","Benessere e integratori","Promesse di guadagno"]
    };
    let activeContext=null,history=[],ctaHistory=[],currentDraft=null,previewObjectUrls=[];
    for(const pillar of engine.PILLARS){const option=document.createElement("option");option.value=pillar;option.textContent=pillar;$("nwe-pillar").append(option);}
    function clearPreviewObjectUrls(){for(const url of previewObjectUrls)URL.revokeObjectURL(url);previewObjectUrls=[];}
    function status(message){$("nwe-settings-status").textContent=message;}
    function cycleStatus(message){$("nwe-cycle-status").textContent=message;}
    function getContext(){
      return window.NEXTWAY_CLOUD.active().then(active=>{
        if(!active||!active.c||!active.s||!active.s.user)throw new Error("Accedi a NEXTWAY per utilizzare l'Editorial Agent.");
        return active;
      });
    }
    async function loadHistory(){
      const owner=activeContext.s.user.id;
      const [cycles,messages]=await Promise.all([
        activeContext.c.from("nextway_editorial_cycles").select("id,pillar,theme,cycle_scheduled_at,status,created_at").eq("owner_profile_id",owner).order("cycle_scheduled_at",{ascending:false}).limit(12),
        activeContext.c.from("nextway_editorial_variants").select("cta,content_hash,created_at").eq("owner_profile_id",owner).order("created_at",{ascending:false}).limit(40)
      ]);
      if(cycles.error)throw cycles.error;
      if(messages.error)throw messages.error;
      history=cycles.data||[];ctaHistory=messages.data||[];
      const nextBase=history[0]?.cycle_scheduled_at||new Date().toISOString();
      $("nwe-next-slot").textContent=new Date(engine.nextLocalNoon(nextBase,"Europe/Rome",2)).toLocaleString("it-IT",{timeZone:"Europe/Rome",dateStyle:"medium",timeStyle:"short"});
      const host=$("nwe-history");host.replaceChildren();
      if(!history.length){host.textContent="Nessun ciclo editoriale salvato. L'archivio è pronto.";return;}
      for(const cycle of history){
        const item=document.createElement("div");item.className="nwe-history";
        const heading=document.createElement("strong");heading.textContent=cycle.pillar+" · "+cycle.theme;
        const meta=document.createElement("p");meta.className="nwe-muted";
        meta.textContent=(cycle.cycle_scheduled_at?new Date(cycle.cycle_scheduled_at).toLocaleString("it-IT",{timeZone:"Europe/Rome"}):"Data da definire")+" · "+cycle.status;
        item.append(heading,meta);host.append(item);
      }
    }
    async function load(){
      try{
        activeContext=await getContext();
        const {data,error}=await activeContext.c.from("nextway_editorial_settings").select("*").eq("owner_profile_id",activeContext.s.user.id).maybeSingle();
        if(error)throw error;
        if(!data){status("Configurazione approvata pronta da salvare nel database ufficiale.");}
        else{
          const matches=data.cadence_hours===48&&String(data.local_time).slice(0,5)==="12:30"&&data.timezone==="Europe/Rome"&&data.publishing_enabled===false&&Number(data.additional_budget_eur)===0&&channels.every(c=>data.selected_channels.includes(c));
          status(matches?"Configurazione ufficiale caricata e coerente con le decisioni approvate.":"Configurazione ufficiale caricata: verifica i parametri prima di procedere.");
        }
        await loadHistory();
        const settingsMatch=data&&data.cadence_hours===48&&String(data.local_time).slice(0,5)==="12:30"&&data.timezone==="Europe/Rome"&&data.publishing_enabled===false&&data.human_approval_required===true&&Number(data.additional_budget_eur)===0&&channels.every(c=>Array.isArray(data.selected_channels)&&data.selected_channels.includes(c));
        const latest=history[0]?.cycle_scheduled_at;
        if(settingsMatch&&(!latest||new Date(latest).getTime()<=Date.now())){
          cycleStatus("Scadenza editoriale raggiunta: preparo automaticamente il nuovo ciclo con contenuti locali e senza costi. È richiesta la tua approvazione prima di qualsiasi pubblicazione.");
          prepareEditorialSuggestion();
          const since=new Date(Date.now()-30*24*60*60*1000).toISOString();
          const {data:recent,error:recentError}=await activeContext.c.from("nextway_editorial_variants").select("content_hash").eq("owner_profile_id",activeContext.s.user.id).gte("created_at",since).limit(300);
          if(recentError)throw recentError;
          const seen=new Set((recent||[]).map(x=>x.content_hash).filter(Boolean));
          const candidates=engine.CTAS.filter(value=>value!==ctaHistory[0]?.cta);
          let selectedCta=null;
          for(const candidate of candidates){
            const candidateResult=engine.buildVariants({pillar:$("nwe-pillar").value,master_content:$("nwe-master").value,cta:candidate});
            if(candidateResult.ok&&!candidateResult.variants.some(variant=>seen.has(variant.content_hash))){
              selectedCta=candidate;break;
            }
          }
          if(!selectedCta){
            cycleStatus("La proposta automatica coincide con contenuti recenti. Nessun duplicato creato: è necessaria una nuova revisione del testo.");
            return;
          }
          $("nwe-cta").value=selectedCta;
          await buildPreview();
          if(currentDraft)await saveCycle();
        }
      }catch(error){status("Lettura non riuscita: "+(error.message||"errore"));}
    }
    async function saveSettings(){
      $("nwe-save-settings").disabled=true;
      try{
        activeContext=activeContext||await getContext();
        const row=Object.assign({},defaults,{owner_profile_id:activeContext.s.user.id,updated_at:new Date().toISOString()});
        const {error}=await activeContext.c.from("nextway_editorial_settings").upsert(row,{onConflict:"owner_profile_id"});
        if(error)throw error;
        status("Configurazione salvata in Supabase ufficiale. Pubblicazione disabilitata; nessun contenuto inviato.");
      }catch(error){status("Salvataggio non riuscito: "+(error.message||"errore"));}
      finally{$("nwe-save-settings").disabled=false;}
    }
    function prepareEditorialSuggestion(){
      const suggestion=engine.chooseEditorialTemplate(history);
      $("nwe-pillar").value=suggestion.pillar;
      $("nwe-title").value=suggestion.title;
      $("nwe-master").value=suggestion.master;
      $("nwe-cta").value="";
      cycleStatus("Proposta editoriale pronta: "+suggestion.title+". Rivedi e modifica il testo, poi genera le quattro bozze e le immagini. Nulla viene salvato o pubblicato automaticamente.");
      $("nwe-master").focus();
    }
    function suggestPillar(){
      $("nwe-pillar").value=engine.choosePillar(history);
    }
    async function makeImage(format,title,pillar){
      return renderer.renderPngBlob({format,title,pillar:"NEXTWAY AI · "+pillar.toUpperCase(),brand:"NEXTWAY AI"});
    }
    async function buildPreview(){
      $("nwe-build").disabled=true;$("nwe-save-cycle").disabled=true;
      currentDraft=null;
      const selectedPillar=$("nwe-pillar").value;
      const lastTwo=history.slice(0,2).map(x=>x.pillar);
      if(lastTwo.length===2&&lastTwo.every(x=>x===selectedPillar)){
        cycleStatus("Questo pilastro è già stato utilizzato negli ultimi due cicli. Scegli un altro tema per evitare una terza ripetizione consecutiva.");
        $("nwe-build").disabled=false;return;
      }
      const enteredCta=$("nwe-cta").value.trim();
      if(enteredCta&&ctaHistory[0]?.cta===enteredCta){
        cycleStatus("La CTA coincide con quella dell'ultimo ciclo. Modificala oppure lascia il campo vuoto per una proposta alternativa.");
        $("nwe-build").disabled=false;return;
      }
      const result=engine.buildVariants({
        pillar:$("nwe-pillar").value,
        master_content:$("nwe-master").value,
        cta:$("nwe-cta").value.trim()||undefined,
        previous_ctas:ctaHistory
      });
      if(!result.ok){cycleStatus("Controllo editoriale non superato:\n"+result.errors.join("\n"));$("nwe-build").disabled=false;return;}
      try{
        const title=$("nwe-title").value.trim()||$("nwe-pillar").value;
        const output=$("nwe-preview-output");clearPreviewObjectUrls();output.replaceChildren();
        const grid=document.createElement("div");grid.className="nwe-grid";
        for(const variant of result.variants){
          const format=variant.destination.startsWith("linkedin")?"landscape":"square";
          const blob=await makeImage(format,title,$("nwe-pillar").value);
          const card=document.createElement("article");card.className="nwe-variant";
          const heading=document.createElement("strong");heading.textContent=variant.destination.replaceAll("_"," ");
          const image=document.createElement("img");image.alt="Anteprima grafica "+variant.destination;const previewUrl=URL.createObjectURL(blob);previewObjectUrls.push(previewUrl);image.src=previewUrl;
          const caption=document.createElement("pre");caption.textContent=variant.caption;
          card.append(heading,image,caption);grid.append(card);
          variant._imageBlob=blob;variant._format=format;
        }
        output.append(grid);
        currentDraft={...result,title,pillar:$("nwe-pillar").value,master:engine.clean($("nwe-master").value),cta:result.variants[0].cta};
        cycleStatus("Quattro bozze e quattro immagini generate localmente. Nessuna chiamata AI, nessun invio. Puoi salvare il ciclo nell'archivio ufficiale.");
        $("nwe-save-cycle").disabled=false;
      }catch(error){clearPreviewObjectUrls();$("nwe-preview-output").replaceChildren();cycleStatus("Generazione immagine non riuscita: "+(error.message||"errore"));}
      finally{$("nwe-build").disabled=false;}
    }
    async function deterministicCycleId(owner,scheduledAt){
      const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode("nextway-editorial-cycle|"+owner+"|"+scheduledAt));
      const hex=Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,"0")).join("").slice(0,32).split("");
      hex[12]="5";hex[16]="8";
      const raw=hex.join("");
      return raw.slice(0,8)+"-"+raw.slice(8,12)+"-"+raw.slice(12,16)+"-"+raw.slice(16,20)+"-"+raw.slice(20);
    }
    async function saveCycle(){
      if(!currentDraft){cycleStatus("Prima genera le quattro bozze.");return;}
      $("nwe-save-cycle").disabled=true;
      const uploaded=[];
      let cycleId=null,cycleCreated=false;
      try{
        activeContext=activeContext||await getContext();
        const owner=activeContext.s.user.id;
        const since=new Date(Date.now()-30*24*60*60*1000).toISOString();
        const {data:recent,error:recentError}=await activeContext.c.from("nextway_editorial_variants").select("content_hash").eq("owner_profile_id",owner).gte("created_at",since).limit(300);
        if(recentError)throw recentError;
        const seen=new Set((recent||[]).map(x=>x.content_hash).filter(Boolean));
        const duplicate=currentDraft.variants.some(v=>seen.has(v.content_hash));
        if(duplicate)throw new Error("Contenuto duplicato negli ultimi 30 giorni: modifica il testo prima di salvare.");
        const last=history[0]?.cycle_scheduled_at||new Date().toISOString();
        const scheduledAt=engine.nextLocalNoon(last,"Europe/Rome",2);
        cycleId=await deterministicCycleId(owner,scheduledAt);
        const {data:existingCycle,error:existingError}=await activeContext.c.from("nextway_editorial_cycles").select("id,status").eq("id",cycleId).eq("owner_profile_id",owner).maybeSingle();
        if(existingError)throw existingError;
        if(existingCycle){
          currentDraft=null;
          cycleStatus("Il ciclo previsto per questa scadenza è già presente nell'archivio ufficiale. Nessun duplicato creato.");
          await loadHistory();
          return;
        }
        const day=scheduledAt.slice(0,10),slug=currentDraft.pillar.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
        const imagePaths={};
        for(let i=0;i<currentDraft.variants.length;i++){
          const variant=currentDraft.variants[i];
          const fileName=day+"_"+slug+"_"+variant.destination+".png";
          const path=owner+"/"+cycleId+"/"+fileName;
          const {error:uploadError}=await activeContext.c.storage.from("nextway-editorial-assets").upload(path,variant._imageBlob,{contentType:"image/png",upsert:false});
          if(uploadError)throw uploadError;
          uploaded.push(path);imagePaths[variant.destination]=path;variant.image_asset_path=path;
        }
        const {error:cycleError}=await activeContext.c.from("nextway_editorial_cycles").insert({
          id:cycleId,owner_profile_id:owner,pillar:currentDraft.pillar,theme:currentDraft.title,
          master_content:currentDraft.master,visual_brief:"Grafica NEXTWAY AI generata localmente; formato per canale.",
          image_asset_path:imagePaths.facebook_page,image_assets:{square:imagePaths.facebook_page,landscape:imagePaths.linkedin_personal,by_channel:imagePaths},
          image_mime_type:"image/png",image_dimensions:{square:"1080x1080",landscape:"1200x627"},
          image_hash:engine.hash(currentDraft.title+"|"+currentDraft.pillar),
          status:"ready_for_human_approval",quality_checks:{passed:true,duplicate_check:"passed",editorial_engine:"deterministic_zero_cost"},
          cycle_scheduled_at:scheduledAt,timezone:"Europe/Rome"
        });
        if(cycleError)throw cycleError;
        cycleCreated=true;
        const rows=currentDraft.variants.map(v=>({
          cycle_id:cycleId,owner_profile_id:owner,destination:v.destination,caption:v.caption,cta:v.cta,
          hashtags:v.hashtags,content_hash:v.content_hash,image_asset_path:v.image_asset_path,
          scheduled_at:scheduledAt,timezone:"Europe/Rome",status:"ready_for_human_approval",
          quality_checks:v.quality_checks
        }));
        const {error:variantError}=await activeContext.c.from("nextway_editorial_variants").insert(rows);
        if(variantError)throw variantError;
        cycleStatus("Ciclo salvato nell'archivio ufficiale per "+new Date(scheduledAt).toLocaleString("it-IT",{timeZone:"Europe/Rome"})+". Quattro varianti e immagini archiviate. Pubblicazione ancora disabilitata.");
        currentDraft=null;
        await loadHistory();
      }catch(error){
        if(uploaded.length&&!cycleCreated){try{await activeContext.c.storage.from("nextway-editorial-assets").remove(uploaded);}catch{}}
        if(cycleCreated&&cycleId){try{await activeContext.c.from("nextway_editorial_cycles").update({status:"blocked",quality_checks:{passed:false,reason:"variant_save_failed"}}).eq("id",cycleId).eq("owner_profile_id",activeContext.s.user.id);}catch{}}
        cycleStatus("Salvataggio non completato: "+(error.message||"errore"));
        $("nwe-save-cycle").disabled=false;
      }
    }
    $("nwe-save-settings").addEventListener("click",saveSettings);
    $("nwe-suggest-pillar").addEventListener("click",suggestPillar);
    $("nwe-prepare-suggestion").addEventListener("click",prepareEditorialSuggestion);
    $("nwe-build").addEventListener("click",buildPreview);
    $("nwe-save-cycle").addEventListener("click",saveCycle);
    load();
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
})();
