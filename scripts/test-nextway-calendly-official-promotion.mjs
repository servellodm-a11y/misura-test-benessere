import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const promotion = await readFile(new URL("../supabase/official-promotion/50_calendly_crm_attribution.sql", import.meta.url), "utf8");
const canonical = await readFile(new URL("../supabase/migrations/20261231150000_nextway_calendly_crm_attribution.sql", import.meta.url), "utf8");
const readme = await readFile(new URL("../supabase/official-promotion/README.md", import.meta.url), "utf8");

const normalizeSql = (source) => source
  .replace(/^\s*--.*$/gm, "")
  .replace(/\s+/g, " ")
  .trim()
  .replace(/\s*([(),;])\s*/g, "$1")
  .toLowerCase();

assert.equal(normalizeSql(promotion), normalizeSql(canonical), "official promotion SQL must match the canonical migration");
assert.match(promotion, /alter table public\.nextway_calendly_webhook_events/i);
assert.match(promotion, /add column if not exists attributed_lead_id uuid/i);
assert.match(promotion, /references public\.nextway_leads\(id\) on delete restrict/i);
assert.match(promotion, /nextway_calendly_webhook_events_attributed_lead_idx/i);
assert.match(promotion, /where attributed_lead_id is not null/i);
assert.doesNotMatch(promotion, /\bdrop\s+(table|column|policy|function)\b/i, "promotion must remain additive");
assert.match(readme, /50_calendly_crm_attribution\.sql/);
assert.match(readme, /20261231150000_nextway_calendly_crm_attribution\.sql/);
assert.match(readme, /20261228183000_nextway_calendly_webhook_inbox\.sql[\s\S]*50_calendly_crm_attribution\.sql/);
console.log("NEXTWAY official Calendly CRM attribution promotion contract: PASS");
