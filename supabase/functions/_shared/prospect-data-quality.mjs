function cleanString(value, max = 240) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export function isLikelyPersonName(value): boolean {
  const name = cleanString(value, 120).replace(/\s+/g, " ");
  if (!name || name.length < 5 || name.length > 100) return false;
  const parts = name.split(" ");
  if (parts.length < 2 || parts.length > 4) return false;
  if (parts.some((part) => !/^[A-ZÀ-ÖØ-Þ][a-zà-öø-ÿ'’-]+$/.test(part))) return false;
  const normalized = name.toLocaleLowerCase("it");
  return !["una dietista", "biblioteche dove", "lavoro online", "sempre stato", "sono una", "come puoi"]
    .some((fragment) => normalized.includes(fragment));
}

export function extractPersonName(value): string {
  if (!Array.isArray(value)) return "";
  for (const item of value.slice(0, 3)) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const source = item;
    for (const field of ["snippet", "evidence", "title"]) {
      const text = cleanString(source[field], 1200);
      const match = text.match(/^\s*#\s*([A-ZÀ-ÖØ-Þ][A-Za-zÀ-ÿ'’-]+(?:\s+[A-ZÀ-ÖØ-Þ][A-Za-zÀ-ÿ'’-]+){1,3})\s*$/m);
      if (match && isLikelyPersonName(match[1])) return match[1];
    }
  }
  return "";
}

export function isLikelyPhone(value, canonicalUrl = ""): boolean {
  const raw = value.trim();
  const digits = raw.replace(/\D/g, "");
  if (digits.length < 9 || digits.length > 15) return false;
  const slug = (() => {
    try { return new URL(canonicalUrl).pathname.split("/").filter(Boolean).pop() ?? ""; }
    catch { return ""; }
  })();
  if (slug && digits === slug.replace(/\D/g, "")) return false;
  if (!/^(?:\+|00|0|3)/.test(raw.replace(/[ .()\-]/g, ""))) return false;
  return true;
}

