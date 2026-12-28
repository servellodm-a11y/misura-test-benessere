(function(){
'use strict';
function init(){
 if(!document.getElementById('nextway-personal-branding-root')||document.getElementById('nw-personal-branding')||window.NEXTWAY_DEMO_MODE)return;
 const anchor=document.querySelector('.wrap')||document.querySelector('main');
 if(!anchor||!window.NEXTWAY_CLOUD)return;
 const section=document.createElement('section');
 section.id='nw-personal-branding';
 section.style.cssText='margin:20px 0;font:14px system-ui;color:#172033';
 section.innerHTML=`
 <style>
 #nw-personal-branding .nwb-card{background:#fff;border:1px solid #dce4ef;border-radius:14px;padding:18px;margin:12px 0}
 #nw-personal-branding .nwb-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
 #nw-personal-branding label{display:block;font-size:13px;font-weight:650;margin:9px 0}
 #nw-personal-branding input,#nw-personal-branding textarea,#nw-personal-branding select{display:block;width:100%;padding:10px;border:1px solid #cbd5e1;border-radius:8px;font:inherit;margin-top:5px}
 #nw-personal-branding textarea{min-height:84px;resize:vertical}
 #nw-personal-branding button{border:0;border-radius:8px;padding:10px 13px;background:#2457d6;color:#fff;font-weight:700;cursor:pointer;margin:8px 6px 0 0}
 #nw-personal-branding button.secondary{background:#edf1f7;color:#24344d}
 #nw-personal-branding .nwb-muted{font-size:12px;color:#657187;line-height:1.5}
 #nw-personal-branding .nwb-status{padding:10px;background:#f2f5fa;border-radius:8px;margin-top:10px;white-space:pre-wrap}
 #nw-personal-branding .nwb-pill{display:inline-block;background:#edf2fa;border-radius:20px;padding:4px 9px;margin:3px;font-size:11px}
 #nw-personal-branding .nwb-post{border-top:1px solid #e6ebf2;padding:12px 0}
 #nw-personal-branding .nwb-swatches{display:flex;gap:10px;flex-wrap:wrap;margin:10px 0}
 #nw-personal-branding .nwb-swatch{display:flex;align-items:center;gap:7px;border:1px solid #dce4ef;border-radius:9px;padding:7px 10px;font-size:12px}
 #nw-personal-branding .nwb-chip{width:24px;height:24px;border-radius:6px;border:1px solid #d1d8e2;display:inline-block}
 #nw-personal-branding .nwb-guide{background:#f7f9fc;border-radius:10px;padding:12px;margin:10px 0;line-height:1.55}
 #nw-personal-branding .nwb-calendar-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:5px;margin:12px 0}
 #nw-personal-branding .nwb-calendar-day{min-height:74px;padding:7px 5px;background:#fff;border:1px solid #dce4ef;border-radius:8px;color:#24344d;text-align:left;display:flex;flex-direction:column;align-items:flex-start;gap:5px;margin:0;font-size:12px}
 #nw-personal-branding .nwb-calendar-day[aria-pressed=true]{outline:2px solid #2457D6;background:#f1f5ff}
 #nw-personal-branding .nwb-calendar-day.outside{opacity:.42}
 #nw-personal-branding .nwb-calendar-count{font-size:10px;background:#e8efff;color:#1c469d;border-radius:10px;padding:2px 6px}
 #nw-personal-branding .nwb-calendar-events{border-top:1px solid #e6ebf2;padding:10px 0}
 @media(max-width:600px){#nw-personal-branding .nwb-calendar-day{min-height:54px;padding:5px 3px;font-size:11px}#nw-personal-branding .nwb-calendar-grid{gap:3px}}
 #nw-personal-branding .nwb-preview-wrap{display:flex;justify-content:center;padding:14px;background:#edf1f7;border-radius:12px;margin:12px 0}
 #nw-personal-branding .nwb-preview{width:min(100%,390px);aspect-ratio:4/5;background:#fff;border-radius:10px;overflow:hidden;box-shadow:0 5px 20px #172a4520;display:flex;flex-direction:column}
 #nw-personal-branding .nwb-preview-band{height:9px;background:linear-gradient(90deg,#172A45 0 72%,#2457D6 72% 100%)}
 #nw-personal-branding .nwb-preview-body{padding:24px;display:flex;flex:1;flex-direction:column;justify-content:space-between;min-height:0}
 #nw-personal-branding .nwb-preview-kicker{font-size:10px;letter-spacing:1.3px;font-weight:800;color:#2457D6;text-transform:uppercase}
 #nw-personal-branding .nwb-preview-copy{font-size:19px;line-height:1.35;font-weight:650;color:#172A45;white-space:pre-wrap;overflow-wrap:anywhere;overflow:hidden}
 #nw-personal-branding .nwb-preview-footer{border-top:1px solid #e6ebf2;padding-top:12px;font-size:11px;color:#657187;display:flex;justify-content:space-between;gap:8px}
 @media(max-width:760px){#nw-personal-branding .nwb-grid{grid-template-columns:1fr}}
 </style>
 <div class="nwb-card">
  <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
   <div><h2 style="margin:0 0 5px">NEXTWAY · Personal Branding</h2><p class="nwb-muted" style="margin:0">Reputazione, contenuti e identità social. Separato dai workspace e dalla gestione commerciale dei Lead.</p></div>
   <span class="nwb-pill">AREA AUTONOMA</span>
  </div>
  <div class="nwb-guide" id="nwb-professional-profile">
   <h3 style="margin-top:0">Anagrafica professionale centrale</h3>
   <p class="nwb-muted">Nome, recapiti, presentazione e collegamenti professionali si gestiscono da un unico punto. Personal Branding utilizza questa anagrafica senza duplicare o sovrascrivere i dati.</p>
   <a href="/area-profilo/" style="display:inline-block;padding:9px 12px;border-radius:8px;background:#2457d6;color:#fff;text-decoration:none;font-weight:700">Apri profilo e recapiti centrali</a>
  </div>
  <div class="nwb-grid">
   <div>
    <h3>Identità professionale</h3>
    <label>Nome brand<input id="nwb-brand-name" maxlength="120"></label>
    <label>Headline<input id="nwb-headline" maxlength="240"></label>
    <label>Posizionamento<textarea id="nwb-positioning" maxlength="1500"></textarea></label>
    <label>Biografia social<textarea id="nwb-social-bio" maxlength="1000" placeholder="Biografia trasversale, senza riferimenti a prodotti o aziende specifiche"></textarea></label>
   </div>
   <div>
    <h3>Profili e Pagina gestita</h3>
    <label>Facebook personale · URL<input id="nwb-personal-url" type="url"></label>
    <label>Nome Pagina attuale<input id="nwb-page-name" maxlength="120"></label>
    <label>URL Pagina Facebook<input id="nwb-page-url" type="url"></label>
    <label>Nuovo nome proposto per la Pagina<input id="nwb-proposed-page-name" maxlength="120"></label>
    <label>Nuova biografia proposta<textarea id="nwb-proposed-page-bio" maxlength="1000"></textarea></label>
    <label>LinkedIn personale · URL<input id="nwb-linkedin-url" type="url" placeholder="https://www.linkedin.com/in/…"></label>
    <label>LinkedIn · Sezione Informazioni<textarea id="nwb-linkedin-about" maxlength="2600" placeholder="Presentazione professionale per LinkedIn"></textarea></label>
    <label>Instagram personale · URL<input id="nwb-instagram-url" type="url" placeholder="https://www.instagram.com/…"></label>
    <label>Instagram · Bio breve<textarea id="nwb-instagram-bio" maxlength="150" placeholder="Bio sintetica e riconoscibile"></textarea></label>
   </div>
  </div>
  <div><strong>Temi editoriali ammessi</strong><div id="nwb-pillars"></div><strong>Esclusioni permanenti per i social</strong><div id="nwb-exclusions"></div></div>
  <button id="nwb-save-settings" type="button">Salva impostazioni Personal Branding</button>
  <button id="nwb-copy-bio" class="secondary" type="button">Copia biografia proposta</button>
  <p id="nwb-settings-status" class="nwb-status" role="status" aria-live="polite">Caricamento configurazione…</p>
 </div>
 <div class="nwb-card" id="nwb-identity-guide">
  <h3 style="margin-top:0">Identità visiva e regole editoriali</h3>
  <p class="nwb-muted">Proposta operativa iniziale: riconoscibilità, sobrietà e autenticità. È una guida interna, non modifica i profili social.</p>
  <strong>Palette proposta</strong>
  <div class="nwb-swatches">
   <span class="nwb-swatch"><i class="nwb-chip" style="background:#172A45"></i>Blu navy · #172A45</span>
   <span class="nwb-swatch"><i class="nwb-chip" style="background:#2457D6"></i>Blu energia · #2457D6</span>
   <span class="nwb-swatch"><i class="nwb-chip" style="background:#F4F6F9"></i>Grigio chiaro · #F4F6F9</span>
   <span class="nwb-swatch"><i class="nwb-chip" style="background:#657187"></i>Grigio testo · #657187</span>
  </div>
  <div class="nwb-grid">
   <div class="nwb-guide"><strong>Fotografia e presenza</strong><ul><li>Usare fotografie reali, luce naturale e ambienti credibili.</li><li>Quando compare Domenico, mantenere il volto fedele alla fotografia originale: niente ritocchi estetici, ringiovanimenti o pelle artificiale.</li><li>Abbigliamento elegante ma contemporaneo; alternare ambienti, inquadrature e pose.</li><li>Evitare auto di lusso, denaro, grafici di guadagno e immagini da reclutamento aggressivo.</li></ul></div>
   <div class="nwb-guide"><strong>Grafica e tono</strong><ul><li>Layout pulito, contrasto leggibile e un solo messaggio principale.</li><li>Titoli brevi, tipografia sans-serif, ampio spazio libero.</li><li>Voce competente, diretta, concreta; ironia leggera quando utile.</li><li>Mai promesse di reddito, risultati garantiti o formule miracolose.</li></ul></div>
  </div>
  <div class="nwb-grid">
   <div class="nwb-guide"><strong>LinkedIn · profilo professionale</strong><p>Voce competente e concreta. Mettere in evidenza l’esperienza maturata dal 2012, costruzione di team, formazione, leadership, metodo e innovazione tecnologica. Ogni contenuto deve offrire un punto di vista o un'applicazione utile, senza toni da annuncio di reclutamento.</p><p class="nwb-muted">Struttura: osservazione professionale → problema reale → metodo o esperienza → conclusione utile → invito al confronto.</p><button id="nwb-copy-linkedin-guide" class="secondary" type="button">Copia traccia LinkedIn</button></div>
   <div class="nwb-guide"><strong>Instagram · identità e racconto visivo</strong><p>Voce più immediata e personale. Alternare foto autentiche, brevi riflessioni, caroselli didattici e brevi video. Un solo concetto per contenuto, apertura forte, testo leggibile e invito semplice all'interazione.</p><p class="nwb-muted">Struttura: gancio breve → idea in 3–5 punti o scene → messaggio da ricordare → invito all'interazione. Per le storie: sequenze brevi e spontanee.</p><button id="nwb-copy-instagram-guide" class="secondary" type="button">Copia traccia Instagram</button></div>
   <div class="nwb-guide"><strong>Profilo Facebook personale</strong><p>Voce in prima persona. Esperienze vissute, riflessioni, dietro le quinte, lezioni apprese e punti di vista. Obiettivo: relazione e conversazione autentica.</p><p class="nwb-muted">Struttura consigliata: apertura personale → episodio o idea → lezione concreta → domanda naturale.</p><button id="nwb-copy-profile-guide" class="secondary" type="button">Copia traccia profilo personale</button></div>
   <div class="nwb-guide"><strong>Pagina Facebook gestita</strong><p>Voce editoriale più ordinata. Metodo, formazione, leadership, innovazione, tecnologia e strumenti per lavorare meglio. Obiettivo: rendere chiara la competenza e il valore del progetto.</p><p class="nwb-muted">Struttura consigliata: tema → spiegazione semplice → esempio applicabile → invito non pressante al confronto.</p><button id="nwb-copy-page-guide" class="secondary" type="button">Copia traccia Pagina</button></div>
  </div>
  <button id="nwb-copy-visual-guide" type="button">Copia brief identità visiva</button>
  <p id="nwb-guide-status" class="nwb-status" role="status" aria-live="polite">Linee guida disponibili per la produzione dei contenuti.</p>
 </div>
  <div class="nwb-card" id="nwb-campaign-planner">
   <h3 style="margin-top:0">Piano editoriale coordinato · campagne</h3>
   <p class="nwb-muted">Una campagna nasce da un tema e da un messaggio centrale. Da qui si sviluppano versioni coerenti per Facebook, LinkedIn e Instagram, adattate ai diversi formati.</p>
   <div class="nwb-grid">
    <label>Nome campagna<input id="nwb-campaign-title" maxlength="160" placeholder="Es. Il valore del metodo"></label>
    <label>Data di avvio (facoltativa)<input id="nwb-campaign-date" type="date"></label>
    <label>Tema centrale<textarea id="nwb-campaign-theme" maxlength="500" placeholder="Quale argomento affrontiamo?"></textarea></label>
    <label>Messaggio da lasciare al pubblico<textarea id="nwb-campaign-message" maxlength="700" placeholder="Qual è l'idea che deve restare?"></textarea></label>
    <label>Hook visivo (senza testo)<textarea id="nwb-campaign-hook" maxlength="500" placeholder="Una scena, un gesto, un oggetto o un contrasto visivo"></textarea></label>
    <label>Brief immagini<textarea id="nwb-campaign-visual" maxlength="1600">Fotografia editoriale fotorealistica, elegante e credibile. Palette blu navy, blu energia e toni neutri. Persone reali, pose naturali, ambienti autentici, luce naturale. Se compare Domenico, usare la sua foto di riferimento e mantenere il volto identico, senza ritocchi estetici, ringiovanimento o alterazioni. Nessun testo nell'immagine, salvo eventualmente il nome Domenico Servello o NEXTWAY AI e dettagli grafici minimi. Comunicare il tema con un hook esclusivamente visivo.</textarea></label>
   </div>
   <button id="nwb-save-campaign" type="button">Salva campagna editoriale</button>
   <p id="nwb-campaign-status" class="nwb-status" role="status" aria-live="polite">Le campagne salvate diventano il riferimento comune dei contenuti multicanale.</p>
   <div id="nwb-campaign-list"></div>
  </div>
  <div class="nwb-card" id="nwb-editorial-calendar">
   <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
    <div><h3 style="margin:0">Calendario editoriale</h3><p class="nwb-muted" style="margin:4px 0 0">Promemoria e bozze pianificate per canale. Il calendario non pubblica contenuti.</p></div>
    <div><button id="nwb-calendar-prev" class="secondary" type="button" aria-label="Mese precedente">‹</button><button id="nwb-calendar-next" class="secondary" type="button" aria-label="Mese successivo">›</button></div>
   </div>
   <h4 id="nwb-calendar-month" style="text-align:center"></h4>
   <div class="nwb-calendar-grid" id="nwb-calendar-grid" role="group" aria-label="Giorni del mese"></div>
   <p id="nwb-calendar-status" class="nwb-muted" role="status" aria-live="polite">Caricamento calendario…</p>
   <div id="nwb-calendar-events" aria-live="polite"></div>
  </div>
  <h3 style="margin-top:0">Bozze social · destinazione indipendente</h3>
  <p class="nwb-muted">Ogni bozza è assegnata a un canale preciso. Il sistema non pubblica né invia automaticamente.</p>
  <div class="nwb-grid">
   <label>Campagna collegata<select id="nwb-campaign-select"><option value="">Nessuna campagna</option></select></label>
   <label>Destinazione<select id="nwb-destination"><option value="facebook_personal">Facebook · profilo personale</option><option value="facebook_page">Facebook · Pagina gestita</option><option value="linkedin_personal">LinkedIn · profilo personale</option><option value="instagram_personal">Instagram · profilo personale</option></select></label>
   <label>Titolo interno<input id="nwb-title" maxlength="160" placeholder="Titolo per archivio"></label>
   <label>Formato<select id="nwb-format"><option value="standard">Post standard</option><option value="linkedin_insight">LinkedIn · post di approfondimento</option><option value="linkedin_story">LinkedIn · storia professionale</option><option value="instagram_carousel">Instagram · carosello</option><option value="instagram_reel">Instagram · Reel / video breve</option><option value="instagram_story">Instagram · Storia</option><option value="facebook_story">Facebook · racconto personale</option></select></label>
  </div>
  <label>Testo contenuto<textarea id="nwb-content" maxlength="5000" placeholder="Esperienza, metodo, leadership, AI, innovazione, tecnologia…"></textarea></label>
  <div class="nwb-grid"><p id="nwb-format-hint" class="nwb-muted" aria-live="polite">Post testuale: apertura efficace, un'idea centrale, esempio concreto e chiusura.</p><p id="nwb-char-count" class="nwb-muted" aria-live="polite" style="text-align:right">0 / 5000 caratteri</p></div>
  <button id="nwb-insert-structure" class="secondary" type="button">Inserisci struttura guidata</button>
  <strong>Anteprima grafica del contenuto</strong>
  <p class="nwb-muted">Anteprima orientativa 4:5 per feed social. Il testo viene mostrato senza essere pubblicato.</p>
  <div class="nwb-preview-wrap"><div class="nwb-preview"><div class="nwb-preview-band"></div><div class="nwb-preview-body"><div><div class="nwb-preview-kicker" id="nwb-preview-channel">PROFILO PERSONALE</div><div class="nwb-preview-copy" id="nwb-preview-copy">La tua idea apparirà qui.</div></div><div class="nwb-preview-footer"><strong>Domenico Servello</strong><span>Esperienza · Metodo · Innovazione</span></div></div></div></div>
  <div class="nwb-grid"><label>Promemoria editoriale (facoltativo)<input id="nwb-scheduled-at" type="datetime-local"></label><label style="display:flex;align-items:center;gap:8px"><input id="nwb-editorial-confirm" type="checkbox" style="width:auto">Confermo che il contenuto è trasversale e non cita aziende, prodotti o temi esclusi.</label></div>
  <button id="nwb-save-draft" type="button">Salva bozza</button>
  <button id="nwb-cancel-edit" class="secondary" type="button" hidden>Annulla modifica</button>
  <button id="nwb-refresh-posts" class="secondary" type="button">Aggiorna archivio</button>
  <div id="nwb-posts" class="nwb-muted">Nessuna bozza caricata.</div>
  <h3>Registro delle pubblicazioni</h3><p class="nwb-muted">Storico dei contenuti che hai confermato come pubblicati manualmente. NEXTWAY non verifica autonomamente la presenza del post sul social.</p><div id="nwb-published-register" class="nwb-muted">Nessuna pubblicazione registrata.</div>
  <p id="nwb-post-status" class="nwb-status" role="status" aria-live="polite">Le bozze restano in NEXTWAY finché non decidi di utilizzarle.</p>
 </div>`;
 anchor.insertBefore(section,anchor.firstChild);
 const $=id=>section.querySelector('#'+id);
 let busy=false;
 let editingPostId=null;
 const pillars=['Esperienza e visione imprenditoriale','Network Marketing professionale e costruzione team','Metodo, formazione e duplicazione','Intelligenza artificiale e agenti AI','CRM, piattaforme e innovazione tecnologica','Leadership, organizzazione e crescita personale'];
 const exclusions=['Promozione di prodotti o aziende specifiche','Salute e prevenzione','Benessere e integratori','Promesse di guadagno o risultati garantiti'];
 function say(id,msg){$(id).textContent=msg;}
 function formatGuidance(){const dest=$('nwb-destination').value;const format=$('nwb-format').value;const guidance={standard:'Post testuale: apertura efficace, un’idea centrale, esempio concreto e chiusura.',linkedin_insight:'LinkedIn: punto di vista professionale, problema reale, esperienza o metodo, takeaway e domanda finale. Evita muri di testo.',linkedin_story:'LinkedIn: episodio professionale reale, difficoltà affrontata, scelta compiuta, lezione trasferibile.',instagram_carousel:'Carosello: copertina con promessa informativa, 4–7 slide con un concetto ciascuna, ultima slide con sintesi e domanda.',instagram_reel:'Reel: gancio nei primi secondi, 3 passaggi chiari, esempio visivo e chiusura. Scrivi anche le indicazioni di scena.',instagram_story:'Storia: sequenza di 3–5 schermate, una sola idea, testo molto breve e interazione semplice.',facebook_story:'Racconto personale: episodio, riflessione, cosa hai imparato e domanda naturale.'};const limit=dest==='instagram_personal'?2200:dest==='linkedin_personal'?3000:5000;$('nwb-content').maxLength=limit;$('nwb-char-count').textContent=$('nwb-content').value.length+' / '+limit+' caratteri';$('nwb-format-hint').textContent=guidance[format]||guidance.standard;}
 function insertStructure(){const templates={standard:'APERTURA\n\nIDEA CENTRALE\n\nESEMPIO CONCRETO\n\nCONCLUSIONE / DOMANDA',linkedin_insight:'UN PUNTO DI VISTA\n\nIL PROBLEMA CHE OSSERVO\n\nCOSA HO IMPARATO / IL METODO\n\nUN ESEMPIO CONCRETO\n\nLA LEZIONE DA PORTARE A CASA\n\nDOMANDA PER LA COMMUNITY',linkedin_story:'IL CONTESTO\n\nLA SFIDA PROFESSIONALE\n\nLA SCELTA CHE HO FATTO\n\nCOSA È CAMBIATO NEL MIO MODO DI LAVORARE\n\nLA LEZIONE CHE CONDIVIDO',instagram_carousel:'SLIDE 1 · COPERTINA: il messaggio che incuriosisce\n\nSLIDE 2 · Il problema / la domanda\n\nSLIDE 3 · Primo punto\n\nSLIDE 4 · Secondo punto\n\nSLIDE 5 · Esempio concreto\n\nSLIDE 6 · Sintesi e invito alla conversazione',instagram_reel:'DURATA INDICATIVA: 20–40 secondi\n\nSCENA 1 · GANCIO (0–3 s)\n\nSCENA 2 · IDEA PRINCIPALE\n\nSCENA 3 · ESEMPIO / DIMOSTRAZIONE\n\nSCENA 4 · CHIUSURA E INVITO',instagram_story:'STORIA 1 · APERTURA / DOMANDA\n\nSTORIA 2 · IDEA PRINCIPALE\n\nSTORIA 3 · ESEMPIO\n\nSTORIA 4 · DOMANDA / INTERAZIONE',facebook_story:'L’EPISODIO\n\nCOSA MI HA FATTO RIFLETTERE\n\nCOSA HO IMPARATO\n\nLA DOMANDA CHE LASCIO'};$('nwb-content').value=templates[$('nwb-format').value]||templates.standard;updatePreview();formatGuidance();$('nwb-content').focus();}
 function updatePreview(){const labels={facebook_personal:'FACEBOOK · PROFILO',facebook_page:'FACEBOOK · PAGINA',linkedin_personal:'LINKEDIN · PROFILO',instagram_personal:'INSTAGRAM · PROFILO'};$('nwb-preview-channel').textContent=labels[$('nwb-destination').value]||'CONTENUTO SOCIAL';$('nwb-preview-copy').textContent=$('nwb-content').value.trim()||'La tua idea apparirà qui.';}
 async function context(){const active=await window.NEXTWAY_CLOUD.active();if(!active||!active.c||!active.s||!active.s.user)throw new Error('Accedi a NEXTWAY per utilizzare il Personal Branding.');return active;}
 function values(){return {owner_profile_id:null,brand_name:$('nwb-brand-name').value.trim(),headline:$('nwb-headline').value.trim(),positioning:$('nwb-positioning').value.trim(),social_bio:$('nwb-social-bio').value.trim(),personal_facebook_url:$('nwb-personal-url').value.trim(),linkedin_profile_url:$('nwb-linkedin-url').value.trim(),linkedin_about:$('nwb-linkedin-about').value.trim(),instagram_profile_url:$('nwb-instagram-url').value.trim(),instagram_bio:$('nwb-instagram-bio').value.trim(),managed_page_name:$('nwb-page-name').value.trim(),managed_page_url:$('nwb-page-url').value.trim(),proposed_page_name:$('nwb-proposed-page-name').value.trim(),proposed_page_bio:$('nwb-proposed-page-bio').value.trim(),content_pillars:pillars,excluded_social_topics:exclusions,updated_at:new Date().toISOString()};}
 function fill(row){$('nwb-brand-name').value=row.brand_name||'Domenico Servello';$('nwb-headline').value=row.headline||'Imprenditore nel Network Marketing · Builder internazionale · Formatore · Innovatore';$('nwb-positioning').value=row.positioning||'';$('nwb-social-bio').value=row.social_bio||'';$('nwb-personal-url').value=row.personal_facebook_url||'https://www.facebook.com/profile.php?id=100004907748714';$('nwb-page-name').value=row.managed_page_name||'VITA IN equilibrio';$('nwb-page-url').value=row.managed_page_url||'https://www.facebook.com/profile.php?id=61589129320218&sk=about';$('nwb-proposed-page-name').value=row.proposed_page_name||'Domenico Servello | Network Marketing & Innovazione';$('nwb-proposed-page-bio').value=row.proposed_page_bio||'Esperienza nel Network Marketing maturata dal 2012. Condivido esperienze, metodo, formazione e innovazione per aiutare le persone a sviluppare un’attività professionale con il supporto di tecnologia, AI e strumenti concreti. Nessuna promessa facile: competenze, lavoro e crescita condivisa.';$('nwb-linkedin-url').value=row.linkedin_profile_url||'';$('nwb-linkedin-about').value=row.linkedin_about||'Esperienza nel Network Marketing maturata dal 2012. Sono builder internazionale, formatore e innovatore. Mi occupo di sviluppo di team, metodo, formazione e organizzazione del lavoro. Investo nello sviluppo di strumenti, piattaforme e soluzioni AI per rendere le attività più ordinate, efficaci e duplicabili. Credo nella crescita costruita con competenza, lavoro e supporto concreto.';$('nwb-instagram-url').value=row.instagram_profile_url||'';$('nwb-instagram-bio').value=row.instagram_bio||'Network Marketing | Metodo e leadership | AI e innovazione | Esperienza concreta, senza promesse facili';}
 function renderTags(id,items){$(id).replaceChildren(...items.map(value=>{const el=document.createElement('span');el.className='nwb-pill';el.textContent=value;return el;}));}
 async function loadSettings(){const {c,s}=await context();const {data,error}=await c.from('nextway_personal_branding_settings').select('*').eq('owner_profile_id',s.user.id).maybeSingle();if(error)throw error;if(data){fill(data);}else{fill({});}renderTags('nwb-pillars',pillars);renderTags('nwb-exclusions',exclusions);say('nwb-settings-status',data?'Configurazione Personal Branding caricata.':'Configurazione iniziale pronta: salva per registrarla nel tuo account.');}
 async function saveSettings(){if(busy)return;busy=true;$('nwb-save-settings').disabled=true;try{const {c,s}=await context();const row=values();row.owner_profile_id=s.user.id;const {error}=await c.from('nextway_personal_branding_settings').upsert(row,{onConflict:'owner_profile_id'});if(error)throw error;say('nwb-settings-status','Impostazioni Personal Branding salvate. Nessuna modifica è stata apportata a Facebook.');}catch(e){say('nwb-settings-status','Salvataggio non riuscito: '+e.message);}finally{busy=false;$('nwb-save-settings').disabled=false;}}
 let campaignCache=[];
 let calendarMonth=new Date(new Date().getFullYear(),new Date().getMonth(),1);
 let calendarRows=[];
 let selectedCalendarDay=localDayKey(new Date());
 async function loadCampaigns(){const {c,s}=await context();const {data,error}=await c.from('nextway_personal_branding_campaigns').select('*').eq('owner_profile_id',s.user.id).order('created_at',{ascending:false}).limit(40);if(error)throw error;campaignCache=data||[];const select=$('nwb-campaign-select');const previous=select.value;select.replaceChildren();const none=document.createElement('option');none.value='';none.textContent='Nessuna campagna';select.append(none);campaignCache.forEach(row=>{const option=document.createElement('option');option.value=row.id;option.textContent=row.title;select.append(option);});if(campaignCache.some(row=>row.id===previous))select.value=previous;const list=$('nwb-campaign-list');list.replaceChildren();if(!campaignCache.length){list.textContent='Nessuna campagna salvata.';return;}campaignCache.forEach(row=>{const card=document.createElement('article');card.className='nwb-post';const title=document.createElement('strong');title.textContent=row.title+' · '+row.status;card.append(title);const detail=document.createElement('p');detail.className='nwb-muted';detail.textContent=[row.central_theme,row.start_date?new Date(row.start_date+'T12:00:00').toLocaleDateString('it-IT'):null].filter(Boolean).join(' · ');card.append(detail);const hook=document.createElement('p');hook.textContent='Hook visivo: '+(row.visual_hook||'Da definire');card.append(hook);const use=document.createElement('button');use.className='secondary';use.textContent='Usa questa campagna';use.addEventListener('click',()=>{$('nwb-campaign-select').value=row.id;$('nwb-campaign-status').textContent='Campagna selezionata per le prossime bozze.';});card.append(use);list.append(card);});}
 async function saveCampaign(){const title=$('nwb-campaign-title').value.trim();if(!title){say('nwb-campaign-status','Inserisci il nome della campagna.');return;}try{const {c,s}=await context();const {error}=await c.from('nextway_personal_branding_campaigns').insert({owner_profile_id:s.user.id,title,central_theme:$('nwb-campaign-theme').value.trim(),core_message:$('nwb-campaign-message').value.trim(),visual_hook:$('nwb-campaign-hook').value.trim(),visual_brief:$('nwb-campaign-visual').value.trim(),start_date:$('nwb-campaign-date').value||null,status:$('nwb-campaign-date').value?'planned':'draft'});if(error)throw error;$('nwb-campaign-title').value='';$('nwb-campaign-theme').value='';$('nwb-campaign-message').value='';$('nwb-campaign-hook').value='';$('nwb-campaign-date').value='';await loadCampaigns();await loadCalendar();say('nwb-campaign-status','Campagna salvata. Ora puoi collegare le singole bozze ai diversi canali.');}catch(e){say('nwb-campaign-status','Salvataggio campagna non riuscito: '+e.message);}}
 function localDayKey(date){return date.getFullYear()+'-'+String(date.getMonth()+1).padStart(2,'0')+'-'+String(date.getDate()).padStart(2,'0');}
 function renderCalendar(){
  const grid=$('nwb-calendar-grid');grid.replaceChildren();
  $('nwb-calendar-month').textContent=calendarMonth.toLocaleDateString('it-IT',{month:'long',year:'numeric'});
  const weekdays=['Lun','Mar','Mer','Gio','Ven','Sab','Dom'];
  weekdays.forEach(day=>{const label=document.createElement('span');label.className='nwb-muted';label.style.cssText='text-align:center;font-weight:700';label.textContent=day;grid.append(label);});
  const first=new Date(calendarMonth.getFullYear(),calendarMonth.getMonth(),1);
  const offset=(first.getDay()+6)%7;
  const start=new Date(first.getFullYear(),first.getMonth(),1-offset);
  for(let i=0;i<42;i++){
   const date=new Date(start.getFullYear(),start.getMonth(),start.getDate()+i);
   const key=localDayKey(date);
   const postCount=calendarRows.filter(row=>row.scheduled_at&&localDayKey(new Date(row.scheduled_at))===key).length;const campaignCount=campaignCache.filter(row=>row.start_date===key).length;
   const button=document.createElement('button');button.type='button';button.className='nwb-calendar-day'+(date.getMonth()!==calendarMonth.getMonth()?' outside':'');
   button.setAttribute('aria-pressed',String(key===selectedCalendarDay));button.setAttribute('aria-label',date.toLocaleDateString('it-IT',{dateStyle:'full'})+(postCount?' · '+postCount+' contenuti':'')+(campaignCount?' · '+campaignCount+' campagne':''));
   const number=document.createElement('strong');number.textContent=String(date.getDate());button.append(number);
   if(postCount){const badge=document.createElement('span');badge.className='nwb-calendar-count';badge.textContent=postCount+' '+(postCount===1?'contenuto':'contenuti');button.append(badge);}if(campaignCount){const badge=document.createElement('span');badge.className='nwb-calendar-count';badge.textContent=campaignCount+' '+(campaignCount===1?'campagna':'campagne');button.append(badge);}
   button.addEventListener('click',()=>{selectedCalendarDay=key;if(date.getMonth()!==calendarMonth.getMonth()||date.getFullYear()!==calendarMonth.getFullYear()){calendarMonth=new Date(date.getFullYear(),date.getMonth(),1);loadCalendar();}else{renderCalendar();renderCalendarEvents();}});
   grid.append(button);
  }
  renderCalendarEvents();
 }
 function renderCalendarEvents(){
  const target=$('nwb-calendar-events');target.replaceChildren();
  const heading=document.createElement('strong');heading.textContent='Contenuti del '+new Date(selectedCalendarDay+'T12:00:00').toLocaleDateString('it-IT',{dateStyle:'full'});target.append(heading);
  const rows=calendarRows.filter(row=>row.scheduled_at&&localDayKey(new Date(row.scheduled_at))===selectedCalendarDay).sort((a,b)=>new Date(a.scheduled_at)-new Date(b.scheduled_at));
  const campaigns=campaignCache.filter(row=>row.start_date===selectedCalendarDay);
  if(!rows.length&&!campaigns.length){const empty=document.createElement('p');empty.className='nwb-muted';empty.textContent='Nessun contenuto o avvio campagna in questa giornata.';target.append(empty);return;}
  rows.forEach(row=>{
   const item=document.createElement('article');item.className='nwb-calendar-events';item.dataset.postId=String(row.id);
   const title=document.createElement('strong');title.textContent=new Date(row.scheduled_at).toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit'})+' · '+(row.destination_label||row.destination||'Canale');
   item.append(title);
   const detail=document.createElement('p');detail.className='nwb-muted';const expired=row.status==='scheduled'&&new Date(row.scheduled_at).getTime()<=Date.now();detail.textContent=[row.title||'Bozza senza titolo',row.content_format||'Post standard',expired?'promemoria scaduto · da riprogrammare':(row.status||'scheduled')].join(' · ');item.append(detail);
   const excerpt=document.createElement('p');excerpt.textContent=(row.content||'').slice(0,220)+(row.content&&row.content.length>220?'…':'');item.append(excerpt);
   if(row.status!=='published'&&row.status!=='archived'){
    const schedule=document.createElement('input');schedule.type='datetime-local';schedule.setAttribute('aria-label','Nuova data e ora del promemoria');
    const scheduled=new Date(row.scheduled_at);const localValue=new Date(scheduled.getTime()-scheduled.getTimezoneOffset()*60000).toISOString().slice(0,16);schedule.value=localValue;schedule.style.maxWidth='260px';
    const move=document.createElement('button');move.type='button';move.className='secondary';move.textContent='Sposta promemoria';
    move.addEventListener('click',async()=>{
     const next=new Date(schedule.value);
     if(!schedule.value||!Number.isFinite(next.getTime())||next.getTime()<=Date.now()){say('nwb-calendar-status','Scegli una data e ora future.');return;}
     if(!window.confirm('Confermi di spostare il promemoria di questa bozza?'))return;
     move.disabled=true;
     try{const {c,s}=await context();const {error}=await c.from('nextway_personal_branding_posts').update({scheduled_at:next.toISOString(),status:'scheduled',updated_at:new Date().toISOString()}).eq('id',row.id).eq('owner_profile_id',s.user.id);if(error)throw error;await loadPosts();say('nwb-post-status','Promemoria aggiornato. Nessuna pubblicazione effettuata.');}
     catch(error){say('nwb-calendar-status','Spostamento non riuscito: '+(error.message||'errore'));move.disabled=false;}
    });
    item.append(schedule,move);
   }
   target.append(item);
   const requestedPost=new URLSearchParams(location.search).get('postId');
   if(requestedPost&&String(row.id)===requestedPost){item.style.outline='3px solid #2457d6';item.style.outlineOffset='3px';item.scrollIntoView({behavior:'smooth',block:'center'});item.tabIndex=-1;item.focus({preventScroll:true});const marker=document.createElement('p');marker.className='nwb-muted';marker.textContent='Contenuto aperto dalla notifica NEXTWAY.';item.prepend(marker);}
  });
  campaigns.forEach(campaign=>{const item=document.createElement('article');item.className='nwb-calendar-events';const title=document.createElement('strong');title.textContent='Campagna · '+campaign.title;item.append(title);const detail=document.createElement('p');detail.className='nwb-muted';detail.textContent=[campaign.status||'planned',campaign.central_theme||'Tema da definire'].join(' · ');item.append(detail);target.append(item);});
 }
 async function loadCalendar(){
  try{
   const {c,s}=await context();
   const requestedPost=new URLSearchParams(location.search).get('postId');
   if(requestedPost){const target=await c.from('nextway_personal_branding_posts').select('scheduled_at').eq('id',requestedPost).eq('owner_profile_id',s.user.id).maybeSingle();if(target.error)throw target.error;if(target.data?.scheduled_at){const scheduled=new Date(target.data.scheduled_at);calendarMonth=new Date(scheduled.getFullYear(),scheduled.getMonth(),1);selectedCalendarDay=localDayKey(scheduled);}}
   const start=new Date(calendarMonth.getFullYear(),calendarMonth.getMonth(),1);
   const end=new Date(calendarMonth.getFullYear(),calendarMonth.getMonth()+1,1);
   const {data,error}=await c.from('nextway_personal_branding_posts').select('id,title,destination,destination_label,content,content_format,status,scheduled_at').eq('owner_profile_id',s.user.id).not('scheduled_at','is',null).gte('scheduled_at',start.toISOString()).lt('scheduled_at',end.toISOString()).order('scheduled_at',{ascending:true}).limit(150);
   if(error)throw error;
   calendarRows=data||[];
   $('nwb-calendar-status').textContent=calendarRows.length+' contenuti e '+campaignCache.filter(row=>row.start_date&&row.start_date>=localDayKey(start)&&row.start_date<localDayKey(end)).length+' avvii campagna nel mese. Nessuna pubblicazione automatica.';
   renderCalendar();
  }catch(error){$('nwb-calendar-status').textContent='Calendario non disponibile: '+(error.message||'errore di caricamento');}
 }
 $('nwb-calendar-prev').addEventListener('click',()=>{calendarMonth=new Date(calendarMonth.getFullYear(),calendarMonth.getMonth()-1,1);selectedCalendarDay=localDayKey(calendarMonth);loadCalendar();});
 $('nwb-calendar-next').addEventListener('click',()=>{calendarMonth=new Date(calendarMonth.getFullYear(),calendarMonth.getMonth()+1,1);selectedCalendarDay=localDayKey(calendarMonth);loadCalendar();});
 async function loadPosts(){const {c,s}=await context();const {data,error}=await c.from('nextway_personal_branding_posts').select('*').eq('owner_profile_id',s.user.id).order('created_at',{ascending:false}).limit(30);if(error)throw error;const list=$('nwb-posts');list.replaceChildren();const rows=data||[];if(!rows.length)list.textContent='Nessuna bozza presente.';const publishedList=$('nwb-published-register');publishedList.replaceChildren();const publishedRows=rows.filter(row=>row.status==='published').sort((a,b)=>new Date(b.published_at||b.updated_at||b.created_at)-new Date(a.published_at||a.updated_at||a.created_at));if(!publishedRows.length){publishedList.textContent='Nessuna pubblicazione registrata.';}publishedRows.forEach(row=>{const item=document.createElement('article');item.className='nwb-post';const head=document.createElement('strong');head.textContent=(row.destination_label||row.destination||'Canale')+' · '+(row.title||'Contenuto senza titolo');item.append(head);const when=document.createElement('p');when.className='nwb-muted';when.textContent='Pubblicato il: '+(row.published_at?new Date(row.published_at).toLocaleString('it-IT',{dateStyle:'medium',timeStyle:'short'}):'data non disponibile');item.append(when);if(row.content_format){const fmt=document.createElement('p');fmt.className='nwb-muted';fmt.textContent='Formato: '+row.content_format;item.append(fmt);}const excerpt=document.createElement('p');excerpt.textContent=(row.content||'').slice(0,320)+(row.content&&row.content.length>320?'…':'');item.append(excerpt);publishedList.append(item);});rows.filter(row=>row.status!=='published').forEach(row=>{const item=document.createElement('article');item.className='nwb-post';const campaign=campaignCache.find(x=>x.id===row.campaign_id);if(campaign){const camp=document.createElement('p');camp.className='nwb-muted';camp.textContent='Campagna: '+campaign.title;item.append(camp);}const isExpiredReminder=row.status==='scheduled'&&row.scheduled_at&&new Date(row.scheduled_at).getTime()<=Date.now();const statusLabel=isExpiredReminder?'promemoria scaduto · da riprogrammare':(row.status||'draft');const head=document.createElement('strong');head.textContent=(row.destination_label||row.destination)+' · '+statusLabel;item.append(head);if(row.content_format){const fmt=document.createElement('p');fmt.className='nwb-muted';fmt.textContent='Formato: '+row.content_format;item.append(fmt);}if(row.scheduled_at){const when=document.createElement('p');when.className='nwb-muted';when.textContent=(isExpiredReminder?'Promemoria scaduto — nessuna pubblicazione effettuata: ':'Promemoria: ')+new Date(row.scheduled_at).toLocaleString('it-IT',{dateStyle:'medium',timeStyle:'short'});item.append(when);}if(row.title){const title=document.createElement('p');title.textContent=row.title;item.append(title);}const body=document.createElement('p');body.textContent=row.content;item.append(body);if(row.status!=='published'&&row.status!=='archived'){const actions=document.createElement('div');const copy=document.createElement('button');copy.className='secondary';copy.textContent='Copia testo';copy.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(row.content);say('nwb-post-status','Testo copiato. Pubblica manualmente sul canale selezionato.');}catch{say('nwb-post-status','Copia non disponibile: seleziona e copia il testo.');}});actions.append(copy);const edit=document.createElement('button');edit.className='secondary';edit.textContent='Modifica';edit.addEventListener('click',()=>{editingPostId=row.id;$('nwb-destination').value=row.destination||'facebook_personal';$('nwb-title').value=row.title||'';$('nwb-format').value=row.content_format||'standard';$('nwb-content').value=row.content||'';$('nwb-campaign-select').value=row.campaign_id||'';$('nwb-scheduled-at').value=row.scheduled_at?new Date(new Date(row.scheduled_at).getTime()-new Date(row.scheduled_at).getTimezoneOffset()*60000).toISOString().slice(0,16):'';$('nwb-editorial-confirm').checked=false;$('nwb-save-draft').textContent='Salva modifiche';$('nwb-cancel-edit').hidden=false;formatGuidance();updatePreview();$('nwb-content').focus();say('nwb-post-status','Bozza caricata nell’editor. Apporta le modifiche e conferma nuovamente il promemoria editoriale prima di salvare.');});actions.append(edit);const published=document.createElement('button');published.textContent='Registra come pubblicato';published.addEventListener('click',async()=>{if(!window.confirm('Confermi di aver pubblicato personalmente questo contenuto sul canale selezionato?'))return;try{const {c,s}=await context();const {error}=await c.from('nextway_personal_branding_posts').update({status:'published',published_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq('id',row.id).eq('owner_profile_id',s.user.id);if(error)throw error;await loadPosts();say('nwb-post-status','Pubblicazione registrata manualmente.');}catch(e){say('nwb-post-status','Aggiornamento non riuscito: '+e.message);}});actions.append(published);item.append(actions);}list.append(item);});await loadCalendar();}
 const blockedSocialTerms=/\b(salute|health|benessere|wellness|prevenzione|integratori|zinzino|balance\s?oil|omega[- ]?3|supplementi|patologie|malattie|diagnosi|terapia|medicale|clinico|nutrizione|alimentazione|fitness|dimagrimento|farmaco|vitamine)\b/i;
 async function saveDraft(){const content=$('nwb-content').value.trim();const limit=$('nwb-destination').value==='instagram_personal'?2200:$('nwb-destination').value==='linkedin_personal'?3000:5000;if(!content){say('nwb-post-status','Inserisci il testo della bozza.');return;}if(content.length>limit){say('nwb-post-status','Il testo supera il limite editoriale impostato per questo canale ('+limit+' caratteri).');return;}if(blockedSocialTerms.test(content)){say('nwb-post-status','Bozza bloccata: contiene riferimenti esclusi (salute, benessere, prevenzione, prodotti o marchi già riconosciuti).');return;}if(!$('nwb-editorial-confirm').checked){say('nwb-post-status','Conferma che il contenuto è trasversale e non cita aziende, prodotti o temi esclusi.');return;}const rawDate=$('nwb-scheduled-at').value;const scheduledAt=rawDate?new Date(rawDate):null;if(rawDate&&(!Number.isFinite(scheduledAt.getTime())||scheduledAt.getTime()<=Date.now())){say('nwb-post-status','Il promemoria deve avere una data e ora future.');return;}try{const {c,s}=await context();const dest=$('nwb-destination').value;const labels={facebook_personal:'Facebook · profilo personale',facebook_page:'Facebook · Pagina gestita',linkedin_personal:'LinkedIn · profilo personale',instagram_personal:'Instagram · profilo personale'};const payload={destination:dest,destination_label:labels[dest],title:$('nwb-title').value.trim(),content,campaign_id:$('nwb-campaign-select').value||null,content_format:$('nwb-format').value,status:scheduledAt?'scheduled':'draft',scheduled_at:scheduledAt?scheduledAt.toISOString():null,updated_at:new Date().toISOString()};const wasEditing=Boolean(editingPostId);let result;if(editingPostId){result=await c.from('nextway_personal_branding_posts').update(payload).eq('id',editingPostId).eq('owner_profile_id',s.user.id);}else{result=await c.from('nextway_personal_branding_posts').insert({...payload,owner_profile_id:s.user.id});}if(result.error)throw result.error;editingPostId=null;$('nwb-content').value='';$('nwb-title').value='';$('nwb-scheduled-at').value='';$('nwb-editorial-confirm').checked=false;$('nwb-save-draft').textContent='Salva bozza';$('nwb-cancel-edit').hidden=true;await loadPosts();say('nwb-post-status',scheduledAt?'Promemoria editoriale salvato. NEXTWAY non pubblicherà automaticamente.':(wasEditing?'Bozza aggiornata nell’archivio Personal Branding. Nessuna pubblicazione effettuata.':'Bozza salvata nell’archivio Personal Branding. Nessuna pubblicazione effettuata.'));}catch(e){say('nwb-post-status','Salvataggio non riuscito: '+e.message);}}
 function copyGuide(id,text){$(id).addEventListener('click',async()=>{try{await navigator.clipboard.writeText(text);say('nwb-guide-status','Traccia copiata. Puoi riutilizzarla nella preparazione dei contenuti.');}catch{say('nwb-guide-status','Copia non disponibile: seleziona e copia il testo della traccia.');}});}
 const visualBrief=`IDENTITÀ VISIVA · DOMENICO SERVELLO
Palette proposta: blu navy #172A45, blu energia #2457D6, grigio chiaro #F4F6F9, grigio testo #657187.
Stile: professionale, sobrio, contemporaneo, autentico. Layout pulito, contrasto leggibile, tipografia sans-serif, un solo messaggio principale. Fotografie reali e luce naturale. Se compare Domenico, preservare il volto originale senza ritocchi estetici o pelle artificiale. Variare ambienti, pose e inquadrature. Evitare lusso ostentato, denaro, grafici di guadagno e reclutamento aggressivo.`;
 const profileGuide=`FACEBOOK · PROFILO PERSONALE
Voce in prima persona, autentica e conversazionale. Raccontare esperienze, riflessioni, dietro le quinte, lezioni apprese e punti di vista. Struttura: apertura personale → episodio o idea → lezione concreta → domanda naturale. Nessun riferimento a prodotti, aziende specifiche, salute o benessere. Nessuna promessa di guadagno.`;
 const linkedinGuide=`LINKEDIN · PROFILO PROFESSIONALE
Voce competente, concreta e autorevole. Valorizzare l’esperienza maturata dal 2012, la costruzione di team, formazione, leadership, metodo e innovazione tecnologica. Struttura: osservazione professionale → problema reale → metodo o esperienza → conclusione utile → invito al confronto. Niente reclutamento aggressivo, aziende o prodotti specifici, salute o benessere, promesse di reddito.`;
 const instagramGuide=`INSTAGRAM · IDENTITÀ E RACCONTO VISIVO
Voce immediata, personale e visiva. Alternare fotografie autentiche, riflessioni brevi, caroselli didattici e video brevi. Un solo concetto per contenuto. Struttura: gancio → 3–5 punti o scene → messaggio da ricordare → invito all'interazione. Per le storie: sequenze brevi e spontanee. Nessun riferimento a prodotti, aziende specifiche, salute o benessere, né promesse di reddito.`;
 const pageGuide=`FACEBOOK · PAGINA GESTITA
Voce editoriale ordinata e autorevole. Temi: Network Marketing professionale, metodo, formazione, leadership, innovazione, AI, CRM, piattaforme e tecnologia. Struttura: tema → spiegazione semplice → esempio applicabile → invito non pressante al confronto. Nessun riferimento a prodotti, aziende specifiche, salute o benessere. Nessuna promessa di guadagno.`;

 copyGuide('nwb-copy-visual-guide',visualBrief);copyGuide('nwb-copy-profile-guide',profileGuide);copyGuide('nwb-copy-page-guide',pageGuide);copyGuide('nwb-copy-linkedin-guide',linkedinGuide);copyGuide('nwb-copy-instagram-guide',instagramGuide);
 $('nwb-content').addEventListener('input',()=>{updatePreview();formatGuidance();});$('nwb-destination').addEventListener('change',()=>{const dest=$('nwb-destination').value;const formats={facebook_personal:'standard',facebook_page:'standard',linkedin_personal:'linkedin_insight',instagram_personal:'instagram_carousel'};$('nwb-format').value=formats[dest];formatGuidance();updatePreview();});$('nwb-format').addEventListener('change',formatGuidance);$('nwb-insert-structure').addEventListener('click',insertStructure);formatGuidance();updatePreview();
 $('nwb-cancel-edit').addEventListener('click',()=>{editingPostId=null;$('nwb-content').value='';$('nwb-title').value='';$('nwb-scheduled-at').value='';$('nwb-editorial-confirm').checked=false;$('nwb-save-draft').textContent='Salva bozza';$('nwb-cancel-edit').hidden=true;formatGuidance();updatePreview();say('nwb-post-status','Modifica annullata. La bozza originale resta nell’archivio.');});$('nwb-save-settings').addEventListener('click',saveSettings);$('nwb-save-campaign').addEventListener('click',saveCampaign);$('nwb-save-draft').addEventListener('click',saveDraft);$('nwb-refresh-posts').addEventListener('click',()=>loadPosts().then(()=>say('nwb-post-status','Archivio aggiornato.')).catch(e=>say('nwb-post-status',e.message)));$('nwb-copy-bio').addEventListener('click',async()=>{try{await navigator.clipboard.writeText($('nwb-proposed-page-bio').value);say('nwb-settings-status','Biografia copiata. Incollala su Facebook solo dopo averla approvata.');}catch{say('nwb-settings-status','Copia non disponibile: seleziona il testo della biografia.');}});
 renderCalendar();loadSettings().catch(e=>say('nwb-settings-status',e.message));loadCampaigns().then(loadPosts).catch(e=>say('nwb-campaign-status',e.message));
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();