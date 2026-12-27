import assert from "node:assert/strict";
import fs from "node:fs";

const migration=fs.readFileSync("supabase/migrations/20261227110000_nextway_setter_draft_context.sql","utf8");
const cloud=fs.readFileSync("nextway-cloud.js","utf8");
const edge=fs.readFileSync("supabase/functions/nextway-ai-setter/index.ts","utf8");

for(const field of ["setter_audience","setter_approach","setter_channel"]) assert.ok(migration.includes(field),`Missing persisted draft context: ${field}`);
assert.match(migration,/p_audience text[\s\S]*p_approach text[\s\S]*p_channel text/);
assert.match(migration,/insert into public\.nextway_setter_messages[\s\S]*setter_audience[\s\S]*p_audience[\s\S]*p_approach[\s\S]*p_channel/);
assert.match(edge,/p_audience: String\(requestedAudience\)/);
assert.match(edge,/p_approach: String\(requestedApproach\)/);
assert.match(edge,/p_channel: String\(conversation\.channel\)/);
assert.match(cloud,/\.eq\('setter_audience',audience\)/);
assert.match(cloud,/\.eq\('setter_approach',approach\)/);
assert.match(cloud,/\.eq\('setter_channel',storedChannel\)/);
assert.match(cloud,/Il canale selezionato non coincide con quello della conversazione/);
assert.doesNotMatch(cloud,/update\(\{channel:storedChannel\}\)/,"Draft preparation must not mutate the existing conversation channel");
console.log("NEXTWAY AI Setter draft context persistence and exact-match reuse: PASS");
