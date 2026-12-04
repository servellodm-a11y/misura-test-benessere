import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ui = readFileSync("nextway-setter.js", "utf8");
const edge = readFileSync("supabase/functions/nextway-ai-setter/index.ts", "utf8");
const migration = readFileSync(
  "supabase/migrations/20261203114543_nextway_ai_setter_identity_gate.sql",
  "utf8",
);

assert.match(ui, /name="identity_confirmed" type="checkbox" required/);
assert.match(ui, /name="category" required/);
assert.match(ui, /<option value="">Seleziona categoria<\/option>/);
assert.match(ui, /formValues\.identity_confirmed !== 'on'/);
assert.match(ui, /identity_confirmed:\s*true/);
assert.match(ui, /nextway_create_lead_with_conversation_commercial_v4/);
assert.match(ui, /p_identity_confirmed:\s*values\.identity_confirmed === true/);
assert.match(ui, /field\.type === 'checkbox'\) field\.checked = value === true/);
assert.match(ui, /pendingLeadCreateRequest\.payload, identity_confirmed: true/);

const gateStart = edge.indexOf("if (lead.identity_check !== \"confirmed\" || !isValidVerificationDate(lead.verified_at))");
const claimStart = edge.indexOf("nextway_begin_setter_generation");
const budgetStart = edge.indexOf("nextway_reserve_ai_budget");
const providerStart = edge.indexOf('https://api.openai.com/v1/responses');
assert.ok(gateStart >= 0, "AI Setter must enforce identity and verification date server-side");
assert.ok(gateStart < claimStart, "identity gate must run before the generation claim");
assert.ok(gateStart < budgetStart, "identity gate must run before budget reservation");
assert.ok(gateStart < providerStart, "identity gate must run before any paid provider request");

const stagedReadStart = edge.indexOf("nextway_get_staged_setter_output");
assert.ok(gateStart < stagedReadStart, "identity gate must run before reading a staged generation output");
assert.ok(claimStart < stagedReadStart, "the idempotency claim must precede staged-output recovery");
assert.ok(stagedReadStart < budgetStart, "staged-output recovery must be checked before reserving a new paid attempt");
assert.ok(budgetStart < providerStart, "budget reservation must precede the OpenAI request");
const stageWriteStart = edge.indexOf("const { data: staged, error: stageError }");
const stageRetryStart = edge.indexOf("const { data: retriedStage, error: retryStageError }");
const completionStart = edge.indexOf("nextway_complete_setter_generation");
assert.ok(stageWriteStart > providerStart, "the validated provider response must precede staged-output persistence");
assert.ok(stageRetryStart > stageWriteStart && stageRetryStart < completionStart, "a failed staged-output write must receive one idempotent retry before final completion");
assert.match(edge, /retrying once[\s\S]*?nextway_store_setter_generation_output/);
assert.match(edge, /stagedSuccessfully = !retryStageError && retriedStage === true/);


const knowledgeFailureStart = edge.indexOf("if (knowledgeSearchFailed)");
assert.ok(knowledgeFailureStart >= 0 && knowledgeFailureStart < budgetStart, "workspace knowledge search failures must stop generation before budget reservation");
assert.match(edge, /if \(knowledgeSearchFailed\)[\s\S]*?Generazione sospesa per evitare una proposta basata su riferimenti incompleti/);

assert.match(edge, /if \(budgetError \|\| !budget\)[\s\S]*?Generazione sospesa per sicurezza/);
assert.match(edge, /if \(!budget\.allowed\)[\s\S]*?Budget mensile NEXTWAY AI raggiunto/);

assert.match(edge, /error_code: "attempt_already_reserved"/);
assert.match(edge, /remainingUsd >= reservationUsd/);

assert.match(ui, /catch \(networkError\)[\s\S]*?keepIdempotencyKey = true/);
assert.match(ui, /response\.status === 402/);
assert.match(ui, /response\.status === 429/);
assert.match(ui, /response\.status >= 500/);
assert.match(ui, /response\.ok[\s\S]*?attempt_already_reserved/);

assert.match(ui, /response\.status === 409 && payload\.error_code !== 'attempt_already_reserved'/);


assert.match(edge, /identity_check,\s*verified_at,\s*qualification/);
assert.match(edge, /Verifica prima l'identità del prospect e registra la data di verifica nel CRM/);

const helperMatch = edge.match(/function isValidVerificationDate\(value: unknown\) \{[\s\S]*?\n\}/);
assert.ok(helperMatch, "strict verification-date validator must exist");
const helperForRuntime = helperMatch[0].replace("value: unknown", "value");
const isValidVerificationDate = new Function(
  helperForRuntime + "; return isValidVerificationDate;"
)();
for (const value of ["2026-12-02", "2024-02-29", "2000-01-01"]) {
  assert.equal(isValidVerificationDate(value), true, "valid date rejected: " + value);
}
for (const value of [null, "", "2026-2-02", "2025-02-29", "2026-13-01", "2026-12-02T00:00:00Z", "02/12/2026"]) {
  assert.equal(isValidVerificationDate(value), false, "invalid date accepted: " + value);
}

assert.match(migration, /p_identity_confirmed boolean default false/);
assert.match(migration, /p_identity_confirmed is distinct from true/);
assert.ok(migration.includes("if p_commercial_audience is null or p_commercial_audience not in ('customer','partner')"), "commercial audience must reject NULL before invoking the legacy creator");
assert.ok(migration.includes("to_regclass('public.nextway_lead_creation_requests') is null"));
const idempotencyPrecheck = migration.indexOf("from public.nextway_lead_creation_requests r");
const legacyV3Call = migration.indexOf("v_response := public.nextway_create_lead_with_conversation_commercial_v3");
assert.ok(idempotencyPrecheck >= 0 && idempotencyPrecheck < legacyV3Call, "completed idempotency requests must be checked before invoking legacy v3");
assert.ok(migration.includes("v_existing_hash is distinct from p_request_hash"));
assert.ok(migration.includes("v_existing_audience is distinct from p_commercial_audience"));
assert.ok(migration.includes("v_existing_response || jsonb_build_object('commercial_audience',p_commercial_audience,'idempotent_replay',true)"));
assert.ok(migration.includes("identity or commercial-audience decision"));
const humanGatePosition = migration.indexOf("if p_identity_confirmed is distinct from true");
const legacyCallPosition = migration.indexOf("v_response := public.nextway_create_lead_with_conversation_commercial_v3");
assert.ok(humanGatePosition >= 0 && humanGatePosition < legacyCallPosition, "human attestation must be checked before invoking the legacy creator");
assert.match(migration, /language plpgsql[\s\S]*?security definer[\s\S]*?set search_path = pg_catalog, public/);
assert.match(migration, /alter function public\.nextway_create_lead_with_conversation_commercial_v4[\s\S]*?owner to postgres/);
const replayPosition = migration.indexOf("if coalesce((v_response->>'idempotent_replay')::boolean,false) then");
const identityUpdatePosition = migration.indexOf("update public.nextway_leads");
assert.ok(replayPosition >= 0 && replayPosition < identityUpdatePosition, "idempotent replay must be checked before any identity update");
assert.match(migration, /revoke all on function public\.nextway_create_lead_with_conversation_commercial_v3[\s\S]*?from public, anon, authenticated/);
assert.match(migration, /revoke all on function public\.nextway_create_lead_with_conversation_commercial_v4/);
assert.match(migration, /nextway_create_lead_with_conversation_commercial_v3/);
assert.match(migration, /identity_check='confirmed'/);
assert.match(migration, /verified_at=current_date/);
assert.match(migration, /status='Verificato'/);
assert.match(migration, /if coalesce\(\(v_response->>'idempotent_replay'\)::boolean,false\) then/);
assert.match(migration, /An idempotent replay must never overwrite a later human identity or commercial-audience decision/);
assert.ok(migration.includes("v_identity_check is distinct from 'confirmed'") && migration.includes("or v_verified_at is null"), "replay must require confirmed identity and a verification date");
assert.match(migration, /revoke all on function public\.nextway_create_lead_with_conversation_commercial_v4/);
assert.match(migration, /grant execute on function public\.nextway_create_lead_with_conversation_commercial_v4[\s\S]*?to authenticated/);
assert.match(migration, /to_regprocedure\('public\.nextway_create_lead_with_conversation_commercial_v3/);
assert.match(migration, /column_name='identity_check'/);
assert.ok(migration.includes("do $nextway_preflight$") && migration.includes("$nextway_preflight$;"), "preflight block must use a balanced named dollar delimiter");
assert.match(migration, /column_name='verified_at'/);
assert.match(migration, /column_name='status'/);
assert.equal((migration.match(/\$\$/g) || []).length % 2, 0, "migration SQL dollar blocks must be balanced");
assert.doesNotMatch(migration, /^\s*\$;\s*$/m, "migration must not contain malformed dollar terminators");

assert.ok(ui.includes("#nw-setter button.secondary{background:#e8efff;color:#1746a2;border:1px solid #9db6ed}"), "refresh button must look enabled rather than disabled");
assert.match(ui, /const excludedCount = \(data \|\| \[\]\)\.length - available\.length/);
assert.match(ui, /Trovate ' \+ excludedCount \+ ' conversazioni, ma nessuna è utilizzabile/);
assert.match(ui, /refreshButton\.disabled = true/);
assert.match(ui, /refreshButton\.setAttribute\('aria-busy', 'true'\)/);
assert.match(ui, /finally \{[\s\S]*?refreshButton\.disabled = false[\s\S]*?refreshButton\.removeAttribute\('aria-busy'\)/);

console.log("NEXTWAY AI Setter identity and paid-call ordering checks passed.");
console.log("Identity must be explicitly confirmed by a person before Lead creation, AI generation, or budget reservation.");
console.log("Static only: no Supabase mutation and no OpenAI request were performed.");
