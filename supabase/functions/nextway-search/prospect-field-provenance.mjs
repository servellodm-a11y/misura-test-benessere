const FIELD_KEYS = ["name", "role", "organization", "location"];
const ALLOWED_STATUSES = new Set(["extracted", "declared", "corroborated", "manually_verified"]);
const STATUS_LABELS = {
  extracted: "Estratto",
  declared: "Dichiarato",
  corroborated: "Corroborato",
  manually_verified: "Verificato manualmente",
};

export function sanitizeProspectFieldProvenance(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const output = {};
  for (const field of FIELD_KEYS) {
    const item = value[field];
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const status = String(item.status ?? "");
    if (!ALLOWED_STATUSES.has(status)) continue;
    const parsedCount = Number(item.source_count);
    const sourceCount = Number.isFinite(parsedCount)
      ? Math.max(0, Math.min(3, Math.trunc(parsedCount)))
      : 0;
    const manualVerified = status === "manually_verified" && item.manual_verified === true;
    const entry = {
      status,
      label: String(item.label || STATUS_LABELS[status]).trim().slice(0, 120),
      source_count: sourceCount,
      manual_verified: manualVerified,
    };
    if (manualVerified && typeof item.verified_at === "string") {
      const timestamp = Date.parse(item.verified_at);
      if (Number.isFinite(timestamp)) entry.verified_at = new Date(timestamp).toISOString();
    }
    output[field] = entry;
  }
  return output;
}

export function sanitizeProspectFieldVerification(value, provenance) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const output = {};
  for (const field of FIELD_KEYS) {
    const item = provenance?.[field];
    if (value[field] === true && item?.status === "manually_verified" && item.manual_verified === true) {
      output[field] = true;
    }
  }
  return output;
}
