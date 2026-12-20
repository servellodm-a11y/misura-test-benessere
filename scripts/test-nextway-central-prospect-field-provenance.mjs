import assert from "node:assert/strict";
import fs from "node:fs";
import { sanitizeProspectFieldProvenance, sanitizeProspectFieldVerification } from "../supabase/functions/nextway-search/prospect-field-provenance.mjs";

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
assert.match(edge, /sanitizeProspectFieldProvenance,\\s*sanitizeProspectFieldVerification/, "edge function must import the shared sanitizer");
assert.match(edge, /output\\.field_provenance\\s*=\\s*fieldProvenance/, "central profile data must retain sanitized field provenance");
assert.match(edge, /output\\.field_verification\\s*=\\s*fieldVerification/, "central profile data must retain valid manual verification flags");
assert.match(edge, /field_provenance:\\s*sanitizeProspectFieldProvenance\\(source\\.field_provenance\\)/, "each central source must retain its field provenance");
assert.match(edge, /field_provenance:\\s*\\{\\},\\s*field_verification:\\s*\\{\\}/, "fallback source records must satisfy the same provenance contract");
assert.match(edge, /p_profile_data:\\s*profile/, "sanitized profile data must be passed to the central identity RPC");
assert.match(edge, /p_source_evidence:\\s*sourceEvidence/, "sanitized source evidence must be passed to the central identity RPC");

const rpc = fs.readFileSync("supabase/migrations/20261116120000_nextway_prospect_identity_memory_rpcs.sql", "utf8");
assert.match(rpc, /profile_data\\s*=\\s*profile_data\\s*\\|\\|\\s*coalesce\\(p_profile_data/, "RPC updates must merge incoming profile provenance into the archive");
assert.match(rpc, /source_evidence\\s*=\\s*v_sources/, "RPC updates must persist the merged source evidence array");
assert.match(rpc, /coalesce\\(v_existing\\.source_evidence,\\s*'\\[\\]'::jsonb\\)\\s*\\|\\|\\s*coalesce\\(p_source_evidence,\\s*'\\[\\]'::jsonb\\)/, "RPC updates must combine prior and incoming source evidence");
assert.match(rpc, /company_name,\\s*profile_data,\\s*public_contacts,\\s*source_evidence/, "RPC inserts must include profile and source evidence columns");

console.log("NEXTWAY central prospect field provenance: 19 checks passed.");
