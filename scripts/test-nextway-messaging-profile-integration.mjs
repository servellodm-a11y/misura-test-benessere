import assert from "node:assert/strict";
import fs from "node:fs";

const ui = fs.readFileSync("nextway-messaging-ui.js", "utf8");
const cloud = fs.readFileSync("nextway-cloud.js", "utf8");
const profileUi = fs.readFileSync("nextway-profile.js", "utf8");

assert.ok(cloud.includes("async function getPersonalProfile()"), "central profile read API must exist");
assert.ok(ui.includes('ownerProfileContent.id="nwm-owner-profile"'), "communications center must render a central sender profile card");
assert.ok(ui.includes('cloud.getPersonalProfile()'), "communications center must read profile data through the central API");
assert.ok(ui.includes("loadOwnerProfile();"), "central sender profile must load when communications center initializes");
assert.ok(ui.includes('href="#nextway-personal-profile"'), "communications center must link to the central profile editor");
assert.ok(ui.includes("profile.display_name"), "sender display name must come from the central profile");
assert.ok(ui.includes("profile.public_email"), "sender email must come from the central profile");
assert.ok(ui.includes("profile.website_url"), "public website must be displayed from the central profile");
assert.ok(ui.includes("profile.linkedin_url") && ui.includes("profile.facebook_url") && ui.includes("profile.instagram_url"), "social profiles must come from the central profile");
assert.ok(ui.includes("profile.calendly_url"), "Calendly must come from the central profile");
assert.ok(ui.includes("uso solo su interesse concreto"), "Calendly must be clearly restricted to concrete Lead interest");
assert.ok(ui.includes("Nessun numero telefonico o numero WhatsApp viene mostrato"), "phone and WhatsApp numbers must remain hidden");
assert.ok(!/profile\.(phone|phone_number|whatsapp|whatsapp_number)/i.test(ui), "communications UI must not read personal phone or WhatsApp numbers");
assert.ok(ui.includes("right.append(cards[1],cards[2],cards[6],cards[7],cards[8])"), "persistent queue must remain visible in communications layout");
assert.ok(profileUi.includes("root.id='nextway-personal-profile'"), "central profile editor anchor must exist");

console.log("NEXTWAY communications central profile: source-of-truth, privacy and queue layout verified.");
