const { chromium } = require("playwright");
const assert = require("node:assert/strict");

const target = process.env.NEXTWAY_PREVIEW_URL;
if (!target) throw new Error("NEXTWAY_PREVIEW_URL non configurata");
const forbidden = /supabase\.co|openai\.com|api\.anthropic\.com|generativelanguage\.googleapis\.com|gmail\.googleapis\.com/i;

async function openPreview(browser, viewport, label) {
  const page = await browser.newPage({ viewport, isMobile: viewport.width < 600, hasTouch: viewport.width < 600 });
  const requests = [];
  const pageErrors = [];
  const consoleErrors = [];
  const storageWrites = [];
  page.on("request", request => requests.push(request.url()));
  await page.route("**/*", async route => {
    const requested = new URL(route.request().url());
    if (requested.hostname === "deploy-preview-152--misura-test-benessere.netlify.app") {
      const localUrl = "http://127.0.0.1:4173" + requested.pathname + requested.search;
      const response = await route.fetch({ url: localUrl });
      await route.fulfill({ response });
    } else {
      await route.continue();
    }
  });
  page.on("pageerror", error => pageErrors.push(error.message));
  page.on("console", message => { if (message.type() === "error") consoleErrors.push(message.text()); });
  await page.addInitScript(() => {
    window.__nextwayDemoStorageWrites = [];
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function(key, value) {
      window.__nextwayDemoStorageWrites.push(String(key));
      return original.call(this, key, value);
    };
  });

  let response;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      response = await page.goto(target, { waitUntil: "domcontentloaded", timeout: 10000 });
      if (response && response.status() === 200) break;
    } catch (error) {
      if (attempt === 11) throw error;
    }
    await page.waitForTimeout(5000);
  }
  assert.equal(response?.status(), 200, label + ": preview HTTP 200");
  await page.locator("#nw-demo-personal-connection").waitFor({ state: "visible", timeout: 30000 });

  const profile = page.locator("#nw-demo-personal-connection");
  assert.equal(await profile.getByText("Profilo personale e recapiti", { exact: true }).count(), 1);
  assert.equal(await profile.getByText("Connessione centrale", { exact: true }).count(), 1);
  assert.equal(await profile.getByText("NON CONNESSA · DEMO", { exact: true }).count(), 1);
  assert.equal(await profile.locator("input").count(), 7);
  assert.equal(await profile.locator("input").evaluateAll(nodes => nodes.every(node => node.readOnly)), true,
    label + ": i campi dimostrativi sono tutti in sola lettura");

  const unsafeEnabledButtons = await page.locator("button").evaluateAll(nodes =>
    nodes.filter(node => !node.closest(".crm-message-draft") && !node.disabled)
      .map(node => (node.textContent || "").trim()).filter(Boolean)
  );
  assert.deepEqual(unsafeEnabledButtons, [], label + ": nessun pulsante operativo esterno al generatore bozze");

  const enabledDataControls = await page.locator("input,select,textarea").evaluateAll(nodes =>
    nodes.filter(node => !node.closest(".crm-message-draft") &&
      !node.closest("#nw-demo-personal-connection") && !node.disabled)
      .map(node => node.id || node.name || node.tagName)
  );
  assert.deepEqual(enabledDataControls, [], label + ": campi e moduli operativi disabilitati");

  const globals = await page.evaluate(() => ({
    cloud: typeof window.NEXTWAY_CLOUD,
    supabase: typeof window.supabase
  }));
  assert.equal(globals.cloud, "undefined", label + ": API cloud non caricata");
  assert.equal(globals.supabase, "undefined", label + ": client Supabase non caricato");

  const draftToggle = page.locator(".crm-message-draft button").filter({ hasText: "Prepara messaggio" }).first();
  if (await draftToggle.count()) {
    await draftToggle.click();
    assert.equal(await draftToggle.evaluate(node => node.parentElement.querySelector("div").hidden), false,
      label + ": apertura locale della bozza");
  }

  await page.waitForTimeout(500);
  const unsafeRequests = requests.filter(url => forbidden.test(url));
  assert.deepEqual(unsafeRequests, [], label + ": nessuna richiesta verso servizi esterni o provider");
  const cloudRequests = requests.filter(url => /nextway-cloud\.js|nextway-profile\.js|supabase/i.test(url));
  assert.deepEqual(cloudRequests, [], label + ": nessun caricamento del cloud o del profilo reale");
  const writes = await page.evaluate(() => window.__nextwayDemoStorageWrites || []);
  assert.equal(writes.some(key => /nextway_ai_records|nextway_personal_profile|supabase/i.test(key)), false,
    label + ": nessuna scrittura di archivio o profilo");

  if (viewport.width < 600) {
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    assert.equal(overflow, false, "Mobile: nessuno scorrimento orizzontale globale");
  }

  const result = {
    label,
    httpStatus: response.status(),
    profilePanel: true,
    centralConnectionPanel: true,
    demoFieldsReadOnly: true,
    unsafeButtonsEnabled: unsafeEnabledButtons.length,
    enabledOperationalFields: enabledDataControls.length,
    cloudApiLoaded: globals.cloud !== "undefined",
    supabaseClientLoaded: globals.supabase !== "undefined",
    unsafeExternalRequests: unsafeRequests.length,
    cloudOrProfileRequests: cloudRequests.length,
    protectedStorageWrites: writes.filter(key => /nextway_ai_records|nextway_personal_profile|supabase/i.test(key)).length,
    pageErrors,
    consoleErrors
  };
  assert.deepEqual(pageErrors, [], label + ": nessun errore JavaScript");
  assert.deepEqual(consoleErrors, [], label + ": nessun errore console");
  await page.close();
  return result;
}

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-proxy-server"] });
  try {
    const desktop = await openPreview(browser, { width: 1440, height: 1000 }, "Desktop");
    const mobile = await openPreview(browser, { width: 390, height: 844 }, "Mobile");
    console.log(JSON.stringify({ result: "PASS", target, desktop, mobile }, null, 2));
  } catch (error) {
    console.error(JSON.stringify({ result: "FAIL", target, error: error.stack || error.message }, null, 2));
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();
