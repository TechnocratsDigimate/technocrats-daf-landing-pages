const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const cases = [
  { j: 'business', country: 'Canada', phone: '+1 416 555 0134', svc: 1 },
  { j: 'agency', country: 'United Kingdom', phone: '+44 20 7946 0958', svc: 1 },
  { j: 'ai', country: 'United Arab Emirates', phone: '+971 50 123 4567', svc: 1 },
  { j: 'strategic', country: 'India', phone: '98765 43210', svc: 1 },
];
(async () => {
  const b = await chromium.launch(); const out = [];
  for (const c of cases) {
    const p = await b.newPage({ viewport: { width: 390, height: 844 } });
    const reqs = []; p.on('request', r => { const u = r.url(); if (!u.startsWith('http://127.0.0.1')) reqs.push(u); });
    await p.goto(`http://127.0.0.1:3100/contact?journey=${c.j}&utm_source=qa&utm_campaign=tdx2-e2e`, { waitUntil: 'networkidle' });
    const f = p.locator('form').filter({ has: p.getByLabel('Full name') }).first();
    // validation check: submit empty
    await f.getByRole('button', { name: /continue/i }).click();
    const errCount = await f.locator('[aria-invalid=true]').count();
    await f.getByLabel('Full name').fill(`QA TEST ${c.j}`);
    await f.getByLabel('Work email').fill(`qa+${c.j}@technocratsdigimate.com`);
    await f.getByLabel('Company or website').fill('QA test, ignore');
    await f.getByLabel('Country').selectOption(c.country);
    await f.getByLabel('What do you need?').selectOption({ index: c.svc });
    await f.locator('input[type=checkbox]').check();
    await f.getByRole('button', { name: /continue/i }).click();
    const g = p.locator('form').filter({ has: p.getByLabel(/Phone or WhatsApp/) }).first();
    // bad phone first
    await g.getByLabel(/Phone or WhatsApp/).fill('12');
    await p.waitForTimeout(3200);
    await g.getByRole('button', { name: /send request/i }).click();
    const phoneErr = await g.getByLabel(/Phone or WhatsApp/).getAttribute('aria-invalid');
    await g.getByLabel(/Phone or WhatsApp/).fill(c.phone);
    const budget = g.locator('select').first(); const opts = await budget.locator('option').allTextContents();
    await budget.selectOption({ index: 1 });
    await g.getByLabel(/What should we know/).fill('Automated QA submission. Please ignore.');
    await g.getByRole('button', { name: /send request/i }).click();
    const ok = await p.getByText(/Your request is with our team/).waitFor({ timeout: 8000 }).then(() => true).catch(() => false);
    out.push({ journey: c.j, emptyErrors: errCount, badPhoneFlagged: phoneErr, budgetOptions: opts.slice(1, 4), success: ok, externalRequests: [...new Set(reqs.map(u => new URL(u).host))] });
    await p.close();
  }
  await b.close(); console.log(JSON.stringify(out, null, 1));
})();
