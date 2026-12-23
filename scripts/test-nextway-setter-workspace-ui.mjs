import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const source = readFileSync("nextway-setter.js", "utf8");

assert.match(source, /id="nwst-workspace"/i);
assert.match(source, /name="workspace_id"/i);
assert.match(source, /from\('nextway_workspaces'\)/i);
assert.match(source, /eq\('status','active'\)/i);
assert.match(source, /nextway_create_lead_with_conversation_commercial_v4/i);
assert.ok(source.includes("p_commercial_audience: values.commercial_audience"));
assert.ok(source.includes("p_workspace_id: workspaceId"));
assert.match(source, /name="identity_confirmed" type="checkbox" required/);
assert.ok(source.includes("p_identity_confirmed: values.identity_confirmed === true"));
assert.match(source, /workspace_id:\s*formValues\.workspace_id\s*\|\|\s*null/i);
assert.match(source, /Nessun workspace — solo platform_admin/i);
assert.match(source, /Per creare prospect condivisi/i);
assert.match(source, /Bozza generata e salvata\. Puoi personalizzarla prima di copiarla\. Nessun messaggio è stato inviato/i);
assert.match(source, /id="nwst-open-lead"/i);
assert.match(source, /lead:nextway_leads\(display_name,source_name,source_url,public_evidence\)/i);
assert.match(source, /window\.location\.href = '\/nextway-ai\.html\?openLead=' \+ encodeURIComponent\(selected\.lead_id\)/i);
assert.match(source, /openLead=.*selected\.lead_id/i);

console.log("NEXTWAY AI Setter workspace selector UI contract: PASS");
