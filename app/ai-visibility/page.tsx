import type { Metadata } from "next";
import Link from "next/link";
import { BrandHeader } from "@/components/BrandHeader";
import { Footer } from "@/components/Footer";
import { getAllPosts } from "@/lib/blog/posts";

export const metadata: Metadata = {
  title: "AI Visibility for US Agencies: AEO, GEO & Audit Guides | TDX",
  description: "Evidence-led AI visibility guidance for US agencies: white-label AEO and GEO, audit methodology, pricing and TDX's genuine self-assessment.",
  alternates: { canonical: "https://technocratsdigimate.com/ai-visibility" },
  openGraph: { title: "AI Visibility for US Agencies | TDX", description: "Choose a useful next step with real evidence, clear service scope and transparent measurement.", url: "https://technocratsdigimate.com/ai-visibility", type: "website" },
};

export default function AIVisibilityHub() {
  const guides = getAllPosts().filter(post => post.category === "AI Visibility");
  return <div className="min-h-screen bg-white text-ink">
    <BrandHeader aiVisibility />
    <main id="main" className="mx-auto max-w-[1120px] px-5 pb-20 pt-12 md:px-8 md:pt-16">
      <nav aria-label="Breadcrumb" className="mb-7 text-sm"><Link className="underline" href="/">Home</Link> / AI Visibility</nav>
      <section className="rounded-3xl border border-line bg-mist p-7 md:p-12">
        <p className="text-sm font-bold uppercase tracking-widest text-slate">TDX / AI VISIBILITY FOR AGENCIES</p>
        <h1 className="mt-4 max-w-3xl text-4xl font-bold leading-tight md:text-5xl">Make your next AI search decision with evidence.</h1>
        <p className="mt-5 max-w-2xl text-lg leading-8 text-slate">Practical guides for US agency owners comparing white-label AEO and GEO services, auditing client visibility and choosing a scoped improvement.</p>
        <Link className="mt-7 inline-flex min-h-12 items-center rounded-xl bg-ink px-6 py-3 text-center font-bold text-white hover:bg-black focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4" href="/ai-visibility-pilot.html#request">Get My Free AI Visibility Snapshot</Link>
        <p className="mt-3 text-sm text-slate">No card. No required call. Scope and timing confirmed by email.</p>
      </section>
      <section aria-labelledby="guides-heading" className="mt-14">
        <h2 id="guides-heading" className="text-3xl font-bold">Three decisions. Three focused guides.</h2>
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
      <section className="mt-12" aria-labelledby="scope-heading">
        <h2 id="scope-heading" className="text-3xl font-bold">Start small. Agree the paid scope first.</h2>
        <p className="mt-4 leading-8 text-slate">Free Snapshot · $149 Diagnostic · $497 Implementation Sprint · custom managed services. Prices in USD. Scope, access, timing and applicable taxes are confirmed before paid work. No guarantee of rankings, AI citations or revenue.</p>
        <Link className="mt-3 inline-flex min-h-11 items-center font-bold underline underline-offset-4" href="/ai-visibility-pilot.html#pricing">Compare current service scope and pricing</Link>
      </section>
    </main><Footer />
  </div>;
}
