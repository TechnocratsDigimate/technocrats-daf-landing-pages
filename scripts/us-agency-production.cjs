// Production smoke test for our own TDX forms. GA mode uses an internal browser, a simulated form response and restricted network access.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const names = ["white-label", "growth-audit", "case-study"];
const site = "https://technocratsdigimate.com";
async function check(key) {
  const context = await chromium.launchPersistentContext("", {
    channel: process.env.CHROME_CHANNEL || "chrome",
    headless: true,
    viewport: { width: key === "white-label" ? 1440 : 390, height: 890 },
  });
  const p = await context.newPage();
  const probe = process.env.TDX_CHECK_GA === "yes";
  if (probe) {
    await context.route("**/*", (route) => {
      const u = new URL(route.request().url());
      if (u.origin === site && u.pathname === "/api/leads")
        return route.fulfill({ status: 200, json: { ok: true } });
      if (route.request().method() !== "GET" && u.origin === site) return route.abort();
      if (
        u.origin === site ||
        [
          "www.googletagmanager.com",
          "analytics.google.com",
          "www.google-analytics.com",
          "region1.google-analytics.com",
        ].includes(u.hostname)
      )
        return route.continue();
      return route.abort();
    });
  }
  const events = [],
    errors = [];
  let eventId = "";
  p.on("pageerror", (err) => errors.push(err.name));
  p.on("response", (r) => {
    const u = new URL(r.url()),
      qs = u.searchParams;
    if (
      /(^|\.)(google-analytics\.com|analytics\.google\.com)$/.test(u.hostname) &&
      u.pathname.includes("collect")
    ) {
      for (const s of (r.request().postData() || "").split("\n")) {
        const x = new URLSearchParams(s),
          g = (k) => x.get(k) || qs.get(k);
        if (g("en")) events.push(["GA4", g("tid"), g("en"), r.status(), g("ep.form_name")]);
      }
    }
    if (u.hostname.endsWith(".facebook.com") && u.pathname.startsWith("/tr")) {
      const post = new URLSearchParams(r.request().postData() || ""),
        g = (k) => qs.get(k) || post.get(k);
      events.push(["Meta", g("id"), g("ev"), r.status(), g("eid") === eventId && !!eventId]);
    }
  });
  const $ = (s) => p.locator(s);
  p.setDefaultTimeout(15000);
  await context.addCookies([{ name: "td_internal", value: "1", url: site }]);
  const url =
    site +
    "/us-agencies/" +
    key +
    "?utm_source=tdx_qa&utm_medium=internal&utm_campaign=agency_launch_qa&utm_content=" +
    key;
  const r = await p.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 });
  console.log(key, r.status(), await p.title());
  assert.equal(r.status(), 200);
  await $(".af-hero").waitFor();
  await p.waitForTimeout(1100);
  assert.equal(events.length, 0, "tracking before consent");
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  const btns = await p.locator("button").allTextContents();
  const accept = btns.find((x) => /^accept all optional$/i.test(x.trim()));
  assert.ok(accept, "Expected the optional tracking prompt");
  await p.getByRole("button", { name: accept, exact: true }).click();
  await p.waitForTimeout(3000);
  if (key === "white-label") await $(".af-tabs button").last().click();
  if (key === "growth-audit") await $(".af-options button").nth(1).click();
  if (key === "case-study")
    console.log(
      "video seconds",
      await $("video").evaluate(async (v) => {
        v.muted = true;
        await v.play();
        v.pause();
        return v.duration;
      }),
    );
  await $(".af-hero .af-button").click();
  await $("select[name=role]").selectOption({ index: 1 });
  await $("select[name=country]").selectOption("United States");
  if (key === "case-study") await $("select[name=need]").selectOption({ index: 2 });
  await $("select[name=extra]").selectOption({ index: 1 });
  await $('button:has-text("Continue")').click();
  await $("[name=name]").waitFor();
  if (probe) {
    assert.ok(
      await p.evaluate(() =>
        window.dataLayer?.some((e) => e[0] === "set" && e[1]?.traffic_type === "internal"),
      ),
    );
    await $("[name=name]").fill("Internal QA");
    await $("[name=email]").fill("qa@agency.invalid");
    await $("[name=company]").fill("agency.invalid");
    await $("[name=timeline]").selectOption({ index: 1 });
    await $("[name=consent]").check();
    p.on("request", (r) => {
      if (r.url() === site + "/api/leads") eventId = r.postDataJSON().eventId;
    });
    const response = p.waitForResponse((r) => r.url() === site + "/api/leads", { timeout: 25000 });
    await $(".af-form button[type=submit]:visible").click();
    const res = await response;
    console.log("server", res.status(), (await res.json()).ok, "event suffix", eventId.slice(-7));
    const link = $('.af-form a[href*="calendly"]');
    await link.waitFor();
    const cal = new URL(await link.getAttribute("href"));
    assert.equal(cal.origin + cal.pathname, "https://calendly.com/punj-sunny/new-meeting");
    assert.equal(
      cal.searchParams.get("utm_content"),
      new URL(p.url()).searchParams.get("utm_content") || "us-agencies-" + key,
    );
    await p.route("https://calendly.com/**", (rt) => rt.abort());
    await link.click({ noWaitAfter: true });
  }
  await p.waitForTimeout(5200);
  console.log("events", JSON.stringify(events), "page errors", errors);
  if (probe) {
    for (const event of ["generate_lead", "us_agency_lead", "tdx_enquiry_submit", "tdx_booking_click"]) {
      assert.equal(
        events.filter((x) => x[1] === "G-BJE9N4D6Q2" && x[2] === event && x[3] === 204).length,
        1,
        event,
      );
    }
    console.log("PASS internal GA requests with simulated lead acknowledgement", key);
  }
  await context.close();
}
(async () => {
  for (const key of names.filter((x) => process.argv.slice(2).includes(x))) await check(key);
})().catch((e) => {
  console.error(e.message.slice(0, 340));
  process.exit(1);
});
