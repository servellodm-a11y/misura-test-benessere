import assert from "node:assert/strict";
import fs from "node:fs";
import { sanitizeProspectFieldProvenance, sanitizeProspectFieldVerification } from "../supabase/functions/nextway-search/prospect-field-provenance.mjs";
import { parseSyndicationFeed, validatePublicFeedUrl } from "../supabase/functions/nextway-search/syndication-feed.mjs";

const raw = {
  name: { status: "manually_verified", label: "Confermato manualmente", source_count: 7, manual_verified: true, verified_at: "2026-12-20T10:30:00.000Z", ignored: "must not persist" },
  role: { status: "declared", label: "Dichiarato", source_count: 2, manual_verified: true },
  organization: { status: "corroborated", source_count: -4, manual_verified: false },
  location: { status: "untrusted", source_count: 99, manual_verified: true },
  extra: { status: "manually_verified", manual_verified: true },
};
const clean = sanitizeProspectFieldProvenance(raw);
assert.deepEqual(Object.keys(clean), ["name", "role", "organization"]);
assert.deepEqual(clean.name, {
  status: "manually_verified",
  label: "Confermato manualmente",
  source_count: 3,
  manual_verified: true,
  verified_at: "2026-12-20T10:30:00.000Z",
});
assert.equal(clean.role.manual_verified, false, "non-manual provenance cannot carry a manual flag");
assert.equal(clean.organization.source_count, 0, "source counts are clamped");
assert.equal(Object.hasOwn(clean.name, "ignored"), false);
assert.deepEqual(sanitizeProspectFieldVerification({ name: true, role: true, organization: true, location: true }, clean), { name: true }, "verification flags must match manually verified provenance");
assert.deepEqual(sanitizeProspectFieldProvenance(null), {});
assert.deepEqual(sanitizeProspectFieldProvenance({ name: { status: "manually_verified", manual_verified: true, verified_at: "invalid" } }).name, {
  status: "manually_verified", label: "Verificato manualmente", source_count: 0, manual_verified: true,
}, "invalid timestamps must be omitted");

const edge = fs.readFileSync("supabase/functions/nextway-search/index.ts", "utf8");
assert.match(edge, /sanitizeProspectFieldProvenance,\s*sanitizeProspectFieldVerification/, "edge function must import the shared sanitizer");
assert.match(edge, /output\.field_provenance\s*=\s*fieldProvenance/, "central profile data must retain sanitized field provenance");
assert.match(edge, /output\.field_verification\s*=\s*fieldVerification/, "central profile data must retain valid manual verification flags");
assert.match(edge, /field_provenance:\s*sanitizeProspectFieldProvenance\(source\.field_provenance\)/, "each central source must retain its field provenance");
assert.match(edge, /field_provenance:\s*\{\},\s*field_verification:\s*\{\}/, "fallback source records must satisfy the same provenance contract");
assert.match(edge, /p_profile_data:\s*profile/, "sanitized profile data must be passed to the central identity RPC");
assert.match(edge, /p_source_evidence:\s*sourceEvidence/, "sanitized source evidence must be passed to the central identity RPC");

const rpc = fs.readFileSync("supabase/migrations/20261116120000_nextway_prospect_identity_memory_rpcs.sql", "utf8");
assert.match(rpc, /profile_data\s*=\s*profile_data\s*\|\|\s*coalesce\(p_profile_data/, "RPC updates must merge incoming profile provenance into the archive");
assert.match(rpc, /source_evidence\s*=\s*v_sources/, "RPC updates must persist the merged source evidence array");
assert.match(rpc, /coalesce\(v_existing\.source_evidence,\s*'\[\]'::jsonb\)\s*\|\|\s*coalesce\(p_source_evidence,\s*'\[\]'::jsonb\)/, "RPC updates must combine prior and incoming source evidence");
assert.match(rpc, /company_name,\s*profile_data,\s*public_contacts,\s*source_evidence/, "RPC inserts must include profile and source evidence columns");


const rssFixture = `<?xml version="1.0"?><rss version="2.0"><channel><title>Fonte test RSS</title>
<item><title>Articolo Uno</title><link>https://news.example.it/articolo-uno</link><pubDate>Sat, 20 Dec 2026 10:00:00 GMT</pubDate><description><![CDATA[Descrizione <b>pubblica</b> uno]]></description><guid>urn:one</guid></item>
<item><title>Articolo duplicato</title><link>https://news.example.it/articolo-uno</link></item>
<item><title>Articolo Due &amp; Novità</title><link>/articolo-due</link><description>Testo &amp; dettagli</description></item>
</channel></rss>`;
const rssPreview = parseSyndicationFeed(rssFixture, "https://news.example.it/feed.xml");
assert.equal(rssPreview.format, "rss");
assert.equal(rssPreview.title, "Fonte test RSS");
assert.equal(rssPreview.item_count, 2, "duplicate article URLs must be removed");
assert.equal(rssPreview.items[0].summary, "Descrizione pubblica uno");
assert.equal(rssPreview.items[1].title, "Articolo Due & Novità");
assert.equal(rssPreview.items[1].url, "https://news.example.it/articolo-due");

const atomFixture = `<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom"><title>Fonte Atom</title>
<entry><title>Voce Atom</title><link rel="self" href="https://news.example.it/api/entry"/><link rel="alternate" href="/atom-uno"/><published>2026-12-20T09:00:00Z</published><summary>Riepilogo Atom</summary><id>tag:news.example.it,2026:one</id></entry>
</feed>`;
const atomPreview = parseSyndicationFeed(atomFixture, "https://news.example.it/atom.xml");
assert.equal(atomPreview.format, "atom");
assert.equal(atomPreview.title, "Fonte Atom");
assert.equal(atomPreview.items[0].url, "https://news.example.it/atom-uno");
assert.equal(atomPreview.items[0].published_at, "2026-12-20T09:00:00Z");
assert.equal(atomPreview.items[0].source_id, "tag:news.example.it,2026:one");

assert.equal(validatePublicFeedUrl("https://news.example.it/feed.xml").ok, true);
assert.equal(validatePublicFeedUrl("file:///etc/passwd").ok, false);
assert.equal(validatePublicFeedUrl("http://localhost/feed.xml").ok, false);
assert.equal(validatePublicFeedUrl("http://127.0.0.1/feed.xml").ok, false);
assert.equal(validatePublicFeedUrl("https://user:pass@news.example.it/feed.xml").ok, false);
assert.throws(() => parseSyndicationFeed("<!DOCTYPE rss [<!ENTITY x SYSTEM 'file:///etc/passwd'>]><rss/>", "https://news.example.it/feed.xml"), /xml_dtd_not_allowed/);
assert.throws(() => parseSyndicationFeed("<html><body>not a feed</body></html>", "https://news.example.it/feed.xml"), /unsupported_feed_format/);

const navigation = fs.readFileSync("nextway-navigation.js", "utf8");
assert.doesNotMatch(navigation, /nextway-rss-feed-ui\.js/, "RSS review must use the dedicated public evidence page, not a duplicate local queue");

const evidencePage = fs.readFileSync("nextway-evidenze.html", "utf8");
const evidencePreview = evidencePage.slice(evidencePage.indexOf("async function previewPublicFeed(){"), evidencePage.indexOf("async function importSelectedFeedItem(){"));
for (const script of evidencePage.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)) {
  if (script[1].trim()) assert.doesNotThrow(() => new Function(script[1]), "public evidence page inline JavaScript must parse");
}
assert.match(evidencePreview, /functions\.invoke\('nextway-feed-preview'/, "public evidence page must use the authenticated server-side feed reader");
assert.match(evidencePage, /id="workspace"/, "the page must let the user choose the workspace for feed and inbox operations");
assert.match(evidencePage, /workspaceSelect\.addEventListener\('change'/, "changing workspace must reload the inbox and clear stale feed previews");
assert.match(evidencePreview, /workspace_id:activeWorkspaceId/, "feed preview must use the selected authorized workspace without requiring a Lead selection");
assert.match(evidencePage, /excerpt:item\.excerpt\|\|item\.title/, "empty feed summaries must fall back to the title for the required evidence excerpt");
assert.match(evidencePage, /\.eq\('workspace_id',activeWorkspaceId\)\.is\('lead_id',null\)/, "inbox association updates must be scoped to the selected workspace");
assert.doesNotMatch(evidencePreview, /leadSelect|selectedOptions|leadId/, "feed preview must not depend on a selected Lead");
const feedImport = evidencePage.slice(evidencePage.indexOf("async function importSelectedFeedItem(){"), evidencePage.indexOf("async function loadUnassignedEvidence("));
assert.doesNotMatch(feedImport, /leadId|selectedOptions|lead_id:/, "feed import must archive an unassigned workspace evidence record without a Lead");
assert.match(evidencePage, /async function loadUnassignedEvidence\(\)/, "unassigned workspace evidence must be available for manual association");
assert.match(evidencePage, /update\(\{lead_id:select\.value\}\)/, "Lead association must be an explicit manual action");
assert.match(evidencePage, /Lead \(facoltativo\)/, "manual public post and comment capture must allow workspace-level storage without a Lead");
assert.match(evidencePage, /workspace_id:activeWorkspaceId,lead_id:leadId\|\|null/, "manual evidence must be scoped to the selected workspace and may remain unassigned");
assert.match(evidencePage, /renderWorkspaceLeadOptions\(\)/, "manual evidence Lead choices must follow the active workspace");
assert.match(evidencePage, /Resta nell’inbox finché non viene associata a un Lead/, "workspace evidence review must remain separate from Lead association");
assert.match(evidencePage, /review_status:'pending'/, "imported feed items must remain pending human review");
assert.match(evidencePage, /nextway_lead_public_evidence'\)\.insert\(payload\)/, "selected feed evidence must enter the existing public evidence review table");
assert.match(evidencePage, /Importato da feed RSS\/Atom\. Verificare manualmente/, "feed evidence must carry a manual verification note");
assert.doesNotMatch(evidencePage, /readFeedLimited|parsePublicFeed/, "public evidence page must not retain the obsolete browser-only CORS parser");

const feedEndpoint = fs.readFileSync("supabase/functions/nextway-feed-preview/index.ts", "utf8");
assert.match(feedEndpoint, /supabase\.auth\.getUser\(token\)/, "feed preview must authenticate the caller");
assert.match(feedEndpoint, /nextway_has_workspace_access/, "feed preview must enforce workspace membership");
assert.match(feedEndpoint, /feat-nextway-rss-atom-feed-p\.misura-test-benessere\.pages\.dev/, "isolated Cloudflare branch preview must be allowed by the feed endpoint CORS policy");
assert.match(feedEndpoint, /redirect:\s*"error"/, "feed preview must reject redirects");
assert.match(feedEndpoint, /FEED_LIMITS\.max_bytes/, "feed preview must cap response size");
assert.ok(feedEndpoint.includes("text\\/plain"), "feed preview must accept valid RSS feeds served as text/plain");
assert.match(feedEndpoint, /Anteprima in sola lettura/, "feed preview must not create Leads or archive records");
assert.doesNotMatch(feedEndpoint, /OPENAI_API_KEY|TAVILY_API_KEY|nextway_merge_prospect_identity/, "feed preview must not call AI, paid search, or archive writes");

console.log("NEXTWAY central field provenance and RSS/Atom preview checks passed.");
