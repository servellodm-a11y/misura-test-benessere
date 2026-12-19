import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const json=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json","Cache-Control":"no-store"}});
const fromB64=(value:string)=>Uint8Array.from(atob(value),c=>c.charCodeAt(0));
function toArrayBuffer(value:Uint8Array):ArrayBuffer{const copy=new ArrayBuffer(value.byteLength);new Uint8Array(copy).set(value);return copy;}
async function decryptToken(ciphertext:string,iv:string,secret:string){
  const keyBytes=fromB64(secret);if(keyBytes.length!==32)throw new Error("encryption_key_invalid");
  const key=await crypto.subtle.importKey("raw",toArrayBuffer(keyBytes),"AES-GCM",false,["decrypt"]);
  const clear=await crypto.subtle.decrypt({name:"AES-GCM",iv:toArrayBuffer(fromB64(iv))},key,toArrayBuffer(fromB64(ciphertext)));
  return new TextDecoder().decode(clear);
}
async function sha256(value:string){
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value))),b=>b.toString(16).padStart(2,"0")).join("");
}

Deno.serve(async req=>{
  if(req.method!=="POST")return json({error:"method_not_allowed"},405);
  const timestamp=req.headers.get("X-NEXTWAY-Timestamp")??"";
  const signature=req.headers.get("X-NEXTWAY-Signature")??"";
  if(!/^[0-9]{10}$/.test(timestamp)||!/^[a-f0-9]{64}$/.test(signature))return json({error:"scheduler_auth_required"},401);

  const url=(Deno.env.get("SUPABASE_URL")??"").trim();
  const secretMapRaw=Deno.env.get("SUPABASE_SECRET_KEYS")??"";
  let defaultSecretKey="";
  try{if(secretMapRaw){const parsed=JSON.parse(secretMapRaw);if(parsed&&typeof parsed.default==="string")defaultSecretKey=parsed.default.trim();}}
  catch{console.error("[linkedin-schedule-worker] secret-key map invalid");}
  const service=(Deno.env.get("NEXTWAY_SERVICE_ROLE_KEY")??Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")??defaultSecretKey).trim();
  if(!url||!service)return json({error:"worker_configuration_incomplete"},503);
  const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});

  const {data:posts,error:claimError}=await admin.rpc("nextway_linkedin_claim_due_posts",{p_timestamp:timestamp,p_signature:signature});
  if(claimError){
    console.error("[linkedin-schedule-worker] claim rejected:",claimError.code||"claim_error");
    return json({error:"scheduler_claim_rejected"},401);
  }
  const claimed=Array.isArray(posts)?posts:[];
  if(!claimed.length)return json({processed:0,skipped:true,reason:"dispatch_disabled_or_no_due_posts"});
  const encryptionSecret=(Deno.env.get("NEXTWAY_LINKEDIN_TOKEN_ENCRYPTION_KEY")??"").trim();
  if(!encryptionSecret){
    for(const post of claimed)await admin.rpc("nextway_linkedin_finish_scheduled_post",{p_id:post.id,p_owner_profile_id:post.owner_profile_id,p_linkedin_post_id:"",p_error_code:"token_encryption_config_missing"});
    return json({processed:claimed.length,published:0,failed:claimed.length});
  }

  let published=0,failed=0;
  for(const post of claimed){
    let errorCode="scheduled_publish_failed";
    try{
      if(await sha256(String(post.content??""))!==String(post.content_sha256??""))throw new Error("content_hash_mismatch");
      const {data:connection,error:connectionError}=await admin.from("nextway_linkedin_connections")
        .select("linkedin_subject,access_token_ciphertext,access_token_iv,token_expires_at,granted_scopes")
        .eq("owner_profile_id",post.owner_profile_id).maybeSingle();
      if(connectionError||!connection)throw new Error("linkedin_connection_missing");
      const scopes=Array.isArray(connection.granted_scopes)?connection.granted_scopes:[];
      if(!scopes.includes("w_member_social"))throw new Error("linkedin_publish_scope_missing");
      if(!Number.isFinite(Date.parse(connection.token_expires_at))||Date.parse(connection.token_expires_at)<=Date.now())throw new Error("linkedin_token_expired");
      const subject=String(connection.linkedin_subject??"").trim();
      if(!/^[A-Za-z0-9._:-]{1,200}$/.test(subject))throw new Error("linkedin_subject_invalid");
      const accessToken=await decryptToken(connection.access_token_ciphertext,connection.access_token_iv,encryptionSecret);
      const response=await fetch("https://api.linkedin.com/rest/posts",{
        method:"POST",
        headers:{"Authorization":"Bearer "+accessToken,"Content-Type":"application/json","X-Restli-Protocol-Version":"2.0.0","Linkedin-Version":"202611"},
        body:JSON.stringify({
          author:"urn:li:person:"+subject,
          commentary:String(post.content),
          visibility:"PUBLIC",
          distribution:{feedDistribution:"MAIN_FEED",targetEntities:[],thirdPartyDistributionChannels:[]},
          lifecycleState:"PUBLISHED",
          isReshareDisabledByAuthor:false
        })
      });
      if(!response.ok){errorCode="linkedin_http_"+response.status;throw new Error(errorCode);}
      const postId=response.headers.get("x-restli-id")||"";
      if(!postId)throw new Error("linkedin_post_id_missing");
      const {data:updated,error:updateError}=await admin.rpc("nextway_linkedin_finish_scheduled_post",{
        p_id:post.id,p_owner_profile_id:post.owner_profile_id,p_linkedin_post_id:postId,p_error_code:""
      });
      if(updateError||updated!==true)throw new Error("publish_result_persistence_failed");
      published++;
    }catch(error){
      const raw=String(error instanceof Error?error.message:"scheduled_publish_failed");
      errorCode=/^[a-z0-9_]{1,80}$/.test(raw)?raw:"scheduled_publish_failed";
      console.error("[linkedin-schedule-worker] post failed:",String(post.id),errorCode);
      await admin.rpc("nextway_linkedin_finish_scheduled_post",{
        p_id:post.id,p_owner_profile_id:post.owner_profile_id,p_linkedin_post_id:"",p_error_code:errorCode
      });
      failed++;
    }
  }
  return json({processed:claimed.length,published,failed});
});
