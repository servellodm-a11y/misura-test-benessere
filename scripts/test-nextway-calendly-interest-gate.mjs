import assert from "node:assert/strict";
import fs from "node:fs";

const page = fs.readFileSync("nextway-ai.html", "utf8");
const profile = fs.readFileSync("nextway-profile.js", "utf8");

assert.ok(page.includes("Il Lead ha manifestato interesse concreto a fissare un incontro Zoom"), "Calendly must require an explicit human interest confirmation");
assert.ok(page.includes("meetingInterest.checked=false"), "the Calendly interest gate must default to off");
assert.ok(page.includes("api.getPersonalProfile()"), "the invitation must read Calendly from the central profile");
assert.ok(page.includes("async function getCentralCalendlyUrl(leadId)"), "all Calendly actions must resolve the central profile link and carry the CRM Lead reference");
assert.ok(page.includes("createCentralCalendlyAction('Proponi Zoom · Calendly'"), "interested Lead agenda action must use the central profile");
assert.ok(page.includes("createCentralCalendlyAction('Apri Calendly'"), "scheduled meeting agenda action must use the central profile");
assert.ok(page.includes("Link Calendly letto dal profilo centrale"), "Zoom draft must use the centrally configured Calendly URL");
assert.ok(!page.includes("NEXTWAY_CALENDLY_URL"), "no hard-coded Calendly URL may bypass the central profile");
assert.ok(page.includes("/^https:\\/\\/(?:www\\.)?calendly\\.com\\//i.test(link)"), "only a Calendly HTTPS URL may be added");
assert.ok(page.includes("Link Calendly letto dal profilo centrale e inserito nella bozza"), "the UI must confirm that the link was added only to the draft");
assert.ok(page.includes("Nessun invio effettuato"), "the feature must not send messages");
assert.ok(profile.includes("https://calendly.com/mimmo_servello"), "the confirmed Calendly URL must remain the profile default");
assert.ok(!page.includes("Calendly automaticamente"), "Calendly must not be added automatically to every Lead");
assert.ok(page.includes("Il Lead ha chiesto informazioni o approfondimenti"), "public website must require a concrete Lead request");
assert.ok(page.includes("websiteInterest.checked=false"), "website link must default to off");
assert.ok(page.includes("if(meetingInterest.checked||websiteInterest.checked)"), "central profile must be loaded once for the selected links");
assert.ok(page.includes("profile?.website_url"), "website URL must be read from the central profile");
assert.ok(page.includes("I collegamenti selezionati sono aggiunti solo a questa copia visualizzata."), "website must be added to the draft only on request");
assert.ok(page.includes("può consultare il mio sito web"), "website must be proposed as an informational resource");


console.log("NEXTWAY Calendly interest gate: explicit confirmation, central profile lookup and draft-only behavior verified.");
