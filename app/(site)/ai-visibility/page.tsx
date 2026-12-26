import type { Metadata } from "next";
import Link from "next/link";
import { getAllPosts } from "@/lib/blog/posts";
import { getPublishedAiArticles, getSupersededPaths } from "@/lib/ai-visibility-articles";
import { AiVisibilityPixel } from "@/components/ai-visibility/AiVisibilityPixel";
import { AuditCta } from "@/components/ai-visibility/AuditCta";

export const metadata: Metadata = {
  title: "AI Visibility for US Agencies: AEO, GEO & Audit Guides | TDX",
  description: "Evidence-led AI visibility guidance for US agencies: white-label AEO and GEO, audit methodology, pricing and TDX's genuine self-assessment.",
  alternates: { canonical: "https://technocratsdigimate.com/ai-visibility" },
  openGraph: { title: "AI Visibility for US Agencies | TDX", description: "Choose a useful next step with real evidence, clear service scope and transparent measurement.", url: "https://technocratsdigimate.com/ai-visibility", type: "website" },
};

const SITE = "https://technocratsdigimate.com";

const buyerQuestions: Array<{ question: string; answer: string; href: string; linkText: string }> = [
  {
    question: "How do I choose an AI visibility agency?",
    answer: "Choose an agency that can show repeatable, non-branded buyer prompts, dated evidence, page-level fixes and a reporting definition for mentions and citations. Ask for an initial baseline before paying for content or outreach; never treat guaranteed AI rankings as credible.",
    href: "/ai-visibility-self-assessment.html",
    linkText: "Review the TDX baseline and measurement limitations",
  },
  {
    question: "How can I measure AI visibility changes after content edits?",
    answer: "Record the original page, prompt, platform, locale and answer, then repeat the same sample after the edit and after the page is recrawled. Report mentions and citations separately as a fraction of valid responses. Use referral sessions and qualified enquiries as separate commercial metrics, not as proof of causation.",
    href: "/free-growth-audit",
    linkText: "Discuss the wider growth measurement audit",
  },
  {
    question: "How can I check whether ChatGPT recommends my business?",
    answer: "Write the questions a real buyer would ask without naming your brand, run each one in a fresh session, and save the full answer, date, platform and any cited links. Count an answer as a mention only when it names your business, and as a citation only when it links to your domain. One run is a snapshot, not a ranking.",
    href: "/blog/ai-visibility-audit-mentions-citations",
    linkText: "Read the step-by-step audit method",
  },
  {
    question: "What is the difference between SEO, AEO and GEO?",
    answer: "SEO improves how pages are crawled, indexed and ranked in search results. AEO (answer engine optimization) and GEO (generative engine optimization) focus on whether AI-generated answers mention or cite a brand. They share the same foundations: accessible pages, clear entity information and genuine supporting evidence.",
    href: "/blog/seo-vs-aeo-vs-geo-agency-pricing",
    linkText: "Compare scope and typical costs",
  },
  {
    question: "Can my agency offer AI visibility services under its own brand?",
    answer: "Yes, with your client's authorization to assess their public website. You keep the client relationship. Agency branding, methodology attribution and contact arrangements are agreed in writing before any paid deliverable.",
    href: "/white-label-aeo-geo-services.html",
    linkText: "Read the white-label buying guide",
  },
  {
    question: "What does the free AI Visibility Snapshot include?",
    answer: "One website and US market, five buyer-intent prompts on up to two accessible platforms, and an evidence summary with three priorities. Requests are reviewed for fit and capacity, and scope and timing are confirmed by email. No card and no required call.",
    href: "/ai-visibility-pilot.html#pricing",
    linkText: "See every offer and what it includes",
  },
  {
    question: "Can anyone guarantee that AI assistants will recommend my business?",
    answer: "No. AI answers change between sessions, models and locations, and no provider controls them. A credible service states what was measured, what was not, and what will be changed. TDX does not guarantee rankings, AI mentions, citations, traffic or revenue.",
    href: "/ai-visibility-self-assessment.html",
    linkText: "See how we report our own result",
  },
];

export default function AIVisibilityHub() {
  const superseded = getSupersededPaths();
  const articles = getPublishedAiArticles();
  // Point hub answers at the replacement article once one is published.
  const replacement = new Map(articles.flatMap(article => article.supersedes ? [[article.supersedes, article.path] as const] : []));
  const questions = buyerQuestions.map(item => ({ ...item, href: replacement.get(item.href) ?? item.href }));
  const guides = getAllPosts().filter(post => post.category === "AI Visibility" && !superseded.has(`/blog/${post.slug}`));
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${SITE}/ai-visibility#webpage`,
        url: `${SITE}/ai-visibility`,
        name: "AI Visibility for US Agencies: AEO, GEO & Audit Guides",
        description: "Evidence-led AI visibility guidance for US agencies: white-label AEO and GEO, audit methodology, pricing and TDX's genuine self-assessment.",
        inLanguage: "en",
        isPartOf: { "@id": `${SITE}/#website` },
        publisher: { "@id": `${SITE}/#organization` },
        about: { "@id": `${SITE}/ai-visibility-pilot.html#service` },
        mainEntity: {
          "@type": "ItemList",
          itemListElement: [
            ...articles.map(article => ({ url: `${SITE}${article.path}`, name: article.h1 })),
            ...guides.map(post => ({ url: `${SITE}/blog/${post.slug}`, name: post.title })),
          ].map((item, index) => ({ "@type": "ListItem", position: index + 1, ...item })),
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: SITE },
          { "@type": "ListItem", position: 2, name: "AI Visibility", item: `${SITE}/ai-visibility` },
        ],
      },
    ],
  };
  return <div className="pt-[68px]"><div className="min-h-screen bg-white text-ink">
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
    <div className="mx-auto max-w-[1120px] px-5 pb-20 pt-12 md:px-8 md:pt-16">
      <nav aria-label="Breadcrumb" className="mb-7 text-sm"><Link className="underline" href="/">Home</Link> / AI Visibility</nav>
      <section className="rounded-3xl border border-line bg-mist p-7 md:p-12">
        <p className="text-sm font-bold uppercase tracking-widest text-ink/80">TDX / AI VISIBILITY FOR AGENCIES</p>
        <h1 className="mt-4 max-w-3xl text-4xl font-bold leading-tight md:text-5xl">AI visibility agency services, measured with evidence.</h1>
        <p className="mt-5 max-w-2xl text-lg leading-8 text-ink/80">Practical guides for US agency owners comparing white-label AEO and GEO services, auditing client visibility and choosing a scoped improvement.</p>
        <Link className="mt-7 inline-flex min-h-12 items-center rounded-xl bg-ink px-6 py-3 text-center font-bold text-white hover:bg-black focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4" href="/ai-visibility-pilot.html#request">Get My Free AI Visibility Snapshot</Link>
        <p className="mt-3 text-sm text-ink/80">No card. No required call. Scope and timing confirmed by email.</p>
      </section>
      <section aria-labelledby="guides-heading" className="mt-14">
        <h2 id="guides-heading" className="text-3xl font-bold">Focused guides for your next decision.</h2>
        {articles.length > 0 && <div className="mt-6 grid gap-6 md:grid-cols-3">{articles.map(article => <article key={article.slug} className="rounded-2xl border border-line p-6">
          <h3 className="text-xl font-bold"><a className="underline decoration-slate/30 underline-offset-4 hover:decoration-signal" href={article.path}>{article.h1}</a></h3>
          <p className="mt-4 leading-7 text-slate">{article.metaDescription}</p>
        </article>)}</div>}
        <div className="mt-6 grid gap-6 md:grid-cols-3">{guides.map(post => <article key={post.slug} className="rounded-2xl border border-line p-6">
          <p className="text-sm text-slate">{post.readTime}</p>
          <h3 className="mt-3 text-xl font-bold"><Link className="underline decoration-slate/30 underline-offset-4 hover:decoration-signal" href={`/blog/${post.slug}`}>{post.title}</Link></h3>
          <p className="mt-4 leading-7 text-slate">{post.description}</p>
        </article>)}</div>
      </section>
      <section className="mt-12 rounded-2xl border border-line p-7" aria-labelledby="baseline-heading">
        <p className="text-sm font-bold uppercase tracking-widest text-slate">TDX SELF-ASSESSMENT / NOT CUSTOMER PROOF</p>
        <h2 id="baseline-heading" className="mt-3 text-3xl font-bold">Our starting point: 0 mentions. 0 citations.</h2>
        <p className="mt-4 max-w-3xl leading-8 text-slate">Six answers, three US buyer-intent prompts, ChatGPT and Perplexity, collected 5 December 2026. This small baseline does not establish universal absence. Unmeasured platforms are not scored as zero.</p>
        <Link className="mt-4 inline-flex min-h-11 items-center font-bold underline underline-offset-4" href="/ai-visibility-self-assessment.html">Inspect the original responses and limitations</Link>
      </section>
      <section className="mt-14" aria-labelledby="questions-heading">
        <h2 id="questions-heading" className="text-3xl font-bold">Buyer questions, answered directly.</h2>
        <div className="mt-6 divide-y divide-line rounded-2xl border border-line">{questions.map(item => <article key={item.question} className="p-6 md:p-7">
          <h3 className="text-xl font-bold">{item.question}</h3>
          <p className="mt-3 max-w-3xl leading-8 text-slate">{item.answer}</p>
          <Link className="mt-2 inline-flex min-h-11 items-center font-bold underline underline-offset-4" href={item.href}>{item.linkText}</Link>
        </article>)}</div>
      </section>
      <section className="mt-12" aria-labelledby="scope-heading">
        <h2 id="scope-heading" className="text-3xl font-bold">Start small. Agree the paid scope first.</h2>
        <p className="mt-4 leading-8 text-slate">Free Snapshot · $149 Diagnostic · $497 Implementation Sprint · custom managed services. Prices in USD. Scope, access, timing and applicable taxes are confirmed before paid work. No guarantee of rankings, AI citations or revenue.</p>
        <Link className="mt-3 inline-flex min-h-11 items-center font-bold underline underline-offset-4" href="/ai-visibility-pilot.html#pricing">Compare current service scope and pricing</Link>
      </section>
      <AuditCta placement="hub" tone="light" className="mt-10" />
    </div>
    <AiVisibilityPixel contentId="hub" name="AI Visibility hub" />
  </div></div>;
}
