import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync("supabase/migrations/20261211120000_nextway_lead_public_evidence.sql", "utf8");
const page = readFileSync("nextway-evidenze.html", "utf8");
const setter = readFileSync("supabase/functions/nextway-ai-setter/index.ts", "utf8");
const crm = readFileSync("nextway-ai.html", "utf8");

assert.match(migration, /CREATE UNIQUE INDEX IF NOT EXISTS nextway_leads_workspace_id_id_uidx[\s\S]*?ON public\.nextway_leads \(workspace_id, id\)/i);
assert.match(migration, /FOREIGN KEY \(workspace_id, lead_id\)[\s\S]*?REFERENCES public\.nextway_leads\(workspace_id, id\)/i);
assert.match(migration, /CREATE TABLE public\.nextway_lead_public_evidence/i);
assert.match(migration, /ENABLE ROW LEVEL SECURITY/i);
assert.match(migration, /GRANT SELECT ON TABLE public\.nextway_lead_public_evidence TO service_role/i);
assert.match(migration, /CREATE OR REPLACE FUNCTION public\.nextway_reset_lead_evidence_review/i);
assert.match(migration, /AS \$fn\$[\s\S]*?END;\s*\$fn\$;/i);
assert.match(migration, /IF ROW\([\s\S]*?IS DISTINCT FROM ROW\([\s\S]*?NEW\.review_status := 'pending'/i);
assert.match(migration, /review_status IN \('verified','rejected'\).*reviewed_by IS NOT NULL/s);
assert.match(migration, /review_status IN \('verified','rejected'\) AND reviewed_by = \(SELECT auth\.uid\(\)\)/i);
assert.match(migration, /nextway_has_workspace_access/i);
assert.match(migration, /review_status IN \('pending','verified','rejected'\)/);
assert.match(migration, /created_by = \(SELECT auth\.uid\(\)\)/i);
assert.match(migration, /reviewed_by = \(SELECT auth\.uid\(\)\)/i);
assert.match(migration, /health conditions, symptoms, diagnoses/i);
assert.doesNotMatch(migration, /CREATE POLICY[\s\S]*?TO anon/i);

assert.match(page, /nextway_lead_public_evidence/);
assert.match(page, /review_status:'pending'/);
assert.match(page, /sensitive_data_excluded:true/);
assert.match(migration, /sensitive_data_excluded IS TRUE/);
assert.match(page, /review_status:'verified'/);
assert.match(page, /source_url/);
assert.match(page, /nextway_list_accessible_workspaces/);
assert.match(page, /function leadSelectionKey\(\)/);
assert.match(page, /sessionStorage\.setItem\(leadSelectionKey\(\),id\)/);
assert.match(page, /sessionStorage\.getItem\(leadSelectionKey\(\)\)/);
assert.match(page, /location\.hostname\.toLowerCase\(\).*activeUser\.id/);
assert.match(page, /restoreLeadSelection\(\);[\s\S]*?await loadEvidence\(\)/);
assert.match(page, /rememberLeadSelection\(\);clearFeedPreview\([\s\S]*?loadEvidence\(\)/);
assert.match(page, /DOMContentLoaded/);
assert.match(page, /non effettua scraping né chiamate AI/i);
assert.doesNotMatch(page, /id="importFeed"/);
assert.match(page, /function safeFeedUrl/);
assert.match(page, /u\.protocol!=='https:'/);
assert.match(page, /u\.username\|\|u\.password/);
assert.match(page, /slice\(0,10\)/);
assert.match(page, /review_status:'pending'/);
assert.match(page, /signal_type:'other_public_context'/);
assert.match(page, /confidence:'low'/);
assert.match(page, /non è utilizzabile dal Setter/i);
assert.match(page, /Rifiuta evidenza/);
assert.match(page, /review_status:'rejected'/);
assert.match(crm, /nextway-evidenze\.html/);
assert.match(crm, /getVerifiedLeadPublicEvidence\(lead\.workspace_id,lead\.cloud_id\)/, "CRM prospect assessment must recover verified evidence from the central evidence register");
assert.match(crm, /Evidenze pubbliche verificate:/, "CRM must show the verified evidence count when a numeric search-quality score is absent");
assert.match(crm, /punteggio numerico documentale non calcolato/i, "CRM must not invent a numeric document-quality score");


assert.match(setter, /\.from\(["']nextway_lead_public_evidence["']\)/);
assert.match(setter, /\.eq\("review_status", "verified"\)/);
assert.match(setter, /verified_public_evidence: verifiedPublicEvidence/);
assert.doesNotMatch(setter, /public_signal\s*,\s*public_evidence,/);
assert.doesNotMatch(setter, /public_signal: sanitizeModelText\(lead\.public_signal/);
assert.doesNotMatch(setter, /public_evidence: sanitizeModelText\(lead\.public_evidence/);
assert.match(setter, /Non usare condizioni di salute, sintomi, diagnosi o vulnerabilità personali come leva commerciale/);


assert.match(page, /id="previewFeed"/);
assert.match(page, /id="feedPreview"/);
assert.match(page, /id="importPreview"/);
assert.match(page, /async function previewPublicFeed\(\)/);
assert.match(page, /functions\.invoke\('nextway-feed-preview'/);
assert.match(page, /workspace_id:activeWorkspaceId,lead_id:leadId\|\|null/, "manual evidence must be stored in the selected workspace with an optional Lead");
assert.match(page, /Lead \(facoltativo\)/, "manual evidence capture must not require a Lead");
assert.match(page, /leadId\|\|null/, "manual evidence without a Lead must enter the workspace inbox");
assert.match(page, /renderWorkspaceLeadOptions\(\)/, "Lead options must be limited to the active workspace");
assert.doesNotMatch(page, /readFeedLimited|parsePublicFeed/);

assert.match(page, /Anteprima pronta\. Nessun record è stato creato\./);
assert.match(page, /async function importSelectedFeedItem\(\)/);
assert.doesNotMatch(page.slice(page.indexOf("async function importSelectedFeedItem(){"), page.indexOf("async function loadUnassignedEvidence(")), /sensitive_data_excluded:true/, "RSS evidence must remain unattested until manual verification");
assert.match(page, /review_status:'verified'[\s\S]*?sensitive_data_excluded:true/, "only the explicit manual verification action may set the sensitive-data attestation");
assert.match(page, /previewItems\[index\]/);
assert.match(page, /\.insert\(payload\)\.select\('id'\)\.single\(\)/);
assert.match(page, /Importato 1 contenuto/);
assert.match(page, /slice\(0,10\)/);
assert.doesNotMatch(page, /id="importFeed"/);
assert.doesNotMatch(page, /async function importPublicFeed\(\)/);


const inboxMigration = readFileSync("supabase/migrations/20261221100000_nextway_workspace_public_evidence_inbox.sql", "utf8");
assert.match(inboxMigration, /ALTER TABLE public\.nextway_lead_public_evidence[\s\S]*?ALTER COLUMN lead_id DROP NOT NULL/i, "public evidence may be archived before Lead association");
assert.match(inboxMigration, /WHERE lead_id IS NULL/i, "unassigned workspace evidence must have a targeted inbox index");
assert.match(page, /id="unassignedEvidenceList"/, "the page must expose the workspace inbox");
assert.match(page, /async function loadUnassignedEvidence\(\)/, "the workspace inbox must be loaded");
assert.match(page, /\.is\('lead_id',null\)/, "the inbox must show only unassigned evidence");
assert.match(page, /update\(\{lead_id:select\.value\}\)/, "Lead association must be an explicit manual action");
assert.match(page, /review_status==='pending'/, "unassigned inbox evidence must offer review while pending");
assert.match(page, /Resta nell’inbox finché non viene associata a un Lead/, "verified unassigned evidence must remain in the inbox until association");
assert.match(page, /stato di revisione è rimasto invariato/i, "association must not silently verify evidence");
const feedImport = page.slice(page.indexOf("async function importSelectedFeedItem(){"), page.indexOf("async function loadUnassignedEvidence("));
assert.doesNotMatch(feedImport, /leadId|selectedOptions|lead_id:/, "RSS import must not require or assign a Lead");
assert.match(feedImport, /\.eq\('workspace_id',previewWorkspaceId\)/, "RSS duplicate detection must be workspace-scoped");
assert.match(feedImport, /Importato 1 contenuto nell’archivio del workspace/i, "RSS import must confirm workspace-level storage");

console.log("NEXTWAY Lead public evidence: PASS (schema/RLS, manual capture, review, Setter guardrails, RSS preview and single-item import).");
