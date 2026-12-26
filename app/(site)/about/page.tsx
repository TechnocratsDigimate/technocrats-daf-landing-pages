import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Container, JsonLd, Kicker, SITE, breadcrumbLd } from "@/components/tdx/Primitives";
import { COMPANY } from "@/lib/site/company";

const TITLE = "About Technocrats Digimate | AI-Powered Growth and Technology Company";
const DESC = "Technocrats Digimate is a global performance marketing and AI automation company, founded by Gautam Punj, that connects paid media, automation and creative production.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESC,
  alternates: { canonical: `${SITE}/about` },
  openGraph: { title: TITLE, description: DESC, url: `${SITE}/about`, siteName: "Technocrats Digimate", type: "website" },
};

const FACTS: [string, string][] = [
  ["Legal name", COMPANY.legalName],
  ["CIN", COMPANY.cin],
  ["Founder", "Gautam Punj"],
  ["Delivery", "Remote-first, across time zones"],
  ["Divisions", "TDX Growth · TDX Intelligence · TDX Creative"],
  ["Contact", COMPANY.email],
];

const PRINCIPLES: [string, string][] = [
  ["Evidence over adjectives", "We publish our own baselines, label demonstrations and never borrow logos or invent results."],
  ["One system, not channels", "Ads, pages, data and follow-up are designed together, because that is where revenue leaks."],
  ["Humans approve the AI", "Automation drafts and routes. People review anything that reaches a customer."],
  ["Measure with consent", "Analytics and ad pixels load only after visitors agree."],
];

export default function AboutPage() {
  return (
    <>
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "AboutPage",
            url: `${SITE}/about`,
            name: TITLE,
            mainEntity: { "@id": `${SITE}/#organization` },
          },
          {
            "@context": "https://schema.org",
            "@type": "Person",
            "@id": "https://gautampunj.com/#gautam-punj",
            name: "Gautam Punj",
            jobTitle: "Founder",
            url: "https://gautampunj.com/about/",
            sameAs: ["https://www.linkedin.com/in/gautam-punj/"],
            worksFor: { "@id": `${SITE}/#organization` },
            image: `${SITE}/assets/brand/founder.jpeg`,
            knowsAbout: ["Performance marketing", "Meta Ads", "Google Ads", "Conversion tracking", "AI automation", "AI search visibility"],
          },
          breadcrumbLd([["Home", "/"], ["About", "/about"]]),
        ]}
      />

      <section className="relative overflow-hidden bg-tdx-ink pb-20 pt-32 md:pt-40">
        <Container>
          <Kicker tone="signal">Company</Kicker>
          <h1 className="t-mega mt-6 max-w-[12ch]">
            A growth company that <span className="t-serif text-tdx-signal">builds.</span>
          </h1>
          <p className="t-lead mt-8 max-w-[52ch] text-tdx-mist/80">
            Technocrats Digimate started as a performance marketing agency. Today we combine paid growth, AI technology and creative production, and we build our own products on the same stack we sell.
          </p>
        </Container>
      </section>

      <section className="on-paper bg-tdx-paper py-24 text-tdx-ink md:py-28">
        <Container className="grid gap-14 lg:grid-cols-[1fr_1fr]">
          <dl className="border-t border-tdx-ink/15" data-reveal>
            {FACTS.map(([k, v]) => (
              <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-4 sm:grid-cols-[9rem_minmax(0,1fr)] border-b border-tdx-ink/15 py-5" key={k}>
                <dt className="t-kicker pt-1 text-tdx-stone">{k}</dt>
                <dd className="break-words text-[17px] font-medium">{v}</dd>
              </div>
            ))}
          </dl>
          <div data-reveal>
            <Kicker tone="stone">How we work</Kicker>
            <ol className="mt-6 space-y-8">
              {PRINCIPLES.map(([t, d], i) => (
                <li className="grid grid-cols-[2.5rem_1fr] gap-3" key={t}>
                  <span className="t-mono pt-1 text-[13px] text-tdx-signal-ink">0{i + 1}</span>
                  <div>
                    <h2 className="text-[22px] font-semibold tracking-[-0.025em]">{t}</h2>
                    <p className="mt-1.5 text-tdx-stone">{d}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </Container>
      </section>

      <section className="bg-tdx-ink py-24 md:py-32" id="founder">
        <Container className="grid items-center gap-12 md:grid-cols-[.8fr_1.2fr] lg:gap-20">
          <div className="overflow-hidden rounded-[26px]" data-reveal>
            <Image alt="Gautam Punj, founder of Technocrats Digimate" className="aspect-[4/5] w-full object-cover" height={1402} sizes="(min-width: 768px) 38vw, 100vw" src="/assets/brand/founder.jpeg" width={1122} />
          </div>
          <div data-reveal>
            <Kicker tone="signal">Founder</Kicker>
            <h2 className="t-h2 mt-5">Gautam Punj</h2>
            <p className="t-lead mt-6 max-w-[50ch] text-tdx-mist/80">
              Gautam leads strategy across Meta Ads, Google Ads, funnel architecture, tracking and AI automation. Read his <a className="underline underline-offset-4" href="https://gautampunj.com/about/">founder profile and practical marketing guides</a>.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link className="btn btn-signal" data-cta-id="about-book" href="/contact?journey=business#start">Book a strategy call <span aria-hidden="true" className="arr">→</span></Link>
            </div>
          </div>
        </Container>
      </section>

      <section className="border-t border-white/[0.07] bg-tdx-night py-24 md:py-28" id="partnerships">
        <Container className="grid items-end gap-10 lg:grid-cols-[1.2fr_.8fr]">
          <div data-reveal>
            <Kicker tone="ice">Technology &amp; investor partnerships</Kicker>
            <h2 className="t-h2 mt-5 max-w-[18ch]">Building TDX with the <span className="t-serif text-tdx-ice">right partners.</span></h2>
            <p className="mt-5 max-w-[56ch] text-tdx-mute">We are open to conversations with technology platforms, integration and reseller partners, and investors interested in AI-powered growth services. Agencies have a dedicated programme.</p>
          </div>
          <div className="flex flex-wrap gap-3 lg:justify-end">
            <Link className="btn btn-signal" data-cta-id="about-strategic" href="/contact?journey=strategic#start">Start a conversation <span aria-hidden="true" className="arr">→</span></Link>
            <Link className="btn btn-ghost" data-cta-id="about-agency" href="/agency-partners">Agency programme</Link>
          </div>
        </Container>
      </section>
    </>
  );
}
