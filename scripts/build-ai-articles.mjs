// Builds the STEAL-001 AI visibility articles as static pages that share the
// TDX report design (page.css + report.css).
//
//   node scripts/build-ai-articles.mjs            publish approved articles to public/
//   node scripts/build-ai-articles.mjs --preview  render every article (drafts too) to
//                                                 .preview/ai-articles/ with noindex
//   node scripts/build-ai-articles.mjs --check    fail if public/ is out of sync with sources
//
// Draft protection: only status "approved" with datePublished, approvedBy and approvedOn
// is written to public/. A published page whose source returns to draft is removed.
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync, rmSync } from "node:fs";
import path from "node:path";

const SITE = "https://technocratsdigimate.com";
const SOURCE_DIR = "content/ai-visibility-articles";
const PREVIEW_DIR = ".preview/ai-articles";
const CTA_HREF = "/ai-visibility-pilot.html#request";
const CTA_LABEL = "Get My Free AI Visibility Snapshot";
const CSS = '<link rel="stylesheet" href="/assets/ai-visibility/page.css?v=20261205-3"><link rel="stylesheet" href="/assets/ai-visibility/report.css?v=20261205-3"><link rel="stylesheet" href="/assets/ai-visibility/article.css?v=20261208-1">';
// Paid self-serve option shown after the article body. It sits beside the free snapshot CTA
// (which stays inside the body); each article gets its own utm_content for attribution.
export const AUDIT_URL = "https://tdxlive.technocratsdigimate.com/ai-visibility-audit";
export const auditHref = (slug) => `${AUDIT_URL}?utm_source=technocratsdigimate&utm_medium=referral&utm_campaign=aiv_education&utm_content=${encodeURIComponent(slug.replace(/-/g, "_"))}_audit_cta`;
const auditCta = (slug) => `<aside class="article-audit" aria-labelledby="audit-cta-title"><p class="eyebrow">Paid option · $99 one-time</p><h2 id="audit-cta-title">Want a written audit of your own business?</h2><p>The TDX AI Visibility Audit checks 10 buyer-intent questions about your business on at least 2 AI platforms, compares you with up to 3 competitors, and delivers a prioritised PDF within 48 hours. One-time $99, no subscription.</p><p class="article-cta"><a class="button" href="${auditHref(slug)}" data-cta="article_audit">Get the $99 AI Visibility Audit</a></p><p class="fineprint">No guarantee of rankings, AI recommendations, traffic or revenue. Prefer to start free? The AI Visibility Snapshot above is still available.</p></aside>`;
// Consent-gated Meta Pixel + this page's cookie preference panel (same storage as the pilot).
const COOKIE_PANEL = '<section class="cookie-panel" id="cookie-panel" role="region" aria-label="Cookie preferences" hidden><div><h2>Your privacy choices</h2><p>Allow optional analytics and advertising measurement, including Meta Pixel. Nothing is sent to Meta unless you accept. Reading works either way. <a href="/privacy-policy">Privacy policy</a>.</p></div><div class="cookie-actions"><button type="button" data-consent="rejected">Reject optional</button><button type="button" data-consent="accepted">Accept optional</button></div></section>';
const pixelScript = (slug, h1) => `<script src="/assets/ai-visibility/aiv-pixel.js?v=20261208-1" data-aiv-content="${esc(slug)}" data-aiv-name="${esc(h1)}" defer></script>`;

const mode = process.argv.includes("--preview") ? "preview" : process.argv.includes("--check") ? "check" : "publish";
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const isApproved = (a) => a.status === "approved";
const fmtDate = (iso) => new Date(iso + "T00:00:00Z").toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });

export function loadArticles(dir = SOURCE_DIR) {
  return readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(readFileSync(path.join(dir, f), "utf8"))).sort((a, b) => a.order - b.order);
}

function validate(a) {
  const errors = [];
  for (const key of ["slug", "path", "h1", "seoTitle", "metaDescription", "author", "status", "body"]) if (!a[key]) errors.push(`${a.slug}: missing ${key}`);
  if (a.path !== `/${a.slug}.html`) errors.push(`${a.slug}: path must be /${a.slug}.html`);
  if (!["draft", "approved"].includes(a.status)) errors.push(`${a.slug}: status must be draft or approved`);
  if (!a.body.includes("{{cta}}")) errors.push(`${a.slug}: no AI Visibility Snapshot CTA`);
  if (a.metaDescription.length > 170) errors.push(`${a.slug}: meta description over 170 characters`);
  if (isApproved(a)) for (const key of ["datePublished", "dateModified", "approvedBy", "approvedOn"]) if (!/\S/.test(a[key] || "")) errors.push(`${a.slug}: approved article missing ${key}`);
  if (a.evidenceChecks) {
    // Every number in the original-research article must match the immutable evidence file.
    const ev = JSON.parse(readFileSync(a.evidenceChecks.evidenceFile, "utf8"));
    const actual = {
      questions: new Set(ev.entries.map((e) => e.promptId)).size,
      platforms: new Set(ev.entries.map((e) => e.platform)).size,
      collectedAnswers: ev.entries.length,
      tdxMentions: ev.entries.filter((e) => e.tdxMentioned).length,
      tdxCitations: ev.entries.filter((e) => e.tdxCited).length,
    };
    for (const [k, v] of Object.entries(actual)) if (a.evidenceChecks[k] !== v) errors.push(`${a.slug}: evidence ${k} is ${v}, article states ${a.evidenceChecks[k]}`);
    if (ev.measurementDate !== a.researchDate) errors.push(`${a.slug}: research date ${a.researchDate} != evidence ${ev.measurementDate}`);
  }
  if (a.expandedEvidenceChecks) {
    const ex = JSON.parse(readFileSync(a.expandedEvidenceChecks.evidenceFile, "utf8"));
    const obs = ex.observations;
    const actual = {
      questions: new Set(obs.map((o) => o.id)).size,
      collectedAnswers: obs.length,
      chatgptAnswers: obs.filter((o) => o.platform === "ChatGPT").length,
      perplexityAnswers: obs.filter((o) => o.platform === "Perplexity").length,
      tdxMentions: obs.filter((o) => o.brandMention).length,
      citationEligibleAnswers: obs.filter((o) => o.citationCaptureStatus === "captured_visible_links").length,
      tdxCitations: obs.filter((o) => o.brandDomainCitation === true).length,
    };
    for (const [k, v] of Object.entries(actual)) if (a.expandedEvidenceChecks[k] !== v) errors.push(`${a.slug}: expanded evidence ${k} is ${v}, article states ${a.expandedEvidenceChecks[k]}`);
  }
  return errors;
}

function inline(text) {
  return esc(text)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, href) => {
      const external = /^https?:\/\//.test(href) && !href.startsWith(SITE);
      return `<a href="${href}"${external ? ' rel="noopener" target="_blank"' : ""}>${label}${external ? '<span class="visually-hidden"> (opens in a new tab)</span>' : ""}</a>`;
    });
}

function renderBody(md) {
  const out = [];
  const blocks = md.trim().split(/\n\s*\n/);
  for (const block of blocks) {
    const lines = block.split("\n");
    if (block.trim() === "{{cta}}") out.push(`<p class="article-cta"><a class="button" href="${CTA_HREF}" data-cta="article">${CTA_LABEL}</a></p>`);
    else if (lines[0].startsWith("### ")) out.push(`<h3>${inline(lines[0].slice(4))}</h3>`);
    else if (lines[0].startsWith("## ")) { const t = lines[0].slice(3); out.push(`<h2 id="${t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}">${inline(t)}</h2>`); }
    else if (lines.every((l) => l.startsWith("* "))) out.push(`<ul>${lines.map((l) => `<li>${inline(l.slice(2))}</li>`).join("")}</ul>`);
    else if (lines.every((l) => l.startsWith("|"))) {
      const cells = (l) => l.split("|").slice(1, -1).map((c) => c.trim());
      const [head, , ...rows] = lines;
      out.push(`<div class="report-table"><table><thead><tr>${cells(head).map((c) => `<th scope="col">${inline(c)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => { const [first, ...rest] = cells(r); return `<tr><th scope="row">${inline(first)}</th>${rest.map((c) => `<td>${inline(c)}</td>`).join("")}</tr>`; }).join("")}</tbody></table></div>`);
    }
    else if (lines[0].startsWith("> ")) out.push(`<p class="fineprint article-disclaimer">${inline(lines.map((l) => l.replace(/^> /, "")).join(" "))}</p>`);
    else out.push(`<p>${inline(lines.join(" "))}</p>`);
  }
  return out.join("\n");
}

function render(a, all, { preview }) {
  const url = SITE + a.path;
  const related = all.filter((o) => o.slug !== a.slug && (preview || isApproved(o)));
  const published = isApproved(a);
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        "@id": `${url}#article`,
        headline: a.h1,
        description: a.metaDescription,
        url,
        mainEntityOfPage: { "@type": "WebPage", "@id": url },
        inLanguage: "en",
        ...(a.datePublished ? { datePublished: a.datePublished, dateModified: a.dateModified } : {}),
        author: { "@id": `${SITE}/#organization` },
        publisher: { "@id": `${SITE}/#organization` },
        isPartOf: { "@id": `${SITE}/#website` },
        image: `${SITE}/assets/ai-visibility/organic-guide.png`,
        keywords: [a.primaryKeyword, ...(a.secondaryKeywords || [])].join(", "),
        about: { "@id": `${SITE}/ai-visibility-pilot.html#service` },
        citation: (a.sources || []).map((s) => s.url),
      },
      { "@type": "Organization", "@id": `${SITE}/#organization`, name: "Technocrats Digimate", legalName: "Technocrats Digimate Pvt Ltd", url: SITE, logo: `${SITE}/assets/brand/logo-white.svg` },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: SITE },
          { "@type": "ListItem", position: 2, name: "AI Visibility", item: `${SITE}/ai-visibility` },
          { "@type": "ListItem", position: 3, name: a.h1, item: url },
        ],
      },
    ],
  };
  const byline = published
    ? `By <span>${esc(a.author)}</span> · Published <time datetime="${a.datePublished}">${fmtDate(a.datePublished)}</time>${a.dateModified !== a.datePublished ? ` · Updated <time datetime="${a.dateModified}">${fmtDate(a.dateModified)}</time>` : ""}`
    : `By <span>${esc(a.author)}</span> · <strong>Draft, not published</strong>`;
  const research = a.researchDate ? `<p class="article-meta">Research date: <time datetime="${a.researchDate}">${fmtDate(a.researchDate)}</time></p>` : "";
  const review = published ? `<p class="fineprint">Editorially approved for publication by ${esc(a.approvedBy)}${a.approverTitle ? `, ${esc(a.approverTitle)},` : ""} on ${fmtDate(a.approvedOn)}.</p>` : "";
  const sources = (a.sources || []).length ? `<section class="article-sources" aria-labelledby="sources-title"><h2 id="sources-title">Sources</h2><ul class="source-links">${a.sources.map((s) => `<li><a href="${s.url.replace(SITE, "")}"${s.url.startsWith(SITE) ? "" : ' rel="noopener" target="_blank"'}>${esc(s.title)}</a> · ${esc(s.publisher)}</li>`).join("")}</ul></section>` : "";
  const relatedHtml = `<nav class="article-related" aria-labelledby="related-title"><h2 id="related-title">Continue reading</h2><ul>${related.map((o) => `<li><a href="${o.path}">${esc(o.h1)}</a></li>`).join("")}<li><a href="/ai-visibility">AI Visibility hub: guides for US agencies</a></li><li><a href="/ai-visibility-self-assessment.html">TDX self-assessment evidence (5 December 2026)</a></li><li><a href="/ai-visibility-pilot.html#pricing">Snapshot, diagnostic and sprint pricing</a></li></ul></nav>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(a.seoTitle)}</title><meta name="description" content="${esc(a.metaDescription)}">${preview ? '<meta name="robots" content="noindex,nofollow">' : ""}<link rel="canonical" href="${url}"><meta property="og:type" content="article"><meta property="og:title" content="${esc(a.seoTitle)}"><meta property="og:description" content="${esc(a.metaDescription)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${SITE}/assets/ai-visibility/organic-guide.png"><meta name="twitter:card" content="summary_large_image"><link rel="icon" href="/assets/brand/favicon.png.svg">${CSS}<script type="application/ld+json">${JSON.stringify(schema).replace(/</g, "\\u003c")}</script><script defer src="/assets/td-attribution.js?v=1"></script><script src="/assets/ai-visibility/article.js?v=20261205-1" defer></script>${pixelScript(a.slug, a.h1)}</head><body><a class="skip-link" href="#article-main">Skip to article</a><div class="page-shell report-shell">${preview && !published ? '<p class="draft-banner" role="note">DRAFT PREVIEW · not published · noindex</p>' : ""}<header class="wrap report-nav"><a class="brand" href="/ai-visibility-pilot.html"><span class="wordmark">TD<span>X</span></span><span class="brand-name">AI Visibility</span></a><a href="${CTA_HREF}" data-cta="article_header">${CTA_LABEL}</a></header><main id="article-main" class="wrap"><nav class="article-breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/ai-visibility">AI Visibility</a> / <span aria-current="page">${esc(a.h1)}</span></nav><article class="article-body"><header class="report-hero article-hero"><p class="eyebrow">${esc(a.eyebrow)}</p><h1>${esc(a.h1)}</h1><p class="article-meta">${byline}</p>${research}</header>${renderBody(a.body)}${auditCta(a.slug)}${sources}${review}</article>${relatedHtml}</main><footer class="wrap"><p class="fineprint">Technocrats Digimate Pvt Ltd · TDX AI Visibility · No guarantee of rankings, AI recommendations, traffic or revenue. <a href="/ai-visibility">AI Visibility hub</a> · <a href="/privacy-policy">Privacy</a> · <a href="/ai-visibility-pilot.html#terms">Terms</a> · <button id="cookie-preferences" class="link-button" type="button" hidden>Cookie preferences</button></p></footer></div>${COOKIE_PANEL}</body></html>\n`;
}

const articles = loadArticles();
const errors = articles.flatMap(validate);
if (new Set(articles.map((a) => a.slug)).size !== articles.length) errors.push("duplicate slug");
if (errors.length) { console.error(errors.join("\n")); process.exit(1); }

if (mode === "preview") {
  mkdirSync(PREVIEW_DIR, { recursive: true });
  for (const a of articles) writeFileSync(path.join(PREVIEW_DIR, `${a.slug}.html`), render(a, articles, { preview: true }));
  console.log(`Preview: ${articles.length} article(s) in ${PREVIEW_DIR}/ (noindex, not deployed).`);
} else {
  const drift = [];
  for (const a of articles) {
    const file = path.join("public", `${a.slug}.html`);
    if (isApproved(a)) {
      const html = render(a, articles, { preview: false });
      if (mode === "check") { if (!existsSync(file) || readFileSync(file, "utf8") !== html) drift.push(`${file} is not up to date`); }
      else writeFileSync(file, html);
    } else if (existsSync(file)) {
      if (mode === "check") drift.push(`${file} exists but its source is ${a.status}`);
      else rmSync(file);
    }
  }
  if (drift.length) { console.error(drift.join("\n") + "\nRun: node scripts/build-ai-articles.mjs"); process.exit(1); }
  const live = articles.filter(isApproved).map((a) => a.path);
  console.log(`${mode === "check" ? "Checked" : "Published"}: ${live.length ? live.join(", ") : "no approved articles"}; ${articles.length - live.length} draft(s) withheld.`);
}
