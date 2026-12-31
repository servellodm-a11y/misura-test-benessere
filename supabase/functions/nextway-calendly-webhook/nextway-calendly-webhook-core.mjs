const ALLOWED_EVENTS = new Set([
  "invitee.created",
  "invitee.canceled",
  "invitee_no_show.created",
  "invitee_no_show.deleted",
]);
const API_ORIGIN = "https://api.calendly.com";

function isCalendlyUri(value, pathPattern) {
  if (typeof value !== "string" || value.length > 2048) return false;
  try {
    const url = new URL(value);
    return url.origin === API_ORIGIN && pathPattern.test(url.pathname) && !url.username && !url.password;
  } catch {
    return false;
  }
}

function validDate(value) {
  if (typeof value !== "string" || !value || !Number.isFinite(Date.parse(value))) return null;
  return new Date(value).toISOString();
}

function normalizeCalendlyWebhook(envelope) {
  if (!envelope || typeof envelope !== "object" || Array.isArray(envelope)) return null;
  const eventType = typeof envelope.event === "string" ? envelope.event : "";
  if (!ALLOWED_EVENTS.has(eventType)) return null;
  const payload = envelope.payload;
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return null;

  const resourceUri = payload.uri;
  const isNoShow = eventType.startsWith("invitee_no_show.");
  const inviteeUri = isNoShow ? payload.invitee : payload.uri;
  const inviteePath = /^\/scheduled_events\/[^/]+\/invitees\/[^/]+$/;
  const resourcePath = isNoShow
    ? /^\/invitee_no_shows\/[^/]+$/
    : inviteePath;
  if (!isCalendlyUri(resourceUri, resourcePath) || !isCalendlyUri(inviteeUri, inviteePath)) return null;

  const scheduledEventUri = isCalendlyUri(payload.scheduled_event?.uri, /^\/scheduled_events\/[^/]+$/)
    ? payload.scheduled_event.uri
    : isCalendlyUri(payload.event, /^\/scheduled_events\/[^/]+$/)
      ? payload.event
      : inviteeUri.split("/invitees/")[0];

  const tracking = payload.tracking && typeof payload.tracking === "object" ? payload.tracking : {};
  const leadIdCandidate = typeof tracking.utm_content === "string" ? tracking.utm_content : "";
  const attributedLeadId = tracking.utm_source === "nextway" && tracking.utm_medium === "crm" && tracking.utm_campaign === "lead_zoom" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(leadIdCandidate)
    ? leadIdCandidate.toLowerCase()
    : null;

  const oldInviteeUri = payload.old_invitee == null
    ? null
    : isCalendlyUri(payload.old_invitee, inviteePath) ? payload.old_invitee : null;
  const newInviteeUri = payload.new_invitee == null
    ? null
    : isCalendlyUri(payload.new_invitee, inviteePath) ? payload.new_invitee : null;

  if (payload.old_invitee != null && !oldInviteeUri) return null;
  if (payload.new_invitee != null && !newInviteeUri) return null;

  return {
    event_type: eventType,
    resource_uri: resourceUri,
    attributed_lead_id: attributedLeadId,
    invitee_uri: inviteeUri,
    scheduled_event_uri: scheduledEventUri,
    scheduled_start_time: validDate(payload.scheduled_event?.start_time),
    scheduled_end_time: validDate(payload.scheduled_event?.end_time),
    invitee_status: typeof payload.status === "string" ? payload.status.slice(0, 32) : null,
    rescheduled: payload.rescheduled === true,
    old_invitee_uri: oldInviteeUri,
    new_invitee_uri: newInviteeUri,
    event_created_at: validDate(envelope.created_at),
    processing_status: "unmatched",
  };
}

function constantTimeHexEqual(expected, actual) {
  if (expected.length !== actual.length) return false;
  let mismatch = 0;
  for (let i = 0; i < expected.length; i++) mismatch |= expected.charCodeAt(i) ^ actual.charCodeAt(i);
  return mismatch === 0;
}

async function verifyCalendlySignature(rawBody, header, signingKey, cryptoApi = globalThis.crypto, nowSeconds = Date.now() / 1000, toleranceSeconds = 180) {
  if (!(rawBody instanceof Uint8Array) || typeof header !== "string" || !signingKey || !cryptoApi?.subtle) return false;
  const parts = header.split(",").map((part) => part.trim());
  const timestampPart = parts.find((part) => /^t=\d+$/.test(part));
  const signatureParts = parts.filter((part) => /^v1=[a-f0-9]{64}$/i.test(part));
  if (!timestampPart || !signatureParts.length) return false;
  const timestamp = timestampPart.slice(2);
  const timestampSeconds = Number(timestamp);
  if (!Number.isSafeInteger(timestampSeconds) || !Number.isFinite(nowSeconds) ||
      !Number.isFinite(toleranceSeconds) || toleranceSeconds < 0 ||
      Math.abs(nowSeconds - timestampSeconds) > toleranceSeconds) return false;
  try {
    const key = await cryptoApi.subtle.importKey(
      "raw",
      new TextEncoder().encode(signingKey),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
    const prefix = new TextEncoder().encode(timestamp + ".");
    const signedPayload = new Uint8Array(prefix.byteLength + rawBody.byteLength);
    signedPayload.set(prefix, 0);
    signedPayload.set(rawBody, prefix.byteLength);
    const signed = await cryptoApi.subtle.sign("HMAC", key, signedPayload);
    const expected = Array.from(new Uint8Array(signed), (byte) => byte.toString(16).padStart(2, "0")).join("");
    return signatureParts.some((part) => constantTimeHexEqual(expected, part.slice(3).toLowerCase()));
  } catch {
    return false;
  }
}
export { normalizeCalendlyWebhook, verifyCalendlySignature };
