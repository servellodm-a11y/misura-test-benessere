(function(){
'use strict';
function init(){
 const config=window.NEXTWAY_PUBLIC_CONFIG;
 const form=document.getElementById('accessForm');
 const email=document.getElementById('accessEmail');
 const password=document.getElementById('accessPassword');
 const submit=document.getElementById('accessSubmit');
 const recover=document.getElementById('recoverPassword');
 const message=document.getElementById('accessMessage');
 const environment=document.getElementById('environmentLabel');
 if(!form||!message)return;
 const say=(value,kind='')=>{message.textContent=value;message.dataset.kind=kind;};
 const requestedReturnTo=new URLSearchParams(location.search).get('returnTo');
 const returnTo=requestedReturnTo==='/nextway-admin.html'?requestedReturnTo:'/nextway-home.html';
 if(environment)environment.textContent=config?.environment==='preview'?'Ambiente TEST · accesso con account TEST':config?.environment==='production'?'Ambiente ufficiale · accesso con account NEXTWAY AI':'Ambiente non configurato';
 if(!config?.supabaseUrl||!config?.supabasePublishableKey||!window.supabase?.createClient){
  say('Il servizio di autenticazione non è disponibile. Ricarica la pagina tra poco o contatta l’amministratore.','error');
  submit.disabled=true;recover.disabled=true;return;
 }
 const client=window.supabase.createClient(config.supabaseUrl,config.supabasePublishableKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
 let busy=false;
 async function checkActiveAndEnter(session){
  if(!session?.user?.id)return false;
  if(!session.user.email_confirmed_at&&!session.user.confirmed_at){await client.auth.signOut();throw new Error('Conferma prima l’indirizzo email dal link ricevuto.');}
  const {data:profile,error}=await client.from('profiles').select('active,role').eq('id',session.user.id).maybeSingle();
  if(error)throw error;
  if(profile?.active!==true){
   await client.auth.signOut();
   throw new Error('L’account non è ancora abilitato all’accesso alle aree operative. Contatta l’amministratore.');
  }
  if(returnTo==='/nextway-admin.html'&&profile.role!=='platform_admin'){
   await client.auth.signOut();
   throw new Error('Accesso negato: questa area è riservata a un account platform_admin.');
  }
  location.replace(returnTo);
  return true;
 }
 (async()=>{
  try{
   const {data,error}=await client.auth.getSession();
   if(error)throw error;
   if(data.session)await checkActiveAndEnter(data.session);
  }catch(error){say(error?.message||'Verifica della sessione non riuscita.','error');}
 })();
 form.addEventListener('submit',async event=>{
  event.preventDefault();
  if(busy)return;
  busy=true;submit.disabled=true;recover.disabled=true;say('Verifica delle credenziali…');
  try{
   const {data,error}=await client.auth.signInWithPassword({email:email.value.trim(),password:password.value});
   if(error)throw error;
   await checkActiveAndEnter(data.session);
  }catch(error){say(error?.message||'Accesso non riuscito. Controlla email e password.','error');}
  finally{busy=false;submit.disabled=false;recover.disabled=false;}
 });
 recover.addEventListener('click',async()=>{
  const address=email.value.trim();
  if(!address){say('Inserisci prima il tuo indirizzo email nel campo Email.','error');email.focus();return;}
  recover.disabled=true;say('Invio della richiesta di recupero password…');
  try{
   const {error}=await client.auth.resetPasswordForEmail(address,{redirectTo:location.origin+'/nextway-reset-password.html'});
   if(error)throw error;
   say('Se l’indirizzo è associato a un account, riceverai le istruzioni per reimpostare la password.','success');
  }catch(error){say(error?.message||'Non è stato possibile avviare il recupero password.','error');}
  finally{recover.disabled=false;}
 });
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();