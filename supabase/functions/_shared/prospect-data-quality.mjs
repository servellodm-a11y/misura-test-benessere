function cleanString(value, max = 240) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export function isLikelyPersonName(value) {
  const name = cleanString(value, 120).replace(/\s+/g, " ");
  if (!name || name.length < 5 || name.length > 100) return false;
  const parts = name.split(" ");
  if (parts.length < 2 || parts.length > 4) return false;
  if (parts.some((part) => !/^[A-ZÀ-ÖØ-Þ][a-zà-öø-ÿ'’-]+$/.test(part))) return false;
  const normalized = name.toLocaleLowerCase("it");
  return !["una dietista", "biblioteche dove", "lavoro online", "sempre stato", "sono una", "come puoi"]
    .some((fragment) => normalized.includes(fragment));
}

export function extractPersonName(value) {
  if (!Array.isArray(value)) return "";
  for (const item of value.slice(0, 3)) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const source = item;
    for (const field of ["snippet", "evidence", "title"]) {
      const text = cleanString(source[field], 1200);
      const match = text.match(/^\s*#\s*([A-ZÀ-ÖØ-Þ][A-Za-zÀ-ÿ'’-]+(?:\s+[A-ZÀ-ÖØ-Þ][A-Za-zÀ-ÖØ-Þa-zà-öø-ÿ'’-]+){1,3})(?=\s*(?:\*\*|(?:Headline|Current role|Current company|Seniority|Location|Experience|LinkedIn|Description)\s*:|$))/im);
      if (match && isLikelyPersonName(match[1])) return match[1];
    }
  }
  return "";
}

export function isLikelyPhone(value, canonicalUrl = "") {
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




function normalizeEvidenceText(value) {
  return cleanString(value, 6000)
    .replace(/\\([*#_])/g, "$1")
    .replace(/\r/g, "")
    .replace(/\u00a0/g, " ");
}

function extractLabeledEvidence(text, label) {
  const fields = "Headline|Current role|Current company|Seniority|Location|Experience|LinkedIn|Description";
  const pattern = new RegExp("(?:^|\\s)(?:\\*\\*)?" + label +
    ":\\*\\*?\\s*([\\s\\S]*?)(?=\\s+(?:\\*\\*)?(?:" + fields + "):\\*\\*?\\s|\\s+##\\s|\\n|$)", "i");
  const match = text.match(pattern);
  return match ? match[1].trim().replace(/\s+/g, " ").slice(0, 180) : "";
}

function isOccupationalHeadline(value) {
  return /\b(dietist[ae]|nutrizionist[ae]|osteopat[ae]|fisioterapist[ae]|personal trainer|medic[oa]|biolog[oa]|psicolog[oa]|insegnante|teacher|coach|consulente|trainer|farmacist[ae]|infermier[ae])\b/i.test(value);
}

function rolesAreConsistent(currentRole, headline) {
  const normalize = (value) => value.toLocaleLowerCase("it")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9 ]/g, " ").split(/\s+/)
    .filter((word) => word.length > 3 && !["presso", "specializzato", "specializzata", "sportiva", "sportivo", "clinica", "clinico"].includes(word));
  const current = normalize(currentRole);
  const title = normalize(headline);
  if (current.some((word) => title.includes(word))) return true;
  const groups = [
    ["dietista", "nutrizionista", "nutrizionale"],
    ["personal", "trainer"],
    ["osteopata", "fisioterapista"],
  ];
  return groups.some((group) => current.some((word) => group.includes(word)) &&
    title.some((word) => group.includes(word)));
}

export function extractProfessionalProfile(sourceEvidence) {
  const texts = Array.isArray(sourceEvidence)
    ? sourceEvidence.slice(0, 3).flatMap((item) => {
      if (!item || typeof item !== "object" || Array.isArray(item)) return [];
      return [normalizeEvidenceText(item.evidence), normalizeEvidenceText(item.snippet), normalizeEvidenceText(item.title)].filter(Boolean);
    })
    : [];
  const text = texts.join("\n");
  const headline = extractLabeledEvidence(text, "Headline");
  const currentRole = extractLabeledEvidence(text, "Current role");
  let profession = "";
  let professionStatus = "not_found";
  if (currentRole && headline && isOccupationalHeadline(headline) && !rolesAreConsistent(currentRole, headline)) {
    professionStatus = "conflicting_fields";
  } else if (currentRole) {
    profession = currentRole;
    professionStatus = "source_role";
  } else if (headline && isOccupationalHeadline(headline)) {
    profession = headline;
    professionStatus = "source_headline";
  }

  let organization = "";
  const currentCompany = extractLabeledEvidence(text, "Current company");
  const selfEmployed = /(?:attualmente|currently|oggi)[^.!\\n]{0,100}\\b(?:liber[oa] professionista|freelance|self[ -]?employed|autonom[oa])\\b|\\b(?:liber[oa] professionista|freelance|self[ -]?employed|autonom[oa])\\b[^.!\\n]{0,80}(?:attualmente|currently|oggi)/i.test(text);
  const isSelfEmploymentLabel = /^(?:autonom[oa]|liber[oa] professionista|freelance|self[ -]?employed|independent)$/i.test(currentCompany);
  if (currentCompany && !isSelfEmploymentLabel) {
    organization = currentCompany.slice(0, 180);
  } else if (!currentCompany && !selfEmployed) {
    const experience = text.match(/##\\s*Experience\\s*([\\s\\S]*?)(?=##\\s|$)/i)?.[1] ?? "";
    const currentEmployer = experience.match(/(?:^|\\n)\\s*[-*]\\s*(?:\\*\\*)?[^*\\n]+?(?:\\*\\*)?\\s+at\\s+([^\\n(]+)\\s*\\([^)\\n]*(?:present|current|oggi|attuale)[^)\\n]*\\)/i)?.[1]?.trim() ?? "";
    if (currentEmployer && !/^(?:autonom[oa]|liber[oa] professionista|freelance|self[ -]?employed|independent)$/i.test(currentEmployer)) {
      organization = currentEmployer.slice(0, 180);
    }
  }

  return {
    profession,
    profession_status: professionStatus,
    headline,
    current_role: currentRole,
    organization,
  };
}
