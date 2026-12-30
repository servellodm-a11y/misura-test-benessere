(function () {
  "use strict";

  function init() {
    if (document.getElementById("nw-admin")) return;
    const cloud = window.NEXTWAY_CLOUD;
    if (!cloud) return;

    const $ = (id) => document.getElementById(id);
    const accessUrl = "/nextway-accesso.html?returnTo=%2Fnextway-admin.html";
    async function requirePlatformAdmin() {
      const { c, s } = await cloud.active();
      if (!s?.user?.id) throw new Error("Sessione NEXTWAY assente.");
      const { data: profile, error } = await c.from("profiles")
        .select("role,active")
        .eq("id", s.user.id)
        .maybeSingle();
      if (error) throw new Error("Verifica del ruolo amministrativo non riuscita: " + error.message);
      if (!profile || profile.active !== true || profile.role !== "platform_admin") {
        throw new Error("Accesso riservato: è necessario un account platform_admin attivo.");
      }
      return true;
    }
    function showAuthGate(message) {
      document.body.dataset.authCheck = "blocked";
      let gate = document.getElementById("nw-admin-auth-gate");
      if (!gate) {
        gate = document.createElement("section");
        gate.id = "nw-admin-auth-gate";
        gate.setAttribute("role", "alert");
        gate.style.cssText = "max-width:760px;margin:48px auto;padding:24px;border:1px solid #dce3ed;border-radius:12px;background:#fff;font:15px system-ui;color:#172033";
        document.body.append(gate);
      }
      gate.replaceChildren();
      const title = document.createElement("h1");
      title.textContent = "Accesso amministrativo richiesto";
      const detail = document.createElement("p");
      detail.textContent = message;
      const link = document.createElement("a");
      link.href = accessUrl;
      link.textContent = "Accedi a NEXTWAY";
      gate.append(title, detail, link);
    }
    const state = { workspaces: [], profiles: [], pendingAccounts: [], memberships: [], documents: [], prompts: [], criteria: [], partnerPermissions: [], leadAssignments: [], workspaceLeads: [], pendingZinzinoSeed: null };
    const status = (message) => { $("admin-status").textContent = message; };
    function money(value) {
      return new Intl.NumberFormat("it-IT", { style: "currency", currency: "USD" }).format(Number(value || 0));
    }

    async function runOpenAiDiagnostics() {
      const button = $("openai-diagnostics-run");
      const output = $("openai-diagnostics-result");
      if (!button || !output) return;
      button.disabled = true;
      output.textContent = "Verifica in corso: solo lettura, nessuna generazione e nessuna prenotazione.";
      try {
        const { c } = await session();
        const { data, error } = await c.functions.invoke("nextway-ai-setter", {
          body: { diagnostics: true }
        });
        if (error) throw error;
        if (!data || data.diagnostics !== true) throw new Error("Risposta diagnostica non valida.");
        const details = [
          data.ok ? "ESITO: CONFERMATO" : "ESITO: NON CONFERMATO",
          "Chiave API presente: " + (data.openai_key_present ? "sì" : data.reason === "missing_api_key" ? "no" : "non verificato"),
          "Progetto OpenAI richiesto: " + String(data.openai_project_id || "proj_pMgd2L1rQob6RueYuhAiOMWw"),
          "Accesso al progetto: " + (data.project_access_confirmed ? "confermato" : "non confermato"),
          "Modello: " + String(data.model || "non disponibile"),
          "Accesso al modello: " + (data.model_accessible ? "confermato" : "non confermato"),
          String(data.message || data.reason || "Esito non disponibile."),
          "Operazione di sola lettura: nessun testo generato e nessuna prenotazione NEXTWAY."
        ];
        output.textContent = details.join("\\n");
        status(data.ok
          ? "Diagnostica OpenAI completata: chiave, progetto e modello verificati. Le generazioni restano disabilitate."
          : "Diagnostica OpenAI completata: accesso non confermato. Le generazioni restano disabilitate.");
      } catch (error) {
        output.textContent = "Verifica non completata: " + (error?.message || "errore non identificato") + ". Nessuna generazione avviata.";
        status("Diagnostica OpenAI non completata.");
      } finally {
        button.disabled = false;
      }
    }

    async function loadAiBudget() {
      const button = $("ai-budget-refresh");
      const summary = $("ai-budget-summary");
      const metrics = $("ai-budget-metrics");
      const alerts = $("ai-budget-alerts");
      if (!button || !summary || !metrics || !alerts) return;
      button.disabled = true;
      summary.textContent = "Lettura budget in corso…";
      metrics.textContent = "Connessione al registro amministrativo.";
      alerts.replaceChildren();
      try {
        const { c } = await session();
        const { data, error } = await c.rpc("nextway_get_ai_budget_status");
        if (error) throw error;
        const row = Array.isArray(data) ? data[0] : data;
        if (!row) throw new Error("La RPC non ha restituito uno stato budget.");
        const budget = Number(row.monthly_budget_usd || 0);
        const reserved = Number(row.reserved_monthly_usd || 0);
        const actual = Number(row.actual_cost_monthly_usd || 0);
        const remaining = Number(row.remaining_usd || 0);
        const generations = Number(row.generations_monthly || 0);
        if (budget <= 0) {
          summary.textContent = "Budget AI non configurato · generazioni non autorizzate";
          metrics.textContent = [
            "Modello: " + String(row.model || "non disponibile"),
            "Budget mensile: " + money(budget),
            "Importo prenotato: " + money(reserved),
            "Costo provider registrato: " + money(actual),
            "Disponibilità residua: " + money(0),
            "Tentativi registrati nel mese: " + generations,
            "Il budget è pari a zero: nessuna generazione AI è autorizzata."
          ].join("\n");
          alerts.append(node("p", "Budget non configurato. Nessuna generazione AI deve essere avviata.", "muted"));
          return;
        }
        const percentage = Math.min(100, (reserved / budget) * 100);
        summary.textContent = percentage >= 100 ? "Budget prenotato esaurito" : "Utilizzo del budget: " + percentage.toFixed(1) + "%";
        metrics.textContent = [
          "Modello: " + String(row.model || "non disponibile"),
          "Budget mensile: " + money(budget),
          "Importo prenotato: " + money(reserved),
          "Costo provider registrato: " + money(actual),
          "Disponibilità residua: " + money(remaining),
          "Tentativi registrati nel mese: " + generations
        ].join("\n");
        const thresholds = [
          { value: 100, title: "Soglia 100% raggiunta", detail: "La quota mensile risulta interamente prenotata. Il controllo budget deve bloccare nuove generazioni." },
          { value: 80, title: "Attenzione: soglia 80% raggiunta", detail: "Resta meno del 20% del budget mensile disponibile." },
          { value: 50, title: "Avviso: soglia 50% raggiunta", detail: "È stata utilizzata almeno metà della quota mensile." }
        ];
        const reached = thresholds.find(item => percentage >= item.value);
        if (reached) {
          const alert = node("p", reached.title + " · " + reached.detail, "status");
          alert.setAttribute("role", "alert");
          alerts.append(alert);
        } else {
          alerts.append(node("p", "Nessuna soglia di avviso raggiunta.", "muted"));
        }
        alerts.append(node("p", "Le soglie si basano sulle prenotazioni prudenziali, non sul costo provider effettivo. Gli avvisi si aggiornano all'apertura o al refresh del pannello.", "muted"));
      } catch (error) {
        summary.textContent = "Stato budget non disponibile.";
        metrics.textContent = "Lettura non riuscita: " + error.message + ". Verifica sessione platform_admin e RPC.";
      } finally {
        button.disabled = false;
      }
    }


    function node(tag, text, className) {
      const element = document.createElement(tag);
      if (text !== undefined && text !== null) element.textContent = String(text);
      if (className) element.className = className;
      return element;
    }

    async function session() {
      return cloud.active();
    }

    async function fetchWithTimeout(url, options, label) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000);
      try {
        return await fetch(url, { ...(options || {}), signal: controller.signal });
      } catch (error) {
        if (error?.name === "AbortError") {
          throw new Error((label || "Richiesta") + " senza risposta entro 30 secondi. Riprova dopo aver verificato la connessione.");
        }
        throw error;
      } finally {
        clearTimeout(timeoutId);
      }
    }

    async function adminAction(payload) {
      const { c, s: initialSession } = await session();
      const cfg = cloud.getConfig();
      const invoke = async (accessToken) => {
        const response = await fetchWithTimeout(cfg.url + "/functions/v1/nextway-workspace-admin", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": "Bearer " + accessToken,
            "apikey": cfg.key
          },
          body: JSON.stringify(payload)
        }, "Operazione amministrativa");
        const result = await response.json().catch(() => ({}));
        return { response, result };
      };

      let accessToken = initialSession?.access_token;
      if (!accessToken) throw new Error("Sessione Supabase assente. Accedi nuovamente.");
      let outcome = await invoke(accessToken);

      // A stale access token can survive in a restored browser tab. Refresh once
      // on 401, then retry with the new user JWT; never substitute a service key.
      if (outcome.response.status === 401) {
        const { data, error } = await c.auth.refreshSession();
        if (error || !data?.session?.access_token) {
          throw new Error("Sessione amministrativa scaduta. Esci e accedi nuovamente a NEXTWAY.");
        }
        outcome = await invoke(data.session.access_token);
      }

      if (!outcome.response.ok || !outcome.result.success) {
        const detail = outcome.result.error ||
          ("Errore HTTP " + outcome.response.status + ". Verifica sessione, ruolo platform_admin e disponibilità della Edge Function.");
        throw new Error(detail);
      }
      return outcome.result;
    }

    async function loadConversionRequests() {
      const target = $("conversion-review-list");
      const button = $("conversion-review-refresh");
      if (!target) return;
      if (button) button.disabled = true;
      target.replaceChildren(node("p", "Caricamento richieste di conversione…", "muted"));
      try {
        const requestedId = new URLSearchParams(location.search).get("conversionRequestId");
        const result = await conversionReviewAction({ action: "list_conversion_requests", request_id: requestedId || null });
        const requests = Array.isArray(result.requests) ? result.requests : [];
        target.replaceChildren();
        if (!requests.length) {
          target.append(node("p", "Nessuna richiesta di conversione registrata.", "muted"));
          return;
        }
        const labels = {
          pending: "In attesa di revisione",
          ready_for_activation: "Approvata · attesa attivazione",
          rejected: "Respinta",
          provisioning: "Attivazione in corso",
          activated: "Attivata",
          cancelled: "Annullata"
        };
        let requestedFound = false;
        requests.forEach((request) => {
          const item = node("article", undefined, "item");
          item.dataset.conversionRequestId = request.id;
          const heading = node("div", undefined, "row");
          const title = node("strong", request.full_name || "Richiesta senza nominativo");
          title.append(node("span", labels[request.status] || request.status, "pill"));
          heading.append(title);
          item.append(heading);
          const details = [
            "Tipo: " + (request.conversion_type === "partner" ? "Partner" : "Cliente"),
            "Email: " + (request.email || "non indicata"),
            request.phone ? "Telefono: " + request.phone : "",
            "Ricevuta: " + (request.created_at ? new Date(request.created_at).toLocaleString("it-IT") : "data non disponibile"),
            "ID richiesta: " + request.id
          ].filter(Boolean);
          item.append(node("p", details.join(" · "), "muted"));
          if (request.review_notes) item.append(node("p", "Nota revisione: " + request.review_notes, "muted"));
          if (request.status === "pending") {
            const note = document.createElement("textarea");
            note.maxLength = 1000;
            note.rows = 2;
            note.placeholder = "Nota per la revisione (obbligatoria in caso di rifiuto)";
            note.setAttribute("aria-label", "Nota per la revisione");
            item.append(note);
            const actions = node("div", undefined, "row");
            const approve = node("button", "Approva richiesta", "btn");
            approve.type = "button";
            approve.addEventListener("click", () => reviewConversionRequest(request.id, "approve", note.value, approve));
            const reject = node("button", "Respingi richiesta", "btn warn");
            reject.type = "button";
            reject.addEventListener("click", () => reviewConversionRequest(request.id, "reject", note.value, reject));
            actions.append(approve, reject);
            item.append(actions);
          }
          target.append(item);
          if (request.id === requestedId) {
            requestedFound = true;
            item.style.outline = "3px solid #2457d6";
            item.style.outlineOffset = "3px";
            item.scrollIntoView({ behavior: "smooth", block: "center" });
          }
        });
        if (requestedId && !requestedFound) {
          target.prepend(node("p", "La richiesta indicata dalla notifica non è presente tra le ultime 200 richieste visibili.", "muted"));
        }
      } catch (error) {
        target.replaceChildren(node("p", "Impossibile caricare le richieste: " + error.message, "muted"));
      } finally {
        if (button) button.disabled = false;
      }
    }

    async function reviewConversionRequest(requestId, decision, notes, button) {
      if (decision === "reject" && !String(notes || "").trim()) {
        status("Per respingere una richiesta devi indicare la motivazione.");
        return;
      }
      if (button) button.disabled = true;
      try {
        await conversionReviewAction({
          action: "review_conversion_request",
          request_id: requestId,
          decision,
          review_notes: String(notes || "").trim()
        });
        status(decision === "approve"
          ? "Richiesta approvata. L'attivazione resta una fase separata e non è stata avviata."
          : "Richiesta respinta. La motivazione è stata registrata.");
        await loadConversionRequests();
      } catch (error) {
        status("Revisione non completata: " + error.message);
        if (button) button.disabled = false;
      }
    }

    $("conversion-review-refresh")?.addEventListener("click", loadConversionRequests);

    async function conversionReviewAction(payload) {
      const { c } = await session();
      const { data, error } = await c.functions.invoke("nextway-conversion-review-admin", { body: payload });
      if (error) throw error;
      if (!data?.success) throw new Error(data?.error || "Operazione di revisione non completata.");
      return data;
    }

    function selectedWorkspace() {
      const id = $("selected-workspace").value;
      return state.workspaces.find((workspace) => workspace.id === id) || null;
    }

    function renderWorkspaceSelect() {
      const select = $("selected-workspace");
      const previous = select.value;
      select.replaceChildren(new Option("Seleziona workspace", ""));
      state.workspaces.forEach((workspace) => {
        select.add(new Option(workspace.name + " · " + workspace.status, workspace.id));
      });
      if (state.workspaces.some((workspace) => workspace.id === previous)) select.value = previous;
      else {
        const active = state.workspaces.find((workspace) => workspace.status === "active");
        if (active) select.value = active.id;
      }
    }

    async function loadWorkspaces() {
      const result = await adminAction({ action: "list_workspaces" });
      state.workspaces = result.workspaces || [];
      renderWorkspaceSelect();
      renderWorkspaces();
      if (selectedWorkspace()) await loadSelectedWorkspace();
      status("Workspace caricati: " + state.workspaces.length + ".");
    }

    function renderWorkspaces() {
      const target = $("workspace-list");
      target.replaceChildren();
      if (!state.workspaces.length) {
        target.append(node("p", "Nessun workspace presente. Crea il primo workspace in bozza."));
        return;
      }
      state.workspaces.forEach((workspace) => {
        const item = node("div", undefined, "item");
        const heading = node("strong", workspace.name);
        heading.append(node("span", workspace.status, "pill"));
        item.append(heading);
        item.append(node("p", "Chiave: " + workspace.workspace_key + " · ID: " + workspace.id, "muted"));
        if (workspace.sector) item.append(node("p", "Settore: " + workspace.sector, "muted"));
        const settings = workspace.settings && typeof workspace.settings === "object" ? workspace.settings : {};
        const offeringCount = Array.isArray(settings.offering) ? settings.offering.length : 0;
        const audienceCount = Array.isArray(settings.audiences) ? settings.audiences.length : 0;
        const keywordCount = settings.discovery && Array.isArray(settings.discovery.keywords) ? settings.discovery.keywords.length : 0;
        if (offeringCount || audienceCount || keywordCount) {
          item.append(node("p", "Profilo commerciale: " + offeringCount + " offerte · " + audienceCount + " pubblici · " + keywordCount + " parole chiave", "muted"));
        }
        const selectButton = node("button", "Seleziona", "btn alt");
        selectButton.type = "button";
        selectButton.addEventListener("click", async () => {
          $("selected-workspace").value = workspace.id;
          await loadSelectedWorkspace();
        });
        item.append(selectButton);
        if (workspace.status === "draft") {
          const activate = node("button", "Attiva workspace", "btn");
          activate.type = "button";
          activate.addEventListener("click", async () => {
            if (!confirm("Attivare il workspace " + workspace.name + "?")) return;
            activate.disabled = true;
            try {
              await adminAction({ action: "update_workspace", workspace_id: workspace.id, status: "active" });
              await loadWorkspaces();
        await loadAiBudget();
              status("Workspace attivato.");
            } catch (error) {
              status("Attivazione non completata: " + error.message);
              activate.disabled = false;
            }
          });
          item.append(activate);
        } else if (workspace.status === "active") {
          const archive = node("button", "Archivia", "btn warn");
          archive.type = "button";
          archive.addEventListener("click", async () => {
            if (!confirm("Archiviare il workspace " + workspace.name + "? I membri perderanno l'accesso operativo.")) return;
            archive.disabled = true;
            try {
              await adminAction({ action: "update_workspace", workspace_id: workspace.id, status: "archived" });
              await loadWorkspaces();
              status("Workspace archiviato.");
            } catch (error) {
              status("Archiviazione non completata: " + error.message);
              archive.disabled = false;
            }
          });
          item.append(archive);
        }
        target.append(item);
      });
    }

    async function loadProfiles() {
      const [profilesResult, pendingResult] = await Promise.all([
        adminAction({ action: "list_profiles" }),
        adminAction({ action: "list_pending_accounts" })
      ]);
      state.profiles = profilesResult.profiles || [];
      state.pendingAccounts = pendingResult.accounts || [];
      renderProfiles();
      renderProfileApprovals();
      status("Profili caricati: " + state.profiles.length + " · account in attesa: " + state.pendingAccounts.length + " (massimo 200).");
    }

    function renderProfileApprovals() {
      const target = $("profile-approval-list");
      target.replaceChildren();
      if (!state.pendingAccounts.length) {
        target.append(node("p", "Nessun account in attesa di approvazione."));
        return;
      }
      state.pendingAccounts.forEach((profile) => {
        const item = node("div", undefined, "item");
        item.append(node("strong", profile.name || "Profilo senza nome"));
        item.append(node("p", "Email: " + (profile.masked_email || "non disponibile") + " · " + (profile.email_confirmed ? "email confermata" : "email non ancora confermata") + " · Ruolo account: " + profile.role, "muted"));
        item.append(node("p", "ID: " + profile.id, "muted"));
        if (!profile.email_confirmed) {
          item.append(node("p", "L'account potrà essere approvato soltanto dopo la conferma dell'indirizzo email.", "muted"));
        } else {
          const approve = node("button", "Approva account", "btn");
          approve.type = "button";
          approve.addEventListener("click", async () => {
            const identity = profile.masked_email || profile.name || profile.id;
            if (!confirm("Confermi l'approvazione dell'account " + identity + "? L'operazione non assegna workspace o membership.")) return;
            approve.disabled = true;
            try {
              await adminAction({ action: "set_profile_active", user_id: profile.id, active: true });
              await loadProfiles();
              status("Account approvato. L'accesso ai workspace resta da autorizzare separatamente.");
            } catch (error) {
              status("Approvazione non completata: " + error.message);
              approve.disabled = false;
            }
          });
          item.append(approve);
        }
        target.append(item);
      });
    }

    function renderProfiles() {
      const select = $("member-profile");
      const previous = select.value;
      const filter = $("profile-filter").value.trim().toLocaleLowerCase("it");
      select.replaceChildren(new Option("Seleziona profilo già registrato", ""));
      const pendingIds = new Set(state.pendingAccounts.map((profile) => profile.id));
      state.profiles.filter((profile) => !pendingIds.has(profile.id) &&
        (profile.name + " " + profile.id + " " + profile.role).toLocaleLowerCase("it").includes(filter)
      ).forEach((profile) => {
        select.add(new Option(profile.name + " · " + profile.role + " · " + profile.id.slice(0, 8), profile.id));
      });
      if (state.profiles.some((profile) => profile.id === previous)) select.value = previous;
    }

    async function loadMemberships() {
      const workspace = selectedWorkspace();
      const target = $("membership-list");
      target.replaceChildren();
      if (!workspace) {
        target.append(node("p", "Seleziona un workspace."));
        return;
      }
      const result = await adminAction({ action: "list_memberships", workspace_id: workspace.id });
      state.memberships = result.memberships || [];
      const names = new Map(state.profiles.map((profile) => [profile.id, profile.name]));
      if (!state.memberships.length) {
        target.append(node("p", "Nessuna membership registrata."));
        return;
      }
      state.memberships.forEach((membership) => {
        const item = node("div", undefined, "item");
        item.append(node("strong", names.get(membership.user_id) || "Profilo " + membership.user_id));
        item.append(node("p", "Ruolo: " + membership.workspace_role + " · Stato: " + membership.membership_status, "muted"));
        item.append(node("p", "User ID: " + membership.user_id, "muted"));
        if (membership.membership_status !== "suspended") {
          const suspend = node("button", "Sospendi membership", "btn warn");
          suspend.type = "button";
          suspend.addEventListener("click", async () => {
            if (!confirm("Sospendere questa membership? L'accesso al workspace verrà revocato.")) return;
            suspend.disabled = true;
            try {
              await adminAction({
                action: "set_membership",
                workspace_id: workspace.id,
                user_id: membership.user_id,
                workspace_role: membership.workspace_role,
                membership_status: "suspended"
              });
              await loadMemberships();
              status("Membership sospesa.");
            } catch (error) {
              status("Sospensione non completata: " + error.message);
              suspend.disabled = false;
            }
          });
          item.append(suspend);
        }
        target.append(item);
      });
    }

    function syncPartnerPermissionForm() {
      const userId = $("partner-permission-user").value;
      const permission = state.partnerPermissions.find((item) => item.user_id === userId);
      $("partner-can-search").checked = Boolean(permission?.can_search_leads);
      $("partner-search-limit").value = String(permission?.monthly_search_limit ?? 0);
      $("partner-can-ai").checked = Boolean(permission?.can_use_ai_budget);
      $("partner-ai-budget").value = String(permission?.monthly_ai_budget_usd ?? 0);
    }

    async function loadPartnerGovernance() {
      const workspace = selectedWorkspace();
      const partnerSelect = $("partner-permission-user");
      const assignmentPartnerSelect = $("lead-assignment-user");
      const leadSelect = $("lead-assignment-lead");
      const assignmentTarget = $("lead-assignment-list");
      if (!workspace) return;
      const [permissions, assignments, leads] = await Promise.all([
        adminAction({ action: "list_member_permissions", workspace_id: workspace.id }),
        adminAction({ action: "list_lead_assignments", workspace_id: workspace.id }),
        adminAction({ action: "list_workspace_leads", workspace_id: workspace.id })
      ]);
      state.partnerPermissions = permissions.permissions || [];
      state.leadAssignments = assignments.assignments || [];
      state.workspaceLeads = leads.leads || [];
      const activeMembers = state.memberships.filter((m) =>
        m.membership_status === "active" && m.workspace_role !== "workspace_viewer"
      );
      const names = new Map(state.profiles.map((profile) => [profile.id, profile.name]));
      const previousPartner = partnerSelect.value;
      const previousAssignmentPartner = assignmentPartnerSelect.value;
      partnerSelect.replaceChildren(new Option("Seleziona un partner attivo", ""));
      assignmentPartnerSelect.replaceChildren(new Option("Seleziona un partner attivo", ""));
      activeMembers.forEach((member) => {
        const label = (names.get(member.user_id) || "Partner") + " · " + member.workspace_role;
        partnerSelect.add(new Option(label, member.user_id));
        assignmentPartnerSelect.add(new Option(label, member.user_id));
      });
      if (activeMembers.some((m) => m.user_id === previousPartner)) partnerSelect.value = previousPartner;
      else if (activeMembers.length) partnerSelect.value = activeMembers[0].user_id;
      if (activeMembers.some((m) => m.user_id === previousAssignmentPartner)) assignmentPartnerSelect.value = previousAssignmentPartner;
      else if (activeMembers.length) assignmentPartnerSelect.value = activeMembers[0].user_id;
      syncPartnerPermissionForm();

      const previousLead = leadSelect.value;
      leadSelect.replaceChildren(new Option("Seleziona un Lead dell'archivio", ""));
      state.workspaceLeads.forEach((lead) => {
        leadSelect.add(new Option((lead.display_name || "Lead senza nome") + " · " + lead.status, lead.id));
      });
      if (state.workspaceLeads.some((lead) => lead.id === previousLead)) leadSelect.value = previousLead;

      assignmentTarget.replaceChildren();
      if (!state.leadAssignments.length) {
        assignmentTarget.append(node("p", "Nessun Lead assegnato. I contatti restano nell'archivio centrale.", "muted"));
      } else {
        state.leadAssignments.forEach((assignment) => {
          const lead = state.workspaceLeads.find((item) => item.id === assignment.lead_id);
          const item = node("div", undefined, "item");
          item.append(node("strong", lead?.display_name || "Lead " + assignment.lead_id.slice(0, 8)));
          item.append(node("p", "Assegnato a: " + (names.get(assignment.assigned_to) || assignment.assigned_to) + " · Stato: " + assignment.status, "muted"));
          item.append(node("p", "Assegnato il: " + new Date(assignment.assigned_at).toLocaleString("it-IT"), "muted"));
          if (assignment.note) item.append(node("p", "Nota: " + assignment.note, "muted"));
          if (assignment.status === "active") {
            const revoke = node("button", "Revoca assegnazione", "btn warn");
            revoke.type = "button";
            revoke.addEventListener("click", async () => {
              if (!confirm(window.NEXTWAY_I18N?.translate("Revocare l'accesso di questo partner al Lead assegnato?") || "Revocare l'accesso di questo partner al Lead assegnato?")) return;
              revoke.disabled = true;
              try {
                await adminAction({ action: "revoke_lead_assignment", assignment_id: assignment.id });
                await loadPartnerGovernance();
                status(window.NEXTWAY_I18N?.translate("Assegnazione revocata. Il partner non visualizza più il Lead.") || "Assegnazione revocata. Il partner non visualizza più il Lead.");
              } catch (error) {
                status((window.NEXTWAY_I18N?.translate("Revoca non completata: ") || "Revoca non completata: ") + error.message);
                revoke.disabled = false;
              }
            });
            item.append(revoke);
          }
          assignmentTarget.append(item);
        });
      }
    }

    async function loadDocuments() {
      const workspace = selectedWorkspace();
      const target = $("document-list");
      target.replaceChildren();
      if (!workspace) {
        target.append(node("p", "Seleziona un workspace."));
        return;
      }
      const result = await adminAction({ action: "list_documents", workspace_id: workspace.id });
      state.documents = result.documents || [];
      if (!state.documents.length) {
        target.append(node("p", "Nessun documento caricato."));
        return;
      }
      state.documents.forEach((document) => {
        const item = node("div", undefined, "item");
        const heading = node("strong", document.title);
        heading.append(node("span", document.approval_status, "pill"));
        item.append(heading);
        item.append(node("p", "Modulo: " + document.module_key + " · Tipo: " + document.source_type + " · Materiale: " + (document.material_kind || "general") + " · Destinatario: " + (document.audience_type || "both"), "muted"));
        if (document.product_name || document.ingredient_name || document.topic_key) item.append(node("p", "Prodotto: " + (document.product_name || "n/d") + " · Ingrediente: " + (document.ingredient_name || "n/d") + " · Argomento: " + (document.topic_key || "n/d"), "muted"));
        if (document.doi || document.authors || document.publication_date || document.evidence_scope) item.append(node("p", "DOI: " + (document.doi || "n/d") + " · Autori: " + (document.authors || "n/d") + " · Data: " + (document.publication_date || "n/d") + " · Ambito: " + (document.evidence_scope || "n/d"), "muted"));
        if (document.media_url) item.append(node("p", "Video: " + document.media_url + " · Diritti: " + (document.rights_status || "unverified"), "muted"));
        item.append(node("p", "Fonte: " + (document.source_reference || "n/d") + " · Versione: " + (document.version_label || "n/d") + " · Mercato: " + (document.market_code || "n/d") + " · Documento ID: " + document.id, "muted"));
        if (document.extraction_status === "unavailable") {
          item.append(node("p", document.extraction_note || "PDF originale archiviato; testo non estraibile e OCR non eseguito. Nessun contenuto indicizzato.", "muted"));
        }
        if (typeof document.source_reference === "string" && /^https:\/\//i.test(document.source_reference)) {
          const sourceLink = item.ownerDocument.createElement("a");
          sourceLink.href = document.source_reference;
          sourceLink.target = "_blank";
          sourceLink.rel = "noopener noreferrer";
          sourceLink.textContent = "Apri PDF originale";
          item.append(sourceLink);
        }
        if (document.rejection_reason) item.append(node("p", "Motivo rifiuto: " + document.rejection_reason, "muted"));
        if (document.approval_status === "pending") {
          if (document.material_kind === "video" && document.rights_status !== "authorized") {
            const rights = node("button", "Conferma diritti d'uso", "btn alt");
            rights.type = "button";
            rights.addEventListener("click", async () => {
              if (!confirm("Confermi di aver verificato che il titolare autorizza la condivisione di questo video? La conferma sarà registrata.")) return;
              rights.disabled = true;
              try {
                await adminAction({ action: "mark_video_rights_authorized", document_id: document.id });
                await loadDocuments();
                status("Diritti d'uso confermati. Il video può ora essere sottoposto ad approvazione.");
              } catch (error) {
                status("Conferma diritti non completata: " + error.message);
                rights.disabled = false;
              }
            });
            item.append(rights);
          }
          const approve = node("button", "Approva", "btn");
          approve.type = "button";
          const videoRightsBlocked = document.material_kind === "video" && document.rights_status !== "authorized";
          const extractionBlocked = document.extraction_status === "unavailable";
          approve.disabled = videoRightsBlocked || extractionBlocked;
          if (videoRightsBlocked) approve.title = "Verifica i diritti d'uso prima dell'approvazione.";
          if (extractionBlocked) approve.title = "PDF archiviato ma non indicizzato: serve una versione testuale verificabile prima dell'approvazione.";
          approve.addEventListener("click", async () => {
            if (extractionBlocked) {
              status("Documento non approvabile: il PDF è archiviato, ma non contiene testo indicizzabile.");
              return;
            }
            if (document.material_kind === "video" && document.rights_status !== "authorized") {
              status("Video non approvabile: i diritti d'uso non risultano autorizzati.");
              return;
            }
            if (!confirm("Approvare il documento " + document.title + "? Sarà disponibile alla ricerca nel workspace.")) return;
            approve.disabled = true;
            try {
              await adminAction({ action: "approve_document", document_id: document.id });
              await loadDocuments();
              status("Documento approvato.");
            } catch (error) {
              status("Approvazione non completata: " + error.message);
              approve.disabled = false;
            }
          });
          const reject = node("button", "Respingi", "btn warn");
          reject.type = "button";
          reject.addEventListener("click", async () => {
            const reason = prompt("Motivo del rifiuto (almeno 5 caratteri):", "");
            if (reason === null) return;
            reject.disabled = true;
            try {
              await adminAction({ action: "reject_document", document_id: document.id, reason });
              await loadDocuments();
              status("Documento respinto.");
            } catch (error) {
              status("Rifiuto non completato: " + error.message);
              reject.disabled = false;
            }
          });
          item.append(approve, reject);
        }
        target.append(item);
      });
    }

    async function loadSelectedWorkspace() {
      const workspace = selectedWorkspace();
      const moduleInput = $("knowledge-upload").elements.namedItem("module_key");
      const commercialEditor = $("commercial-config-json");
      const commercialCurrent = $("commercial-config-current");
      if (workspace && moduleInput && !moduleInput.value.trim()) moduleInput.value = workspace.workspace_key.slice(0, 64);
      if (commercialEditor) commercialEditor.value = workspace?.settings?.commercial ? JSON.stringify(workspace.settings.commercial, null, 2) : "";
      if (commercialCurrent) commercialCurrent.textContent = workspace?.settings?.commercial ? "Configurazione commerciale presente · " + workspace.name : (workspace ? "Configurazione commerciale non ancora impostata · " + workspace.name : "Seleziona un workspace.");
      if (!workspace) {
        state.memberships = [];
        state.partnerPermissions = [];
        state.leadAssignments = [];
        state.workspaceLeads = [];
        state.documents = [];
        state.prompts = [];
        state.criteria = [];
        renderWorkspaceReadiness();
        return;
      }
      await Promise.all([loadMemberships(), loadDocuments(), loadGovernance()]);
      await loadPartnerGovernance();
      renderWorkspaceReadiness();
    }

    function renderWorkspaceReadiness() {
      const target = $("workspace-readiness");
      if (!target) return;
      target.replaceChildren();
      const workspace = selectedWorkspace();
      if (!workspace) {
        target.textContent = "Seleziona un workspace.";
        return;
      }
      const checks = [];
      checks.push({ label: "Workspace attivo", ok: workspace.status === "active", detail: "Stato: " + workspace.status });
      let commercialOk = false;
      let commercialDetail = "Configurazione commerciale assente.";
      try {
        const normalizer = window.NEXTWAY_WORKSPACE_COMMERCIAL_CONFIG?.normalize;
        if (!normalizer) throw new Error("Validatore non caricato.");
        normalizer({
          commercial_config: workspace.settings?.commercial,
          workspace_key: workspace.workspace_key,
          partner_name: workspace.partner_name,
          workspace_name: workspace.name,
          market_country: workspace.market_country,
          language_code: workspace.language_code
        });
        commercialOk = true;
        commercialDetail = "Configurazione valida: 9 segmenti, criteri e query IT/EN.";
      } catch (error) {
        commercialDetail = error.message;
      }
      checks.push({ label: "Configurazione commerciale", ok: commercialOk, detail: commercialDetail });
      const activeMemberships = state.memberships.filter(item => item.membership_status === "active").length;
      checks.push({ label: "Membri attivi", ok: activeMemberships > 0, detail: activeMemberships + " membership attive." });
      const approvedDocuments = state.documents.filter(item => item.approval_status === "approved").length;
      checks.push({ label: "Knowledge Base", ok: approvedDocuments > 0, optional: true, detail: approvedDocuments + " documenti approvati; requisito consigliato, non blocca la ricerca prospect." });
      const activePrompts = state.prompts.filter(item => item.status === "active").length;
      const activeCriteria = state.criteria.filter(item => item.status === "active").length;
      checks.push({ label: "Istruzioni AI attive", ok: activePrompts > 0, optional: true, detail: activePrompts + " versioni attive." });
      checks.push({ label: "Criteri di qualificazione attivi", ok: activeCriteria > 0, optional: true, detail: activeCriteria + " versioni attive." });
      checks.forEach(check => {
        const line = node("p", undefined, "item");
        line.append(node("strong", (check.ok ? "OK · " : check.optional ? "DA PREPARARE · " : "BLOCCANTE · ") + check.label));
        line.append(node("span", check.detail, "muted"));
        target.append(line);
      });
      const blockers = checks.filter(check => !check.ok && !check.optional);
      const optional = checks.filter(check => !check.ok && check.optional);
      const summary = node("p", blockers.length ? "Ricerca non pronta: " + blockers.length + " prerequisiti bloccanti." : "Prerequisiti essenziali della ricerca soddisfatti. Nessuna attivazione è stata eseguita.");
      summary.style.fontWeight = "700";
      target.prepend(summary);
      if (optional.length) target.append(node("p", "Da completare per una configurazione più completa: " + optional.map(item => item.label).join(", ") + ".", "muted"));
    }

    $("prepare-zinzino-workspace").addEventListener("click", async () => {
      const button = $("prepare-zinzino-workspace");
      const target = $("zinzino-bootstrap-status");
      button.disabled = true;
      try {
        const [settingsResponse, dataResponse] = await Promise.all([
          fetch("/docs/companies/zinzino/workspace-commercial-settings.json", { cache: "no-store" }),
          fetch("/docs/companies/zinzino/commercial-base.v1.json", { cache: "no-store" })
        ]);
        if (!settingsResponse.ok) throw new Error("Modello Zinzino non disponibile (HTTP " + settingsResponse.status + ").");
        if (!dataResponse.ok) throw new Error("Base commerciale Zinzino non disponibile (HTTP " + dataResponse.status + ").");
        const [seed, commercialData] = await Promise.all([settingsResponse.json(), dataResponse.json()]);
        seed.commercial_data = commercialData;
        const normalizer = window.NEXTWAY_WORKSPACE_COMMERCIAL_CONFIG;
        if (!normalizer?.normalize) throw new Error("Validatore commerciale non caricato.");
        normalizer.normalize({
          workspace_key: "zinzino-italia",
          workspace_name: "Zinzino Italia",
          partner_name: "Zinzino",
          market_country: "Italia",
          language_code: "it",
          commercial_config: seed
        });
        const form = $("workspace-create");
        const set = (name, value) => { form.elements.namedItem(name).value = value; };
        set("name", "Zinzino Italia");
        set("workspace_key", "zinzino-italia");
        set("partner_name", "Zinzino");
        set("website_url", "https://www.zinzino.com/site/it/it-it/partnerweb");
        set("sector", "Benessere, nutrizione e vendita diretta");
        set("market_country", "Italia");
        set("language_code", "it");
        set("description", seed.company.positioning);
        set("profile_offering", seed.company.sector.join("\n"));
        set("profile_audiences", Object.keys(seed.search_queries.it).join("\n"));
        set("profile_discovery_terms", seed.brand_terms.join("\n"));
        set("profile_positioning", seed.company.positioning);
        state.pendingZinzinoSeed = seed;
        target.textContent = "Dati Zinzino e base commerciale Cliente/Partner validati e precompilati. Nessun workspace è stato ancora creato.";
      } catch (error) {
        state.pendingZinzinoSeed = null;
        target.textContent = "Preparazione non completata: " + error.message;
      } finally {
        button.disabled = false;
      }
    });

    $("load-zinzino-commercial-seed").addEventListener("click", async () => {
      const target = $("commercial-config-status");
      const button = $("load-zinzino-commercial-seed");
      button.disabled = true;
      try {
        const [settingsResponse, dataResponse] = await Promise.all([
          fetch("/docs/companies/zinzino/workspace-commercial-settings.json", { cache: "no-store" }),
          fetch("/docs/companies/zinzino/commercial-base.v1.json", { cache: "no-store" })
        ]);
        if (!settingsResponse.ok) throw new Error("File seed Zinzino non disponibile (HTTP " + settingsResponse.status + ").");
        if (!dataResponse.ok) throw new Error("Base commerciale Zinzino non disponibile (HTTP " + dataResponse.status + ").");
        const [seed, commercialData] = await Promise.all([settingsResponse.json(), dataResponse.json()]);
        seed.commercial_data = commercialData;
        const normalizer = window.NEXTWAY_WORKSPACE_COMMERCIAL_CONFIG;
        if (!normalizer?.normalize) throw new Error("Validatore della configurazione commerciale non caricato.");
        normalizer.normalize({
          workspace_key: "zinzino-italia",
          workspace_name: "Zinzino Italia",
          commercial_config: seed
        });
        $("commercial-config-json").value = JSON.stringify(seed, null, 2);
        target.textContent = "Modello di ricerca e base commerciale Cliente/Partner caricati. Non sono ancora stati salvati nel workspace.";
      } catch (error) {
        target.textContent = "Caricamento non riuscito: " + error.message;
      } finally {
        button.disabled = false;
      }
    });

    $("save-commercial-config").addEventListener("click", async () => {
      const button = $("save-commercial-config");
      const target = $("commercial-config-status");
      const workspace = selectedWorkspace();
      if (!workspace) { target.textContent = "Seleziona prima un workspace."; return; }
      button.disabled = true;
      try {
        const commercial = JSON.parse($("commercial-config-json").value || "{}");
        const normalizer = window.NEXTWAY_WORKSPACE_COMMERCIAL_CONFIG;
        if (!normalizer?.normalize) throw new Error("Validatore della configurazione commerciale non caricato.");
        const normalized = normalizer.normalize({
          workspace_id: workspace.id,
          workspace_key: workspace.workspace_key,
          workspace_name: workspace.name,
          partner_name: workspace.partner_name,
          market_country: workspace.market_country,
          language_code: workspace.language_code,
          commercial_config: commercial
        });
        const missingSegments = normalizer.segments.filter(segment => !normalized.searchModifiers[segment]?.length);
        if (missingSegments.length) throw new Error("Criteri mancanti per: " + missingSegments.join(", "));
        if (!confirm("Salvare la configurazione commerciale " + normalized.name + " nel workspace " + workspace.name + "?")) return;
        const settings = { ...(workspace.settings || {}), commercial };
        await adminAction({ action: "update_workspace", workspace_id: workspace.id, settings });
        await loadWorkspaces();
        target.textContent = "Configurazione commerciale salvata nel workspace " + workspace.name + (normalized.commercialData ? ". Base Cliente/Partner collegata; le regole saranno disponibili al prossimo caricamento." : ". La base commerciale strutturata non è inclusa.");
        status("Configurazione commerciale aggiornata.");
      } catch (error) {
        target.textContent = "Configurazione non salvata: " + error.message;
        status("Salvataggio configurazione commerciale non completato: " + error.message);
      } finally {
        button.disabled = false;
      }
    });

    $("workspace-create").addEventListener("submit", async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const values = Object.fromEntries(new FormData(form).entries());
      const lines = (value) => String(value || "").split(/\r?\n/).map((item) => item.trim()).filter(Boolean);
      values.settings = {
        profile_version: 1,
        offering: lines(values.profile_offering),
        audiences: lines(values.profile_audiences),
        discovery: { keywords: lines(values.profile_discovery_terms) },
        messaging: { approved_positioning: String(values.profile_positioning || "").trim() }
      };
      if (state.pendingZinzinoSeed) {
        if (values.workspace_key !== "zinzino-italia" || values.name !== "Zinzino Italia" ||
            values.market_country !== "Italia" || values.language_code !== "it") {
          status("Identità workspace modificata: prepara nuovamente il modello Zinzino prima della creazione.");
          return;
        }
        const normalizer = window.NEXTWAY_WORKSPACE_COMMERCIAL_CONFIG;
        if (!normalizer?.normalize) {
          status("Validatore commerciale non disponibile: workspace non creato.");
          return;
        }
        normalizer.normalize({
          workspace_key: values.workspace_key,
          workspace_name: values.name,
          partner_name: values.partner_name,
          market_country: values.market_country,
          language_code: values.language_code,
          commercial_config: state.pendingZinzinoSeed
        });
        if (!confirm("Creare Zinzino Italia in stato BOZZA con la configurazione commerciale Cliente/Partner già validata? Il workspace non verrà attivato e i calcoli compensi resteranno disabilitati.")) return;
        values.settings.commercial = state.pendingZinzinoSeed;
      }
      delete values.profile_offering;
      delete values.profile_audiences;
      delete values.profile_discovery_terms;
      delete values.profile_positioning;
      const button = form.querySelector('button[type="submit"]');
      button.disabled = true;
      try {
        const result = await adminAction({ action: "create_workspace", ...values });
        await loadWorkspaces();
        $("selected-workspace").value = result.workspace.id;
        await loadSelectedWorkspace();
        form.reset();
        state.pendingZinzinoSeed = null;
        $("zinzino-bootstrap-status").textContent = "Workspace creato in bozza. Configurazione commerciale già associata; verifica i dati prima di qualsiasi attivazione.";
        status("Workspace creato in bozza. Nessuna attivazione eseguita.");
      } catch (error) {
        status("Creazione workspace non completata: " + error.message);
      } finally {
        button.disabled = false;
      }
    });

    $("workspace-refresh").addEventListener("click", async () => {
      try { await loadWorkspaces(); } catch (error) { status("Elenco workspace non disponibile: " + error.message); }
    });
    $("profiles-refresh").addEventListener("click", async () => {
      try { await loadProfiles(); } catch (error) { status("Elenco profili non disponibile: " + error.message); }
    });
    $("profile-filter").addEventListener("input", renderProfiles);
    $("selected-workspace").addEventListener("change", async () => {
      try { await loadSelectedWorkspace(); } catch (error) { status("Dati workspace non disponibili: " + error.message); }
    });
    $("membership-save").addEventListener("click", async () => {
      const workspace = selectedWorkspace();
      const userId = $("member-profile").value;
      if (!workspace || !userId) {
        status("Seleziona un workspace e un profilo già registrato.");
        return;
      }
      const button = $("membership-save");
      button.disabled = true;
      try {
        await adminAction({
          action: "set_membership",
          workspace_id: workspace.id,
          user_id: userId,
          workspace_role: $("member-role").value,
          membership_status: $("member-status").value
        });
        await loadMemberships();
        status("Membership salvata. Nessuna email o invito è stato inviato.");
      } catch (error) {
        status("Membership non salvata: " + error.message);
      } finally {
        button.disabled = false;
      }
    });


    async function loadGovernance() {
      const workspace = selectedWorkspace();
      const promptsTarget = $("prompt-list");
      const criteriaTarget = $("criteria-list");
      promptsTarget.replaceChildren();
      criteriaTarget.replaceChildren();
      if (!workspace) {
        promptsTarget.append(node("p", "Seleziona un workspace."));
        criteriaTarget.append(node("p", "Seleziona un workspace."));
        return;
      }
      const [prompts, criteria] = await Promise.all([
        adminAction({ action: "list_prompts", workspace_id: workspace.id }),
        adminAction({ action: "list_criteria", workspace_id: workspace.id })
      ]);
      state.prompts = prompts.items || [];
      state.criteria = criteria.items || [];
      renderGovernanceItems(promptsTarget, state.prompts, "prompt");
      renderGovernanceItems(criteriaTarget, state.criteria, "criteria");
      renderWorkspaceReadiness();
      status("Istruzioni AI: " + state.prompts.length + " · Criteri: " + state.criteria.length + ".");
    }

    function renderGovernanceItems(target, items, kind) {
      target.replaceChildren();
      if (!items.length) {
        target.append(node("p", kind === "prompt" ? "Nessuna istruzione AI configurata." : "Nessun criterio di qualificazione configurato."));
        return;
      }
      items.forEach((item) => {
        const isPrompt = kind === "prompt";
        const itemKey = isPrompt ? item.prompt_key : item.criteria_key;
        const heading = node("strong", (isPrompt ? item.purpose : item.name) + " · v" + item.version);
        heading.append(node("span", item.status, "pill"));
        const row = node("div", undefined, "item");
        row.append(heading);
        row.append(node("p", "Chiave: " + itemKey + " · ID: " + item.id, "muted"));
        if (item.description) row.append(node("p", item.description));
        if (isPrompt && item.prompt_body) row.append(node("p", item.prompt_body.slice(0, 700) + (item.prompt_body.length > 700 ? "…" : ""), "muted"));
        if (item.status === "draft") {
          const activate = node("button", "Attiva versione", "btn");
          activate.type = "button";
          activate.addEventListener("click", async () => {
            if (!confirm("Attivare " + itemKey + " versione " + item.version + "? La versione attiva precedente sarà sostituita.")) return;
            activate.disabled = true;
            try {
              await adminAction({ action: isPrompt ? "activate_prompt" : "activate_criteria", item_id: item.id });
              await loadGovernance();
              status("Versione attivata.");
            } catch (error) {
              status("Attivazione non completata: " + error.message);
              activate.disabled = false;
            }
          });
          const archive = node("button", "Archivia bozza", "btn warn");
          archive.type = "button";
          archive.addEventListener("click", async () => {
            if (!confirm("Archiviare questa bozza?")) return;
            archive.disabled = true;
            try {
              await adminAction({ action: isPrompt ? "archive_prompt" : "archive_criteria", item_id: item.id });
              await loadGovernance();
            } catch (error) {
              status("Archiviazione non completata: " + error.message);
              archive.disabled = false;
            }
          });
          row.append(activate, archive);
        }
        target.append(row);
      });
    }

    $("prompt-create").addEventListener("submit", async (event) => {
      event.preventDefault();
      const workspace = selectedWorkspace();
      if (!workspace) { status("Seleziona prima un workspace."); return; }
      const form = event.currentTarget;
      const values = Object.fromEntries(new FormData(form).entries());
      values.version = Number(values.version);
      const button = form.querySelector('button[type="submit"]');
      button.disabled = true;
      try {
        await adminAction({ action: "save_prompt_draft", workspace_id: workspace.id, ...values });
        form.reset();
        form.elements.namedItem("version").value = "1";
        await loadGovernance();
        status("Bozza istruzione AI salvata. Non è attiva finché non la attivi.");
      } catch (error) {
        status("Bozza istruzione non salvata: " + error.message);
      } finally { button.disabled = false; }
    });

    $("criteria-create").addEventListener("submit", async (event) => {
      event.preventDefault();
      const workspace = selectedWorkspace();
      if (!workspace) { status("Seleziona prima un workspace."); return; }
      const form = event.currentTarget;
      const values = Object.fromEntries(new FormData(form).entries());
      values.version = Number(values.version);
      try {
        values.config = JSON.parse(values.config || "{}");
        if (!values.config || Array.isArray(values.config) || typeof values.config !== "object") throw new Error("La configurazione deve essere un oggetto JSON.");
      } catch (error) { status("Configurazione criteri non valida: " + error.message); return; }
      const button = form.querySelector('button[type="submit"]');
      button.disabled = true;
      try {
        await adminAction({ action: "save_criteria_draft", workspace_id: workspace.id, ...values });
        form.reset();
        form.elements.namedItem("version").value = "1";
        form.elements.namedItem("config").value = "{}";
        await loadGovernance();
        status("Bozza criteri salvata. Non è attiva finché non la attivi.");
      } catch (error) {
        status("Bozza criteri non salvata: " + error.message);
      } finally { button.disabled = false; }
    });

    $("governance-refresh").addEventListener("click", async () => {
      try { await loadGovernance(); } catch (error) { status("Istruzioni e criteri non disponibili: " + error.message); }
    });

    $("documents-refresh").addEventListener("click", async () => {
      try { await loadDocuments(); } catch (error) { status("Elenco documenti non disponibile: " + error.message); }
    });
    $("import-zinzino-knowledge").addEventListener("click", async () => {
      const button = $("import-zinzino-knowledge");
      const target = $("zinzino-knowledge-import-status");
      const workspace = selectedWorkspace();
      if (!workspace || workspace.workspace_key !== "zinzino-italia") {
        target.textContent = "Seleziona il workspace Zinzino Italia prima dell'importazione.";
        return;
      }
      if (workspace.status === "archived") {
        target.textContent = "Il workspace è archiviato: importazione non consentita.";
        return;
      }
      button.disabled = true;
      let processed = 0;
      let duplicates = 0;
      let pending = 0;
      try {
        target.textContent = "Verifica manifest e 7 documenti in corso…";
        const manifestResponse = await fetchWithTimeout("/docs/companies/zinzino/knowledge/import-manifest.v1.json", { cache: "no-store" }, "Manifesto Zinzino");
        if (!manifestResponse.ok) throw new Error("Manifesto di importazione non disponibile (HTTP " + manifestResponse.status + ").");
        const manifest = await manifestResponse.json();
        if (manifest.schema_version !== 1 || manifest.workspace_key !== "zinzino-italia" ||
            !["it", "en"].includes(manifest.language_code) ||
            manifest.import_policy?.approval_status !== "pending" ||
            manifest.import_policy?.deduplicate_by_content_sha256 !== true ||
            !Array.isArray(manifest.documents) || manifest.documents.length !== 7) {
          throw new Error("Manifesto Zinzino non valido o incompleto: attesi esattamente 7 documenti IT/EN.");
        }
        const documents = await Promise.all(manifest.documents.map(async (item) => {
          if (!/^[a-z0-9-]+\.md$/.test(item.file) ||
              !/^[a-z0-9][a-z0-9_-]{1,63}$/.test(item.module_key) ||
              item.source_type !== "training_material" || item.language_code && !["it", "en"].includes(item.language_code) ||
              typeof item.title !== "string" || !item.title.trim() ||
              typeof item.source_reference !== "string" || !/^https:\/\//.test(item.source_reference)) {
            throw new Error("Metadati non validi nel manifesto per " + String(item.file || "documento") + ".");
          }
          const response = await fetchWithTimeout("/docs/companies/zinzino/knowledge/" + item.file, { cache: "no-store" }, "Documento " + item.file);
          if (!response.ok) throw new Error("Documento " + item.file + " non disponibile (HTTP " + response.status + ").");
          const content = await response.text();
          if (!content.trim() || content.length > 500000) throw new Error("Contenuto vuoto o oltre il limite per " + item.file + ".");
          return { ...item, content };
        }));
        if (!confirm("Importare " + documents.length + " documenti nel workspace Zinzino Italia? I nuovi documenti resteranno pending e non saranno consultabili dall'AI fino all'approvazione amministrativa. I duplicati non verranno ricreati.")) return;

        const { c, s: initialSession } = await session();
        const cfg = cloud.getConfig();
        if (!initialSession?.access_token) throw new Error("Sessione amministrativa assente. Accedi nuovamente.");
        let accessToken = initialSession.access_token;
        const ingest = async (payload) => {
          const invoke = async () => fetchWithTimeout(cfg.url + "/functions/v1/nextway-knowledge-ingest", {
            method: "POST",
            headers: {
              "Authorization": "Bearer " + accessToken,
              "apikey": cfg.key,
              "Content-Type": "application/json"
            },
            body: JSON.stringify(payload)
          }, "Importazione " + payload.title);
          let response = await invoke();
          if (response.status === 401) {
            const { data, error } = await c.auth.refreshSession();
            if (error || !data?.session?.access_token) throw new Error("Sessione amministrativa scaduta. Accedi nuovamente.");
            accessToken = data.session.access_token;
            response = await invoke();
          }
          const result = await response.json().catch(() => ({}));
          if (!response.ok || !result.success) {
            throw new Error(result.error || ("Errore HTTP " + response.status + "."));
          }
          return result;
        };

        for (const item of documents) {
          const result = await ingest({
            workspace_id: workspace.id,
            module_key: item.module_key,
            title: item.title,
            source_type: item.source_type,
            language_code: item.language_code || manifest.language_code,
            source_reference: item.source_reference,
            version_label: item.version_label || null,
            valid_from: item.valid_from || null,
            valid_until: item.valid_until || null,
            content: item.content
          });
          processed += 1;
          if (result.duplicate) duplicates += 1;
          if (result.approval_status === "pending") pending += 1;
          target.textContent = "Importazione in corso: " + processed + "/" + documents.length + " · nuovi pending " + pending + " · duplicati " + duplicates + ".";
        }
        await loadDocuments();
        target.textContent = "Importazione completata: " + processed + " documenti esaminati · nuovi pending " + pending + " · duplicati " + duplicates + ". Nessun documento è stato approvato automaticamente.";
        status("Knowledge Base Zinzino importata in stato di revisione. Verifica i documenti prima di approvarli.");
      } catch (error) {
        try { await loadDocuments(); } catch (_) {}
        target.textContent = "Importazione interrotta dopo " + processed + " documenti · pending " + pending + " · duplicati " + duplicates + ". " + error.message + " Puoi ripetere: i duplicati vengono riconosciuti senza ricrearli.";
        status("Importazione Knowledge non completata integralmente: " + error.message);
      } finally {
        button.disabled = false;
      }
    });

    $("official-zinzino-import-form").addEventListener("submit", async (event) => {
      event.preventDefault();
      const workspace = selectedWorkspace();
      const target = $("official-zinzino-import-status");
      const form = event.currentTarget;
      const button = form.querySelector('button[type="submit"]');
      if (!workspace || workspace.workspace_key !== "zinzino-italia") {
        target.textContent = "Seleziona il workspace Zinzino Italia prima dell'importazione.";
        return;
      }
      if (workspace.status !== "active") {
        target.textContent = "Il workspace Zinzino Italia deve essere attivo.";
        return;
      }
      const values = new FormData(form);
      button.disabled = true;
      target.textContent = "Lettura della pagina ufficiale e ricerca dei PDF in corso…";
      try {
        const { c, s } = await session();
        if (!s?.access_token) throw new Error("Sessione amministrativa assente. Accedi nuovamente.");
        const cfg = cloud.getConfig();
        const invoke = async (accessToken) => fetchWithTimeout(cfg.url + "/functions/v1/nextway-knowledge-source-import", {
          method: "POST",
          headers: { "Authorization": "Bearer " + accessToken, "apikey": cfg.key, "Content-Type": "application/json" },
          body: JSON.stringify({
            workspace_id: workspace.id,
            module_key: workspace.workspace_key,
            product_url: String(values.get("product_url") || "").trim(),
            product_name: String(values.get("product_name") || "").trim(),
            language_code: String(values.get("language_code") || "it"),
            market_code: String(values.get("market_code") || "IT").trim(),
            audience_type: String(values.get("audience_type") || "both")
          })
        }, "Importazione documenti ufficiali");
        let response = await invoke(s.access_token);
        if (response.status === 401) {
          const { data, error } = await c.auth.refreshSession();
          if (error || !data?.session?.access_token) throw new Error("Sessione amministrativa scaduta. Accedi nuovamente.");
          response = await invoke(data.session.access_token);
        }
        const result = await response.json().catch(() => ({}));
        if (!response.ok || !result.success) throw new Error(result.error || ("Errore HTTP " + response.status + "."));
        await loadDocuments();
        const lines = [
          "Pagina ufficiale analizzata.",
          "PDF individuati: " + result.found,
          "Nuovi documenti caricati e indicizzati: " + result.imported,
          "Duplicati ignorati: " + result.duplicates
        ];
        (result.documents || []).forEach(item => {
          lines.push((item.status === "pending" ? "PENDING" : item.status === "duplicate" ? "DUPLICATO" : "ERRORE") +
            " · " + (item.title || "Documento") + (item.error ? " · " + item.error : ""));
        });
        if (result.truncated) lines.push("Limite di 10 PDF per esecuzione raggiunto: ripeti l'importazione per continuare.");
        lines.push("I nuovi documenti richiedono revisione e approvazione amministrativa.");
        target.textContent = lines.join("\n");
        status("Importazione dalla fonte ufficiale completata: " + result.imported + " nuovi documenti in revisione.");
      } catch (error) {
        target.textContent = "Importazione non completata: " + error.message;
        status("Importazione ufficiale Zinzino non completata: " + error.message);
      } finally {
        button.disabled = false;
      }
    });

    $("knowledge-upload").addEventListener("submit", async (event) => {
      event.preventDefault();
      const workspace = selectedWorkspace();
      if (!workspace) { status("Seleziona prima un workspace."); return; }
      const form = event.currentTarget;
      const values = new FormData(form);
      const file = values.get("file");
      if (!(file instanceof File) || !file.size) { status("Seleziona un file valido."); return; }
      values.append("workspace_id", workspace.id);
      const button = form.querySelector('button[type="submit"]');
      button.disabled = true;
      try {
        const { s } = await session();
        const cfg = cloud.getConfig();
        const response = await fetch(cfg.url + "/functions/v1/nextway-knowledge-upload", {
          method: "POST",
          headers: { "Authorization": "Bearer " + s.access_token, "apikey": cfg.key },
          body: values
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok || !result.success) throw new Error(result.error || ("Errore HTTP " + response.status + ". Verifica il deploy della funzione."));
        await loadDocuments();
        status(result.duplicate
          ? "Documento già presente: non è stato creato un duplicato."
          : "Documento caricato e indicizzato. Stato pending: richiede approvazione.");
        form.reset();
        const activeWorkspace = selectedWorkspace();
        if (activeWorkspace) form.elements.namedItem("module_key").value = activeWorkspace.workspace_key.slice(0, 64);
      } catch (error) {
        status("Caricamento non completato: " + error.message);
      } finally {
        button.disabled = false;
      }
    });

    $("video-material-form").addEventListener("submit", async (event) => {
      event.preventDefault();
      const workspace = selectedWorkspace();
      if (!workspace) { status("Seleziona prima un workspace."); return; }
      const form = event.currentTarget;
      const values = new FormData(form);
      const mediaUrl = String(values.get("media_url") || "").trim();
      if (!/^https:\/\//i.test(mediaUrl)) { status("Il collegamento video deve iniziare con https://."); return; }
      if (workspace.status === "archived") { status("Il workspace è archiviato: registrazione non consentita."); return; }
      const button = form.querySelector('button[type="submit"]');
      button.disabled = true;
      try {
        const { s } = await session();
        const cfg = cloud.getConfig();
        const title = String(values.get("title") || "").trim();
        const description = String(values.get("description") || "").trim();
        const response = await fetch(cfg.url + "/functions/v1/nextway-knowledge-ingest", {
          method: "POST",
          headers: { "Authorization": "Bearer " + s.access_token, "apikey": cfg.key, "Content-Type": "application/json" },
          body: JSON.stringify({
            workspace_id: workspace.id,
            module_key: String(values.get("module_key") || workspace.workspace_key.slice(0, 64)).trim(),
            title,
            source_type: "other",
            language_code: String(values.get("language_code") || "it"),
            source_reference: mediaUrl,
            material_kind: "video",
            product_name: String(values.get("product_name") || ""),
            topic_key: String(values.get("topic_key") || "video"),
            market_code: String(values.get("market_code") || ""),
            audience_type: String(values.get("audience_type") || "both"),
            media_url: mediaUrl,
            duration_seconds: values.get("duration_seconds") || null,
            rights_status: String(values.get("rights_status") || "unverified"),
            content: [title, description, "URL: " + mediaUrl].filter(Boolean).join("\n\n")
          })
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok || !result.success) throw new Error(result.error || ("Errore HTTP " + response.status));
        await loadDocuments();
        status(result.duplicate ? "Video già registrato: nessun duplicato creato." : "Video registrato in stato pending. Verifica i diritti e approva prima dell'uso.");
        form.reset();
        form.elements.namedItem("module_key").value = workspace.workspace_key.slice(0, 64);
      } catch (error) {
        status("Registrazione video non completata: " + error.message);
      } finally { button.disabled = false; }
    });

    $("knowledge-search").addEventListener("click", async () => {
      const workspace = selectedWorkspace();
      const query = $("knowledge-query").value.trim();
      if (!workspace || !query) { status("Seleziona un workspace e inserisci una query."); return; }
      const button = $("knowledge-search");
      button.disabled = true;
      try {
        const { c } = await session();
        const { data, error } = await c.rpc("nextway_search_knowledge", {
          p_workspace_id: workspace.id,
          p_query: query,
          p_module_key: $("knowledge-upload").elements.namedItem("module_key").value.trim() || workspace.workspace_key.slice(0, 64),
          p_language_code: $("knowledge-language").value === "en" ? "en" : "it",
          p_limit: 5
        });
        if (error) throw error;
        const target = $("knowledge-results");
        target.replaceChildren();
        const results = data || [];
        if (!results.length) target.append(node("p", "Nessun contenuto approvato trovato per questa query."));
        results.forEach((result) => {
          const item = node("div", undefined, "item");
          item.append(node("strong", result.document_title));
          item.append(node("p", result.content));
          item.append(node("p", "Modulo: " + result.module_key + " · Rilevanza: " + Number(result.relevance || 0).toFixed(3), "muted"));
          target.append(item);
        });
        status("Ricerca completata: " + results.length + " segmenti trovati.");
      } catch (error) {
        status("Ricerca Knowledge Base non riuscita: " + error.message);
      } finally {
        button.disabled = false;
      }
    });

    $("partner-permission-user")?.addEventListener("change", syncPartnerPermissionForm);

    $("partner-permissions-save")?.addEventListener("click", async () => {
      const workspace = selectedWorkspace();
      const userId = $("partner-permission-user").value;
      const statusTarget = $("partner-permissions-status");
      if (!workspace || !userId) { statusTarget.textContent = "Seleziona workspace e partner attivo."; return; }
      const monthlySearchLimit = Number($("partner-search-limit").value);
      const monthlyAiBudget = Number($("partner-ai-budget").value);
      if (!Number.isInteger(monthlySearchLimit) || monthlySearchLimit < 0 || monthlySearchLimit > 10000 ||
          !Number.isFinite(monthlyAiBudget) || monthlyAiBudget < 0 || monthlyAiBudget > 500) {
        statusTarget.textContent = "Limiti non validi: ricerche 0–10000, budget AI 0–500 USD.";
        return;
      }
      const button = $("partner-permissions-save");
      button.disabled = true;
      statusTarget.textContent = "Salvataggio autorizzazioni in corso…";
      try {
        await adminAction({
          action: "set_member_permissions",
          workspace_id: workspace.id,
          user_id: userId,
          can_search_leads: $("partner-can-search").checked,
          monthly_search_limit: monthlySearchLimit,
          can_use_ai_budget: $("partner-can-ai").checked,
          monthly_ai_budget_usd: monthlyAiBudget
        });
        await loadPartnerGovernance();
        statusTarget.textContent = "Autorizzazioni salvate. Le nuove regole sono applicate dal database.";
      } catch (error) {
        statusTarget.textContent = "Autorizzazioni non salvate: " + error.message;
      } finally { button.disabled = false; }
    });

    $("lead-assignment-save")?.addEventListener("click", async () => {
      const workspace = selectedWorkspace();
      const leadId = $("lead-assignment-lead").value;
      const userId = $("lead-assignment-user").value;
      if (!workspace || !leadId || !userId) { status(window.NEXTWAY_I18N?.translate("Seleziona workspace, Lead e partner attivo.") || "Seleziona workspace, Lead e partner attivo."); return; }
      const button = $("lead-assignment-save");
      button.disabled = true;
      try {
        await adminAction({
          action: "assign_lead",
          workspace_id: workspace.id,
          lead_id: leadId,
          assigned_to: userId,
          note: $("lead-assignment-note").value
        });
        $("lead-assignment-note").value = "";
        await loadPartnerGovernance();
        status(window.NEXTWAY_I18N?.translate("Lead assegnato. L'origine e la proprietà centrale sono rimaste invariate.") || "Lead assegnato. L'origine e la proprietà centrale sono rimaste invariate.");
      } catch (error) {
        status((window.NEXTWAY_I18N?.translate("Assegnazione non completata: ") || "Assegnazione non completata: ") + error.message);
      } finally { button.disabled = false; }
    });

    $("ai-budget-refresh")?.addEventListener("click", loadAiBudget);\n    $("openai-diagnostics-run")?.addEventListener("click", runOpenAiDiagnostics);

    (async () => {
      document.body.dataset.authCheck = "pending";
      try {
        await requirePlatformAdmin();
        document.body.dataset.authCheck = "authorized";
        await Promise.all([
          loadProfiles(),
          loadWorkspaces(),
          loadConversionRequests(),
          loadAiBudget()
        ]);
        status("Area amministrativa collegata. Sessione e ruolo platform_admin verificati.");
      } catch (error) {
        const message = error?.message || "Verifica dell'accesso non riuscita.";
        if (/sessione|accedi prima|autenticaz|jwt/i.test(message)) {
          location.replace(accessUrl);
          return;
        }
        showAuthGate(message);
      }
    })();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
