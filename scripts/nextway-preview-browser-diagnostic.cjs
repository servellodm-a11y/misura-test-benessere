const { chromium } = require("playwright");

const target = process.env.NEXTWAY_PREVIEW_URL;
if (!target) throw new Error("NEXTWAY_PREVIEW_URL non configurata");

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const consoleErrors = [];
  const pageErrors = [];
  const failedRequests = [];

  page.on("console", message => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
  page.on("pageerror", error => pageErrors.push(error.stack || error.message));
  page.on("requestfailed", request => failedRequests.push({
    url: request.url(),
    error: request.failure()?.errorText || "request failed"
  }));

  const report = { target, timestamp: new Date().toISOString(), checks: {}, consoleErrors, pageErrors, failedRequests };
  try {
    const response = await page.goto(target, { waitUntil: "domcontentloaded", timeout: 60000 });
    report.httpStatus = response?.status() ?? null;
    report.finalUrl = page.url();

    await page.waitForTimeout(2500);
    report.title = await page.title();
    report.cloudRootPresent = await page.locator("#nw-cloud").count() > 0;
    report.emailPresent = await page.locator("#nw-email").count() > 0;
    report.passwordPresent = await page.locator("#nw-password").count() > 0;

    for (const id of ["nw-email", "nw-password"]) {
      const locator = page.locator("#" + id);
      if (!(await locator.count())) {
        report.checks[id] = { ok: false, reason: "Elemento non presente nel DOM" };
        continue;
      }

      const before = await locator.evaluate(element => {
        const rect = element.getBoundingClientRect();
        const style = getComputedStyle(element);
        const x = Math.max(0, Math.min(innerWidth - 1, rect.left + rect.width / 2));
        const y = Math.max(0, Math.min(innerHeight - 1, rect.top + rect.height / 2));
        const top = document.elementFromPoint(x, y);
        return {
          tag: element.tagName,
          type: element.type,
          disabled: element.disabled,
          readOnly: element.readOnly,
          valueBefore: element.value,
          rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
          display: style.display,
          visibility: style.visibility,
          opacity: style.opacity,
          pointerEvents: style.pointerEvents,
          zIndex: style.zIndex,
          elementAtCenter: top ? {
            tag: top.tagName,
            id: top.id || null,
            className: typeof top.className === "string" ? top.className : null,
            sameElementOrChild: top === element || element.contains(top)
          } : null,
          outerHTML: element.outerHTML
        };
      });

      let interactionError = null;
      let valueAfter = null;
      try {
        await locator.click({ timeout: 10000 });
        await locator.fill(id === "nw-email" ? "preview-diagnostic@example.invalid" : "NEXTWAY-DIAGNOSTIC-NOT-A-REAL-PASSWORD");
        valueAfter = await locator.inputValue();
        await locator.fill("");
      } catch (error) {
        interactionError = error.message;
      }

      report.checks[id] = {
        ok: !interactionError && !!valueAfter,
        ...before,
        valueWasAccepted: !!valueAfter,
        interactionError
      };
    }

    report.result = report.httpStatus === 200 &&
      report.cloudRootPresent &&
      report.checks["nw-email"]?.ok &&
      report.checks["nw-password"]?.ok ? "PASS" : "FAIL";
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
