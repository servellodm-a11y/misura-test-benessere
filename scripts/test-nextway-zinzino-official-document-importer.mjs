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
assert.match(importer, /nextway-knowledge-ingest/, "Importer must reuse the existing Knowledge Ingest pipeline");
assert.match(importer, /storage_path: objectName/, "Imported source files must be linked to document records");
assert.match(importer, /status: "pending"/, "New materials must remain pending");
assert.match(importer, /duplicate/, "Importer must report duplicate content");
assert.doesNotMatch(importer, /approval_status:\s*"approved"/, "Importer must never approve documents automatically");
assert.match(adminHtml, /official-zinzino-import-form/, "Admin page must expose the official source import form");
assert.match(adminJs, /nextway-knowledge-source-import/, "Admin page must invoke the source importer");
assert.match(adminJs, /workspace\.workspace_key !== "zinzino-italia"/, "Client must require Zinzino workspace selection");
assert.match(docs, /Nessuna approvazione automatica/, "Documentation must state the manual approval gate");

console.log("NEXTWAY official Zinzino document importer contract: source allowlist, admin gate, extraction, deduplication and pending review passed.");
