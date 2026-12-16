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
      readyState: document.readyState,\n      documentVisibility: document.visibilityState,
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

    const required = ["resetButtonPresent","resetButtonEnabled","resetButtonResponds","priorityButtonPresent","priorityButtonEnabled","priorityButtonResponds","formDisclosurePresent","formDisclosureResponds"];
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
