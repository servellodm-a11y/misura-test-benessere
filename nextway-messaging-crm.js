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
    if (lead.category_manual_confirmed !== true || !lead.category || lead.category === "research_result") {
      return { eligible: false, reason: "crm_category_not_confirmed" };
    }
    if (!lead.verified_at) return { eligible: false, reason: "lead_not_verified" };
    return { eligible: true, reason: "awaiting_authorization_and_approved_draft" };
  }

  async function loadSnapshot(client, limit) {
    if (!client || typeof client.from !== "function") throw new Error("Supabase client non disponibile.");
    const safeLimit = Math.max(1, Math.min(100, Number(limit) || 50));
    const { data: conversations, error: conversationError } = await client
      .from("nextway_setter_conversations")
      .select("id,lead_id,status,objective,channel,created_at,lead:nextway_leads(id,workspace_id,display_name,status,archived_at,identity_check,verified_at,category,category_manual_confirmed,commercial_audience,source_name,source_url)")
      .order("created_at", { ascending: false })
      .limit(safeLimit);
    if (conversationError) throw conversationError;

    const rows = conversations || [];
    const leadIds = [...new Set(rows.map(row => row && row.lead_id).filter(Boolean))];
    let activities = [];
    if (leadIds.length) {
      const result = await client.from("nextway_lead_activities")
        .select("id,lead_id,activity_type,subject,details,occurred_at,next_action_at,next_action_status")
        .in("lead_id", leadIds)
        .order("occurred_at", { ascending: false })
        .limit(500);
      if (result.error) throw result.error;
      activities = result.data || [];
    }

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
        channel: row.channel || "manual",
        objective: row.objective || "non specificato",
        conversation_status: row.status || "non specificato",
        eligibility: eligibility.eligible ? "candidate" : "excluded",
        reason: eligibility.reason,
        activities: activityByLead.get(row.lead_id) || [],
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

  return Object.freeze({ normalizeRelation, isCandidate, loadSnapshot });
});
