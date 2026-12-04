import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const html = readFileSync("nextway-admin.html", "utf8");
const js = readFileSync("nextway-admin.js", "utf8");
const edge = readFileSync("supabase/functions/nextway-workspace-admin/index.ts", "utf8");

// Creating a workspace is a database write: never prefill a real organization.
assert.match(html, /La creazione registra un nuovo workspace nel database/);
assert.match(html, /name="name" required maxlength="160" placeholder="Es\. Azienda partner Italia"/);
const keyPatternCount = (html.match(/pattern="\[a-z0-9\]\[a-z0-9_\\x2d\]\{1,79\}"/g) || []).length;
assert.equal(keyPatternCount, 3, "all admin key fields must use a v-mode-safe pattern");
const workspaceKeyPattern = new RegExp("^[a-z0-9][a-z0-9_\\x2d]{1,79}$", "v");
assert.ok(workspaceKeyPattern.test("azienda-partner-italia"));
assert.ok(workspaceKeyPattern.test("ai_setter_base"));
assert.ok(!workspaceKeyPattern.test("Azienda partner"));
assert.match(html, /name="market_country" maxlength="120" placeholder="Es\. Italia"/);
assert.doesNotMatch(html, /name="(?:name|workspace_key|market_country)"[^>]*\bvalue=/, "workspace creation fields must not be prefilled");


for (const required of [
  "nextway-cloud.js",
  "nextway-admin.js",
  "selected-workspace",
  "workspace-create",
  "membership-save",
  "knowledge-upload",
  "documents-refresh",
  "knowledge-search",
  "prompt-create",
  "criteria-create",
  "prompt-list",
  "criteria-list",
  "governance-refresh",
]) {
  assert.ok(html.includes(required), "Admin page missing " + required);
}

for (const action of [
  "list_workspaces",
  "create_workspace",
  "update_workspace",
  "list_profiles",
  "list_memberships",
  "set_membership",
  "list_documents",
  "approve_document",
  "reject_document",
  "list_prompts",
  "list_criteria",
  "save_prompt_draft",
  "save_criteria_draft",
  "activate_prompt",
  "activate_criteria",
  "archive_prompt",
  "archive_criteria",
]) {
  assert.ok(js.includes('"' + action + '"' ), "Admin UI missing action " + action);
  assert.ok(edge.includes('action === "' + action + '"'), "Admin API missing action " + action);
}

assert.match(js, /\/functions\/v1\/nextway-workspace-admin/);
assert.match(js, /\/functions\/v1\/nextway-knowledge-upload/);
assert.match(js, /rpc\("nextway_search_knowledge"/);
assert.match(js, /JSON\.parse\(values\.config/);
assert.match(js, /renderGovernanceItems/);
assert.match(js, /status === "draft"/);
assert.match(js, /textContent/);
assert.doesNotMatch(js, /\.innerHTML\s*=/, "Untrusted admin data must not be rendered through innerHTML");
assert.doesNotMatch(js, /service[_-]?role|SUPABASE_SERVICE_ROLE_KEY/i, "Service-role credentials must never appear in browser code");
assert.match(js, /Nessuna email o invito è stato inviato/);
assert.ok(html.includes('nextway-workspace-commercial-config.js'), 'Admin must load the commercial config validator');
assert.ok(html.includes('workspace-readiness-panel'), 'Admin must expose a read-only workspace readiness preflight');
assert.match(js, /function renderWorkspaceReadiness\(\)/);
assert.match(js, /commercial_config: workspace\.settings\?\.commercial/);
assert.match(js, /approvedDocuments > 0/);
assert.match(js, /Prerequisiti essenziali della ricerca soddisfatti/);
for (const id of ['workspace-commercial-config','load-zinzino-commercial-seed','commercial-config-json','save-commercial-config','commercial-config-status']) {
  assert.ok(html.includes(id), 'Admin page missing commercial configuration control ' + id);
}
assert.match(js, /workspace-commercial-settings\.json/);
assert.match(js, /NEXTWAY_WORKSPACE_COMMERCIAL_CONFIG/);
assert.match(js, /normalizer\.segments\.filter/);
assert.match(js, /const settings = \{ \.\.\.\(workspace\.settings \|\| \{\}\), commercial \}/);
assert.match(js, /action: "update_workspace", workspace_id: workspace\.id, settings/);
assert.match(js, /confirm\("Salvare la configurazione commerciale/);
assert.match(edge, /if \("settings" in body\)/);

assert.match(edge, /profile\?\.role !== "platform_admin"/);
assert.match(edge, /auth\.admin\.getUserById\(body\.user_id\)/);
assert.match(edge, /approval_status: "approved"/);
assert.match(edge, /approval_status: "rejected"/);

// AI budget panel must use the existing platform-admin RPC and never privileged browser credentials.
for (const id of ["ai-budget-panel", "ai-budget-summary", "ai-budget-refresh", "ai-budget-metrics", "ai-budget-alerts"]) {
  assert.ok(html.includes(id), "Admin page missing AI budget control " + id);
}
assert.match(js, /rpc\("nextway_get_ai_budget_status"\)/);
assert.match(js, /function loadAiBudget\(\)/);
assert.match(js, /\{ value: 100, title: "Soglia 100% raggiunta"/);
assert.match(js, /\{ value: 80, title: "Attenzione: soglia 80% raggiunta"/);
assert.match(js, /\{ value: 50, title: "Avviso: soglia 50% raggiunta"/);
assert.match(js, /reserved_monthly_usd/);
assert.match(js, /actual_cost_monthly_usd/);
assert.match(js, /Le soglie si basano sulle prenotazioni prudenziali/);
assert.doesNotMatch(js, /api\.openai\.com|OPENAI_API_KEY|service[_-]?role/i, "Budget UI must not call OpenAI or expose privileged credentials");

console.log("NEXTWAY platform admin UI: workspace, membership, Knowledge Base, safe rendering and server-side admin gate: PASS");
