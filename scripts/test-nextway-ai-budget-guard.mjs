import assert from "node:assert/strict";
import fs from "node:fs";

const migration = fs.readFileSync(
  "supabase/migrations/20261202145436_nextway_ai_budget_guard.sql",
  "utf8",
);
const modelMigration = fs.readFileSync(
  "supabase/migrations/20261202150815_nextway_ai_setter_gpt6_luna.sql",
  "utf8",
);
const reservationScopeMigration = fs.readFileSync(
  "supabase/migrations/20261202145625_nextway_ai_budget_reservation_scope.sql",
  "utf8",
);
const setterUi = fs.readFileSync("nextway-setter.js", "utf8");
const setter = fs.readFileSync(
  "supabase/functions/nextway-ai-setter/index.ts",
  "utf8",
);

assert.match(migration, /monthly_budget_usd numeric\(12,2\) not null default 5\.00/);
assert.match(migration, /reservation_usd numeric\(12,4\) not null default 0\.0500/);
assert.match(migration, /create table if not exists public\.nextway_ai_usage_events/);
assert.match(migration, /alter table public\.nextway_ai_usage_events enable row level security/);
assert.match(migration, /revoke all on public\.nextway_ai_usage_events from public, anon, authenticated/);
assert.match(migration, /create or replace function public\.nextway_reserve_ai_budget/);
assert.match(migration, /for update/);
assert.match(migration, /v_reserved \+ v_config\.reservation_usd > v_config\.monthly_budget_usd/);
assert.match(migration, /create or replace function public\.nextway_record_ai_usage/);
assert.match(migration, /actual_cost_usd = v_actual_cost/);
assert.match(migration, /create or replace function public\.nextway_set_ai_monthly_budget/);
const budgetSetterStart = migration.indexOf("create or replace function public.nextway_set_ai_monthly_budget");
const budgetSetterEnd = migration.indexOf("$;", budgetSetterStart);
const budgetSetterBody = migration.slice(budgetSetterStart, budgetSetterEnd);
assert.ok(budgetSetterBody.includes("perform 1 from public.nextway_ai_budget_config where id = 1 for update"), "budget changes must lock the same config row as reservations");
assert.ok(budgetSetterBody.indexOf("for update") < budgetSetterBody.indexOf("select coalesce(sum(reservation_usd)"), "budget reservation total must be read after acquiring the config lock");
assert.match(migration, /not public\.nextway_is_platform_admin\(\)/);
assert.match(migration, /p_budget_usd > 500/);
assert.match(migration, /grant execute on function public\.nextway_reserve_ai_budget\(uuid,uuid,uuid,text\) to authenticated/);

assert.ok(setter.includes('Deno.env.get("OPENAI_MODEL") || "gpt-6-luna"'));
assert.ok(setter.includes('if (model !== "gpt-6-luna")'));
assert.match(setter, /nextway_reserve_ai_budget/);
assert.match(setter, /p_attempt_id: budgetAttemptId/);
assert.match(setter, /if \(!budget\.allowed\)/);
assert.match(setter, /nextway_record_ai_usage/);
assert.match(setter, /if \(usageError\) logSafeFailure\("AI usage telemetry save failed", usageError\)/);
assert.ok(setter.indexOf("nextway_record_ai_usage") < setter.indexOf("nextway_store_setter_generation_output"));
assert.ok(setter.indexOf("nextway_store_setter_generation_output") < setter.indexOf("nextway_complete_setter_generation"));
assert.match(setter, /p_cached_input_tokens: cachedInputTokens/);
assert.ok(setter.indexOf("nextway_reserve_ai_budget") < setter.indexOf('fetch(\n        "https://api.openai.com/v1/responses"'));
assert.match(setter, /max_output_tokens: 1200/);

assert.ok(modelMigration.includes("check (model = 'gpt-6-luna')"));
assert.ok(modelMigration.indexOf("set model = 'gpt-6-luna'") < modelMigration.indexOf("add constraint nextway_ai_budget_config_model_check"));
assert.ok(modelMigration.includes("input_price_per_million_usd = 0.100000"));
assert.ok(modelMigration.includes("cached_input_price_per_million_usd = 0.010000"));
assert.ok(modelMigration.includes("output_price_per_million_usd = 0.500000"));
assert.match(reservationScopeMigration, /nextway_setter_workspace_generation_requests/);
assert.match(reservationScopeMigration, /r\.owner_profile_id = v_actor/);
assert.match(reservationScopeMigration, /r\.idempotency_key = p_request_id/);
assert.match(reservationScopeMigration, /r\.status = 'generating'/);
assert.match(reservationScopeMigration, /create unique index if not exists nextway_ai_usage_events_request_id_uidx/);
assert.match(setterUi, /catch \(networkError\)[\s\S]*?keepIdempotencyKey = true/);
assert.match(setterUi, /response\.status === 402/);
assert.match(setterUi, /response\.status === 429/);
assert.match(setterUi, /response\.status >= 500/);
assert.match(setterUi, /response\.status === 409 && payload\.error_code !== 'attempt_already_reserved'/);
assert.match(setterUi, /clearIdempotencyKey\(conversationId, goal, failedLanguage\)/);

console.log("NEXTWAY AI monthly budget guard and usage telemetry contract: PASS");
console.log("Default budget USD 5, conservative USD 0.05 reservation per provider attempt, GPT-6 Luna pricing snapshot, authenticated atomic reservation, platform-admin budget adjustment, token usage telemetry.");
console.log("Static only: no OpenAI request or paid token usage was performed.");
