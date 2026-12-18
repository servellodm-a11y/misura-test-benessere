import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const linkedin = require("../nextway-messaging-linkedin.js");
assert.equal(linkedin.status().connected, false);
assert.equal(linkedin.status({connected:true,granted_scopes:["openid","profile","email","w_member_social"]}).can_publish, false);
assert.deepEqual(linkedin.status({connected:true,granted_scopes:["openid","profile","email"]}).granted_scopes, ["openid","profile","email"]);
assert.equal(linkedin.callbackMessage("?linkedin_oauth=connected").result, "connected");
assert.equal(linkedin.callbackMessage("?linkedin_oauth=authorization_state_invalid").result, "authorization_state_invalid");
assert.equal(linkedin.callbackMessage(""), null);
(async()=>{
 const client={functions:{invoke:async name=>({data:name==="nextway-linkedin-oauth-start"?{authorization_url:"https://www.linkedin.com/oauth/v2/authorization?response_type=code&scope=openid+profile+email",scopes:["openid","profile","email"]}:{connected:true,granted_scopes:["openid","profile","email"]},error:null})}};
 const url=await linkedin.startOAuth(client);
 assert.equal(new URL(url).hostname,"www.linkedin.com");
 assert.equal((await linkedin.getStatus(client)).connected,true);
 const bad={functions:{invoke:async()=>({data:{authorization_url:"https://evil.example/steal?scope=openid+profile+email"},error:null})}};
 await assert.rejects(()=>linkedin.startOAuth(bad),/non sicuro/);
 process.stdout.write("NEXTWAY LinkedIn UI adapter: OK\n");
})().catch(error=>{console.error(error);process.exitCode=1;});
