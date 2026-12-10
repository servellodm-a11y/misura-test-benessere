import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const bridge = require("../nextway-messaging-crm.js");

const valid = {
  id: "conversation-1", lead_id: "lead-1", status: "open", channel: "email", objective: "first_contact",
  lead: { id: "lead-1", workspace_id: "workspace-1", status: "Da verificare", identity_check: "confirmed",
    verified_at: "2026-12-09", category: "potential_partner", manual_reviewed_at: "2026-12-09T12:00:00Z", manual_reviewed_by: "operator-1" }
};
assert.equal(bridge.isCandidate(valid).eligible, true);
assert.equal(bridge.isCandidate({...valid, lead: {...valid.lead, identity_check: "pending"}}).reason, "identity_not_confirmed");
assert.equal(bridge.isCandidate({...valid, lead: {...valid.lead, category: "research_result"}}).reason, "crm_category_not_confirmed");\nassert.equal(bridge.isCandidate({...valid, lead: {...valid.lead, manual_reviewed_at: null}}).reason, "manual_review_missing");
assert.equal(bridge.isCandidate({...valid, lead: {...valid.lead, archived_at: "2026-12-10"}}).reason, "lead_archived");
assert.equal(bridge.isCandidate({...valid, status: "closed"}).reason, "conversation_not_active");
assert.equal(bridge.isCandidate({...valid, lead: {...valid.lead, workspace_id: null}}).reason, "workspace_missing");
assert.equal(bridge.normalizeRelation([valid.lead]).id, "lead-1");

const calls = [];
const client = { from(table) {
  calls.push(table);
  const query = {
    select() { return this; }, order() { return this; }, limit() { return Promise.resolve({data: table === "nextway_setter_conversations" ? [valid] : [{id:"activity-1",lead_id:"lead-1",next_action_status:"open",next_action_at:"2026-12-11"}], error:null}); },
    in() { return this; }
  };
  return query;
}};
const snapshot = await bridge.loadSnapshot(client, 50);
assert.deepEqual(calls, ["nextway_setter_conversations", "nextway_lead_activities"]);
assert.equal(snapshot.counts.conversations, 1);
assert.equal(snapshot.counts.candidates, 1);
assert.equal(snapshot.counts.with_open_follow_up, 1);
assert.equal(snapshot.dispatch_enabled, false);
assert.equal(snapshot.records[0].persisted, false);
console.log("NEXTWAY CRM bridge: 10 assertions passed.");
