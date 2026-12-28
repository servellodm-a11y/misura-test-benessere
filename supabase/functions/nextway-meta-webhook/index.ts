import { createClient } from "npm:@supabase/supabase-js@2";
import { classifyIncomingMessage, resolveReplyIntent, safeAttachmentMetadata, verifyMetaSignature } from "../_shared/nextway-meta-webhook-core.js";

const MAX_BODY_BYTES = 1_048_576;
const VERIFY_TOKEN = Deno.env.get("META_WEBHOOK_VERIFY_TOKEN") ?? "";
const APP_SECRET = Deno.env.get("META_APP_SECRET") ?? "";
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

function constantTimeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function parseMetaMessages(payload: Record<string, unknown>) {
  const events: Array<Record<string, unknown>> = [];
  if (!Array.isArray(payload.entry)) return events;
  for (const rawEntry of payload.entry) {
    if (!rawEntry || typeof rawEntry !== "object") continue;
    const entry = rawEntry as Record<string, unknown>;
    const accountId = typeof entry.id === "string" ? entry.id : "";
    if (!accountId || !Array.isArray(entry.messaging)) continue;
    for (const rawEvent of entry.messaging) {
      if (!rawEvent || typeof rawEvent !== "object") continue;
      const event = rawEvent as Record<string, unknown>;
      const message = event.message && typeof event.message === "object"
        ? event.message as Record<string, unknown>
        : null;
      const sender = event.sender && typeof event.sender === "object"
        ? event.sender as Record<string, unknown>
        : null;
      if (!message || !sender || message.is_echo === true) continue;
      const senderId = typeof sender.id === "string" ? sender.id : "";
      const messageId = typeof message.mid === "string" ? message.mid : "";
      if (!senderId || !messageId) continue;
      const text = typeof message.text === "string" ? message.text.slice(0, 8000) : "";
      const attachments = safeAttachmentMetadata(message.attachments);
      events.push({
        accountId,
        senderId,
        messageId,
        text,
        attachments,
        occurredAt: typeof event.timestamp === "number"
          ? new Date(event.timestamp).toISOString()
          : null,
        payloadType: attachments.length ? (text ? "text_with_attachment" : "attachment") : "text",
      });
    }
  }
  return events;
}

async function processInboundEvent(admin: ReturnType<typeof createClient<any>>, event: Record<string, unknown>) {
  const accountId = String(event.accountId);
  const senderId = String(event.senderId);
  const messageId = String(event.messageId);
  const text = String(event.text ?? "");
  const attachments = Array.isArray(event.attachments) ? event.attachments : [];
  const occurredAt = typeof event.occurredAt === "string" ? event.occurredAt : new Date().toISOString();

  const { data: asset, error: assetError } = await admin
    .from("nextway_meta_assets")
    .select("owner_profile_id,asset_type")
    .eq("external_id", accountId)
    .maybeSingle();
  if (assetError) throw new Error("meta_asset_lookup_failed");
  if (!asset?.owner_profile_id) return "unmapped_account";

  const { data: inserted, error: eventInsertError } = await admin
    .from("nextway_social_inbound_events")
    .upsert({
      owner_profile_id: asset.owner_profile_id,
      provider: "meta",
      provider_account_id: accountId,
      provider_conversation_id: senderId,
      provider_message_id: messageId,
      sender_external_id: senderId,
      message_content: text || (attachments.length ? "Allegato ricevuto sul canale social." : ""),
      payload_type: String(event.payloadType || "text"),
      attachment_metadata: attachments,
      occurred_at: occurredAt,
      processing_status: "unmatched",
    }, {
      onConflict: "provider,provider_account_id,provider_message_id",
      ignoreDuplicates: true,
    })
    .select("id,processing_status")
    .maybeSingle();
  if (eventInsertError) throw new Error("inbound_event_store_failed");

  const { data: storedEvent, error: storedEventError } = await admin
    .from("nextway_social_inbound_events")
    .select("id,processing_status")
    .eq("provider", "meta")
    .eq("provider_account_id", accountId)
    .eq("provider_message_id", messageId)
    .maybeSingle();
  if (storedEventError || !storedEvent) throw new Error("inbound_event_read_failed");
  if (storedEvent.processing_status === "processed" || storedEvent.processing_status === "ignored") return "duplicate";

  const { data: link, error: linkError } = await admin
    .from("nextway_social_conversation_links")
    .select("conversation_id,owner_profile_id")
    .eq("provider", "meta")
    .eq("provider_account_id", accountId)
    .eq("provider_conversation_id", senderId)
    .maybeSingle();
  if (linkError) throw new Error("conversation_link_lookup_failed");
  if (!link || link.owner_profile_id !== asset.owner_profile_id) return "unmatched";

  const { data: conversation, error: conversationError } = await admin
    .from("nextway_setter_conversations")
    .select("id,lead_id,owner_profile_id")
    .eq("id", link.conversation_id)
    .eq("owner_profile_id", asset.owner_profile_id)
    .maybeSingle();
  if (conversationError || !conversation) throw new Error("conversation_lookup_failed");

  const initialClassification = classifyIncomingMessage(text);
  let hasSentQualificationQuestion = false;
  const directBookingRequest = /\b(vorrei prenotare|possiamo fissare|fissiamo|mandami il link|link calendly|prenotiamo|scegliere un orario|prenotare una zoom)\b/i.test(text);
  if (initialClassification.intent === "interest" && !initialClassification.opt_out) {
    const { data: previousDrafts, error: previousDraftsError } = await admin
      .from("nextway_setter_messages")
      .select("ai_analysis")
      .eq("conversation_id", conversation.id)
      .eq("owner_profile_id", conversation.owner_profile_id)
      .eq("direction", "outgoing")
      .not("source_inbound_message_id", "is", null)
      .not("sent_at", "is", null)
      .order("created_at", { ascending: false })
      .limit(10);
    if (previousDraftsError) throw new Error("prior_followup_lookup_failed");
    hasSentQualificationQuestion = (previousDrafts || []).some((row) =>
      row.ai_analysis?.suggested_action === "ask_one_qualifying_question_then_offer_calendly"
    );
  }
  let calendlyUrl = "";
  if ((initialClassification.intent === "interest" && hasSentQualificationQuestion) || directBookingRequest) {
    const { data: personalProfile, error: personalProfileError } = await admin
      .from("nextway_personal_profile")
      .select("calendly_url")
      .eq("owner_profile_id", conversation.owner_profile_id)
      .maybeSingle();
    if (personalProfileError) throw new Error("calendly_profile_lookup_failed");
    calendlyUrl = typeof personalProfile?.calendly_url === "string" ? personalProfile.calendly_url : "";
  }
  const classification = resolveReplyIntent(text, hasSentQualificationQuestion, calendlyUrl);
  const channel = String(asset.asset_type || "").toLowerCase().includes("instagram")
    ? "instagram"
    : "facebook";
  const content = text || "Il contatto ha inviato un allegato. Apri il canale originale per visualizzarlo.";
  const messageRow = {
    conversation_id: conversation.id,
    owner_profile_id: conversation.owner_profile_id,
    direction: "incoming",
    content,
    message_type: attachments.length ? "attachment" : "text",
    ai_generated: false,
    setter_channel: channel,
    provider: "meta",
    provider_account_id: accountId,
    provider_conversation_id: senderId,
    provider_message_id: messageId,
    provider_event_id: messageId,
    occurred_at: occurredAt,
    payload_type: String(event.payloadType || "text"),
    attachment_metadata: attachments,
    intent_classification: classification.intent,
    intent_confidence: classification.confidence,
    ai_analysis: {
      source: "deterministic_rules",
      suggested_action: classification.suggested_action,
      human_review_required: true,
    },
    ai_draft_message: classification.draft_message,
    ai_draft_status: classification.opt_out ? "suppressed" : "awaiting_human_approval",
    opt_out_at: classification.opt_out ? new Date().toISOString() : null,
  };

  const { data: insertedMessage, error: messageInsertError } = await admin
    .from("nextway_setter_messages")
    .insert(messageRow)
    .select("id")
    .maybeSingle();
  if (messageInsertError && messageInsertError.code !== "23505") throw new Error("crm_message_insert_failed");

  let inboundMessageId = insertedMessage?.id ?? null;
  if (!inboundMessageId) {
    const { data: existingMessage, error: existingMessageError } = await admin
      .from("nextway_setter_messages")
      .select("id")
      .eq("provider", "meta")
      .eq("provider_account_id", accountId)
      .eq("provider_message_id", messageId)
      .maybeSingle();
    if (existingMessageError || !existingMessage) throw new Error("crm_message_recovery_failed");
    inboundMessageId = existingMessage.id;
  }

  if (classification.opt_out) {
    const { error: suppressError } = await admin
      .from("nextway_setter_messages")
      .update({
        ai_draft_status: "suppressed",
        opt_out_at: new Date().toISOString(),
      })
      .eq("conversation_id", conversation.id)
      .eq("owner_profile_id", conversation.owner_profile_id)
      .eq("direction", "outgoing")
      .is("sent_at", null)
      .is("approved_by", null);
    if (suppressError) throw new Error("pending_draft_suppression_failed");
  } else if (classification.draft_message) {
    const draftRow = {
      conversation_id: conversation.id,
      owner_profile_id: conversation.owner_profile_id,
      direction: "outgoing",
      content: classification.draft_message,
      message_type: "text",
      ai_generated: false,
      setter_channel: channel,
      setter_approach: classification.intent === "interest" ? "collaboration" : "curiosity",
      source_inbound_message_id: inboundMessageId,
      intent_classification: classification.intent,
      intent_confidence: classification.confidence,
      ai_analysis: {
        source: "deterministic_rules",
        suggested_action: classification.suggested_action,
        human_review_required: true,
      },
      ai_draft_status: "awaiting_human_approval",
    };
    const { error: draftInsertError } = await admin
      .from("nextway_setter_messages")
      .insert(draftRow);
    if (draftInsertError && draftInsertError.code !== "23505") throw new Error("followup_draft_insert_failed");
  }

  const { error: conversationUpdateError } = await admin
    .from("nextway_setter_conversations")
    .update({
      last_message_at: occurredAt,
      status: classification.opt_out ? "closed" : "open",
      updated_at: new Date().toISOString(),
    })
    .eq("id", conversation.id)
    .eq("owner_profile_id", conversation.owner_profile_id);
  if (conversationUpdateError) throw new Error("conversation_update_failed");

  const { error: eventUpdateError } = await admin
    .from("nextway_social_inbound_events")
    .update({
      processing_status: "processed",
      matched_conversation_id: conversation.id,
      processed_at: new Date().toISOString(),
      error_code: null,
    })
    .eq("id", storedEvent.id)
    .eq("owner_profile_id", asset.owner_profile_id);
  if (eventUpdateError) throw new Error("inbound_event_finalize_failed");

  return classification.opt_out ? "opt_out" : "processed";
}

Deno.serve(async (req: Request) => {
  if (req.method === "GET") {
    const url = new URL(req.url);
    const mode = url.searchParams.get("hub.mode") ?? "";
    const token = url.searchParams.get("hub.verify_token") ?? "";
    const challenge = url.searchParams.get("hub.challenge") ?? "";
    if (mode === "subscribe" && VERIFY_TOKEN && constantTimeEqual(token, VERIFY_TOKEN) && challenge) {
      return new Response(challenge, { status: 200, headers: { "content-type": "text/plain" } });
    }
    return json({ error: "Webhook verification rejected" }, 403);
  }

  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (!APP_SECRET || !VERIFY_TOKEN || !SUPABASE_URL || !SERVICE_ROLE_KEY) {
    return json({ error: "Webhook configuration incomplete" }, 503);
  }

  const declaredLength = Number(req.headers.get("content-length") ?? 0);
  if (declaredLength > MAX_BODY_BYTES) return json({ error: "Payload too large" }, 413);
  const rawBody = await req.text();
  if (new TextEncoder().encode(rawBody).byteLength > MAX_BODY_BYTES) return json({ error: "Payload too large" }, 413);

  const signature = req.headers.get("x-hub-signature-256") ?? "";
  if (!await verifyMetaSignature(rawBody, signature, APP_SECRET)) {
    return json({ error: "Invalid webhook signature" }, 401);
  }

  let payload: unknown;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return json({ error: "Invalid webhook payload" }, 400);
  }

  const admin = createClient<any>(SUPABASE_URL, SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  try {
    const events = parseMetaMessages(payload as Record<string, unknown>);
    const counts = { processed: 0, unmatched: 0, duplicate: 0, opt_out: 0, unmapped_account: 0 };
    for (const event of events) {
      const result = await processInboundEvent(admin, event);
      if (result in counts) counts[result as keyof typeof counts]++;
    }
    return json({ received: events.length, results: counts }, 200);
  } catch {
    // No message body, sender ID, provider token, or raw payload is written to logs.
    console.error("NEXTWAY Meta webhook processing failed");
    return json({ error: "Webhook processing failed; provider may retry" }, 500);
  }
});
