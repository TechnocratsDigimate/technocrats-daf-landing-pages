// Start a local production build with TDX_DEPLOY_ENV=staging, LEADS_QA_ISOLATION=true
// and LEAD_WEBHOOK_URL_STAGING pointing at scripts/qa/mock-lead-receiver.mjs in v4 mode.
import assert from "node:assert/strict";

const port = Number(process.argv[2] || 3000);
const base = "http://127.0.0.1:" + port;
const get = path => fetch(base + path, {redirect:"error"});
const health = await (await get("/api/leads")).json();
assert.equal(health.deployEnv, "staging");
const page = await get("/contact");
assert.equal(page.status, 200);
assert.match(page.headers.get("content-security-policy"), /default-src 'self'/);
const html = await page.text();
assert.equal(html.match(/type="checkbox"/g)?.length, 1);
assert.doesNotMatch(html, / checked|googletagmanager|facebook\.net|hs-scripts|cookie|<dialog/i);
assert.match(html, /href="\/privacy-policy"/);
assert.match(html, /Share Your Details/);
for (const journey of ["business","agency","ai","strategic"]) {
  assert.match(await (await get("/contact?journey=" + journey)).text(), /Tell us what/);
}
const data = { name:"QA Contact", mobile:"+1 202 555 0189", consent:true };
async function post(answers) {
  return fetch(base + "/api/leads", {
    method:"POST", redirect:"error",
    headers: {"content-type":"application/json", cookie:"td_tracking_consent=accepted"},
    body: JSON.stringify({ formType:"tdx_visiting_card", answers }),
  });
}
for (const invalid of [{consent:false},{consent:"true"},{website:"spam"},{mobile:"123"},
  {interest:"spam"},{company:"=1+1"},{name:""},{email:"invalid"}]) {
  assert.equal((await post({...data,...invalid})).status, 400);
}
assert.equal((await (await post(data)).json()).ok, true);
assert.equal((await (await post(data)).json()).replayed, true);
assert.equal((await post(data)).status, 429);
console.log("Contact document, journeys, validation, duplicate and burst checks passed.");
