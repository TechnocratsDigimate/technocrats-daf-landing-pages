/* After npm run build. Use a local Playwright installation. No live external calls. */
const { chromium } = require("playwright");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const assert = require("node:assert/strict");
const http = require("node:http");
const path = require("node:path");
const fs = require("node:fs");
const { pathToFileURL } = require("node:url");
const captures = process.env.CAPTURE_DIR;
const keys = ["white-label", "growth-audit", "case-study"];
const events = [];
let reject = false;
const sink = http.createServer(async (req, res) => {
  let raw = "";
  for await (const chunk of req) raw += chunk;
  events.push(JSON.parse(raw));
  res.writeHead(200, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ ok: !reject }));
});
async function main() {
  let server, browser;
  try {
    sink.listen(0, "127.0.0.1");
    await once(sink, "listening");
    const addr = "http://127.0.0.1:39451";
    server = spawn(
      process.execPath,
      [require.resolve("next/dist/bin/next"), "start", "-H", "127.0.0.1", "-p", "39451"],
      {
        env: {
          ...process.env,
          TDX_DEPLOY_ENV: "staging",
          LEADS_QA_ISOLATION: "true",
          LEAD_WEBHOOK_URL_STAGING: "http://127.0.0.1:" + sink.address().port,
          LEAD_WEBHOOK_SECRET_STAGING: "",
          HUBSPOT_STAGING_PORTAL_ID: "",
          META_CAPI_STAGING_PIXEL_ID: "",
          NEXT_TELEMETRY_DISABLED: "1",
        },
      },
    );
    await new Promise((resolve, fail) => {
      const t = setTimeout(() => fail(new Error("server timeout")), 25000);
      server.stdout.on("data", (s) => {
        if (/ready in|ready on/i.test(String(s))) {
          clearTimeout(t);
          resolve();
        }
      });
      server.stderr.on("data", (s) => {
        if (/EADDRINUSE/.test(String(s))) fail(new Error("test port busy"));
      });
      server.on("exit", () => {
        clearTimeout(t);
        fail(new Error("test server stopped"));
      });
    });
    browser = await chromium.launch({ headless: true, channel: process.env.CHROME_CHANNEL || "chrome" });
    if (captures) fs.mkdirSync(captures, { recursive: true });
    const p = await browser.newPage();
    p.setDefaultTimeout(6000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(String(e)));
    await p.route("**/*", (route) => {
      const url = route.request().url();
      return url.startsWith(addr + "/") || url.startsWith("file:") || url.startsWith("data:")
        ? route.continue()
        : route.abort();
    });
    const css = (s) => p.locator(s);
    async function checkSize(key, w) {
      await p.setViewportSize({ width: w, height: w > 900 ? 900 : 845 });
      await p.evaluate(() => document.fonts.ready);
      assert.ok(
        await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        key + " overflow at " + w,
      );
      if (captures && [320, 390, 1440].includes(w))
        await p.screenshot({ path: path.join(captures, key + w + ".png"), fullPage: true });
    }
    async function fill(key) {
      assert.equal(await css(".af-form form").getAttribute("data-hs-do-not-collect"), "true");
      assert.equal(await css(".af-form form").getAttribute("id"), "tdx-" + key);
      if (key === "white-label") await css(".af-tabs button").last().click();
      if (key === "growth-audit") await css(".af-options button").nth(1).click();
      if (key === "case-study") {
        const duration = await css("video").evaluate(async (v) => {
          v.muted = true;
          await v.play();
          v.pause();
          return v.duration;
        });
        assert.ok(Math.abs(duration - 60) < 0.25);
      }
      await css(".af-hero .af-button").click();
      await css("select[name=role]").selectOption({ index: 1 });
      await css("select[name=country]").selectOption("United States");
      if (key === "case-study") await css("select[name=need]").selectOption({ index: 2 });
      else assert.equal(await css("select[name=need]").evaluate((s) => s.selectedIndex), 2);
      await css("select[name=extra]").selectOption({ index: 1 });
      await css('button:has-text("Continue")').click();
      await css("[name=name]").fill("Local QA");
      await css("[name=email]").fill("qa@agency.invalid");
      if (key === "growth-audit") {
        for (const [value, valid] of [["agency name", false], ["a@b.com", false], ["agency.com", true], ["https://agency.com/path?q=1", true]]) {
          await css("[name=company]").fill(value);
          assert.equal(await css("[name=company]").evaluate((el) => el.checkValidity()), valid, value);
        }
      }
      await css("[name=company]").fill("agency.invalid");
      await css(".af-back").click();
      await css('button:has-text("Continue")').click();
      assert.equal(await css("[name=company]").inputValue(), "agency.invalid");
      await css("[name=timeline]").selectOption({ index: 1 });
      const before = events.length;
      await css(".af-form button[type=submit]:visible").click();
      assert.equal(events.length, before);
      await css("[name=consent]").check();
    }
    for (const key of keys) {
      const accepted = key !== "growth-audit";
      await p.goto(
        addr +
          "/us-agencies/" +
          key +
          (key === "case-study" ? "" : "?utm_source=meta&utm_medium=paid_social&utm_campaign=tdx_qa&utm_content=creative_01"),
      );
      if (key === keys[0]) await p.getByRole("button", { name: "Accept all optional" }).click();
      await p.evaluate(
        (a) => {
          localStorage.setItem("td_tracking_consent", a);
          document.cookie = "td_tracking_consent=" + a + "; Path=/";
        },
        accepted ? "accepted" : "rejected",
      );
      await p.reload({ waitUntil: "networkidle" });
      for (const w of [1440, 768, 320, 390]) await checkSize(key, w);
      await fill(key);
      if (key === keys[0]) {
        reject = true;
        await css(".af-form button[type=submit]:visible").click();
        await css(".af-error").waitFor();
        assert.equal(await css('.af-form a[href*="calendly"]').count(), 0);
        assert.equal(
          await p.evaluate(() => window.dataLayer?.filter((x) => x.event === "lead_submitted").length || 0),
          0,
        );
        reject = false;
      }
      await css(".af-form button[type=submit]:visible").click();
      const link = css('.af-form a[href*="calendly"]');
      await link.waitFor();
      const url = new URL(await link.getAttribute("href"));
      assert.equal(url.pathname, "/punj-sunny/new-meeting");
      assert.equal(url.searchParams.get("utm_content"), !accepted ? null : key === "case-study" ? "us-agencies-case-study" : "creative_01");
      assert.ok(!url.search.includes("agency.invalid"));
      const lead = events.at(-1);
      assert.equal(lead.pagePath, "/us-agencies/" + key);
      assert.equal(lead.formType, "tdx_agency_enquiry");
      assert.equal(lead.answers.offer, key);
      assert.equal(lead.qaClass, "staging");
      assert.equal(lead.answers.fulfillment, "isolated");
      assert.ok(Math.abs(Date.now() - Date.parse(lead.answers.requestedAt)) < 60000);
      assert.equal(lead.utmContent, accepted && key !== "case-study" ? "creative_01" : "");
      assert.equal(lead.answers.marketingConsent, "not_given");
      if (key === keys[0]) assert.equal(events[0].requestId, events[1].requestId);
      assert.equal(
        await p.evaluate(() => window.dataLayer?.filter((x) => x.event === "lead_submitted").length || 0),
        accepted ? 1 : 0,
      );
      console.log("PASS", key, "layout, form, tracking permission, local receiver, booking link");
    }
    assert.equal(events.length, 4);
    const sample = events.at(-1);
    for (const bad of [
      { pagePath: "/us-agencies/growth-audit", answers: { ...sample.answers, offer: "growth-audit", businessName: "bad domain" } },
      { answers: { ...sample.answers, role: "" } },
      { consentStatus: "declined" },
      { formType: "tdx_business_enquiry" },
    ]) {
      const result = await fetch(addr + "/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...sample, ...bad }),
      });
      assert.equal(result.status, 400);
    }
    assert.equal(events.length, 4);
    console.log("PASS incomplete agency brief, declined contact consent and mismatched form blocked");
    if (process.argv[2]) {
      await p.goto(pathToFileURL(path.resolve(process.argv[2])).href);
      for (const key of keys) {
        await css('#review button[value="' + key + '"]').click();
        await css(".af-nav img").waitFor();
        await css(".af-nav img").evaluate((img) => img.decode());
        await checkSize("offline-" + key, 320);
        await fill(key);
        await css(".af-form button[type=submit]:visible").click();
        await css('.af-form a[href*="calendly"]').waitFor();
      }
      assert.equal(events.length, 4);
      console.log("PASS three simulated offline journeys");
    }
    assert.deepEqual(errors, []);
  } finally {
    if (browser) await browser.close();
    if (server) server.kill();
    sink.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
