import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const edge = readFileSync("supabase/functions/nextway-search/index.ts", "utf8");
const ui = readFileSync("nextway-ai.html", "utf8");

const listStart = edge.indexOf('if (action === "list_unacquired_prospects")');
const listEnd = edge.indexOf('if (action === "confirm_crm_acquisition")', listStart);
assert.ok(listStart >= 0 && listEnd > listStart, "the authenticated Edge Function must expose the unacquired prospect listing action");
const listAction = edge.slice(listStart, listEnd);
assert.match(listAction, /\.eq\("workspace_id", workspaceId\)/, "prospect listing must be scoped to the selected workspace");
assert.match(listAction, /\.eq\("owner_user_id", userData\.user\.id\)/, "prospect listing must be scoped to the authenticated owner");
assert.match(listAction, /\.eq\("archive_status", "seen"\)/, "only unacquired prospect identities may be offered");
assert.match(listAction, /\.limit\(50\)/, "the listing must have a bounded result limit");
assert.match(listAction, /nextway_lookup_prospect_crm_matches/, "the listing must check for existing CRM Leads before showing acquisition options");
assert.match(listAction, /const prospects = candidates\.filter\(\(item\) => !crmUrls\.has\(item\.canonical_url\)\)/, "existing CRM matches must be excluded from the intake list");
assert.match(listAction, /ilaria-di-lorenzo-277082236/, "the protected Ilaria record must be excluded from this intake workflow");
assert.doesNotMatch(listAction, /\.insert\(|\.update\(|\.delete\(/, "listing prospects must be strictly read-only");
assert.match(listAction, /Nessun Lead viene creato o modificato/, "the endpoint must disclose that it does not create or modify Leads");

assert.match(ui, /id="centralProspectsPanel"/, "Gestione Lead must expose the central prospect intake panel");
assert.match(ui, /action:'list_unacquired_prospects'/, "the UI must request the authenticated unacquired prospect list");
assert.match(ui, /nextway_list_accessible_workspaces/, "the UI must load authorized workspaces rather than hardcode one");
assert.match(ui, /Prepara nel modulo Lead/, "the operator must explicitly select each prospect for manual review");
assert.match(ui, /form\.elements\.category\.value='research_result'/, "transferred prospects must start as unclassified research results");
assert.match(ui, /form\.elements\.identity_check\.value='pending'/, "transferred prospects must start with identity pending");
assert.match(ui, /form\.elements\.qualification\.value='Da approfondire'/, "transferred prospects must not be automatically qualified");
assert.match(ui, /el\('manualReviewConfirmed'\)\.checked=false/, "manual review confirmation must never be preselected");
assert.match(ui, /pendingProspectWorkspaceId=workspaceId/, "the selected workspace must be retained for later authorized CRM synchronization");
assert.match(ui, /values\.workspace_id=pendingProspectWorkspaceId\|\|null/, "the saved local Lead must retain the selected workspace");
assert.match(ui, /devi verificare la fonte, controllare l’identità e salvare manualmente il Lead/, "the UI must disclose the human review and save requirement");
assert.doesNotMatch(ui.slice(ui.indexOf('function prepareCentralProspect'), ui.indexOf("let editingLeadId=")), /\.from\(['"]nextway_leads['"]\)\.(insert|upsert)/, "the intake UI must not write directly to the CRM table");

console.log("NEXTWAY central prospect CRM intake: contract checks passed.");
