import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const promotion = await readFile(new URL("../supabase/official-promotion/50_calendly_crm_attribution.sql", import.meta.url), "utf8");
const canonical = await readFile(new URL("../supabase/migrations/20261231150000_nextway_calendly_crm_attribution.sql", import.meta.url), "utf8");
const readme = await readFile(new URL("../supabase/official-promotion/README.md", import.meta.url), "utf8");

for (const [label, source] of [["official promotion", promotion], ["canonical migration", canonical]]) {
  assert.match(source, /alter table public\.nextway_calendly_webhook_events/i, label);
  assert.match(source, /add column if not exists attributed_lead_id uuid/i, label);
  assert.match(source, /references public\.nextway_leads\(id\) on delete restrict/i, label);
  assert.match(source, /nextway_calendly_webhook_events_attributed_lead_idx/i, label);
  assert.match(source, /where attributed_lead_id is not null/i, label);
  assert.doesNotMatch(source, /\bdrop\s+(table|column|policy|function)\b/i, label + " must remain additive");
}
assert.match(readme, /50_calendly_crm_attribution\.sql/);
assert.match(readme, /20261231150000_nextway_calendly_crm_attribution\.sql/);
console.log("NEXTWAY official Calendly CRM attribution promotion contract: PASS");
