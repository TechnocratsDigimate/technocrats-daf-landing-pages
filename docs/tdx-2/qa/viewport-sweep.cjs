const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const BASE = 'http://127.0.0.1:3100';
const OUT = process.argv[2];
const pages = (process.argv[3] || '/').split(',');
const widths = (process.argv[4] || '390,768,1440,1920').split(',').map(Number);
const full = process.argv[5] === 'full';
(async () => {
  const b = await chromium.launch();
  const res = [];
  for (const path of pages) for (const w of widths) {
    const ctx = await b.newContext({ viewport: { width: w, height: w < 600 ? 844 : w < 1100 ? 1024 : 900 }, deviceScaleFactor: 1 });
    const pg = await ctx.newPage();
    const errs = [];
    pg.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 160)); });
    pg.on('pageerror', e => errs.push('PAGEERROR ' + e.message.slice(0, 160)));
    await pg.goto(BASE + path, { waitUntil: 'networkidle' });
    await pg.waitForTimeout(800);
    if (full) {
      const H = await pg.evaluate(() => document.body.scrollHeight);
      for (let y = 0; y < H; y += 400) { await pg.mouse.wheel(0, 400); await pg.waitForTimeout(70); }
      await pg.evaluate(() => window.scrollTo(0, 0));
      await pg.waitForTimeout(900);
    }
    const info = await pg.evaluate(() => {
      const h1 = document.querySelectorAll('h1');
      const hb = h1[0]?.getBoundingClientRect();
      const lh = h1[0] ? parseFloat(getComputedStyle(h1[0]).lineHeight) : 0;
      const cta = [...document.querySelectorAll('main a, main button')].find(e => e.getBoundingClientRect().height > 0);
      const main = document.querySelector('main');
      return {
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        h1count: h1.length,
        h1lines: hb && lh ? Math.round(hb.height / lh) : null,
        firstCtaBottom: cta ? Math.round(cta.getBoundingClientRect().bottom) : null,
        firstCtaText: cta?.textContent?.trim().slice(0, 40),
        vh: window.innerHeight,
        words: main ? main.innerText.split(/\s+/).filter(Boolean).length : 0,
        canonical: document.querySelector('link[rel=canonical]')?.href,
      };
    });
    const slug = (path === '/' ? 'home' : path.replace(/^\//, '').replace(/\//g, '_')) + '-' + w;
    await pg.screenshot({ path: `${OUT}/${slug}.jpg`, type: 'jpeg', quality: 70, fullPage: full });
    res.push({ path, w, ...info, errs });
    await ctx.close();
  }
  await b.close();
  console.log(JSON.stringify(res, null, 1));
})();
