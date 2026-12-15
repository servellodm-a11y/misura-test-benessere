import assert from "node:assert/strict";
import { extractPersonName, extractProfessionalProfile, isLikelyPersonName, isLikelyPhone } from "../supabase/functions/_shared/prospect-data-quality.mjs";

assert.equal(isLikelyPersonName("Matteo Mosca"), true);
assert.equal(isLikelyPersonName("Eleonora Sundas"), true);
assert.equal(isLikelyPersonName("una dietista specializzata"), false);
assert.equal(isLikelyPersonName("biblioteche dove puoi"), false);
assert.equal(isLikelyPersonName("Lavoro online come"), false);
assert.equal(isLikelyPersonName("sempre stato in"), false);
assert.equal(extractPersonName([{ snippet: "# Eleonora Sundas **Headline:** Dietista nutrizionista" }]), "Eleonora Sundas");
assert.equal(extractPersonName([{ snippet: "# Eleonora Sundas Headline: Dietista Nutrizionista Current role: Dietista Nutrizionista" }]), "Eleonora Sundas",
  "the person name must be extracted when LinkedIn places an unbolded Headline label immediately after the name");
assert.equal(extractPersonName([{ snippet: "# biblioteche dove puoi" }]), "");
assert.equal(isLikelyPhone("768889198"), false);
assert.equal(isLikelyPhone("02 12345678"), true);
assert.equal(isLikelyPhone("3331234567"), true);
assert.equal(isLikelyPhone("+393331234567"), true);
assert.equal(isLikelyPhone("768889198", "https://linkedin.com/in/768889198"), false);
console.log("NEXTWAY prospect data quality: PASS (13 assertions)");


const profileCases = [
  {
    name: "Eleonora Sundas",
    evidence: "# Eleonora Sundas **Headline:** Dietista Nutrizionista specializzata in nutrizione sportiva e clinica **Current role:** Dietista Nutrizionista **Seniority:** Specialist, Medical",
    profession: "Dietista Nutrizionista",
    status: "source_role",
  },
  {
    name: "Matteo Mosca",
    evidence: "# Matteo Mosca **Headline:** Personal Trainer ISSA / Osteopata TCIO **Current role:** Personal Trainer **Seniority:** Specialist, Other ## Experience - **Personal Trainer** at Virgin Active Italia (Nov 2022 to present)",
    profession: "Personal Trainer",
    status: "source_role",
    organization: "Virgin Active Italia",
  },
  {
    name: "Paolo Falco",
    evidence: "# Paolo Falco **Headline:** Osteopata **Current role:** Osteopata D.O. **Seniority:** Specialist, Medical ## Experience - **Osteopata D.O.** at Autonomo (Nov 2021 to present)",
    profession: "Osteopata D.O.",
    status: "source_role",
  },
  {
    name: "Simona Caffi",
    evidence: "# Simona Caffi **Headline:** Osteopata **Current role:** Teacher **Seniority:** Specialist, Education ## Experience - **teacher** at Studio Tike",
    profession: "",
    status: "conflicting_fields",
    organization: "Studio Tike",
  },
  {
    name: "Marella Santoni",
    evidence: "# Marella Santoni **Headline:** Motivazione e consigli social per lavorare online in modo professionale **Location:** Rome, Latium, Italy **Description:** Lavoro online come networker senza l'esaltazione di molti networker",
    profession: "",
    status: "not_found",
  },
  {
    name: "Gianluca Sasso",
    evidence: "# Gianluca Sasso **Headline:** Nutrizionista presso Studio privato **Current role:** Dietista **Seniority:** Specialist, Medical",
    profession: "Dietista",
    status: "source_role",
  },
  {
    name: "Andrea Fabbri",
    evidence: "# Andrea Fabbri **Headline:** Nutrizionista e Personal Trainer **Current role:** Consulente Nutrizionale E Sportivo **Seniority:** Specialist, Consulting",
    profession: "Consulente Nutrizionale E Sportivo",
    status: "source_role",
  },
];

for (const item of profileCases) {
  const parsed = extractProfessionalProfile([{ evidence: item.evidence }]);
  assert.equal(parsed.profession, item.profession, item.name + " profession");
  assert.equal(parsed.profession_status, item.status, item.name + " profession status");
  assert.equal(parsed.organization, item.organization ?? "", item.name + " organization");
}
const eleonoraEvidence = "# Eleonora Sundas Headline: Dietista Nutrizionista specializzata in nutrizione sportiva e clinica Current role: Dietista Nutrizionista Seniority: Specialist, Medical Location: Rome, Latium, Italy Experience: 6 years 9 months LinkedIn: 634 followers Description: Ho esperienza in ospedale presso l’Ospedale San Martino di Genova e l’Asl di Sestri Levante. Attualmente lavoro come libera professionista.";
const eleonoraProfile = extractProfessionalProfile([{ evidence: eleonoraEvidence }]);
assert.equal(extractPersonName([{ evidence: eleonoraEvidence }]), "Eleonora Sundas",
  "the exact unbolded LinkedIn heading format must return the actual person name");
assert.equal(eleonoraProfile.profession, "Dietista Nutrizionista",
  "unbolded LinkedIn labels must be parsed without swallowing subsequent fields");
assert.equal(eleonoraProfile.organization, "",
  "historical hospital and health authority experience must not be assigned as the current company when the profile declares freelance work");
const explicitCompany = extractProfessionalProfile([{ evidence: "# Matteo Mosca Headline: Personal Trainer Current role: Personal Trainer Current company: Virgin Active Italia Location: Milano" }]);
assert.equal(explicitCompany.organization, "Virgin Active Italia",
  "an explicit current company field must be preferred");
assert.equal(extractProfessionalProfile([{ evidence: "Profilo senza campi professionali strutturati" }]).profession, "");
console.log("NEXTWAY professional profile quality: PASS (30 assertions)");
