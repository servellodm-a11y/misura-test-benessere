import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const importer = readFileSync("supabase/functions/nextway-knowledge-source-import/index.ts", "utf8");
const adminHtml = readFileSync("nextway-admin.html", "utf8");
const adminJs = readFileSync("nextway-admin.js", "utf8");
const docs = readFileSync("docs/nextway-zinzino-official-document-importer.md", "utf8");

assert.match(importer, /auth\.getUser\(token\)/, "Importer must validate the user session");
assert.match(importer, /profile\?\.role !== "platform_admin"/, "Importer must require platform_admin");
assert.match(importer, /workspace\.workspace_key !== "zinzino-italia"/, "Importer must be restricted to Zinzino Italia");
assert.match(importer, /www\.zinzino\.com.*zinzino\.com/, "Product pages must use the official Zinzino domain");
assert.match(importer, /zinzinowebstorage\.blob\.core\.windows\.net/, "PDF storage host must be allowlisted");
assert.match(importer, /finalFileUrl\.hostname/, "Final PDF redirect host must be checked");
assert.match(importer, /MAX_PDFS_PER_RUN = 10/, "Importer must cap documents per execution");
assert.match(importer, /MAX_PDF_BYTES = 12 \* 1024 \* 1024/, "Importer must cap PDF size");
assert.match(importer, /extractPdf\(bytes\)/, "Importer must extract text from PDFs");
assert.match(importer, /message !== "PDF senza testo estraibile: OCR non disponibile\."/,
  "Only the explicit no-text condition may fall back to file-only archival");
assert.match(importer, /extraction_status: "unavailable"/,
  "A valid PDF without extractable text must be marked as not indexed");
assert.match(importer, /storage_path: objectName/,
  "File-only PDFs must retain the original Storage object");
assert.match(importer, /indexed: false, chunk_count: 0/,
  "File-only PDFs must not create searchable text chunks");
assert.match(importer, /content_sha256: contentHash/,
  "File-only PDFs must deduplicate by original file bytes");
assert.match(importer, /nextway-knowledge-ingest/, "Importer must reuse the existing Knowledge Ingest pipeline");
assert.match(importer, /storage_path: objectName/, "Imported source files must be linked to document records");
assert.match(importer, /status: "pending"/, "New materials must remain pending");
assert.match(importer, /duplicate/, "Importer must report duplicate content");
assert.doesNotMatch(importer, /approval_status:\s*"approved"/, "Importer must never approve documents automatically");
assert.match(adminHtml, /official-zinzino-import-form/, "Admin page must expose the official source import form");
assert.match(adminJs, /nextway-knowledge-source-import/, "Admin page must invoke the source importer");
assert.match(adminJs, /workspace\.workspace_key !== "zinzino-italia"/, "Client must require Zinzino workspace selection");
assert.match(adminJs, /document\.extraction_status === "unavailable"/,
  "Admin review must visibly identify file-only documents");
assert.match(adminJs, /approve\.disabled = videoRightsBlocked \|\| extractionBlocked/,
  "File-only documents must remain blocked from approval until text is available");
assert.match(adminJs, /Apri PDF originale/,
  "Admin review must expose the original official PDF link");
assert.match(docs, /Nessuna approvazione automatica/, "Documentation must state the manual approval gate");
const migration = readFileSync("supabase/migrations/20261213080000_nextway_knowledge_pdf_extraction_status.sql", "utf8");
assert.match(migration, /extraction_status/);
assert.match(migration, /extraction_note/);
assert.match(migration, /unavailable/);

console.log("NEXTWAY official Zinzino document importer contract: source allowlist, admin gate, extraction, deduplication and pending review passed.");


const normalizeErrorSource = importer.match(/function normalizeError\\(error: unknown\\) \\{[\\s\\S]*?\\n\\}/)?.[0] ?? "";
assert.ok(normalizeErrorSource, "Importer must normalize Error and Supabase plain objects");
assert.match(normalizeErrorSource, /error instanceof Error/);
assert.match(normalizeErrorSource, /typeof value\\.code === "string"/);
assert.match(normalizeErrorSource, /typeof value\\.message === "string"/);
for (const stage of ["profile_lookup", "workspace_lookup", "product_page_fetch", "pdf_download", "storage_upload", "knowledge_ingest"]) {
  assert.ok(importer.includes(`stage = "${stage}"`), `Missing diagnostic stage: ${stage}`);
}
assert.match(importer, /request_failed/);
assert.match(importer, /diagnostic_id: diagnosticId/);
assert.doesNotMatch(importer, /if \\(profileError\\) throw profileError/);
assert.doesNotMatch(importer, /if \\(workspaceError\\) throw workspaceError/);
console.log("NEXTWAY importer diagnostics contract: plain-object errors, phase tracking and correlation IDs passed.");
