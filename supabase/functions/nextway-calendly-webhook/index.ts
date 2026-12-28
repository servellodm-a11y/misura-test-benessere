import { createClient } from "npm:@supabase/supabase-js@2";
import { normalizeCalendlyWebhook, verifyCalendlySignature } from "./nextway-calendly-webhook-core.mjs";

const MAX_BODY_BYTES = 262_144;
const SIGNING_KEY = Deno.env.get("NEXTWAY_CALENDLY_WEBHOOK_SIGNING_KEY") ?? "";
const OWNER_PROFILE_ID = Deno.env.get("NEXTWAY_CALENDLY_OWNER_PROFILE_ID") ?? "";
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (!SIGNING_KEY || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(OWNER_PROFILE_ID) || !SUPABASE_URL || !SERVICE_ROLE_KEY) {
    return json({ error: "Webhook configuration incomplete" }, 503);
  }

  const declaredLength = Number(req.headers.get("content-length") ?? 0);
  if (declaredLength > MAX_BODY_BYTES) return json({ error: "Payload too large" }, 413);
  const rawBody = new Uint8Array(await req.arrayBuffer());
  if (rawBody.byteLength > MAX_BODY_BYTES) return json({ error: "Payload too large" }, 413);

  const signature = req.headers.get("Calendly-Webhook-Signature") ?? "";
  const signatureParts = signature.split(",").map((part) => part.trim());
  const timestampPart = signatureParts.find((part) => /^t=\\d+$/.test(part));
  const signatureFormatValid = Boolean(timestampPart && signatureParts.some((part) => /^v1=[a-f0-9]{64}$/i.test(part)));
  const timestampSeconds = timestampPart ? Number(timestampPart.slice(2)) : NaN;
  const timestampAgeSeconds = Number.isSafeInteger(timestampSeconds)
    ? Math.round(Date.now() / 1000 - timestampSeconds)
    : null;
  const signatureValid = await verifyCalendlySignature(rawBody, signature, SIGNING_KEY);
  if (!signatureValid) {
    console.warn("Calendly signature verification rejected", {
      headerPresent: Boolean(signature),
      signatureFormatValid,
      timestampAgeSeconds,
      rawBodyBytes: rawBody.byteLength,
      signingKeyLength: SIGNING_KEY.length,
      signingKeyHasOuterWhitespace: SIGNING_KEY !== SIGNING_KEY.trim(),
    });
    return json({ error: "Invalid webhook signature" }, 401);
  }

  const rawText = new TextDecoder("utf-8", { fatal: true }).decode(rawBody);
  let envelope: unknown;
  try {
    envelope = JSON.parse(rawText);
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }
  const normalized = normalizeCalendlyWebhook(envelope);
  if (!normalized) return json({ error: "Unsupported or invalid Calendly event" }, 400);

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await admin
    .from("nextway_calendly_webhook_events")
    .upsert(
      { owner_profile_id: OWNER_PROFILE_ID, ...normalized },
      { onConflict: "event_type,resource_uri", ignoreDuplicates: true },
    )
    .select("id")
    .maybeSingle();

  if (error) {
    console.error("Calendly event persistence failed", error.code ?? "database_error");
    return json({ error: "Event persistence failed" }, 500);
  }

  return json({ accepted: true, duplicate: !data?.id }, 200);
});
