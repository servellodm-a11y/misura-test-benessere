import assert from "node:assert/strict";
import fs from "node:fs";

const migration = fs.readFileSync(
  "supabase/migrations/20261202150000_nextway_ai_budget_guard.sql",
  "utf8",
);
const reservationScopeMigration = fs.readFileSync(
  "supabase/migrations/20261202152000_nextway_ai_budget_reservation_scope.sql",
  "utf8",
);
const setterUi = fs.readFileSync("nextway-setter.js", "utf8");
const setter = fs.readFileSync(
  "supabase/functions/nextway-ai-setter/index.ts",
  "utf8",
);

assert.match(migration, /monthly_budget_usd numeric\(12,2\) not null default 5\.00/);
assert.match(migration, /reservation_usd numeric\(12,4\) not null default 0\.0500/);
assert.match(migration, /model text not null default 'gpt-4o-mini'/);
assert.match(migration, /create table if not exists public\.nextway_ai_usage_events/);
assert.match(migration, /alter table public\.nextway_ai_usage_events enable row level security/);
assert.match(migration, /revoke all on public\.nextway_ai_usage_events from public, anon, authenticated/);
assert.match(migration, /create or replace function public\.nextway_reserve_ai_budget/);
assert.match(migration, /for update/);
assert.match(migration, /v_reserved \+ v_config\.reservation_usd > v_config\.monthly_budget_usd/);
assert.match(migration, /create or replace function public\.nextway_record_ai_usage/);
assert.match(migration, /actual_cost_usd = v_actual_cost/);
assert.match(migration, /create or replace function public\.nextway_set_ai_monthly_budget/);
assert.match(migration, /not public\.nextway_is_platform_admin\(\)/);
assert.match(migration, /p_budget_usd > 500/);
assert.match(migration, /grant execute on function public\.nextway_reserve_ai_budget\(uuid,uuid,uuid,text\) to authenticated/);

assert.match(setter, /if \(model !== "gpt-4o-mini"\)/);
assert.match(setter, /nextway_reserve_ai_budget/);
assert.match(setter, /p_attempt_id: budgetAttemptId/);
assert.match(setter, /if \(!budget\.allowed\)/);
assert.match(setter, /nextway_record_ai_usage/);
assert.match(setter, /p_cached_input_tokens: cachedInputTokens/);
assert.ok(setter.indexOf("nextway_reserve_ai_budget") < setter.indexOf('fetch(\n        "https://api.openai.com/v1/responses"'));
assert.match(setter, /max_output_tokens: 1200/);

console.log("NEXTWAY AI monthly budget guard and usage telemetry contract: PASS");
console.log("Default budget USD 5, conservative USD 0.05 reservation per provider attempt, authenticated atomic reservation, platform-admin budget adjustment, token usage telemetry.");
console.log("Static only: no OpenAI request or paid token usage was performed.");
