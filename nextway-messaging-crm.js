(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.NEXTWAYMessagingCRM = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const ACTIVE_CONVERSATION_STATES = new Set(["open", "active", "in_progress", "pending", "new"]);
  const EXCLUDED_LEAD_STATES = new Set(["Non interessato", "Escluso", "Convertito cliente", "Convertito partner"]);

  function normalizeRelation(value) {
    return Array.isArray(value) ? (value[0] || null) : (value || null);
  }

  function isCandidate(row) {
    const lead = normalizeRelation(row && row.lead);
    if (!row || !lead) return { eligible: false, reason: "lead_relation_missing" };
    if (!row.lead_id || !lead.id || row.lead_id !== lead.id) return { eligible: false, reason: "lead_id_mismatch" };
    if (!lead.workspace_id) return { eligible: false, reason: "workspace_missing" };
    if (row.status && !ACTIVE_CONVERSATION_STATES.has(String(row.status).toLowerCase())) {
      return { eligible: false, reason: "conversation_not_active" };
    }
    if (lead.archived_at) return { eligible: false, reason: "lead_archived" };
    if (EXCLUDED_LEAD_STATES.has(String(lead.status || ""))) return { eligible: false, reason: "lead_status_excluded" };
    if (lead.identity_check !== "confirmed") return { eligible: false, reason: "identity_not_confirmed" };
    if (!["potential_partner", "final_customer", "wellness_professional"].includes(lead.category)) {
      return { eligible: false, reason: "crm_category_not_confirmed" };
    }
    if (!lead.verified_at) return { eligible: false, reason: "lead_not_verified" };
    if (!lead.manual_reviewed_at || !lead.manual_reviewed_by) return { eligible: false, reason: "manual_review_missing" };
    return { eligible: true, reason: "awaiting_authorization_and_approved_draft" };
  }

  function listOpenFollowUps(activities, now) {
    const referenceTime = Number.isFinite(Number(now)) ? Number(now) : Date.now();
    return (Array.isArray(activities) ? activities : [])
      .filter(item => item && item.next_action_status === "open" && item.next_action_at)
      .map(item => ({...item, next_action_timestamp: Date.parse(item.next_action_at)}))
      .filter(item => Number.isFinite(item.next_action_timestamp))
      .sort((a,b) => a.next_action_timestamp - b.next_action_timestamp)
      .map(item => ({...item, follow_up_state: item.next_action_timestamp < referenceTime ? "overdue" : "upcoming"}));
  }

  function buildTimeline(record, jobs, filters) {
    if (!record) return [];
    const options = filters || {};
    const entries = [];
    (record.activities || []).forEach(item => {
      const details = String(item.details || "");
      const channelMatch = details.match(/Canale: ([^ ·]+)/);
      const directionMatch = details.match(/Direzione: ([^ ·\]]+)/);
      const isGmailImport = item.source_system === "gmail";
      entries.push({
        id: item.id, lead_id: item.lead_id, at: item.occurred_at || item.created_at,
        channel: isGmailImport ? "email" : (channelMatch ? channelMatch[1] : (item.activity_type === "call" ? "telephone" : item.activity_type === "email" ? "email" : "manual")),
        direction: isGmailImport ? "inbound" : (directionMatch ? directionMatch[1] : "note"),
        title: item.subject || item.activity_type,
        body: details.replace(/^\[Inserimento manuale[^\]]*\]\s*/, ""),
        next_action_at: item.next_action_at || null,
        next_action_status: item.next_action_status || null,
        status: isGmailImport ? "Email importata manualmente da Gmail · sola lettura" : "Inserimento manuale · non verificato",
        source: isGmailImport ? "gmail_import" : "activity",
        source_label: isGmailImport ? "Gmail · importazione manuale · sola lettura" : "Attività CRM inserita manualmente · non verificata"
      });
    });
    (record.events || []).forEach(item => entries.push({
      id: item.id, lead_id: item.lead_id, at: item.occurred_at,
      channel: item.provider === "manual" ? "manual" : item.provider,
      direction: "inbound", title: "Evento: " + String(item.event_type || "evento"),
      body: "Evento registrato senza contenuto del messaggio.",
      status: item.provider === "manual" ? "Inserimento manuale · non verificato" : "Fonte provider · verifica non attestata",
      source: "event",
      source_label: item.provider === "manual" ? "Evento inserito manualmente · non verificato" : "Evento da provider · verifica non attestata"
    }));
    (Array.isArray(jobs) ? jobs : []).filter(job => job && job.lead_id === record.lead_id).forEach(job => entries.push({
      id: job.id, lead_id: job.lead_id, at: job.scheduled_at, channel: job.channel,
      direction: "outbound", title: "Messaggio in coda", body: String(job.body || ""),
      status: job.status === "scheduled" ? "Programmato · non inviato" : String(job.status || "stato non disponibile"),
      source: "job", source_label: "Coda NEXTWAY · invio non effettuato"
    }));
    return entries
      .filter(item => (!options.channel || options.channel === "all" || item.channel === options.channel)
        && (!options.direction || options.direction === "all" || item.direction === options.direction))
      .sort((a, b) => Date.parse(b.at || 0) - Date.parse(a.at || 0));
  }

  async function loadSnapshot(client, limit) {
    if (!client || typeof client.from !== "function") throw new Error("Supabase client non disponibile.");
    const safeLimit = Math.max(1, Math.min(100, Number(limit) || 50));
    const { data: conversations, error: conversationError } = await client
      .from("nextway_setter_conversations")
      .select("id,lead_id,status,objective,channel,created_at,lead:nextway_leads(id,workspace_id,owner_profile_id,display_name,status,archived_at,identity_check,verified_at,category,manual_reviewed_at,manual_reviewed_by,commercial_audience,source_name,source_url)")
      .order("created_at", { ascending: false })
      .limit(safeLimit);
    if (conversationError) throw conversationError;

    const rows = conversations || [];
    const leadIds = [...new Set(rows.map(row => row && row.lead_id).filter(Boolean))];
    let activities = [];
    if (leadIds.length) {
      let result = await client.from("nextway_lead_activities")
        .select("id,lead_id,activity_type,subject,details,source_system,source_external_id,occurred_at,next_action_at,next_action_status")
        .in("lead_id", leadIds)
        .order("occurred_at", { ascending: false })
        .limit(500);
      const activityErrorText = String(result.error?.message || "") + " " + String(result.error?.details || "");
      const missingSourceColumns = ["source_system", "source_external_id"].some(column =>
        (result.error?.code === "42703" || result.error?.code === "PGRST204" || /could not find the|does not exist/i.test(activityErrorText))
        && activityErrorText.toLowerCase().includes(column)
      );
      if (result.error && missingSourceColumns) {
        result = await client.from("nextway_lead_activities")
          .select("id,lead_id,activity_type,subject,details,occurred_at,next_action_at,next_action_status")
          .in("lead_id", leadIds)
          .order("occurred_at", { ascending: false })
          .limit(500);
      }
      if (result.error) throw result.error;
      activities = (result.data || []).map(item => ({
        ...item, source_system: item.source_system || null, source_external_id: item.source_external_id || null
      }));
    }

    let events = [];
    if (leadIds.length) {
      const result = await client.from("nextway_messaging_events")
        .select("id,workspace_id,lead_id,provider,provider_event_key,event_type,occurred_at,received_at,normalized_payload")
        .in("lead_id", leadIds)
        .order("occurred_at", { ascending: false })
        .limit(500);
      if (result.error) throw result.error;
      events = result.data || [];
    }

    const eventsByLead = new Map();
    events.forEach(event => {
      if (!eventsByLead.has(event.lead_id)) eventsByLead.set(event.lead_id, []);
      eventsByLead.get(event.lead_id).push(event);
    });

    const activityByLead = new Map();
    activities.forEach(activity => {
      if (!activityByLead.has(activity.lead_id)) activityByLead.set(activity.lead_id, []);
      activityByLead.get(activity.lead_id).push(activity);
    });

    const records = rows.map(row => {
      const eligibility = isCandidate(row);
      const lead = normalizeRelation(row.lead);
      return {
        conversation_id: row.id,
        lead_id: row.lead_id,
        workspace_id: lead && lead.workspace_id || null,
        lead_name: lead && lead.display_name || "Lead senza nome",
        lead_owner_profile_id: lead && lead.owner_profile_id || null,
        channel: row.channel || "manual",
        objective: row.objective || "non specificato",
        conversation_status: row.status || "non specificato",
        eligibility: eligibility.eligible ? "candidate" : "excluded",
        reason: eligibility.reason,
        activities: activityByLead.get(row.lead_id) || [],
        events: eventsByLead.get(row.lead_id) || [],
        dispatch_enabled: false,
        persisted: false
      };
    });

    return {
      records,
      counts: {
        conversations: records.length,
        candidates: records.filter(x => x.eligibility === "candidate").length,
        excluded: records.filter(x => x.eligibility === "excluded").length,
        with_open_follow_up: activities.filter(x => x.next_action_status === "open" && x.next_action_at).length,
        authorization_blocked: records.filter(x => x.eligibility === "candidate").length
      },
      read_only: true,
      dispatch_enabled: false
    };
  }

  function init() {
    // The full CRM workflow UI owns the panel when present; keep this module as its read-only data bridge.
    if (root && root.NEXTWAYMessagingUI) return;
    if (document.getElementById("nw-messaging-crm")) return;
    const cloud = root && root.NEXTWAY_CLOUD;
    const anchor = document.querySelector(".layout") || document.querySelector("main") || document.body;
    if (!cloud || !anchor || !root.NEXTWAYMessaging) return;
    const panel = document.createElement("section");
    panel.id = "nw-messaging-crm";
    panel.style.cssText = "max-width:1160px;margin:18px auto;padding:0 18px;font:14px system-ui;color:#172033";
    panel.innerHTML = '<div style="background:#fff;border:1px solid #dce4ef;border-radius:12px;padding:16px"><h2 style="margin:0 0 6px">NEXTWAY · Motore messaggistica collegato al CRM</h2><p style="color:#657187;font-size:12px">Lettura in sola consultazione di conversazioni e attività CRM. Nessuna modifica o invio.</p><button id="nwm-refresh" type="button" style="border:0;border-radius:8px;padding:9px 12px;background:#2457d6;color:#fff;font-weight:700;cursor:pointer">Leggi CRM e verifica sequenze</button><p id="nwm-status" role="status" style="white-space:pre-wrap;color:#39465b"></p><div id="nwm-results"></div></div>';
    anchor.insertAdjacentElement("afterend", panel);
    const button = panel.querySelector("#nwm-refresh");
    const status = panel.querySelector("#nwm-status");
    const results = panel.querySelector("#nwm-results");
    button.addEventListener("click", async () => {
      button.disabled = true;
      status.textContent = "Lettura in sola consultazione delle conversazioni e delle attività CRM…";
      results.replaceChildren();
      try {
        const { c } = await cloud.active();
        const snapshot = await loadSnapshot(c, 50);
        const summary = document.createElement("p");
        summary.style.cssText = "font-weight:700;white-space:pre-wrap";
        summary.textContent = "Conversazioni lette: " + snapshot.counts.conversations + " · Candidate alla revisione: " + snapshot.counts.candidates + " · Escluse: " + snapshot.counts.excluded + " · Promemoria aperti: " + snapshot.counts.with_open_follow_up;
        results.append(summary);
        snapshot.records.forEach(record => {
          const item = document.createElement("article");
          item.style.cssText = "border-top:1px solid #e5eaf1;padding:10px 0";
          const heading = document.createElement("strong");
          heading.textContent = record.lead_name + " · " + record.objective + " · " + record.channel;
          const detail = document.createElement("p");
          detail.style.cssText = "margin:5px 0;color:#657187;font-size:12px";
          detail.textContent = "Conversazione: " + record.conversation_status + " · Attività CRM: " + record.activities.length + " · " + (record.eligibility === "candidate" ? "Idoneità anagrafica verificata; invio BLOCCATO finché non risultano autorizzazione al canale e bozza approvata." : "Esclusa: " + record.reason);
          item.append(heading, detail);
          results.append(item);
        });
        status.textContent = "Lettura completata. Nessuna scrittura effettuata. Dispatch abilitato: " + String(root.NEXTWAYMessaging.dispatchEnabled) + ".";
      } catch (error) {
        status.textContent = "CRM non letto: " + error.message;
      } finally {
        button.disabled = false;
      }
    });
  }

  if (typeof document !== "undefined") document.addEventListener("DOMContentLoaded", init);
  return Object.freeze({ normalizeRelation, isCandidate, listOpenFollowUps, buildTimeline, loadSnapshot, init });
});
