import assert from "node:assert/strict";
import { createHmac, webcrypto } from "node:crypto";
import { normalizeCalendlyWebhook, verifyCalendlySignature } from "../supabase/functions/_shared/nextway-calendly-webhook-core.mjs";
import { normalizeCalendlyWebhook as normalizeDeployedCalendlyWebhook, verifyCalendlySignature as verifyDeployedCalendlySignature } from "../supabase/functions/nextway-calendly-webhook/nextway-calendly-webhook-core.mjs";

const key = "test-only-calendly-signing-key-with-sufficient-length";
const timestamp = String(Math.floor(Date.now() / 1000));
const bookingUri = "https://api.calendly.com/scheduled_events/event-1/invitees/invitee-1";
const eventUri = "https://api.calendly.com/scheduled_events/event-1";

function sign(body, signedAt = timestamp) {
  const bytes = body instanceof Uint8Array ? body : new TextEncoder().encode(body);
  const digest = createHmac("sha256", key)
    .update(Buffer.concat([Buffer.from(signedAt + "."), Buffer.from(bytes)]))
    .digest("hex");
  return `t=${signedAt},v1=${digest}`;
}

const created = {
  event: "invitee.created",
  created_at: "2026-12-28T12:30:00.000000Z",
  created_by: "https://api.calendly.com/users/host-1",
  payload: {
    uri: bookingUri,
    email: "private@example.test",
    name: "Private Test",
    status: "active",
    tracking: { utm_source: "nextway", utm_medium: "crm", utm_campaign: "lead_zoom", utm_content: "123e4567-e89b-42d3-a456-426614174000" },
    event: eventUri,
    old_invitee: null,
    new_invitee: null,
    rescheduled: false,
    scheduled_event: {
      uri: eventUri,
      start_time: "2026-12-29T10:00:00.000000Z",
      end_time: "2026-12-29T10:30:00.000000Z",
    },
  },
};
const raw = JSON.stringify(created);
const rawBytes = new TextEncoder().encode(raw);
assert.equal(await verifyCalendlySignature(rawBytes, sign(rawBytes), key, webcrypto), true);
assert.equal(await verifyCalendlySignature(new TextEncoder().encode(raw + " "), sign(rawBytes), key, webcrypto), false);
assert.equal(await verifyCalendlySignature(raw, sign(raw), key, webcrypto), false);
assert.equal(await verifyCalendlySignature(rawBytes, "t=1,v1=bad", key, webcrypto), false);
assert.equal(await verifyCalendlySignature(rawBytes, "", key, webcrypto), false);
const staleTimestamp = String(Number(timestamp) - 181);
const futureTimestamp = String(Number(timestamp) + 181);
assert.equal(await verifyCalendlySignature(rawBytes, sign(rawBytes, staleTimestamp), key, webcrypto), false);
assert.equal(await verifyCalendlySignature(rawBytes, sign(rawBytes, futureTimestamp), key, webcrypto), false);
assert.equal(await verifyCalendlySignature(rawBytes, sign(rawBytes, staleTimestamp), key, webcrypto, Number(timestamp), 180), false);

const normalized = normalizeCalendlyWebhook(created);
const deployedNormalized = normalizeDeployedCalendlyWebhook(created);
assert.deepEqual(deployedNormalized, normalized);
assert.equal(await verifyDeployedCalendlySignature(rawBytes, sign(rawBytes), key, webcrypto), true);
assert.equal(normalized.event_type, "invitee.created");
assert.equal(normalized.invitee_uri, bookingUri);
assert.equal(normalized.scheduled_event_uri, eventUri);
assert.equal(normalized.scheduled_start_time, "2026-12-29T10:00:00.000Z");
assert.equal(normalized.processing_status, "unmatched");
assert.equal(normalized.attributed_lead_id, "123e4567-e89b-42d3-a456-426614174000");
assert.equal("tracking" in normalized, false);
assert.equal("email" in normalized, false);
assert.equal("name" in normalized, false);
const untrustedTracking = normalizeCalendlyWebhook({ ...created, payload: { ...created.payload, tracking: { ...created.payload.tracking, utm_source: "external" } } });
assert.equal(untrustedTracking.attributed_lead_id, null);

const canceledReschedule = normalizeCalendlyWebhook({
  event: "invitee.canceled",
  created_at: "2026-12-28T12:31:00Z",
  payload: {
    uri: bookingUri,
    status: "canceled",
    rescheduled: true,
    new_invitee: "https://api.calendly.com/scheduled_events/event-2/invitees/invitee-2",
  },
});
assert.equal(canceledReschedule.rescheduled, true);
assert.equal(canceledReschedule.new_invitee_uri.endsWith("/invitee-2"), true);

const noShow = normalizeCalendlyWebhook({
  event: "invitee_no_show.created",
  created_at: "2026-12-29T10:35:00Z",
  payload: {
    uri: "https://api.calendly.com/invitee_no_shows/no-show-1",
    invitee: bookingUri,
    created_at: "2026-12-29T10:35:00Z",
  },
});
assert.equal(noShow.invitee_uri, bookingUri);
assert.equal(noShow.resource_uri.endsWith("/no-show-1"), true);

assert.equal(normalizeCalendlyWebhook({ event: "event_type.updated", payload: {} }), null);
assert.equal(normalizeCalendlyWebhook({
  event: "invitee.created",
  payload: { uri: "https://evil.example/invitee", status: "active" },
}), null);

console.log("NEXTWAY Calendly webhook security and normalization: PASS");
