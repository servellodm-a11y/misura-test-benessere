import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const bridge = require("../nextway-messaging-crm.js");

const valid = {
  id: "conversation-1", lead_id: "lead-1", status: "open", channel: "email", objective: "first_contact",
  lead: { id: "lead-1", workspace_id: "workspace-1", status: "Da verificare", identity_check: "confirmed",
    owner_profile_id: "owner-1", verified_at: "2026-12-09", category: "potential_partner", manual_reviewed_at: "2026-12-09T12:00:00Z", manual_reviewed_by: "operator-1" }
};
assert.equal(bridge.isCandidate(valid).eligible, true);
assert.equal(bridge.isCandidate({...valid, lead: {...valid.lead, identity_check: "pending"}}).reason, "identity_not_confirmed");
assert.equal(bridge.isCandidate({...valid, lead: {...valid.lead, category: "research_result"}}).reason, "crm_category_not_confirmed");
assert.equal(bridge.isCandidate({...valid, lead: {...valid.lead, manual_reviewed_at: null}}).reason, "manual_review_missing");
assert.equal(bridge.isCandidate({...valid, lead: {...valid.lead, archived_at: "2026-12-10"}}).reason, "lead_archived");
assert.equal(bridge.isCandidate({...valid, status: "closed"}).reason, "conversation_not_active");
assert.equal(bridge.isCandidate({...valid, lead: {...valid.lead, workspace_id: null}}).reason, "workspace_missing");
assert.equal(bridge.normalizeRelation([valid.lead]).id, "lead-1");

const calls = [];
const client = { from(table) {
  calls.push(table);
  const query = {
    select() { return this; }, order() { return this; }, limit() { return Promise.resolve({data: table === "nextway_setter_conversations" ? [valid] : table === "nextway_lead_activities" ? [{id:"activity-1",lead_id:"lead-1",activity_type:"call",subject:"Chiamata",details:"[Inserimento manuale · non verificato · Canale: telephone · Direzione: outbound] Sintesi",occurred_at:"2026-12-11T11:00:00Z",next_action_status:"open",next_action_at:"2026-12-11"}] : [{id:"event-1",lead_id:"lead-1",provider:"manual",event_type:"reply",occurred_at:"2026-12-11T12:00:00Z"}], error:null}); },
    in() { return this; }
  };
  return query;
}};
const snapshot = await bridge.loadSnapshot(client, 50);
assert.deepEqual(calls, ["nextway_setter_conversations", "nextway_lead_activities", "nextway_messaging_events"]);
assert.equal(snapshot.counts.conversations, 1);
assert.equal(snapshot.counts.candidates, 1);
assert.equal(snapshot.counts.with_open_follow_up, 1);
assert.equal(snapshot.dispatch_enabled, false);
assert.equal(snapshot.records[0].persisted, false);
assert.equal(snapshot.records[0].lead_owner_profile_id, "owner-1");
assert.equal(snapshot.records[0].events.length, 1);
const timeline = bridge.buildTimeline(snapshot.records[0], [
  {id:"job-1",lead_id:"lead-1",channel:"email",body:"Bozza non inviata",status:"scheduled",scheduled_at:"2026-12-11T10:00:00Z"},
  {id:"job-other",lead_id:"lead-2",channel:"email",body:"Altro Lead",status:"scheduled",scheduled_at:"2026-12-11T13:00:00Z"}
]);
assert.equal(timeline.length, 3);
assert.equal(timeline[0].source, "event");
assert.equal(timeline[0].status, "Inserimento manuale · non verificato");
assert.equal(timeline[0].source_label, "Evento inserito manualmente · non verificato");
const providerTimeline = bridge.buildTimeline({...snapshot.records[0], events:[{id:"event-provider",lead_id:"lead-1",provider:"gmail",event_type:"reply",occurred_at:"2026-12-11T12:30:00Z"}]}, []);
assert.equal(providerTimeline[0].source_label, "Evento da provider · verifica non attestata");
assert.equal(providerTimeline[0].status, "Fonte provider · verifica non attestata");
assert.equal(timeline[1].source, "activity");
assert.equal(timeline[1].channel, "telephone");
assert.equal(timeline[1].direction, "outbound");
assert.equal(timeline[1].body, "Sintesi");
assert.equal(timeline[2].status, "Programmato · non inviato");
assert.equal(bridge.buildTimeline(snapshot.records[0], [], {channel:"telephone"}).length, 1);
assert.equal(bridge.buildTimeline(snapshot.records[0], [], {direction:"inbound"}).length, 1);
assert.equal(bridge.buildTimeline(null, []).length, 0);
console.log("NEXTWAY CRM bridge: 28 assertions passed.");
