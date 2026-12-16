const { chromium } = require("playwright");

const target = process.env.NEXTWAY_PREVIEW_URL;
if (!target) throw new Error("NEXTWAY_PREVIEW_URL non configurata");

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const report = { target, checks: {}, consoleErrors: [], pageErrors: [], failedRequests: [] };
  page.on("console", message => { if (message.type() === "error") report.consoleErrors.push(message.text()); });
  page.on("pageerror", error => report.pageErrors.push(error.stack || error.message));
  page.on("requestfailed", request => report.failedRequests.push({ url: request.url(), error: request.failure()?.errorText || "request failed" }));

  try {
    const response = await page.goto(target, { waitUntil: "domcontentloaded", timeout: 60000 });
    report.httpStatus = response?.status() ?? null;
    report.finalUrl = page.url();
    await page.waitForTimeout(5000);

    report.runtime = await page.evaluate(() => ({
      readyState: document.readyState,
      documentVisibility: document.visibilityState,
      demoMode: typeof NEXTWAY_DEMO_MODE === "boolean" ? NEXTWAY_DEMO_MODE : null,
      cloudApiLoaded: !!window.NEXTWAY_CLOUD,
      supabaseLoaded: !!window.supabase,
      mainScriptCount: [...document.scripts].filter(s => !s.type || s.type === "text/javascript").length,
      buttonCount: document.querySelectorAll("button").length,
      disabledButtons: [...document.querySelectorAll("button")].filter(b => b.disabled).map(b => ({ id: b.id, text: b.innerText.trim().slice(0, 70) })),
      visibleButtons: [...document.querySelectorAll("button")].filter(b => {
        const r = b.getBoundingClientRect(), s = getComputedStyle(b);
        return r.width > 0 && r.height > 0 && s.display !== "none" && s.visibility !== "hidden";
      }).length
    }));

    const reset = page.locator("#resetLeadFilters");
    report.checks.resetButtonPresent = await reset.count() === 1;
    report.checks.resetButtonEnabled = report.checks.resetButtonPresent && await reset.isEnabled();
    if (report.checks.resetButtonEnabled) {
      await reset.click();
      report.checks.resetButtonResponds = await page.locator("#priorityFeedback").innerText().then(t => t.includes("Filtri azzerati"));
    } else {
      report.checks.resetButtonResponds = false;
    }

    const priority = page.locator("#showVerifyHigh");
    report.checks.priorityButtonPresent = await priority.count() === 1;
    report.checks.priorityButtonEnabled = report.checks.priorityButtonPresent && await priority.isEnabled();
    if (report.checks.priorityButtonEnabled) {
      await priority.click();
      report.checks.priorityButtonResponds = await page.locator("#priorityFeedback").innerText().then(t => t.includes("Lead con priorità alta visualizzati"));
    } else {
      report.checks.priorityButtonResponds = false;
    }

    const formDetails = page.locator("details.nw-form-disclosure");
    report.checks.formDisclosurePresent = await formDetails.count() === 1;
    if (report.checks.formDisclosurePresent) {
      const wasOpen = await formDetails.evaluate(e => e.open);
      await formDetails.locator(":scope > summary").click();
      report.checks.formDisclosureResponds = await formDetails.evaluate(e => e.open) !== wasOpen;
    } else report.checks.formDisclosureResponds = false;

    await page.evaluate(() => {
      activeOwnerId = "affe0493-41c8-469a-bca-bca0-d359a6d1b51a";
      data = [{
        id: "a2492edb-ebf3-4ad9-aa26-608652bae485", is_test: true,
        name: "Martina Rossi · TEST COLLAUDO", profession: "Networker",
        company_brand: "Studio dimostrativo", location: "Milano",
        category: "potential_partner", partner_type: "networkers",
        commercial_audience: "partner", source: "Contenuto fittizio di collaudo",
        url: "https://example.invalid/martina-rossi/post-demo",
        evidence: "Contenuto fittizio per test tecnico.", status: "Verificato",
        identity_check: "confirmed", verified_at: "2026-12-16",
        category_manual_confirmed: true, qualification: "Da approfondire",
        fit: 0, activity: 0, presence: 0, interest: 0, approach: 0,
        notes: "[NEXTWAY_MESSAGE_TEST_FIXTURE_V1] [NEXTWAY_PROSPECT_METADATA_V1]"
      }, {
        id: "ee89a9fa-e125-4c2e-b0fe-8f73f1ca543f", is_test: true,
        name: "Luca Bianchi · TEST COLLAUDO", profession: "Professione non verificata",
        company_brand: "Studio dimostrativo", location: "Milano",
        category: "final_customer", partner_type: "",
        commercial_audience: "", source: "Contenuto fittizio di collaudo",
        url: "https://example.invalid/luca-bianchi/post-demo",
        evidence: "Contenuto fittizio per test tecnico.", status: "Da verificare",
        identity_check: "pending", verified_at: "",
        category_manual_confirmed: false, qualification: "Da approfondire",
        fit: 0, activity: 0, presence: 0, interest: 0, approach: 0,
        notes: "[NEXTWAY_MESSAGE_TEST_FIXTURE_V1] [NEXTWAY_PROSPECT_METADATA_V1]"
      }];
      resetLeadFilterValues();
      document.getElementById("cat").value = "final_customer";
      draw();
    });
    report.checks.leadMessageDraftsRendered = await page.locator("#records .crm-message-draft").count() === 1;
    report.checks.optionalProfessionalBioToggle = await page.locator("#records .crm-message-draft label").filter({ hasText: "Includi la mia presentazione professionale nella bozza" }).count() === 1;
    const martinaRosterLink = page.locator("#leadRosterList a").filter({ hasText: "Apri scheda" }).first();
    report.checks.rosterLinkPresent = await martinaRosterLink.count() > 0;
    report.checks.rosterTargetInitiallyFilteredOut = await page.locator("#records #nextway-lead-a2492edb-ebf3-4ad9-aa26-608652bae485").count() === 0;
    if (report.checks.rosterLinkPresent) {
      await page.locator("#leadRosterList").getByText("Martina Rossi · TEST COLLAUDO").locator("..").locator("..").getByText("Apri scheda").click();
      report.checks.rosterLinkOpensFilteredLead = await page.locator("#records #nextway-lead-a2492edb-ebf3-4ad9-aa26-608652bae485").count() === 1;
      report.checks.rosterLinkSetsTargetHash = page.url().endsWith("#nextway-lead-a2492edb-ebf3-4ad9-aa26-608652bae485");
      report.checks.bothLeadDraftsRenderedAfterOpen = await page.locator("#records .crm-message-draft").count() === 2;
      report.checks.optionalBioToggleAvailableForBoth = await page.locator("#records .crm-message-draft label").filter({ hasText: "Includi la mia presentazione professionale nella bozza" }).count() === 2;

      await page.evaluate(() => {
        window.NEXTWAY_CLOUD.getPersonalProfile = async () => ({
          display_name: "Domenico Servello",
          professional_role: "Consulente",
          organization_name: "NEXTWAY",
          message_signature: "Firma di collaudo NEXTWAY",
          professional_bio: "Presentazione professionale di collaudo NEXTWAY"
        });
      });
      const verifiedDraft = page.locator("#records .crm-message-draft").first();
      await verifiedDraft.getByRole("button", { name: "Prepara messaggio" }).click();
      const draftOutput = verifiedDraft.locator("textarea").first();
      await page.waitForFunction(() => document.querySelector("#records .crm-message-draft textarea")?.value.includes("Firma di collaudo NEXTWAY"), { timeout: 5000 });
      const defaultDraftText = await draftOutput.inputValue();
      report.checks.profileSignatureIncludedByDefault = defaultDraftText.includes("Firma di collaudo NEXTWAY");
      report.checks.legacyProfessionalDescriptorExcludedByDefault = !defaultDraftText.includes("Consulente · NEXTWAY");
      report.checks.professionalBioExcludedByDefault = !defaultDraftText.includes("Presentazione professionale di collaudo NEXTWAY");
      await verifiedDraft.locator('input[type="checkbox"]').nth(2).check();
      await page.waitForFunction(() => document.querySelector("#records .crm-message-draft textarea")?.value.includes("Presentazione professionale di collaudo NEXTWAY"), { timeout: 5000 });
      report.checks.professionalBioIncludedOnlyAfterOptIn = (await draftOutput.inputValue()).includes("Presentazione professionale di collaudo NEXTWAY");
    } else {
      report.checks.rosterLinkOpensFilteredLead = false;
      report.checks.rosterLinkSetsTargetHash = false;
    }

    const required = ["resetButtonPresent","resetButtonEnabled","resetButtonResponds","priorityButtonPresent","priorityButtonEnabled","priorityButtonResponds","formDisclosurePresent","formDisclosureResponds","rosterLinkPresent","rosterTargetInitiallyFilteredOut","rosterLinkOpensFilteredLead","rosterLinkSetsTargetHash","leadMessageDraftsRendered","optionalProfessionalBioToggle","bothLeadDraftsRenderedAfterOpen","optionalBioToggleAvailableForBoth","profileSignatureIncludedByDefault","legacyProfessionalDescriptorExcludedByDefault","professionalBioExcludedByDefault","professionalBioIncludedOnlyAfterOptIn"];
    report.result = report.httpStatus === 200 &&
      required.every(k => report.checks[k]) &&
      report.pageErrors.length === 0 ? "PASS" : "FAIL";
    console.log(JSON.stringify(report, null, 2));
    if (report.result !== "PASS") process.exitCode = 1;
  } catch (error) {
    report.result = "ERROR";
    report.fatalError = error.stack || error.message;
    console.log(JSON.stringify(report, null, 2));
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();
