(function(){
'use strict';
const legacyPartnerRegistrationToken=new URLSearchParams(location.search).get('partner_register');
if(legacyPartnerRegistrationToken){
 const destination=new URL('/nextway-partner-register.html',location.origin);
 destination.searchParams.set('partner_register',legacyPartnerRegistrationToken);
 location.replace(destination.toString());
 return;
}
const previewHost=/^deploy-preview-\d+--misura-test-benessere\.netlify\.app$/.test(location.hostname)||(/\.misura-test-benessere\.pages\.dev$/.test(location.hostname)&&location.hostname!=='misura-test-benessere.pages.dev');
if(new URLSearchParams(location.search).get('nextway_demo')==='1'&&previewHost)return;
const CFG='nextway_supabase_config_v1',KEY='nextway_ai_records_v1';
// Resume is limited to the exact user-authorized record snapshot; changed records are excluded.
let syncResumeRunning=false;
 function syncResumeKey(userId){return 'nextway_sync_resume_v1:'+userId;}
function isNextwayPreviewHost(){const host=String(location.hostname||'').toLowerCase();return /^deploy-preview-\d+--misura-test-benessere\.netlify\.app$/.test(host)||(/\.misura-test-benessere\.pages\.dev$/.test(host)&&host!=='misura-test-benessere.pages.dev');}
 function isTechnicalTestLead(record){const x=record&&typeof record==='object'?record:{};const source=String(x.source||x.source_name||'').trim().toUpperCase();const url=String(x.url||x.source_url||'').trim();const evidence=String(x.evidence||x.public_evidence||'');return x.is_test===true||(source==='TEST TECNICO NEXTWAY'&&url==='https://example.com/nextway-test'&&evidence.includes("Record fittizio creato esclusivamente per verificare il funzionamento tecnico dell'AI Setter. Nessuna persona reale."));}
 function syncResumeFingerprint(x){return JSON.stringify([x.name||'',x.url||'',x.source||'',x.evidence||'',x.category||'',x.identity_check||'',x.verified_at||'',x.workspace_id||'',x.commercial_audience||'',x.qualification||'',x.manual_review_confirmed===true,x.is_test===true,x.archived_at||'',x.status||'',x.category_manual_confirmed===true]);}
 function localArchiveKey(userId){if(typeof userId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userId))throw new Error('Profilo non valido per archivio locale.');return KEY+':'+userId;}
 function activateLocalArchive(userId){const archive=window.NEXTWAY_LOCAL_ARCHIVE;if(!archive)return false;if(typeof archive.activate!=='function')throw new Error('Archivio locale non valido: ricarica la pagina.');archive.activate(userId);return true;}
 function clearLocalArchive(){const archive=window.NEXTWAY_LOCAL_ARCHIVE;if(archive&&typeof archive.clear==='function')archive.clear();}
const style=`#nw-cloud{max-width:1160px;margin:18px auto;padding:0 18px;font:14px system-ui;color:#172033}#nw-cloud .nwbox{background:#fff;border:1px solid #dce4ef;border-radius:12px;padding:15px;margin:10px 0}#nw-cloud .nwgrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}#nw-cloud input,#nw-cloud textarea{width:100%;padding:9px;border:1px solid #ccd5e2;border-radius:7px;font:inherit;margin:4px 0 8px}#nw-cloud button{border:0;border-radius:7px;padding:9px 12px;background:#2457d6;color:#fff;font-weight:650;cursor:pointer;margin:4px 5px 4px 0}#nw-cloud button.secondary{background:#edf1f7;color:#24344d}#nw-cloud .nwmuted{color:#647187;font-size:12px}#nw-cloud .nwresult{border-top:1px solid #e5eaf1;padding:10px 0;overflow-wrap:anywhere}#nw-cloud .nwresult a{color:#2457d6}#nw-cloud .nwstatus{font-weight:650;margin-left:8px}#nw-cloud .nw-partner-admin-actions{display:flex;flex-direction:column;align-items:flex-start;gap:12px;margin:12px 0}#nw-cloud .nw-partner-admin-actions button{display:inline-flex;align-items:center;justify-content:center;width:max-content;max-width:100%;margin:0;min-height:42px;padding:10px 16px}#nw-cloud .nw-partner-admin-actions button+button{margin-top:2px}@media(max-width:650px){#nw-cloud .nwgrid{grid-template-columns:1fr}#nw-cloud .nw-partner-admin-actions{align-items:stretch}#nw-cloud .nw-partner-admin-actions button{width:100%}}`;
function init(){
 if(document.getElementById('nw-cloud'))return;
 const header=document.querySelector('header');if(!header)return;
 const root=document.createElement('section');root.id='nw-cloud';
 root.innerHTML=`<style>${style}</style><div class="nwbox"><h2 style="margin:0 0 8px">NEXTWAY · Connessione centrale</h2><p class="nwmuted">Autenticazione personale, ricerca pubblica assistita e archivio Supabase. I risultati non diventano Lead finché non li verifichi e li acquisisci manualmente.</p><div class="nwgrid"><label>URL progetto Supabase<input id="nw-url" type="url" placeholder="https://xxxx.supabase.co"></label><label>Publishable key<input id="nw-key" type="password" autocomplete="off" placeholder="sb_publishable_..."></label></div><div><button id="nw-config">Salva configurazione</button><span id="nw-status" class="nwstatus">Non configurato</span></div><div class="nwgrid"><label>Email<input id="nw-email" type="email" autocomplete="username" placeholder="email account"></label><label>Password<input id="nw-password" type="password" autocomplete="current-password" placeholder="Password Supabase"></label></div><button id="nw-login">Accedi</button><button id="nw-signup" class="secondary">Crea account</button><button id="nw-recover" class="secondary">Password dimenticata?</button><button id="nw-logout" class="secondary">Esci</button><button id="nw-sync" class="secondary">Sincronizza archivio locale</button><button id="nw-pull" class="secondary">Carica archivio cloud</button><p id="nw-message" class="nwmuted" aria-live="polite">La configurazione salva solo URL e publishable key nel browser. La password non viene memorizzata.</p></div><div class="nwbox"><h3 style="margin:0 0 8px">Ricerca web assistita</h3><div class="nwgrid"><label>Workspace di ricerca<select id="nw-search-workspace"><option value="">Accedi per caricare i workspace autorizzati</option></select></label><label>Profilo da individuare<select id="nw-search-segment"><option value="wellness_pro">Professionisti salute e benessere</option><option value="wellness_networker">Networker del settore wellness</option><option value="new_networker">Networker alle prime armi</option><option value="other_networker">Networker di altri settori</option><option value="entrepreneur">Imprenditori e titolari di attività</option><option value="side_income">Persone interessate a un lavoro extra</option><option value="business_seeking">Persone interessate a un’attività imprenditoriale</option><option value="exnetworker">Ex-networker</option><option value="customers">Potenziali clienti interessati al benessere</option></select></label><label>Mercato / area geografica<input id="nw-search-market" type="text" maxlength="120" value="Italia" placeholder="Italia, regione o città"></label></div><label>Query di ricerca<textarea id="nw-query" rows="2" placeholder='Es. "network marketing" "cerco collaboratori" Italia'></textarea></label><button id="nw-search">Cerca sul web</button><span class="nwmuted">La ricerca richiede login, workspace autorizzato e Edge Function pubblicata su Supabase. Le ricerche esterne possono consumare unità del provider.</span><div id="nw-results"></div></div><div class="nwbox" id="nw-org-activity" hidden><h3 style="margin:0 0 8px">Registro attività organizzazione</h3><p class="nwmuted">Vista amministratore · eventi audit Lead · massimo 100 per caricamento. Non mostra snapshot o note personali.</p><div class="nwgrid"><label>Dal<input id="nw-act-from" type="date"></label><label>Al<input id="nw-act-to" type="date"></label><label>Operazione<select id="nw-act-action"><option value="">Tutte</option><option value="INSERT">Creazione</option><option value="UPDATE">Modifica</option><option value="DELETE">Eliminazione</option></select></label><label>ID profilo proprietario (facoltativo)<input id="nw-act-owner" type="text" placeholder="UUID, se necessario"></label></div><button id="nw-act-load">Applica filtri</button><button id="nw-act-more" class="secondary" disabled>Carica altri</button><span id="nw-act-status" class="nwmuted" aria-live="polite"></span><div id="nw-act-results"></div></div><div class="nwbox" id="nw-conversion-queue" hidden><h3 style="margin:0 0 8px">Richieste conversione Lead</h3><p class="nwmuted">Coda riservata a platform_admin. La verifica non crea ancora account o profili.</p><button id="nw-conv-load">Carica richieste pendenti</button><button id="nw-conv-ready-load" class="secondary">Mostra pronte per attivazione</button><span id="nw-conv-status" class="nwmuted" aria-live="polite"></span><div id="nw-conv-results"></div><div class="nwbox"><h3>Link personale registrazione Partner</h3><p class="nwmuted">Genera un link da inviare alla persona. Il codice sponsor Zinzino resta associato al tuo workspace; il candidato inserisce il proprio codice Partner.</p><div class="nwgrid"><label>Workspace<select id="nw-partner-link-workspace"><option value="">Carica workspace dopo l’accesso</option></select></label><label>Il tuo codice sponsor Zinzino<input id="nw-partner-sponsor-code" value="2017234122" maxlength="80"></label></div><button id="nw-partner-link-create">Genera link personale</button><span id="nw-partner-link-status" class="nwmuted" aria-live="polite"></span><div id="nw-partner-link-output"></div></div><div class="nwbox"><h3>Richieste di registrazione Partner</h3><p class="nwmuted">Le richieste restano in attesa finché non verifichi personalmente l’iscrizione ufficiale a Zinzino.</p><button id="nw-partner-requests-load" class="secondary">Carica richieste Partner</button><span id="nw-partner-requests-status" class="nwmuted" aria-live="polite"></span><div id="nw-partner-requests"></div></div><div class="nwbox"><h3>Gestione esclusiva Partner</h3><p class="nwmuted">Funzione riservata a platform_admin. Puoi sospendere l’accesso, disattivare l’account conservando i dati oppure riattivare un Partner.</p><div class="nw-partner-admin-actions"><button id="nw-partner-admin-load" class="secondary">Carica Partner</button><button id="nw-partner-admin-test-create" class="secondary">Crea Partner sintetico TEST</button></div><span id="nw-partner-admin-status" class="nwmuted" aria-live="polite"></span><div id="nw-partner-admin-list"></div></div></div><div class="nwbox" id="nw-partner-public-registration" hidden><h2>Registrazione Partner NEXTWAY</h2><p class="nwmuted">Compila i dati richiesti. Il tuo referente verificherà la tua iscrizione Zinzino prima di autorizzare l’account NEXTWAY.</p><div class="nwgrid"><label>Nome e cognome<input id="nw-public-partner-name" maxlength="160" autocomplete="name"></label><label>Email<input id="nw-public-partner-email" type="email" maxlength="254" autocomplete="email"></label><label>Telefono (facoltativo)<input id="nw-public-partner-phone" maxlength="40" autocomplete="tel"></label><label>Codice identificativo Partner Zinzino<input id="nw-public-partner-code" maxlength="80" required></label></div><button id="nw-public-partner-submit">Invia richiesta di registrazione</button><p id="nw-public-partner-status" class="nwmuted" aria-live="polite"></p></div>`;
 header.insertAdjacentElement('afterend',root);
 const $=id=>document.getElementById(id),say=t=>{$('nw-message').textContent=t};
 const safeHttpUrl=value=>{try{const u=new URL(String(value??'').trim());return ['http:','https:'].includes(u.protocol)&&u.hostname&&!u.username&&!u.password?u.href:''}catch{return ''}};
 function canonicalSearchArchiveUrl(value){try{const u=new URL(String(value||''));if(!['http:','https:'].includes(u.protocol)||u.username||u.password)return '';u.hash='';u.hostname=u.hostname.toLowerCase().replace(/^www\./,'');['utm_source','utm_medium','utm_campaign','utm_term','utm_content','fbclid','gclid','ref','source'].forEach(k=>u.searchParams.delete(k));u.searchParams.sort();u.pathname=u.pathname.replace(/\/+$/,'')||'/';return u.toString().replace(/\/$/,'')}catch{return ''}}
 function readSearchArchiveRows(userId){try{const value=JSON.parse(localStorage.getItem(localArchiveKey(userId))||'[]');return Array.isArray(value)?value:[]}catch{throw new Error('Archivio locale non leggibile.');}}
 function readSearchArchiveMeta(lead){const notes=String(lead?.notes||''),marker='[NEXTWAY_PROSPECT_METADATA_V1]',i=notes.lastIndexOf(marker);if(i<0)return {};try{const value=JSON.parse(notes.slice(i+marker.length).trim());return value&&typeof value==='object'?value:{}}catch{return {}}}
 function getLocalSearchArchiveIndex(userId,workspaceId=''){const rows=readSearchArchiveRows(userId),urls=[],identityKeys=[],prospects=[];for(const lead of rows){if(lead.is_test)continue;if(workspaceId&&lead.workspace_id!==workspaceId)continue;const url=canonicalSearchArchiveUrl(lead.url),meta=readSearchArchiveMeta(lead),keys=Array.isArray(meta.identity_keys)?meta.identity_keys.filter(value=>typeof value==='string'):[];if(url)urls.push(url);identityKeys.push(...keys);prospects.push({url,identity_keys:keys,status:String(lead.status||'Da verificare'),name:String(lead.name||'').slice(0,120),cloud_id:typeof lead.cloud_id==='string'?lead.cloud_id:'',workspace_id:lead.workspace_id||null});}return {urls:[...new Set(urls)],identity_keys:[...new Set(identityKeys)],prospects};}
 function addSearchLeadToLocalArchive(userId,record){
  const key=localArchiveKey(userId),url=safeHttpUrl(record?.url);if(!url)throw new Error('URL della fonte non valido.');
  const workspaceId=typeof record?.workspace_id==='string'?record.workspace_id.trim():'';if(workspaceId&&!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(workspaceId))throw new Error('Workspace non valido: acquisizione sospesa.');
  const title=String(record?.title||'').trim().slice(0,120),evidence=String(record?.evidence||'').trim().slice(0,4000);if(!title||!evidence)throw new Error('Il risultato non contiene titolo o evidenza sufficienti.');
  const rows=readSearchArchiveRows(userId),canonical=canonicalSearchArchiveUrl(url);
  const identityKeys=[...new Set((Array.isArray(record?.identity_keys)?record.identity_keys:[]).map(value=>String(value||'').trim().toLowerCase()).filter(value=>/^(linkedin:[a-z0-9._-]{2,100}|email:[^\s@]+@[^\s@]+\.[^\s@]+|phone:\d{9,15})$/.test(value)))];
  const duplicate=rows.find(lead=>!lead.is_test&&(!workspaceId||lead.workspace_id===workspaceId)&&(canonicalSearchArchiveUrl(lead.url)===canonical||(identityKeys.length&&identityKeys.some(k=>(readSearchArchiveMeta(lead).identity_keys||[]).includes(k)))));
  if(duplicate)return {duplicate:true,lead:duplicate};
  const quality=record?.evidence_quality&&typeof record.evidence_quality==='object'?record.evidence_quality:{},raw=quality.prospect_profile&&typeof quality.prospect_profile==='object'?quality.prospect_profile:{};
  const profile={name:String(raw.name||title).trim().slice(0,120),profession:String(raw.profession||'').trim().slice(0,180),company_brand:String(raw.company_brand||raw.organization||'').trim().slice(0,180),location:String(raw.location||'').trim().slice(0,180)};
  const rawContacts=record?.public_contacts&&typeof record.public_contacts==='object'?record.public_contacts:{},publicContacts={emails:[],phones:[],whatsapp:[],socials:[]};
  for(const field of Object.keys(publicContacts))publicContacts[field]=Array.isArray(rawContacts[field])?rawContacts[field].filter(x=>typeof x==='string').slice(0,10):[];
  const contactNotes=[...publicContacts.emails.map(x=>'Email pubblicata: '+x),...publicContacts.phones.map(x=>'Telefono pubblicato: '+x),...publicContacts.whatsapp.map(x=>'Link WhatsApp pubblicato: '+x),...publicContacts.socials.map(x=>'Profilo social pubblicato: '+x)];
  const metadata={sources:(Array.isArray(record?.sources)?record.sources:[]).filter(x=>x&&typeof x==='object').slice(0,30),public_contacts:publicContacts,identity_keys:identityKeys,prospect_profile:raw,suggested_category:['potential_partner','final_customer','wellness_professional'].includes(record?.category)?record.category:null,target_classification:quality.target_classification&&typeof quality.target_classification==='object'?quality.target_classification:null,commercial_qualification:quality.commercial_qualification&&typeof quality.commercial_qualification==='object'?quality.commercial_qualification:null};
  const score=Math.max(0,Math.min(100,Number(quality.score)||0)),identityScore=Math.max(0,Math.min(40,Number(quality.identityScore)||0)),relevanceScore=Math.max(0,Math.min(40,Number(quality.relevanceScore)||0)),evidenceScore=Math.max(0,Math.min(20,Number(quality.evidenceScore)||0));
  const lead={id:Date.now().toString(36)+Math.random().toString(36).slice(2,7),workspace_id:workspaceId||null,name:profile.name,profession:profile.profession,company_brand:profile.company_brand,location:profile.location,partner_company_id:String(record.company_id||'zinzino').slice(0,80),partner_company_name:String(record.company_name||'Zinzino').slice(0,120),category:'research_result',suggested_category:metadata.suggested_category,category_manual_confirmed:false,partner_type:String(record.partner_type||''),networker_stage:String(record.networker_stage||'').slice(0,100),mode:'Affinità professionale',signal_type:'Altro segnale documentato',source:new URL(url).hostname,url,evidence,public_contacts:publicContacts,evidence_quality:{score,identityScore,relevanceScore,evidenceScore,identity:String(quality.identity||'Identità individuale non confermata').slice(0,120),entityType:String(quality.entityType||'Identità individuale non confermata').slice(0,120),reasons:Array.isArray(quality.reasons)?quality.reasons.filter(x=>typeof x==='string').slice(0,8):[],prospect_profile:profile,target_classification:metadata.target_classification,commercial_qualification:metadata.commercial_qualification},prospect_score:score,prospect_identity_score:identityScore,prospect_relevance_score:relevanceScore,prospect_evidence_score:evidenceScore,prospect_entity_type:String(quality.entityType||'Identità individuale non confermata'),prospect_score_reasons:(Array.isArray(quality.reasons)?quality.reasons:[]).join(' · '),fit_status:'Non valutato',verified_at:'',identity_check:'pending',qualification:'Da approfondire',fit:0,activity:0,presence:0,interest:0,approach:0,status:'Da verificare',is_test:record?.is_test===true,requires_manual_qualification:true,notes:'Acquisito dalla Ricerca NEXTWAY. Informazioni e punteggio documentale da verificare manualmente. '+(contactNotes.join(' | ')||'Nessun recapito pubblico rilevato.')+'\n\n[NEXTWAY_PROSPECT_METADATA_V1]\n'+JSON.stringify(metadata),created:new Date().toISOString(),local_dirty:true};
  rows.unshift(lead);localStorage.setItem(key,JSON.stringify(rows));return {duplicate:false,lead};
 }

 let client=null,clientConfig='',session=null,authListenerBound=false;
 const publicConfig=window.NEXTWAY_PUBLIC_CONFIG||{};
 const host=String(window.location.hostname||'').toLowerCase();
 const isCloudflarePreview=host.endsWith('.misura-test-benessere.pages.dev')&&host!=='misura-test-benessere.pages.dev';
 const isNetlifyDeployPreview=/^deploy-preview-\d+--misura-test-benessere\.netlify\.app$/.test(host);
 const isIsolatedPreview=isCloudflarePreview||isNetlifyDeployPreview;
 try{
  const cfg=isIsolatedPreview?{}:JSON.parse(localStorage.getItem(CFG)||'{}');
  $('nw-url').value=isIsolatedPreview?(publicConfig.environment==='preview'?publicConfig.supabaseUrl:''):(cfg.url||publicConfig.supabaseUrl||'');
  $('nw-key').value=isIsolatedPreview?(publicConfig.environment==='preview'?publicConfig.supabasePublishableKey:''):(cfg.key||publicConfig.supabasePublishableKey||'');
 }catch(e){$('nw-url').value=isIsolatedPreview?'':(publicConfig.supabaseUrl||'');$('nw-key').value=isIsolatedPreview?'':(publicConfig.supabasePublishableKey||'');}
 if(isIsolatedPreview){
  $('nw-url').readOnly=true;$('nw-key').readOnly=true;$('nw-config').disabled=true;
  $('nw-message').textContent=publicConfig.environment==='preview'?'Preview isolata: connessione consentita esclusivamente al progetto Supabase di test. Le configurazioni locali precedenti vengono ignorate.':'Preview bloccata: configurazione Supabase di test assente o non valida.';
 }
 function getConfig(){
  if(isIsolatedPreview){
   if(publicConfig.environment!=='preview'||!publicConfig.supabaseUrl||!publicConfig.supabasePublishableKey)throw new Error('Preview isolata: configurazione Supabase di test non disponibile. Connessione bloccata.');
   return {url:String(publicConfig.supabaseUrl).replace(/\/$/,''),key:String(publicConfig.supabasePublishableKey)};
  }
  return {url:($('nw-url').value.trim()||publicConfig.supabaseUrl||'').replace(/\/$/,''),key:$('nw-key').value.trim()||publicConfig.supabasePublishableKey||''};
 }
 function setup(){const c=getConfig();if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(c.url)||!c.key){throw new Error('Inserisci URL Supabase valido e publishable key.');}if(!window.supabase||!window.supabase.createClient)throw new Error('Libreria Supabase non caricata. Ricarica la pagina.');localStorage.setItem(CFG,JSON.stringify(c));if(!client||clientConfig!==c.url+'|'+c.key){clearLocalArchive();session=null;authListenerBound=false;client=window.supabase.createClient(c.url,c.key);clientConfig=c.url+'|'+c.key;if(!authListenerBound){client.auth.onAuthStateChange((event,nextSession)=>{const previousId=session?.user?.id||null;const emailConfirmed=Boolean(nextSession?.user?.email_confirmed_at||nextSession?.user?.confirmed_at);if(nextSession&&!emailConfirmed){session=null;clearLocalArchive();status();say('Accesso sospeso: conferma prima l’indirizzo email dal link ricevuto.');queueMicrotask(()=>client.auth.signOut().catch(error=>say('Chiusura sessione non riuscita: '+error.message)));return;}session=nextSession;const nextId=session?.user?.id||null;if(previousId!==nextId){clearLocalArchive();$('nw-results').replaceChildren();$('nw-act-results').replaceChildren();$('nw-org-activity').hidden=true;orgActivityOffset=0;}if(!session)clearLocalArchive();status();if(event==='INITIAL_SESSION'&&session){queueMicrotask(()=>{resumePendingSync().catch(error=>say('Ripresa automatica non riuscita: '+error.message));});}});authListenerBound=true;}}return client;}
 function requireClient(){return client||setup();}
 function status(){const s=session?('Connesso: '+(session.user.email||session.user.id)):'Non autenticato';$('nw-status').textContent=s;}
 $('nw-config').onclick=()=>{try{setup();say('Configurazione salvata. Ora accedi con il tuo account Supabase.');}catch(e){say(e.message)}};
 $('nw-recover').onclick=async()=>{try{const email=$('nw-email').value.trim();if(!email)throw new Error('Inserisci prima la tua email.');const c=requireClient();const redirectTo=window.location.origin+'/nextway-reset-password.html';const {error}=await c.auth.resetPasswordForEmail(email,{redirectTo});if(error)throw error;say('Richiesta inviata. Controlla la tua email e apri il link da questo stesso browser.');}catch(e){say('Recupero password non riuscito: '+e.message)}};
 $('nw-signup').onclick=async()=>{try{const email=$('nw-email').value.trim().toLowerCase(),password=$('nw-password').value;if(!email)throw new Error('Inserisci l’indirizzo email.');if(password.length<8)throw new Error('La password deve contenere almeno 8 caratteri.');const c=requireClient();const redirectTo=window.location.origin+'/nextway-ai.html';const {data,error}=await c.auth.signUp({email,password,options:{emailRedirectTo:redirectTo}});if(error)throw error;$('nw-password').value='';if(data.session){await c.auth.signOut();session=null;clearLocalArchive();status();say('Registrazione non attivata: il progetto Supabase ha restituito una sessione senza attendere la conferma email. Verifica che la conferma email sia obbligatoria nelle impostazioni Auth.');return;}say('Richiesta di registrazione ricevuta. Se l’indirizzo può essere registrato, riceverai un’email: apri il link per confermare l’account, poi torna qui e accedi. Fino alla conferma non è consentito l’accesso.');}catch(e){say('Registrazione non riuscita: '+e.message)}};
 $('nw-login').onclick=async()=>{try{const c=requireClient();const {data,error}=await c.auth.signInWithPassword({email:$('nw-email').value.trim(),password:$('nw-password').value});if(error)throw error;if(!data.user?.email_confirmed_at&&!data.user?.confirmed_at){await c.auth.signOut();session=null;clearLocalArchive();$('nw-password').value='';status();throw new Error('Conferma prima l’indirizzo email dal link ricevuto.');}const {data:accountProfile,error:accountProfileError}=await c.from('profiles').select('active').eq('id',data.user.id).maybeSingle();session=data.session;$('nw-password').value='';status();refreshOrgActivityVisibility();if(accountProfileError||!accountProfile){clearLocalArchive();throw new Error('Stato account non verificabile: '+(accountProfileError?.message||'profilo non disponibile'));}if(accountProfile.active!==true){clearLocalArchive();say('Email confermata. Account in attesa di approvazione da parte di un amministratore. Le funzioni operative e l’archivio personale restano bloccati.');return;}activateLocalArchive(session.user.id);say('Accesso effettuato. Caricamento archivio cloud e workspace autorizzati…');try{const archiveResult=await pullCloud({reload:false});await loadSearchWorkspaces(c,session.user.id);say('Accesso effettuato. Archivio cloud e workspace autorizzati caricati. Gli archivi legacy non associati a un profilo restano separati.');await resumePendingSync();if(archiveResult.added||archiveResult.refreshed)location.reload();}catch(workspaceError){say('Accesso effettuato, ma caricamento archivio, workspace o ripresa non riusciti: '+workspaceError.message);}}catch(e){say('Accesso non riuscito: '+e.message)}};
 $('nw-logout').onclick=async()=>{try{if(client)await client.auth.signOut();session=null;clearLocalArchive();$('nw-results').replaceChildren();$('nw-act-results').replaceChildren();status();refreshOrgActivityVisibility();say('Sessione chiusa. Archivio personale rimosso dalla memoria della pagina.');}catch(e){say(e.message)}};
 async function active(){const c=requireClient();const {data,error}=await c.auth.getSession();if(error)throw error;session=data.session;if(!session){clearLocalArchive();throw new Error('Accedi prima di procedere.');}if(!session.user?.email_confirmed_at&&!session.user?.confirmed_at){await c.auth.signOut();session=null;clearLocalArchive();status();throw new Error('Conferma prima l’indirizzo email.');}const {data:profile,error:profileError}=await c.from('profiles').select('active').eq('id',session.user.id).maybeSingle();if(profileError)throw new Error('Stato account non verificabile: '+profileError.message);if(!profile||profile.active!==true){clearLocalArchive();throw new Error('Account in attesa di approvazione da parte di un amministratore. Le funzioni operative restano bloccate.');}activateLocalArchive(session.user.id);return {c,s:session};}
 function isMissingSchemaColumn(error,column){const message=String(error?.message||'').toLowerCase(),details=String(error?.details||'').toLowerCase(),hint=String(error?.hint||'').toLowerCase(),text=message+' '+details+' '+hint;return ((error?.code==='42703'||error?.code==='PGRST204'||error?.code==='PGRST200')&&text.includes(String(column).toLowerCase()))||(text.includes('could not find the')&&text.includes(String(column).toLowerCase()))||(text.includes('column')&&text.includes(String(column).toLowerCase())&&text.includes('does not exist'));}
 async function getPersonalProfile(){
  const {c,s}=await active();
  let result=await c.from('nextway_personal_profile').select('display_name,professional_role,organization_name,professional_bio,message_signature,public_email,linkedin_url,facebook_url,instagram_url,website_url,calendly_url').eq('owner_profile_id',s.user.id).maybeSingle();
  if(result.error&&isMissingSchemaColumn(result.error,'website_url'))result=await c.from('nextway_personal_profile').select('display_name,public_email,linkedin_url,facebook_url,instagram_url,calendly_url').eq('owner_profile_id',s.user.id).maybeSingle();
  if(result.error)throw result.error;
  return {...(result.data||{display_name:'',professional_role:'',organization_name:'',professional_bio:'',message_signature:'',public_email:'',linkedin_url:'',facebook_url:'',instagram_url:'',calendly_url:'https://calendly.com/mimmo_servello'}),professional_role:result.data?.professional_role||'',organization_name:result.data?.organization_name||'',professional_bio:result.data?.professional_bio||'',message_signature:result.data?.message_signature||'',website_url:result.data?.website_url||''};
 }
 async function savePersonalProfile(input){
  const {c,s}=await active(),value=input&&typeof input==='object'?input:{};
  const clean=(key,max)=>String(value[key]||'').trim().slice(0,max);
  const email=clean('public_email',254);
  if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw new Error('Indirizzo email non valido.');
  const url=(key)=>{const raw=clean(key,500);if(!raw)return '';let parsed;try{parsed=new URL(raw)}catch{throw new Error('Collegamento non valido: '+key)}if(parsed.protocol!=='https:'||!parsed.hostname||parsed.username||parsed.password)throw new Error('Usa un collegamento HTTPS pubblico per '+key+'.');return parsed.href};
  const calendly=url('calendly_url')||'https://calendly.com/mimmo_servello';
  if(!/^https:\/\/(www\.)?calendly\.com\//i.test(calendly))throw new Error('Inserisci un collegamento Calendly valido.');
  const row={owner_profile_id:s.user.id,display_name:clean('display_name',120),professional_role:clean('professional_role',120),organization_name:clean('organization_name',160),professional_bio:clean('professional_bio',1200),message_signature:clean('message_signature',500),public_email:email,linkedin_url:url('linkedin_url'),facebook_url:url('facebook_url'),instagram_url:url('instagram_url'),website_url:url('website_url'),calendly_url:calendly,updated_at:new Date().toISOString()};
  let result=await c.from('nextway_personal_profile').upsert(row,{onConflict:'owner_profile_id'}).select('display_name,professional_role,organization_name,professional_bio,message_signature,public_email,linkedin_url,facebook_url,instagram_url,website_url,calendly_url').single();
  if(result.error&&isMissingSchemaColumn(result.error,'website_url')){
   if(row.website_url)throw new Error('Il sito web pubblico non è ancora supportato dal database di test. Gli altri dati del profilo non sono stati salvati: rimuovi temporaneamente il sito web e riprova.');
   const {website_url,...compatibleRow}=row;
   result=await c.from('nextway_personal_profile').upsert(compatibleRow,{onConflict:'owner_profile_id'}).select('display_name,professional_role,organization_name,professional_bio,message_signature,public_email,linkedin_url,facebook_url,instagram_url,calendly_url').single();
  }
  if(result.error)throw result.error;
  return {...result.data,website_url:result.data?.website_url||''};
 }
 async function isPlatformAdmin(){
  const {c,s}=await active();
  const {data,error}=await c.from('profiles').select('role').eq('id',s.user.id).maybeSingle();
  if(error)throw error;
  return data?.role==='platform_admin';
 }
 async function getOrganizationActivity(filters={}){
  const {c}=await active();
  if(!(await isPlatformAdmin()))throw new Error('Accesso riservato a platform_admin.');
  const limit=Math.min(100,Math.max(1,Number(filters.limit)||100));
  const offset=Math.max(0,Number(filters.offset)||0);
  let q=c.from('nextway_lead_audit_logs')
   .select('id,lead_id,lead_owner_profile_id,actor_profile_id,action,changed_fields,created_at,lead_name:after_data->>display_name,lead_name_before:before_data->>display_name')
   .order('created_at',{ascending:false}).range(offset,offset+limit-1);
  if(filters.from)q=q.gte('created_at',filters.from);
  if(filters.to)q=q.lte('created_at',filters.to);
  if(filters.action)q=q.eq('action',filters.action);
  if(filters.ownerId)q=q.eq('lead_owner_profile_id',filters.ownerId);
  const {data,error}=await q;
  if(error)throw error;
  const events=data||[];
  const profileIds=[...new Set(events.flatMap(ev=>[ev.lead_owner_profile_id,ev.actor_profile_id]).filter(Boolean))];
  const profileNames={};
  if(profileIds.length){
   const {data:profiles,error:profilesError}=await c.from('profiles').select('id,full_name').in('id',profileIds);
   if(!profilesError)(profiles||[]).forEach(p=>{const name=String(p.full_name||'').trim();if(name)profileNames[p.id]=name;});
   const {data:partners,error:partnersError}=await c.from('partner_details').select('profile_id,first_name,last_name').in('profile_id',profileIds);
   if(!partnersError)(partners||[]).forEach(p=>{
    const name=[p.first_name,p.last_name].filter(Boolean).join(' ').trim();
    if(name)profileNames[p.profile_id]=name;
   });
  }
  events.forEach(ev=>{
   ev.lead_owner_name=ev.lead_owner_profile_id?(profileNames[ev.lead_owner_profile_id]||'Nome non disponibile'):'n/d';
   ev.actor_name=ev.actor_profile_id?(profileNames[ev.actor_profile_id]||'Nome non disponibile'):'identità non disponibile';
  });
  return {events,offset,limit,hasMore:events.length===limit};
 }
 async function refreshOrgActivityVisibility(){
  const panel=$('nw-org-activity'),queue=$('nw-conversion-queue');if(!panel||!queue)return;
  panel.hidden=true;queue.hidden=true;
  if(!session)return;
  try{if(await isPlatformAdmin()){panel.hidden=false;queue.hidden=false;}}catch(e){panel.hidden=true;queue.hidden=true;}
 }
 async function loadLeadConversionQueue(queueStatus='pending'){
  const status=$('nw-conv-status'),target=$('nw-conv-results'),button=$('nw-conv-load');
  button.disabled=true;status.textContent='Caricamento…';target.replaceChildren();
  try{
   const requests=await getLeadConversionQueue(queueStatus);
   if(!requests.length){status.textContent=queueStatus==='pending'?'Nessuna richiesta in attesa.':'Nessuna richiesta pronta per l’attivazione.';return;}
   status.textContent=requests.length+(queueStatus==='pending'?' richieste pendenti':' richieste pronte per l’attivazione')+' (massimo 100).';
   requests.forEach(req=>{
    const item=document.createElement('div');item.className='nwresult';
    const title=document.createElement('strong');title.textContent=(req.conversion_type==='partner'?'Collaboratore / Partner':'Cliente')+' · '+req.full_name;
    const lead=document.createElement('p');lead.className='nwmuted';lead.textContent='Lead: '+(req.lead?.display_name||'Nome non disponibile')+' · Email: '+req.email+' · Telefono: '+(req.phone||'non indicato');
    const meta=document.createElement('p');meta.className='nwmuted';const workspaceLabel=req.workspace?.name?(req.workspace.partner_name?req.workspace.name+' · '+req.workspace.partner_name:req.workspace.name):(req.workspace_id?'Workspace '+req.workspace_id:'Percorso legacy centrale');meta.textContent='Workspace: '+workspaceLabel+' · Proprietario / sponsor: '+req.owner_profile_id+' · Richiesta: '+new Date(req.created_at).toLocaleString('it-IT');
    item.append(title,lead,meta);
    if(queueStatus==='pending'){
     const actions=document.createElement('div');actions.className='actions';
     if(req.conversion_type==='partner'){
      const enrollment=document.createElement('div');enrollment.className='nwbox';
      const heading=document.createElement('strong');heading.textContent='Verifica iscrizione presso l’azienda';
      const help=document.createElement('p');help.className='nwmuted';help.textContent='Obbligatoria prima dell’accesso Partner NEXTWAY. Inserisci il codice Partner e un riferimento alla conferma ufficiale. Non caricare documenti o dati sensibili.';
      const grid=document.createElement('div');grid.className='nwgrid';
      const companyLabel=document.createElement('label');companyLabel.textContent='Azienda / programma';
      const company=document.createElement('input');company.maxLength=120;company.placeholder='Es. Zinzino';companyLabel.append(company);
      const keyLabel=document.createElement('label');keyLabel.textContent='Codice azienda (chiave tecnica)';
      const companyKey=document.createElement('input');companyKey.maxLength=64;companyKey.placeholder='Es. zinzino';companyKey.value=String(req.workspace?.partner_name||'').toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').replace(/[^a-z0-9_-]+/g,'-').replace(/^-|-$/g,'').slice(0,64);keyLabel.append(companyKey);
      const partnerLabel=document.createElement('label');partnerLabel.textContent='Codice / ID Partner aziendale';
      const partnerId=document.createElement('input');partnerId.maxLength=160;partnerId.placeholder='Codice assegnato dall’azienda';partnerLabel.append(partnerId);
      const proofLabel=document.createElement('label');proofLabel.textContent='Riferimento conferma ufficiale iscrizione';
      const proof=document.createElement('input');proof.maxLength=500;proof.placeholder='Numero iscrizione, riferimento email o pratica';proofLabel.append(proof);
      grid.append(companyLabel,keyLabel,partnerLabel,proofLabel);
      const confirmLabel=document.createElement('label');const confirmBox=document.createElement('input');confirmBox.type='checkbox';confirmBox.style.width='auto';confirmLabel.append(confirmBox,document.createTextNode(' Confermo di aver verificato direttamente l’iscrizione Partner presso l’azienda.'));
      const ready=document.createElement('button');ready.textContent='Conferma verifica e prepara attivazione';
      ready.addEventListener('click',async()=>{
       const companyName=company.value.trim(),key=companyKey.value.trim().toLowerCase(),partnerCode=partnerId.value.trim(),proofRef=proof.value.trim();
       if(!req.workspace_id){status.textContent='Bloccato: la richiesta non è associata a un workspace.';return;}
       if(!companyName||! /^[a-z0-9][a-z0-9_-]{1,63}$/.test(key)||!partnerCode||!proofRef||!confirmBox.checked){status.textContent='Completa azienda, chiave, codice Partner, riferimento ufficiale e conferma amministrativa.';return;}
       if(!confirm('Confermi che l’iscrizione presso '+companyName+' è stata verificata su una conferma ufficiale? Nessun account o invito sarà creato in questa fase.'))return;
       ready.disabled=true;
       try{
        const {c,s}=await active();if(!(await isPlatformAdmin()))throw new Error('Operazione riservata a platform_admin.');
        const {error:configError}=await c.from('nextway_workspace_company_requirements').upsert({workspace_id:req.workspace_id,company_key:key,company_display_name:companyName,requires_partner_id:true,requires_proof_reference:true,is_active:true},{onConflict:'workspace_id,company_key'});
        if(configError)throw configError;
        await reviewLeadConversionRequest(req.id,'ready_for_activation','Iscrizione aziendale verificata da amministratore.',{company_key:key,company_partner_id:partnerCode,enrollment_proof_reference:proofRef,enrollment_verified_at:new Date().toISOString(),enrollment_verified_by:s.user.id});
        await loadLeadConversionQueue('pending');
       }catch(err){status.textContent='Verifica non completata: '+err.message;ready.disabled=false;}
      });
      enrollment.append(heading,help,grid,confirmLabel,ready);item.append(enrollment);
     }else{
      const ready=document.createElement('button');ready.textContent='Verifica e prepara attivazione';
      ready.addEventListener('click',async()=>{const notes=prompt('Nota amministrativa (facoltativa):','Dati verificati. Pronta per la fase di attivazione.');if(notes===null)return;if(!confirm('Confermi che i dati sono stati verificati? Questa azione NON crea ancora account, profili o clienti.'))return;ready.disabled=true;try{await reviewLeadConversionRequest(req.id,'ready_for_activation',notes);await loadLeadConversionQueue('pending');}catch(err){status.textContent='Revisione non completata: '+err.message;ready.disabled=false;}});
      actions.append(ready);
     }
     const reject=document.createElement('button');reject.className='secondary';reject.textContent='Respinge richiesta';
     reject.addEventListener('click',async()=>{const notes=prompt('Motivo del rifiuto (obbligatorio):','');if(notes===null)return;if(!notes.trim()){alert('Inserisci il motivo del rifiuto.');return;}if(!confirm('Confermi il rifiuto della richiesta?'))return;reject.disabled=true;try{await reviewLeadConversionRequest(req.id,'rejected',notes);await loadLeadConversionQueue('pending');}catch(err){status.textContent='Revisione non completata: '+err.message;reject.disabled=false;}});
     actions.append(reject);item.append(actions);
    }else{
     const enrollmentReady=req.conversion_type!=='partner'||Boolean(req.company_key&&req.company_partner_id&&req.enrollment_proof_reference&&req.enrollment_verified_at&&req.enrollment_verified_by);
     const state=document.createElement('p');state.className='nwmuted';state.textContent=enrollmentReady?'Verificata da amministratore · pronta per l’attivazione.':'Attivazione Partner bloccata: verifica aziendale non registrata.';item.append(state);
     if(req.conversion_type==='partner'&&enrollmentReady){const details=document.createElement('p');details.className='nwmuted';details.textContent='Azienda: '+req.company_key+' · Codice Partner: '+req.company_partner_id+' · Riferimento ufficiale: '+req.enrollment_proof_reference+' · Verifica: '+new Date(req.enrollment_verified_at).toLocaleString('it-IT');item.append(details);}
     if(req.review_notes){const note=document.createElement('p');note.className='nwmuted';note.textContent='Nota amministrativa: '+req.review_notes;item.append(note);}
     const activate=document.createElement('button');activate.textContent=req.conversion_type==='partner'?'Invita e attiva partner':'Registra cliente';activate.disabled=!enrollmentReady;
     activate.addEventListener('click',async()=>{
      const action=req.conversion_type==='partner'?'creare l’account e inviare l’invito al partner':'registrare il cliente nell’archivio del proprietario';
      if(!confirm('Confermi di '+action+'? L’operazione non è reversibile dalla coda conversioni.'))return;
      activate.disabled=true;status.textContent='Attivazione in corso…';
      try{
       const {c}=await active();
       const {data,error}=await c.functions.invoke('nextway-conversion-provisioning',{body:{request_id:req.id}});
       if(error)throw error;
       if(!data?.success)throw new Error(data?.error||'Attivazione non confermata.');
       status.textContent=data.already_activated?'Richiesta già attivata.':'Attivazione completata.';
       await loadLeadConversionQueue('ready_for_activation');
      }catch(err){status.textContent='Attivazione non completata: '+err.message;activate.disabled=false;}
     });
     item.append(activate);
    }
    target.append(item);
   });
  }catch(err){status.textContent='Coda non disponibile: '+err.message;}
  finally{button.disabled=false;}
 }
 function renderOrganizationActivity(events,append=false){
  const target=$('nw-act-results');if(!append)target.replaceChildren();
  if(!events.length&&!append){const p=document.createElement('p');p.className='nwmuted';p.textContent='Nessuna attività trovata con i filtri selezionati.';target.append(p);return;}
  events.forEach(ev=>{
   const item=document.createElement('div');item.className='nwresult';
   const title=document.createElement('strong');
   const verb=ev.action==='INSERT'?'Creato':ev.action==='DELETE'?'Eliminato':'Modificato';
   title.textContent=verb+' · '+(ev.lead_name||ev.lead_name_before||'Lead non più disponibile')+' · '+new Date(ev.created_at).toLocaleString('it-IT');
   const meta=document.createElement('p');meta.className='nwmuted';
   meta.textContent='Proprietario: '+(ev.lead_owner_name||'Nome non disponibile')+' · Operatore: '+(ev.actor_name||'identità non disponibile');
   const fieldNames={display_name:'Nome',profession:'Professione',company_brand:'Azienda / brand',location:'Località',category:'Categoria',partner_type:'Profilo partner',discovery_mode:'Modalità',public_signal:'Segnale pubblico',source_name:'Fonte',source_url:'URL',public_evidence:'Evidenza',verified_at:'Data verifica',identity_check:'Verifica identità',qualification:'Qualificazione',score_fit:'Coerenza target',score_activity:'Attività',score_presence:'Presenza',score_interest:'Interesse',score_approach:'Pertinenza',status:'Stato',notes:'Note',archived_at:'Archiviazione',archived_by:'Archiviato da',archive_reason:'Motivo archiviazione'};
   const fields=document.createElement('p');fields.textContent='Campi: '+((ev.changed_fields||[]).map(k=>fieldNames[k]||k).join(', ')||'nessun dettaglio');
   const id=document.createElement('p');id.className='nwmuted';id.textContent='Lead ID: '+ev.lead_id;
   item.append(title,meta,fields,id);target.append(item);
  });
 }
 async function loadOrganizationActivity(append=false){
  const statusEl=$('nw-act-status'),more=$('nw-act-more');
  try{
   const ownerId=$('nw-act-owner').value.trim();
   if(ownerId&&!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(ownerId))throw new Error('UUID proprietario non valido.');
   const from=$('nw-act-from').value?new Date($('nw-act-from').value+'T00:00:00').toISOString():null;
   const to=$('nw-act-to').value?new Date($('nw-act-to').value+'T23:59:59.999').toISOString():null;
   if(from&&to&&from>to)throw new Error('Intervallo date non valido.');
   const offset=append?orgActivityOffset:0;
   statusEl.textContent='Caricamento…';more.disabled=true;
   const result=await getOrganizationActivity({from,to,action:$('nw-act-action').value,ownerId,limit:100,offset});
   renderOrganizationActivity(result.events,append);orgActivityOffset=offset+result.events.length;
   more.disabled=!result.hasMore;statusEl.textContent=result.events.length+' eventi caricati.';
  }catch(e){statusEl.textContent='Registro non disponibile: '+e.message;more.disabled=true;}
 }
 let orgActivityOffset=0;
 $('nw-act-load').addEventListener('click',()=>{orgActivityOffset=0;loadOrganizationActivity(false);});
 $('nw-act-more').addEventListener('click',()=>loadOrganizationActivity(true));
 $('nw-conv-load').addEventListener('click',()=>loadLeadConversionQueue('pending'));
 $('nw-conv-ready-load').addEventListener('click',()=>loadLeadConversionQueue('ready_for_activation'));
 $('nw-partner-link-create').addEventListener('click',createPartnerRegistrationLink);
 $('nw-partner-requests-load').addEventListener('click',loadPartnerRegistrationRequests);
 $('nw-partner-admin-load').addEventListener('click',loadPartnerAdminAccounts);
 $('nw-partner-admin-test-create').hidden=!previewHost;
 $('nw-partner-admin-test-create').addEventListener('click',createTestPartner);
 $('nw-public-partner-submit').addEventListener('click',submitPublicPartnerRegistration);
 const registrationToken=new URLSearchParams(location.search).get('partner_register');
 if(registrationToken){$('nw-partner-public-registration').hidden=false;$('nw-partner-public-registration').scrollIntoView({block:'start'});}

 async function createPartnerRegistrationLink(){
  const status=$('nw-partner-link-status'),button=$('nw-partner-link-create'),output=$('nw-partner-link-output');
  button.disabled=true;status.textContent='Generazione link…';output.replaceChildren();
  try{
   const {c,s}=await active();if(!(await isPlatformAdmin()))throw new Error('Operazione riservata a platform_admin.');
   const workspaceId=$('nw-partner-link-workspace').value, sponsorCode=$('nw-partner-sponsor-code').value.trim();
   if(!workspaceId)throw new Error('Seleziona il workspace Zinzino.');
   if(!sponsorCode)throw new Error('Inserisci il tuo codice sponsor Zinzino.');
   const cfg=getConfig(),response=await fetch(cfg.url+'/functions/v1/nextway-partner-registration',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+s.access_token,'apikey':cfg.key},body:JSON.stringify({action:'issue_link',workspace_id:workspaceId,sponsor_company_key:'zinzino',sponsor_company_partner_id:sponsorCode})});
   const payload=await response.json();if(!response.ok||!payload.success)throw new Error(payload.error||'Link non generato.');
   const label=document.createElement('p');label.textContent='Link valido fino al '+new Date(payload.expires_at).toLocaleDateString('it-IT');
   const link=document.createElement('a');link.href=payload.registration_url;link.textContent=payload.registration_url;link.target='_blank';link.rel='noopener noreferrer';
   const copy=document.createElement('button');copy.className='secondary';copy.textContent='Copia link';copy.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(payload.registration_url);status.textContent='Link copiato. Invialo personalmente al candidato.';}catch(e){status.textContent='Copia automatica non disponibile: seleziona il link.';}});
   output.append(label,link,copy);status.textContent='Link personale generato. Nessun invito o account è stato creato.';
  }catch(error){status.textContent='Generazione non riuscita: '+error.message;}
  finally{button.disabled=false;}
 }
 async function loadPartnerRegistrationRequests(){
  const status=$('nw-partner-requests-status'),target=$('nw-partner-requests'),button=$('nw-partner-requests-load');
  button.disabled=true;status.textContent='Caricamento…';target.replaceChildren();
  try{
   const {c,s}=await active();if(!(await isPlatformAdmin()))throw new Error('Operazione riservata a platform_admin.');
   const {data,error}=await c.from('nextway_partner_registration_requests').select('id,full_name,email,phone,company_key,company_partner_id,status,created_at,workspace_id,review_notes').in('status',['pending','approved']).order('created_at',{ascending:true}).limit(100);
   if(error)throw error;
   if(!data?.length){status.textContent='Nessuna richiesta Partner in attesa.';return;}
   status.textContent=data.length+' richieste: da verificare o approvate in attesa di attivazione.';
   data.forEach(req=>{
    const item=document.createElement('div');item.className='nwresult';
    const title=document.createElement('strong');title.textContent=req.full_name+' · '+req.email;
    const details=document.createElement('p');details.className='nwmuted';details.textContent='Codice Partner Zinzino: '+req.company_partner_id+' · Telefono: '+(req.phone||'non indicato')+' · Ricevuta: '+new Date(req.created_at).toLocaleString('it-IT');
    const info=document.createElement('p');info.className='nwmuted';info.textContent='Verifica personalmente l’iscrizione Zinzino e il collegamento al tuo codice sponsor prima di approvare.';
    const activate=document.createElement('button');activate.textContent='Crea account e invia invito';activate.hidden=req.status!=='approved';
    activate.addEventListener('click',async()=>{if(!confirm('Confermi la creazione dell’account Partner NEXTWAY e l’invio di un invito email a '+req.email+'? L’operazione invierà una vera email.'))return;activate.disabled=true;try{const cfg=getConfig(),response=await fetch(cfg.url+'/functions/v1/nextway-partner-registration',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+s.access_token,'apikey':cfg.key},body:JSON.stringify({action:'activate_approved',request_id:req.id})});const payload=await response.json();if(!response.ok||!payload.success)throw new Error(payload.error||'Attivazione non completata.');status.textContent='Account Partner creato e invito email inviato.';await loadPartnerRegistrationRequests();}catch(e){status.textContent='Attivazione non riuscita: '+e.message;activate.disabled=false;}});
    const approve=document.createElement('button');approve.textContent='Confermo iscrizione e approvo';
    approve.addEventListener('click',async()=>{if(!confirm('Hai verificato personalmente che questo codice appartiene a un Partner Zinzino realmente iscritto e collegato alla tua rete?'))return;approve.disabled=true;try{const {data:updated,error:updateError}=await c.from('nextway_partner_registration_requests').update({status:'approved',reviewed_by:s.user.id,reviewed_at:new Date().toISOString(),review_notes:'Iscrizione Zinzino verificata e approvata manualmente dal referente.'}).eq('id',req.id).eq('status','pending').select('id').maybeSingle();if(updateError)throw updateError;if(!updated)throw new Error('Richiesta già gestita.');await loadPartnerRegistrationRequests();}catch(e){status.textContent='Approvazione non riuscita: '+e.message;approve.disabled=false;}});
    const reject=document.createElement('button');reject.className='secondary';reject.textContent='Rifiuta';
    reject.addEventListener('click',async()=>{const reason=prompt('Motivo del rifiuto:','Iscrizione Zinzino non verificata.');if(reason===null)return;if(!reason.trim())return alert('Inserisci il motivo del rifiuto.');reject.disabled=true;try{const {error:updateError}=await c.from('nextway_partner_registration_requests').update({status:'rejected',reviewed_by:s.user.id,reviewed_at:new Date().toISOString(),review_notes:reason.trim().slice(0,1000)}).eq('id',req.id).eq('status','pending');if(updateError)throw updateError;await loadPartnerRegistrationRequests();}catch(e){status.textContent='Rifiuto non riuscito: '+e.message;reject.disabled=false;}});
    if(req.status==='pending'){item.append(approve,reject);}else{const state=document.createElement('p');state.className='nwmuted';state.textContent='Iscrizione Zinzino approvata manualmente. Account non ancora attivato.';item.append(state,activate);}target.append(item);
   });
  }catch(error){status.textContent='Coda non disponibile: '+error.message;}
  finally{button.disabled=false;}
 }
 async function createTestPartner(){
  const button=$('nw-partner-admin-test-create'),status=$('nw-partner-admin-status');
  button.disabled=true;status.textContent='Creazione Partner sintetico TEST…';
  try{
   const {s}=await active();if(!(await isPlatformAdmin()))throw new Error('Operazione riservata a platform_admin.');
   const cfg=getConfig(),response=await fetch(cfg.url+'/functions/v1/nextway-partner-registration',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+s.access_token,'apikey':cfg.key},body:JSON.stringify({action:'create_test_partner'})});
   const payload=await response.json();if(!response.ok||!payload.success)throw new Error(payload.error||'Partner sintetico non creato.');
   status.textContent=payload.message+' Email tecnica: '+payload.email;
   await loadPartnerAdminAccounts();
  }catch(error){status.textContent='Creazione TEST non riuscita: '+error.message;}
  finally{button.disabled=false;}
 }
 async function loadPartnerAdminAccounts(){
  const status=$('nw-partner-admin-status'),target=$('nw-partner-admin-list'),button=$('nw-partner-admin-load');
  button.disabled=true;status.textContent='Caricamento Partner…';target.replaceChildren();
  try{
   const {c,s}=await active();if(!(await isPlatformAdmin()))throw new Error('Operazione riservata a platform_admin.');
   const cfg=getConfig(),response=await fetch(cfg.url+'/functions/v1/nextway-partner-registration',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+s.access_token,'apikey':cfg.key},body:JSON.stringify({action:'list_partner_accounts'})});
   const payload=await response.json();if(!response.ok||!payload.success)throw new Error(payload.error||'Elenco Partner non disponibile.');
   if(!payload.partners?.length){status.textContent='Nessun account Partner presente.';return;}
   status.textContent=payload.partners.length+' account Partner caricati.';
   payload.partners.forEach(partner=>{
    const item=document.createElement('div');item.className='nwresult';
    const name=document.createElement('strong');name.textContent=(partner.full_name||partner.partner_details?.first_name||'Partner')+' · '+partner.email;
    const state=document.createElement('p');state.className='nwmuted';
    const membership=(partner.memberships||[]).map(m=>m.membership_status).join(', ')||'nessuna membership';
    state.textContent='Account: '+(partner.active?'attivo':'bloccato/disattivato')+' · Stato Partner: '+(partner.partner_details?.status||'non disponibile')+' · Workspace: '+membership;
    const actions=document.createElement('div');
    const suspend=document.createElement('button');suspend.className='secondary';suspend.textContent='Blocca accesso';
    suspend.disabled=!partner.active;
    suspend.addEventListener('click',()=>changePartner(partner.id,'suspend','Confermi il blocco temporaneo dell’accesso NEXTWAY per '+(partner.full_name||partner.email)+'?'));
    const deactivate=document.createElement('button');deactivate.className='secondary';deactivate.textContent='Disattiva account';
    deactivate.addEventListener('click',()=>changePartner(partner.id,'deactivate','Confermi la disattivazione dell’account di '+(partner.full_name||partner.email)+'? I dati resteranno conservati per continuità e audit.'));
    const reactivate=document.createElement('button');reactivate.textContent='Riattiva';
    reactivate.disabled=partner.active;
    reactivate.addEventListener('click',()=>changePartner(partner.id,'reactivate','Confermi la riattivazione dell’account NEXTWAY per '+(partner.full_name||partner.email)+'?'));
    actions.append(suspend,deactivate,reactivate);item.append(name,state,actions);target.append(item);
   });
  }catch(error){status.textContent='Gestione Partner non disponibile: '+error.message;}
  finally{button.disabled=false;}
 }
 async function changePartner(partnerId,operation,confirmation){
  if(!confirm(confirmation))return;
  const status=$('nw-partner-admin-status');
  try{
   const {s}=await active(),cfg=getConfig(),response=await fetch(cfg.url+'/functions/v1/nextway-partner-registration',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+s.access_token,'apikey':cfg.key},body:JSON.stringify({action:'set_partner_access',partner_id:partnerId,operation})});
   const payload=await response.json();if(!response.ok||!payload.success)throw new Error(payload.error||'Modifica non completata.');
   status.textContent=payload.message;await loadPartnerAdminAccounts();
  }catch(error){status.textContent='Operazione non riuscita: '+error.message;}
 }
 async function submitPublicPartnerRegistration(){
  const status=$('nw-public-partner-status'),button=$('nw-public-partner-submit');button.disabled=true;status.textContent='Invio richiesta…';
  try{
   const token=new URLSearchParams(location.search).get('partner_register')||'';
   const fullName=$('nw-public-partner-name').value.trim(),email=$('nw-public-partner-email').value.trim(),phone=$('nw-public-partner-phone').value.trim(),partnerId=$('nw-public-partner-code').value.trim();
   if(!fullName||!email||!partnerId)throw new Error('Nome, email e codice identificativo Zinzino sono obbligatori.');
   const cfg=getConfig(),response=await fetch(cfg.url+'/functions/v1/nextway-partner-registration',{method:'POST',headers:{'Content-Type':'application/json','apikey':cfg.key},body:JSON.stringify({action:'submit_registration',token,full_name:fullName,email,phone,company_partner_id:partnerId})});
   const payload=await response.json();if(!response.ok||!payload.success)throw new Error(payload.error||'Richiesta non inviata.');
   status.textContent=payload.message+' Nessun account è stato creato o attivato.';
   button.disabled=true;
  }catch(error){status.textContent='Registrazione non completata: '+error.message;button.disabled=false;}
 }
 async function setLeadArchived(cloudId, archived, reason='', expectedUpdatedAt=''){
  if(!cloudId)throw new Error('Questo Lead non è ancora sincronizzato. Sincronizza prima l’archivio.');
  if(!expectedUpdatedAt)throw new Error('Versione cloud non disponibile. Ricarica l’archivio prima di procedere.');
  const {c}=await active();
  const patch=archived?{archived_at:new Date().toISOString(),archive_reason:String(reason||'Archiviazione manuale').slice(0,500)}:{archived_at:null,archive_reason:null};
  const {data,error}=await c.from('nextway_leads').update(patch).eq('id',cloudId).eq('updated_at',expectedUpdatedAt).select('id,archived_at,archived_by,archive_reason,updated_at').maybeSingle();
  if(error)throw error;
  if(!data)throw new Error('Il Lead è cambiato sul cloud o non è più accessibile. Ricarica l’archivio e ripeti l’operazione.');
  return data;
}
async function getLeadForConflict(cloudId){
  if(!cloudId)throw new Error('Lead non collegato al cloud.');
  const {c}=await active();
  const {data,error}=await c.from('nextway_leads').select('*').eq('id',cloudId).maybeSingle();
  if(error)throw error;if(!data)throw new Error('Lead non trovato o non autorizzato.');
  return {record:fromCloud(data),updated_at:data.updated_at};
 }
 async function getLeadById(cloudId){
  if(!cloudId)throw new Error('Lead non collegato al cloud.');
  const {c}=await active();
  const {data,error}=await c.from('nextway_leads').select('*').eq('id',cloudId).maybeSingle();
  if(error)throw error;
  if(!data)throw new Error('Lead non trovato o non autorizzato.');
  return {record:fromCloud(data),updated_at:data.updated_at};
 }
 async function getVerifiedLeadPublicEvidence(workspaceId,leadId){
  if(!workspaceId||!leadId)throw new Error('Workspace o Lead mancante per la lettura delle evidenze.');
  const {c}=await active();
  const {data,error}=await c.from('nextway_lead_public_evidence')
   .select('id,source_label,source_url,published_at,excerpt,signal_type,confidence,reviewed_at')
   .eq('workspace_id',workspaceId).eq('lead_id',leadId)
   .eq('review_status','verified').eq('sensitive_data_excluded',true)
   .order('published_at',{ascending:false,nullsFirst:false})
   .order('reviewed_at',{ascending:false}).limit(8);
  if(error)throw error;
  return (data||[]).filter(item=>typeof item.excerpt==='string'&&item.excerpt.trim()).map(item=>({
   id:item.id,title:String(item.source_label||'Contenuto pubblico').slice(0,180),
   excerpt:String(item.excerpt||'').trim().slice(0,1200),url:item.source_url||'',
   published_at:item.published_at||null,signal_type:item.signal_type||'',confidence:item.confidence||''
  }));
 }
 async function getLeadActivities(cloudId){
  if(!cloudId)throw new Error('Lead non collegato al cloud.');
  const {c}=await active();
  let result=await c.from('nextway_lead_activities')
   .select('id,lead_id,owner_profile_id,created_by,activity_type,subject,details,source_system,source_external_id,occurred_at,next_action_at,next_action_status,created_at,updated_at')
   .eq('lead_id',cloudId).order('occurred_at',{ascending:false}).order('id',{ascending:true}).limit(100);
  if(result.error&&(isMissingSchemaColumn(result.error,'source_system')||isMissingSchemaColumn(result.error,'source_external_id')))result=await c.from('nextway_lead_activities')
   .select('id,lead_id,owner_profile_id,created_by,activity_type,subject,details,occurred_at,next_action_at,next_action_status,created_at,updated_at')
   .eq('lead_id',cloudId).order('occurred_at',{ascending:false}).order('id',{ascending:true}).limit(100);
  if(result.error)throw result.error;
  return (result.data||[]).map(item=>({...item,source_system:item.source_system||null,source_external_id:item.source_external_id||null}));
 }
 async function getOpenLeadActivities(limit=100){
  const {c}=await active();
  const safeLimit=Math.max(1,Math.min(100,Number(limit)||100));
  const {data,error}=await c.from('nextway_lead_activities')
   .select('id,lead_id,owner_profile_id,activity_type,subject,details,occurred_at,next_action_at,next_action_status,lead:nextway_leads(display_name)')
   .eq('next_action_status','open').not('next_action_at','is',null)
   .order('next_action_at',{ascending:true}).order('id',{ascending:true}).limit(safeLimit);
  if(error)throw error;
  return data||[];
 }
 async function getLeadActivitySummary(cloudIds){
  const ids=[...new Set((Array.isArray(cloudIds)?cloudIds:[]).filter(id=>typeof id==='string'&&id.length>0))].slice(0,100);
  if(!ids.length)return [];
  const {c}=await active();
  let result=await c.from('nextway_lead_activities')
   .select('id,lead_id,activity_type,subject,details,source_system,source_external_id,occurred_at,next_action_at,next_action_status')
   .in('lead_id',ids).order('occurred_at',{ascending:false}).order('id',{ascending:true}).limit(500);
  if(result.error&&(isMissingSchemaColumn(result.error,'source_system')||isMissingSchemaColumn(result.error,'source_external_id')))result=await c.from('nextway_lead_activities')
   .select('id,lead_id,activity_type,subject,details,occurred_at,next_action_at,next_action_status')
   .in('lead_id',ids).order('occurred_at',{ascending:false}).order('id',{ascending:true}).limit(500);
  if(result.error)throw result.error;
  return (result.data||[]).map(item=>({...item,source_system:item.source_system||null,source_external_id:item.source_external_id||null}));
 }
 async function addLeadActivity(cloudId,activity){
  if(!cloudId)throw new Error('Sincronizza prima il Lead nel cloud.');
  const allowed=['call','message','email','meeting','note','task'];
  const subject=String(activity?.subject||'').trim();
  const details=String(activity?.details||'').trim();
  const sourceSystem=activity?.source_system?String(activity.source_system).trim():'';
  const sourceExternalId=activity?.source_external_id?String(activity.source_external_id).trim():'';
  if(!allowed.includes(activity?.activity_type))throw new Error('Tipo di attività non valido.');
  if(!subject||subject.length>180)throw new Error('Inserisci un oggetto da 1 a 180 caratteri.');
  if(details.length>4000)throw new Error('Le note non possono superare 4.000 caratteri.');
  if((sourceSystem||sourceExternalId)&&(!['gmail'].includes(sourceSystem)||!sourceExternalId||sourceExternalId.length>200))throw new Error('Riferimento email esterna non valido.');
  const {c,s}=await active();
  const {data:lead,error:leadError}=await c.from('nextway_leads').select('id,owner_profile_id').eq('id',cloudId).single();
  if(leadError)throw leadError;
  const occurredAt=activity.occurred_at?new Date(activity.occurred_at):new Date();
  const nextActionAt=activity.next_action_at?new Date(activity.next_action_at):null;
  if(Number.isNaN(occurredAt.getTime())||(nextActionAt&&Number.isNaN(nextActionAt.getTime())))throw new Error('Data attività o promemoria non valida.');
  const payload={lead_id:lead.id,owner_profile_id:lead.owner_profile_id,created_by:s.user.id,activity_type:activity.activity_type,subject,details:details||null,occurred_at:occurredAt.toISOString(),next_action_at:nextActionAt?nextActionAt.toISOString():null,next_action_status:'open'};
  const legacyColumns='id,lead_id,owner_profile_id,created_by,activity_type,subject,details,occurred_at,next_action_at,next_action_status,created_at,updated_at';
  const columns=legacyColumns+',source_system,source_external_id';
  if(sourceSystem){
   const sourcePayload={...payload,source_system:sourceSystem,source_external_id:sourceExternalId};
   const {data,error}=await c.from('nextway_lead_activities').upsert(sourcePayload,{onConflict:'owner_profile_id,source_system,source_external_id',ignoreDuplicates:true}).select(columns).maybeSingle();
   if(error&&(isMissingSchemaColumn(error,'source_system')||isMissingSchemaColumn(error,'source_external_id')))throw new Error('Importazione Gmail non disponibile in questo ambiente di test. Le attività CRM manuali restano utilizzabili.');
   if(error)throw error;
   if(data)return {...data,already_exists:false};
   const {data:existing,error:existingError}=await c.from('nextway_lead_activities').select(columns).eq('owner_profile_id',lead.owner_profile_id).eq('source_system',sourceSystem).eq('source_external_id',sourceExternalId).single();
   if(existingError)throw existingError;
   return {...existing,already_exists:true};
  }
  let result=await c.from('nextway_lead_activities').insert(payload).select(columns).single();
  if(result.error&&(isMissingSchemaColumn(result.error,'source_system')||isMissingSchemaColumn(result.error,'source_external_id')))result=await c.from('nextway_lead_activities').insert(payload).select(legacyColumns).single();
  if(result.error)throw result.error;
  return {...result.data,source_system:null,source_external_id:null};
 }
 async function setLeadActivityStatus(activityId,status){
  if(!activityId||!['done','cancelled'].includes(status))throw new Error('Stato attività non valido.');
  const {c}=await active();
  const {data,error}=await c.from('nextway_lead_activities').update({next_action_status:status}).eq('id',activityId).select('id,next_action_status,updated_at').maybeSingle();
  if(error)throw error;
  if(!data)throw new Error('Attività non trovata o non autorizzata.');
  return data;
 }
 async function createLeadConversionRequest(cloudId,request){
  if(!cloudId)throw new Error('Lead non collegato al cloud.');
  const type=request?.conversion_type;
  if(!['customer','partner'].includes(type))throw new Error('Tipo di conversione non valido.');
  const fullName=String(request?.full_name||'').trim();
  const email=String(request?.email||'').trim().toLowerCase();
  const phone=String(request?.phone||'').trim();
  if(fullName.length<2||fullName.length>160)throw new Error('Inserisci nome e cognome (2-160 caratteri).');
  if(email.length>254||!/^[^\\s@]+@[^\\s@]+\.[^\\s@]+$/.test(email))throw new Error('Indirizzo email non valido.');
  if(phone.length>40)throw new Error('Numero di telefono troppo lungo.');
  const {c}=await active();
  const {data:requestId,error}=await c.rpc('nextway_create_lead_conversion_request',{
   p_lead_id:cloudId,p_conversion_type:type,p_full_name:fullName,p_email:email,p_phone:phone||null
  });
  if(error){
   if(error.code==='23505')throw new Error('Esiste già una richiesta attiva per questo Lead o per questo indirizzo email. Controlla la coda conversioni prima di riprovare.');
   throw error;
  }
  if(!requestId)throw new Error('La richiesta di conversione non è stata creata.');
  const {data,error:readError}=await c.from('nextway_lead_conversion_requests')
   .select('id,lead_id,owner_profile_id,sponsor_profile_id,created_by,workspace_id,conversion_type,full_name,email,phone,status,created_at')
   .eq('id',requestId).single();
  if(readError)throw readError;
  return data;
 }
 async function getLeadConversionRequest(cloudId){
  if(!cloudId)throw new Error('Lead non collegato al cloud.');
  const {c}=await active();
  const {data,error}=await c.from('nextway_lead_conversion_requests')
   .select('id,lead_id,workspace_id,conversion_type,full_name,email,phone,status,review_notes,reviewed_at,created_at')
   .eq('lead_id',cloudId).order('created_at',{ascending:false}).limit(1);
  if(error)throw error;
  return (data||[])[0]||null;
 }
 async function getLeadConversionQueue(status='pending'){
  if(!['pending','ready_for_activation'].includes(status))throw new Error('Filtro coda conversioni non valido.');
  const {c}=await active();
  if(!(await isPlatformAdmin()))throw new Error('Accesso riservato a platform_admin.');
  const {data,error}=await c.from('nextway_lead_conversion_requests')
   .select('id,lead_id,workspace_id,owner_profile_id,sponsor_profile_id,created_by,conversion_type,full_name,email,phone,status,company_key,company_partner_id,enrollment_proof_reference,enrollment_verified_at,enrollment_verified_by,review_notes,reviewed_at,created_at,lead:nextway_leads(display_name),workspace:nextway_workspaces(name,partner_name)')
   .eq('status',status).order('created_at',{ascending:true}).limit(100);
  if(error)throw error;
  return data||[];
 }
 async function reviewLeadConversionRequest(requestId,status,notes='',enrollment=null){
  if(!requestId||!['ready_for_activation','rejected'].includes(status))throw new Error('Esito di revisione non valido.');
  const reviewNotes=String(notes||'').trim().slice(0,1000);
  if(status==='rejected'&&!reviewNotes)throw new Error('Per respingere una richiesta devi indicare il motivo.');
  const {c,s}=await active();
  if(!(await isPlatformAdmin()))throw new Error('Operazione riservata a platform_admin.');
  const {data,error}=await c.from('nextway_lead_conversion_requests').update({
   status,review_notes:reviewNotes||null,reviewed_by:s.user.id,reviewed_at:new Date().toISOString(),...(enrollment&&typeof enrollment==='object'?enrollment:{})
  }).eq('id',requestId).eq('status','pending')
   .select('id,status,review_notes,reviewed_at').maybeSingle();
  if(error)throw error;
  if(!data)throw new Error('Richiesta non più pendente o non accessibile. Aggiorna la coda.');
  return data;
 }
 async function getLeadHistory(cloudId){
  if(!cloudId)throw new Error('Lead non collegato al cloud.');
  const {c}=await active();
  const {data,error}=await c.from('nextway_lead_audit_logs')
   .select('id,lead_id,actor_profile_id,action,changed_fields,before_data,after_data,created_at')
   .eq('lead_id',cloudId).order('created_at',{ascending:false}).limit(50);
  if(error)throw error;
  const events=data||[];
  const actorIds=[...new Set(events.map(ev=>ev.actor_profile_id).filter(Boolean))];
  const names={};
  if(actorIds.length){
   const {data:profiles,error:profilesError}=await c.from('profiles').select('id,full_name').in('id',actorIds);
   if(!profilesError)(profiles||[]).forEach(profile=>{const name=String(profile.full_name||'').trim();if(name)names[profile.id]=name;});
   const {data:partners,error:partnersError}=await c.from('partner_details').select('profile_id,first_name,last_name').in('profile_id',actorIds);
   if(!partnersError)(partners||[]).forEach(partner=>{const name=[partner.first_name,partner.last_name].filter(Boolean).join(' ').trim();if(name)names[partner.profile_id]=name;});
  }
  events.forEach(ev=>{ev.actor_name=ev.actor_profile_id?(names[ev.actor_profile_id]||'Nome non disponibile'):'identità non disponibile';});
  return events;
 }
 const CRM_LEAD_CATEGORIES=['potential_partner','final_customer','wellness_professional'];
 function hasValidVerificationDate(value){
  if(typeof value!=='string')return false;
  const match=/^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if(!match)return false;
  const year=Number(match[1]),month=Number(match[2]),day=Number(match[3]);
  const parsed=new Date(Date.UTC(year,month-1,day));
  return parsed.getUTCFullYear()===year&&parsed.getUTCMonth()===month-1&&parsed.getUTCDate()===day;
 }
 function leadSyncReadiness(x){
  if(!CRM_LEAD_CATEGORIES.includes(x?.category))return 'category_requires_manual_review';
  if(x?.identity_check!=='confirmed'||!hasValidVerificationDate(x?.verified_at))return 'identity_verification_required';
  if(x?.category_manual_confirmed!==true)return 'category_requires_manual_review';
  if(x?.qualification==='Qualificato'){
   const score=['fit','activity','presence','interest','approach'].reduce((n,k)=>n+Math.max(0,Number(x[k]||0)),0);
   if(score<50||x.manual_review_confirmed!==true)return 'manual_review_required';
  }
  return 'ready';
 }
 function leadPayload(x){
  const payload={display_name:String(x.name||'').slice(0,120),profession:x.profession||null,company_brand:x.company_brand||null,location:x.location||null,category:CRM_LEAD_CATEGORIES.includes(x.category)?x.category:null,partner_type:x.partner_type||null,discovery_mode:x.mode||null,public_signal:x.signal_type||null,source_name:String(x.source||'').slice(0,200),source_url:x.url,public_evidence:String(x.evidence||'').slice(0,4000),verified_at:x.verified_at||null,identity_check:['pending','confirmed','uncertain'].includes(x.identity_check)?x.identity_check:'pending',qualification:x.qualification==='Qualificato'?'Da approfondire':(['Da approfondire','Escluso'].includes(x.qualification)?x.qualification:'Da approfondire'),score_fit:Number(x.fit||0),score_activity:Number(x.activity||0),score_presence:Number(x.presence||0),score_interest:Number(x.interest||0),score_approach:Number(x.approach||0),status:['Da verificare','Verificato','Contattato','In follow-up','In valutazione','Convertito cliente','Convertito partner','Non interessato','Escluso'].includes(x.status)?x.status:'Da verificare',notes:x.notes||null};
  if(Object.prototype.hasOwnProperty.call(x,'commercial_audience'))payload.commercial_audience=['customer','partner'].includes(x.commercial_audience)?x.commercial_audience:null;
  if(x.workspace_id!=null&&x.workspace_id!==''){if(typeof x.workspace_id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(x.workspace_id))throw new Error('Workspace del Lead non valido: sincronizzazione sospesa.');payload.workspace_id=x.workspace_id;}
  return payload;
 }
 async function resolveLeadConflict(cloudId,expectedRemoteUpdatedAt,localRecord){
  if(!cloudId||!expectedRemoteUpdatedAt)throw new Error('Manca la versione cloud di confronto. Ricarica il conflitto.');
  const readiness=leadSyncReadiness(localRecord);
  const requiresManualReview=localRecord?.qualification==='Qualificato';
  if(readiness==='manual_review_required'&&requiresManualReview&&localRecord.manual_review_confirmed!==true)throw new Error('Per mantenere la qualificazione devi confermare nuovamente la revisione manuale del Lead.');
  if(readiness!=='ready')throw new Error('Conflitto non aggiornato: completa prima la verifica di identità e categoria ('+readiness+').');
  const {c}=await active();
  // Never write "Qualificato" directly: the database trigger reserves that
  // transition for nextway_confirm_lead_manual_review().
  const safeRecord=requiresManualReview?{...localRecord,qualification:'Da approfondire'}:localRecord;
  const {data,error}=await c.from('nextway_leads').update(leadPayload(safeRecord)).eq('id',cloudId).eq('updated_at',expectedRemoteUpdatedAt).select('*').maybeSingle();
  if(error)throw error;
  if(!data)throw new Error('Il cloud è cambiato ancora durante la risoluzione. Nessuna modifica applicata: ricarica il confronto.');
  let saved=data;
  if(requiresManualReview){
   const {data:review,error:reviewError}=await c.rpc('nextway_confirm_lead_manual_review',{p_lead_id:cloudId});
   if(reviewError)throw new Error('Dati locali aggiornati in cloud, ma la revisione manuale non è stata completata. Il Lead resta "Da approfondire": aggiorna il confronto e ripeti la scelta dopo aver verificato identità e punteggio. Dettaglio: '+reviewError.message);
   saved={...data,...review,updated_at:review.updated_at||data.updated_at};
  }
  // The human-review checkbox is a one-shot local confirmation, not a persistent cloud flag.
  const record=fromCloud(saved);record.manual_review_confirmed=false;
  return {record,updated_at:saved.updated_at};
 }
 window.NEXTWAY_CLOUD={active,syncLead:syncSingleLead,getPersonalProfile,savePersonalProfile,getConfig,getLocalSearchArchiveIndex,addSearchLeadToLocalArchive,createLeadConversionRequest,getLeadConversionRequest,getLeadConversionQueue,reviewLeadConversionRequest,archiveLead:(id,reason,updatedAt)=>setLeadArchived(id,true,reason,updatedAt),restoreLead:(id,updatedAt)=>setLeadArchived(id,false,'',updatedAt),getLeadForConflict,getLeadById,getLeadHistory,getLeadActivities,getOpenLeadActivities,getLeadActivitySummary,addLeadActivity,setLeadActivityStatus,getVerifiedLeadPublicEvidence,resolveLeadConflict};
 function fromCloud(r){return {id:r.id,cloud_id:r.id,owner_profile_id:r.owner_profile_id,workspace_id:r.workspace_id||null,is_test:isTechnicalTestLead(r),name:r.display_name,profession:r.profession||'',company_brand:r.company_brand||'',location:r.location||'',category:r.category,category_manual_confirmed:CRM_LEAD_CATEGORIES.includes(r.category)&&r.identity_check==='confirmed'&&hasValidVerificationDate(r.verified_at),commercial_audience:r.commercial_audience||'',partner_type:r.partner_type||'',mode:r.discovery_mode||'',signal_type:r.public_signal||'',source:r.source_name,url:r.source_url,evidence:r.public_evidence,verified_at:r.verified_at||'',identity_check:r.identity_check,qualification:r.qualification,manual_reviewed_at:r.manual_reviewed_at||null,manual_reviewed_by:r.manual_reviewed_by||null,fit:r.score_fit,activity:r.score_activity,presence:r.score_presence,interest:r.score_interest,approach:r.score_approach,status:r.status,notes:r.notes||'',created:r.created_at,archived_at:r.archived_at||null,archive_reason:r.archive_reason||'',cloud_updated_at:r.updated_at,local_dirty:false};}
 function canonicalMemoryUrl(value){try{const u=new URL(String(value||''));if(!['http:','https:'].includes(u.protocol)||u.username||u.password)return '';u.hash='';u.hostname=u.hostname.toLowerCase().replace(/^www\./,'');['utm_source','utm_medium','utm_campaign','utm_term','utm_content','fbclid','gclid','ref','source'].forEach(k=>u.searchParams.delete(k));u.searchParams.sort();u.pathname=u.pathname.replace(/\/+$/,'')||'/';return u.toString().replace(/\/$/,'')}catch{return ''}}
 function updateLocalAcquisitionHistory(userId,sourceUrl,acquiredAt){
  const canonical=canonicalMemoryUrl(sourceUrl);if(!canonical)return;
  const identityKey='nextway_prospect_identity_archive_v1:'+userId;
  const historyKey='nextway_search_history_v1:'+userId;
  try{const archive=JSON.parse(localStorage.getItem(identityKey)||'[]');if(Array.isArray(archive)){let changed=false;archive.forEach(item=>{if(item?.canonical_url===canonical){item.archive_status='acquired';item.last_acquired_at=item.last_acquired_at||acquiredAt;changed=true;}});if(changed)localStorage.setItem(identityKey,JSON.stringify(archive));}}catch(e){console.warn('NEXTWAY: stato acquisizione memoria locale non aggiornato.',e)}
  try{const history=JSON.parse(localStorage.getItem(historyKey)||'[]');if(Array.isArray(history)){let changed=false;history.forEach(entry=>(entry.prospects||[]).forEach(prospect=>{if(canonicalMemoryUrl(prospect.url)===canonical){prospect.archive_status='acquired';changed=true;}}));if(changed)localStorage.setItem(historyKey,JSON.stringify(history));}}catch(e){console.warn('NEXTWAY: storico ricerca locale non aggiornato.',e)}
 }
 async function confirmCentralAcquisition(c,s,x){
  if(!x.workspace_id)throw new Error('Workspace mancante: conferma memoria centrale non eseguibile.');
  if(!x.cloud_id||!x.url)throw new Error('ID Lead o fonte mancanti: conferma memoria centrale non eseguibile.');
  const {data,error}=await c.functions.invoke('nextway-search',{body:{action:'confirm_crm_acquisition',workspace_id:x.workspace_id,lead_id:x.cloud_id,source_url:x.url}});
  if(error)throw error;
  if(data?.confirmed!==true||typeof data.identity_id!=='string')throw new Error(data?.error||'La memoria centrale non ha confermato l’acquisizione.');
  const acquiredAt=data.last_acquired_at||new Date().toISOString();
  x._central_acquisition_pending=false;x.central_acquired_at=acquiredAt;
  updateLocalAcquisitionHistory(s.user.id,x.url,acquiredAt);
  return acquiredAt;
 }
 async function createLeadWithConversation(c,s,x,payload,persist){
  const request={
   p_workspace_id:payload.workspace_id||null,
   p_display_name:payload.display_name,
   p_category:payload.category,
   p_source_name:payload.source_name,
   p_source_url:payload.source_url,
   p_public_evidence:payload.public_evidence,
   p_objective:'Valutare il prospect e preparare il primo contatto',
   p_channel:'manual'
  };
  if(!['potential_partner','final_customer','wellness_professional'].includes(request.p_category))throw new Error('Categoria CRM non valida per la creazione congiunta.');
  const canonical=JSON.stringify(request);
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical));
  const requestHash=Array.from(new Uint8Array(digest),value=>value.toString(16).padStart(2,'0')).join('');
  if(x._creation_request_id){
   if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(x._creation_request_id)
      ||x._creation_request_hash!==requestHash){
    throw new Error('Richiesta di creazione già avviata con dati differenti. Record conservato per verifica; nessun nuovo Lead creato.');
   }
  }else{
   if(typeof crypto.randomUUID!=='function')throw new Error('Generazione sicura della chiave di creazione non disponibile.');
   x._creation_request_id=crypto.randomUUID();
   x._creation_request_hash=requestHash;
   persist();
  }
  const {data,error}=await c.rpc('nextway_create_lead_with_conversation_idempotent_v2',{
   p_request_id:x._creation_request_id,
   p_request_hash:requestHash,
   ...request
  });
  if(error)throw error;
  if(!data||data.success!==true
     ||typeof data.lead_id!=='string'||typeof data.conversation_id!=='string'){
   throw new Error(data?.error||'Creazione congiunta Lead/conversazione non confermata.');
  }
  x.cloud_id=data.lead_id;
  x.conversation_id=data.conversation_id;
  x.local_dirty=true;
  persist();
  const {data:created,error:readError}=await c.from('nextway_leads')
   .select('id,updated_at').eq('id',data.lead_id).single();
  if(readError||!created?.updated_at){
   delete x.cloud_id;delete x.conversation_id;persist();
   if(readError)throw readError;
   throw new Error('Lead creato ma versione cloud non leggibile; ripetere la sincronizzazione idempotente.');
  }
  x.cloud_updated_at=created.updated_at;
  persist();
  const {data:saved,error:updateError}=await c.from('nextway_leads')
   .update(payload).eq('id',data.lead_id).eq('updated_at',created.updated_at)
   .select('id,updated_at,qualification,manual_reviewed_at,manual_reviewed_by').maybeSingle();
  if(updateError)throw updateError;
  if(!saved)throw new Error('Lead creato con conversazione, ma i dettagli sono cambiati durante il salvataggio. Il record resta da sincronizzare.');
  x.cloud_updated_at=saved.updated_at;
  x.qualification=saved.qualification;
  x.manual_reviewed_at=saved.manual_reviewed_at||null;
  x.manual_reviewed_by=saved.manual_reviewed_by||null;
  return saved;
 }
 async function syncLocal(recordIds=null){const {c,s}=await active();let rows=[];try{rows=JSON.parse(localStorage.getItem(localArchiveKey(s.user.id))||'[]')}catch(e){throw new Error('Archivio locale non leggibile.');}const selectedRows=Array.isArray(recordIds)?rows.filter(x=>recordIds.includes(x.id)):rows;let added=0,updated=0,skipped=0,deferred=0,failed=0,conflicts=0,centralConfirmed=0,centralPending=0;
 for(const x of selectedRows){try{if(isTechnicalTestLead(x)||x.archived_at){skipped++;continue;}if(x._sync_conflict){conflicts++;continue;}const readiness=leadSyncReadiness(x);if(readiness!=='ready'){deferred++;continue;}if(x._central_acquisition_pending&&x.cloud_id){try{await confirmCentralAcquisition(c,s,x);centralConfirmed++;}catch(e){centralPending++;continue;}}if(!x.name||!x.url||!x.source||!x.evidence){failed++;continue;}
 const needsManualReview=x.qualification==='Qualificato';
 const payload=leadPayload(x);
 if(x.cloud_id){
   if(!x.local_dirty){skipped++;continue;}
   if(!x.cloud_updated_at){conflicts++;x._sync_conflict={reason:'missing_base_version',detected_at:new Date().toISOString()};continue;}
   const {data,error}=await c.from('nextway_leads').update(payload).eq('id',x.cloud_id).eq('updated_at',x.cloud_updated_at).select('id,updated_at,qualification,manual_reviewed_at,manual_reviewed_by').maybeSingle();
   if(error){failed++;continue;}if(!data){conflicts++;x._sync_conflict={reason:'remote_changed',detected_at:new Date().toISOString()};continue;}
   x.cloud_updated_at=data.updated_at;if(!needsManualReview)x.qualification=data.qualification;x.manual_reviewed_at=data.manual_reviewed_at||null;x.manual_reviewed_by=data.manual_reviewed_by||null;
   if(needsManualReview){const {data:review,error:reviewError}=await c.rpc('nextway_confirm_lead_manual_review',{p_lead_id:x.cloud_id});if(reviewError){failed++;x.local_dirty=true;continue;}x.manual_reviewed_at=review.manual_reviewed_at;x.manual_reviewed_by=review.manual_reviewed_by;x.cloud_updated_at=review.updated_at;x.qualification=review.qualification;}
   x.manual_review_confirmed=false;x.local_dirty=false;delete x._sync_conflict;if(x.workspace_id){x._central_acquisition_pending=true;try{await confirmCentralAcquisition(c,s,x);centralConfirmed++;}catch(e){centralPending++;}}updated++;continue;
 }
 // A pending idempotency key must be replayed before duplicate reconciliation:
 // the first RPC may have committed even if the browser lost its response.
 if(!x._creation_request_id){
  let duplicateQuery=c.from('nextway_leads').select('id,updated_at').eq('owner_profile_id',s.user.id).eq('source_url',payload.source_url);
  duplicateQuery=payload.workspace_id?duplicateQuery.eq('workspace_id',payload.workspace_id):duplicateQuery.is('workspace_id',null);
  const {data:existingMatches,error:lookupError}=await duplicateQuery.limit(2);
  if(lookupError){failed++;continue;}
  if(existingMatches?.length){
   if(existingMatches.length===1){
    x.cloud_id=existingMatches[0].id;
    x.cloud_updated_at=existingMatches[0].updated_at;
    x.local_dirty=true;
    x._sync_conflict={reason:'duplicate_import_match',detected_at:new Date().toISOString()};
    conflicts++;
   }else failed++;
   continue;
  }
 }
 let created;
 try{
  created=await createLeadWithConversation(c,s,x,payload,()=>localStorage.setItem(localArchiveKey(s.user.id),JSON.stringify(rows)));
 }catch(error){
  failed++;
  continue;
 }
 if(!needsManualReview)x.qualification=created.qualification;
 x.manual_reviewed_at=created.manual_reviewed_at||null;
 x.manual_reviewed_by=created.manual_reviewed_by||null;
 if(needsManualReview){const {data:review,error:reviewError}=await c.rpc('nextway_confirm_lead_manual_review',{p_lead_id:x.cloud_id});if(reviewError){failed++;x.local_dirty=true;continue;}x.manual_reviewed_at=review.manual_reviewed_at;x.manual_reviewed_by=review.manual_reviewed_by;x.cloud_updated_at=review.updated_at;x.qualification=review.qualification;}
 x.manual_review_confirmed=false;x.local_dirty=false;if(x.workspace_id){x._central_acquisition_pending=true;try{await confirmCentralAcquisition(c,s,x);centralConfirmed++;}catch(e){centralPending++;}}added++;
 }finally{
  // Persist every record's progress so a refresh or temporary failure can resume
  // without repeating a successful insert or losing the cloud idempotency link.
  localStorage.setItem(localArchiveKey(s.user.id),JSON.stringify(rows));
 }}
 localStorage.setItem(localArchiveKey(s.user.id),JSON.stringify(rows));say('Sincronizzazione terminata. Nuovi: '+added+' · aggiornati: '+updated+' · invariati/test: '+skipped+' · da qualificare, non sincronizzati: '+deferred+' · conferme memoria centrale: '+centralConfirmed+' · conferme centrali in sospeso: '+centralPending+' · conflitti da verificare: '+conflicts+' · errori: '+failed+'. I risultati da qualificare restano locali e non vengono trasformati in Potenziali Partner. Nessun conflitto è stato sovrascritto.');return {added,updated,skipped,deferred,failed,conflicts,centralConfirmed,centralPending};}
 async function syncSingleLead(recordId){if(typeof recordId!=='string'||!recordId.trim())throw new Error('Lead non valido.');const {s}=await active();const rows=readSearchArchiveRows(s.user.id);const record=rows.find(item=>item.id===recordId);if(!record)throw new Error('Lead non trovato nell’archivio locale.');if(isTechnicalTestLead(record)||record.archived_at)throw new Error('I record di test o archiviati non possono essere sincronizzati.');const result=await syncLocal([recordId]);const updatedRows=readSearchArchiveRows(s.user.id);return {result,record:updatedRows.find(item=>item.id===recordId)||null};}
 async function resumePendingSync(){if(syncResumeRunning)return;syncResumeRunning=true;const syncButton=$('nw-sync');if(syncButton)syncButton.disabled=true;try{const {s}=await active();const key=syncResumeKey(s.user.id);let checkpoint=null;try{checkpoint=JSON.parse(localStorage.getItem(key)||'null')}catch(e){localStorage.removeItem(key);return;}if(!checkpoint||checkpoint.user_id!==s.user.id||!Array.isArray(checkpoint.records)||!checkpoint.records.length)return;let rows=[];try{rows=JSON.parse(localStorage.getItem(localArchiveKey(s.user.id))||'[]')}catch(e){throw new Error('Archivio locale non leggibile: ripresa sospesa.');}const valid=checkpoint.records.filter(entry=>{const row=rows.find(x=>x.id===entry.id);return row&&entry.fingerprint===syncResumeFingerprint(row)});if(!valid.length){localStorage.removeItem(key);say('Ripresa automatica annullata: i record autorizzati sono stati modificati o non sono più presenti. Nessun Lead è stato sincronizzato.');return;}try{say('Ripresa della sincronizzazione autorizzata: '+valid.length+' record invariati.');const result=await syncLocal(valid.map(x=>x.id));if(result.failed||result.centralPending){say('Ripresa parziale: restano '+result.failed+' errori e '+result.centralPending+' conferme centrali in sospeso. Il checkpoint resta conservato per un nuovo tentativo al prossimo accesso.');}else{localStorage.removeItem(key);say('Ripresa completata. Sono stati elaborati soltanto i record inclusi nell’autorizzazione precedente e rimasti invariati.');}}catch(error){say('Ripresa interrotta: checkpoint conservato per il prossimo accesso. '+error.message);}}finally{syncResumeRunning=false;if(syncButton)syncButton.disabled=false;}}

 async function pullCloud(){const options=arguments[0]||{};const {c,s}=await active();const pageSize=1000;let data=[],offset=0;while(true){const {data:page,error}=await c.from('nextway_leads').select('*').order('created_at',{ascending:false}).order('id',{ascending:true}).range(offset,offset+pageSize-1);if(error)throw error;if(!page?.length)break;data.push(...page);offset+=page.length;if(page.length<pageSize)break;}let local=[];try{local=JSON.parse(localStorage.getItem(localArchiveKey(s.user.id))||'[]');if(!Array.isArray(local))throw new Error('Formato archivio non valido.');}catch(e){throw new Error('Archivio locale non leggibile: caricamento cloud sospeso per evitare sovrascritture. '+e.message);}let added=0,refreshed=0,conflicts=0,testsExcluded=0;
 for(const r of data){const existing=local.find(x=>x.cloud_id===r.id);const previewFixture=isNextwayPreviewHost()&&r.is_test===true&&String(r.notes||'').includes('[NEXTWAY_MESSAGE_TEST_FIXTURE_V1]');if(isTechnicalTestLead(r)&&!previewFixture){testsExcluded++;if(existing&&!existing.is_test){existing.is_test=true;refreshed++;}continue;}if(existing){
   if(existing.local_dirty){if(!existing.cloud_updated_at){existing._sync_conflict={reason:'missing_base_version',detected_at:new Date().toISOString(),remote_updated_at:r.updated_at};conflicts++;}else if(existing.cloud_updated_at!==r.updated_at){existing._sync_conflict={reason:'remote_changed',detected_at:new Date().toISOString(),remote_updated_at:r.updated_at};conflicts++;}continue;}
   if(!existing.cloud_updated_at){existing._sync_conflict={reason:'missing_base_version',detected_at:new Date().toISOString(),remote_updated_at:r.updated_at};conflicts++;continue;}
   if(previewFixture&&(!existing.is_test||!String(existing.notes||'').includes('[NEXTWAY_MESSAGE_TEST_FIXTURE_V1]')||existing.name!==r.display_name||existing.status!==r.status||existing.identity_check!==r.identity_check||existing.cloud_updated_at!==r.updated_at)){Object.assign(existing,fromCloud(r));refreshed++;continue;}
   if(existing.cloud_updated_at===r.updated_at)continue;
   Object.assign(existing,fromCloud(r));refreshed++;continue;
  }
  local.push(fromCloud(r));added++;
 }
 localStorage.setItem(localArchiveKey(s.user.id),JSON.stringify(local));say('Archivio cloud consultato: '+data.length+' record. Nuovi: '+added+' · aggiornati in locale: '+refreshed+' · test tecnici esclusi: '+testsExcluded+' · conflitti da verificare: '+conflicts+'. Le modifiche locali non sono state sovrascritte.');const result={total:data.length,added,refreshed,conflicts,testsExcluded};if(options.reload!==false&&(added||refreshed))location.reload();return result;}
 $('nw-sync').onclick=async()=>{if(syncResumeRunning)return;const syncButton=$('nw-sync');syncResumeRunning=true;if(syncButton)syncButton.disabled=true;try{const {s}=await active();const rows=JSON.parse(localStorage.getItem(localArchiveKey(s.user.id))||'[]');const records=rows.filter(x=>!isTechnicalTestLead(x)&&!x.archived_at&&!x._sync_conflict&&leadSyncReadiness(x)==='ready'&&((x._central_acquisition_pending&&x.cloud_id)||(x.name&&x.url&&x.source&&x.evidence))).map(x=>({id:x.id,fingerprint:syncResumeFingerprint(x)}));if(!records.length){say('Nessun record già verificato e idoneo da sincronizzare. I record in revisione restano locali.');return;}localStorage.setItem(syncResumeKey(s.user.id),JSON.stringify({user_id:s.user.id,created_at:new Date().toISOString(),records}));say('Sincronizzazione autorizzata dall’utente: '+records.length+' record idonei.');const result=await syncLocal(records.map(x=>x.id));if(result.failed||result.centralPending){say('Sincronizzazione parziale: '+result.failed+' errori e '+result.centralPending+' conferme centrali in sospeso. Il checkpoint resta conservato per un nuovo tentativo al prossimo accesso.');}else{localStorage.removeItem(syncResumeKey(s.user.id));}}catch(e){say('Sincronizzazione interrotta: autorizzazione e checkpoint conservati per la ripresa al prossimo accesso. '+e.message);}finally{syncResumeRunning=false;if(syncButton)syncButton.disabled=false;}};
 $('nw-pull').onclick=async()=>{try{say('Lettura archivio cloud…');await pullCloud();}catch(e){say('Lettura non riuscita: '+e.message)}};
 async function loadSearchWorkspaces(c,userId){const select=$('nw-search-workspace');if(select.dataset.loadedFor===userId&&select.options.length>1)return;select.disabled=true;select.replaceChildren(new Option('Caricamento workspace autorizzati…',''));const {data,error}=await c.rpc('nextway_list_accessible_workspaces');if(error||!Array.isArray(data))throw new Error(error?.message||'Elenco workspace autorizzati non disponibile.');select.replaceChildren(new Option(data.length?'Seleziona il workspace di ricerca':'Nessun workspace attivo autorizzato',''));data.forEach(item=>select.add(new Option(String(item.workspace_name||'Workspace')+' · '+String(item.workspace_role||'membro'),item.workspace_id)));select.dataset.loadedFor=userId;select.disabled=data.length===0;if(data.length===1)select.value=data[0].workspace_id;const partnerSelect=$('nw-partner-link-workspace');if(partnerSelect){partnerSelect.replaceChildren(new Option(data.length?'Seleziona il workspace Zinzino':'Nessun workspace attivo autorizzato',''));data.forEach(item=>partnerSelect.add(new Option(String(item.workspace_name||'Workspace')+' · '+String(item.workspace_role||'membro'),item.workspace_id)));if(data.length===1)partnerSelect.value=data[0].workspace_id;partnerSelect.disabled=data.length===0;}}
 $('nw-search').onclick=async()=>{const query=$('nw-query').value.trim();if(!query){say('Scrivi una query prima di avviare la ricerca.');return;}try{const {c,s}=await active();await loadSearchWorkspaces(c,s.user.id);const workspaceId=$('nw-search-workspace').value;const segmentKey=$('nw-search-segment').value;const marketKey=$('nw-search-market').value.trim();if(!workspaceId)throw new Error('Seleziona un workspace attivo autorizzato.');if(!segmentKey)throw new Error('Seleziona il profilo da individuare.');if(!marketKey)throw new Error('Inserisci il mercato o l’area geografica.');const cfg=getConfig();say('Ricerca in corso…');const response=await fetch(cfg.url+'/functions/v1/nextway-search',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+s.access_token,'apikey':cfg.key},body:JSON.stringify({workspace_id:workspaceId,segment_key:segmentKey,market_key:marketKey,queries:[query],max_results:10})});const payload=await response.json();if(!response.ok)throw new Error(payload.error||('Errore HTTP '+response.status));const target=$('nw-results');target.replaceChildren();(payload.results||[]).forEach(group=>(group.results||[]).forEach(item=>{const safeUrl=safeHttpUrl(item.url);if(!safeUrl)return;const box=document.createElement('div');box.className='nwresult';const title=document.createElement('strong');title.textContent=item.title||'Risultato senza titolo';const p=document.createElement('p');p.textContent=item.snippet||'';const a=document.createElement('a');a.href=safeUrl;a.target='_blank';a.rel='noopener noreferrer';a.textContent='Apri fonte originale';const use=document.createElement('button');use.className='secondary';use.textContent='Usa URL nel modulo Lead';use.onclick=()=>{const form=document.querySelector('#form')||document.querySelector('#capture');if(!form){say('Apri Gestione Lead o Ricerca assistita per acquisire il risultato.');return;}const source=form.querySelector('[name="source"]'),url=form.querySelector('[name="url"]'),evidence=form.querySelector('[name="evidence"]');if(source)source.value=new URL(safeUrl).hostname;if(url)url.value=safeUrl;if(evidence)evidence.value=(item.title||'')+' — '+(item.snippet||'').slice(0,650);form.scrollIntoView({behavior:'smooth',block:'start'});say('Fonte trasferita nel modulo. Completa manualmente nome, verifica identità ed evidenza prima di salvare.');};box.append(title,p,a,document.createTextNode(' '),use);target.append(box);}));say('Ricerca completata: '+(payload.results||[]).reduce((n,g)=>n+(g.results||[]).length,0)+' risultati. Verifica ogni fonte manualmente.');}catch(e){say('Ricerca non riuscita: '+e.message)}};
 const restoreExistingSession=()=>{
   if(!window.supabase?.createClient||!getConfig().url||!getConfig().key){status();return;}
   try{client=setup();client.auth.getSession().then(async({data})=>{session=data.session;let accountActive=false;if(session){const {data:profile,error:profileError}=await client.from('profiles').select('active').eq('id',session.user.id).maybeSingle();accountActive=!profileError&&profile?.active===true;if(accountActive)activateLocalArchive(session.user.id);else{clearLocalArchive();say(profileError?'Stato account non verificabile. Le funzioni operative restano bloccate.':'Account in attesa di approvazione da parte di un amministratore. Le funzioni operative restano bloccate.');}}else clearLocalArchive();status();refreshOrgActivityVisibility();if(session&&accountActive){try{const archiveResult=await pullCloud({reload:false});await loadSearchWorkspaces(client,session.user.id);await resumePendingSync();if(archiveResult.added||archiveResult.refreshed)location.reload();}catch(e){say('Sessione presente, ma caricamento archivio, workspace o ripresa non riusciti: '+e.message);}}}).catch(()=>status());}catch(e){status();}
  };
  window.addEventListener('nextway:supabase-ready',restoreExistingSession,{once:true});
  restoreExistingSession();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();