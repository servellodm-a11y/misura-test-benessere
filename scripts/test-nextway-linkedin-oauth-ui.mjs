import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const statusFunction = require("node:fs").readFileSync(new URL("../supabase/functions/nextway-linkedin-oauth-status/index.ts", import.meta.url), "utf8");
const startFunction = require("node:fs").readFileSync(new URL("../supabase/functions/nextway-linkedin-oauth-start/index.ts", import.meta.url), "utf8");
const publishFunction = require("node:fs").readFileSync(new URL("../supabase/functions/nextway-linkedin-publish/index.ts", import.meta.url), "utf8");
const callbackFunction = require("node:fs").readFileSync(new URL("../supabase/functions/nextway-linkedin-oauth-callback/index.ts", import.meta.url), "utf8");
for (const pair of [["status", statusFunction], ["start", startFunction], ["publish", publishFunction], ["callback", callbackFunction]]) {
  assert.match(pair[1], /defaultSecretKey \|\| Deno\.env\.get\("NEXTWAY_SERVICE_ROLE_KEY"\)/, "LinkedIn function must prefer the injected Supabase secret key: " + pair[0]);
}
const linkedin = require("../nextway-messaging-linkedin.js");
const cloud = require("node:fs").readFileSync(new URL("../nextway-cloud.js", import.meta.url), "utf8");
assert.match(cloud, /id="nw-linkedin-connect"/, "Central access panel must expose the LinkedIn connect action");
assert.ok(cloud.includes("const operationalPath=String(location.pathname"), "Lead route detection must normalize the current path");
assert.ok(cloud.includes("operationalPath===") && cloud.includes("/nextway-ai.html"), "Central login panel must be enabled on both extensionless and HTML Lead routes");
assert.match(cloud, /await resumePendingSync\(\);if\(accessPage\)\{location\.assign\(['"]\/nextway-home\.html['"]\);return;\}location\.reload\(\);/, "Successful login must route the dedicated access page to the control center after the session and archive are ready");
assert.match(cloud, /id="nw-linkedin-status"/, "LinkedIn OAuth feedback must be visible");
assert.match(cloud, /nextway-linkedin-oauth-status/, "Central connection panel must read the persisted LinkedIn connection status");
assert.match(cloud, /LinkedIn già collegato · pubblicazione personale autorizzata/, "Central status must distinguish an existing authorized LinkedIn connection from an unstarted OAuth flow");
assert.match(cloud, /nextway-linkedin-oauth-start/, "Connect action must call the authenticated OAuth start endpoint");
assert.match(cloud, /const \{s\}=await active\(\)/, "Connect action must require an active NEXTWAY session");
assert.match(cloud, /target\.origin!==['"]https:\/\/www\.linkedin\.com['"]/, "OAuth redirect must be restricted to LinkedIn");
assert.match(cloud, /target\.pathname!==['"]\/oauth\/v2\/authorization['"]/, "OAuth redirect must use LinkedIn's authorization endpoint");

assert.equal(linkedin.status().connected, false);
assert.equal(linkedin.status({connected:true,granted_scopes:["openid","profile","email","w_member_social"],can_publish:true}).can_publish, true);
assert.equal(linkedin.status({connected:true,granted_scopes:["openid","profile","email"],can_publish:false}).can_publish, false);
assert.deepEqual(linkedin.status({connected:true,granted_scopes:["openid","profile","email"]}).granted_scopes, ["openid","profile","email"]);
assert.equal(linkedin.callbackMessage("?linkedin_oauth=connected").result, "connected");
assert.equal(linkedin.callbackMessage("?linkedin_oauth=authorization_state_invalid").result, "authorization_state_invalid");
assert.equal(linkedin.callbackMessage(""), null);
(async()=>{
 const client={functions:{invoke:async(name,options={})=>{
  if(name==="nextway-linkedin-oauth-start")return {data:{authorization_url:"https://www.linkedin.com/oauth/v2/authorization?response_type=code&scope=openid+profile+email+w_member_social",scopes:["openid","profile","email","w_member_social"]},error:null};
  if(name==="nextway-linkedin-oauth-status")return {data:{connected:true,granted_scopes:["openid","profile","email","w_member_social"],can_publish:true},error:null};
  if(name==="nextway-linkedin-publish"){assert.equal(options.body.text,"Test post NEXTWAY");assert.equal(options.body.confirm,true);return {data:{published:true,id:"urn:li:share:test"},error:null};}
  throw new Error("Unexpected function: "+name);
 }}};
 const url=await linkedin.startOAuth(client);
 assert.equal(new URL(url).hostname,"www.linkedin.com");
 assert.deepEqual(new URL(url).searchParams.get("scope").split(" "),["openid","profile","email","w_member_social"]);
 const published=await linkedin.publish(client,"Test post NEXTWAY");
 assert.equal(published.published,true);
 assert.equal((await linkedin.getStatus(client)).connected,true);
 const bad={functions:{invoke:async()=>({data:{authorization_url:"https://evil.example/steal?scope=openid+profile+email"},error:null})}};
 await assert.rejects(()=>linkedin.startOAuth(bad),/non sicuro/);
 process.stdout.write("NEXTWAY LinkedIn UI adapter: OK\n");
})().catch(error=>{console.error(error);process.exitCode=1;});
