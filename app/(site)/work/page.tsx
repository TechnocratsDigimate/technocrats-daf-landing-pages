import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Container, JsonLd, Kicker, PageHero, SITE, breadcrumbLd } from "@/components/tdx/Primitives";

const TITLE = "Our Work: Campaigns, Products and Funnels | Technocrats Digimate";
const DESC = "Campaign creative, funnels and AI products built and run by Technocrats Digimate. Own work shown with dates and context; client work published only with approval.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESC,
  alternates: { canonical: `${SITE}/work` },
  openGraph: { title: TITLE, description: DESC, url: `${SITE}/work`, siteName: "Technocrats Digimate", type: "website" },
};

const PRODUCTS = [
  {
    img: "/assets/work/product-ai-snapshot.jpg",
    title: "TDX AI Visibility: free snapshot funnel",
    what: "Landing page, two-step intake, consent-gated measurement and lead routing to sheet, email and CRM.",
    meta: "Product · Live · technocratsdigimate.com",
    href: "/ai-visibility-pilot.html",
    alt: "TDX AI Visibility free snapshot landing page with sample visibility dashboard",
  },
  {
    img: "/assets/work/product-ai-audit.jpg",
    title: "$99 AI Visibility Audit: checkout and delivery",
    what: "Paid order flow with hosted Razorpay checkout, signed payment webhooks, order dashboard and human-reviewed PDF delivery.",
    meta: "Product · Live · TDX Live",
    href: "https://tdxlive.technocratsdigimate.com/ai-visibility-audit?utm_source=technocratsdigimate&utm_medium=referral&utm_campaign=tdx2_work",
    alt: "TDX AI Visibility Audit sales page showing the $99 offer and report contents",
  },
  {
    img: "/assets/work/product-tdx-live.jpg",
    title: "TDX Live: workshop registration platform",
    what: "Event landing page, paid registration, confirmation emails and conversion tracking for live cohorts.",
    meta: "Platform · Nov 2026 cohort shown (registration closed)",
    href: "https://tdxlive.technocratsdigimate.com/?utm_source=technocratsdigimate&utm_medium=referral&utm_campaign=tdx2_work",
    alt: "TDX Live four-day AI workshop landing page with founder photo",
  },
];

export default function WorkPage() {
  return (
    <>
      <JsonLd data={breadcrumbLd([["Home", "/"], ["Our work", "/work"]])} />
      <PageHero
        kicker="Our work"
        lead="Our own products, campaigns and funnels, shown with dates and context. Client work appears here only with written approval."
        title={
          <>
            Built, launched and <span className="t-serif text-tdx-sand">running.</span>
          </>
        }
        tone="sand"
      />

      <section className="bg-tdx-ink pb-24 md:pb-32">
        <Container>
          <Kicker>Products &amp; funnels · TDX Growth + Intelligence</Kicker>
          <div className="mt-10 space-y-20">
            {PRODUCTS.map((p, i) => (
              <article className={`grid items-center gap-10 lg:grid-cols-12 ${i % 2 ? "lg:[&>figure]:order-2" : ""}`} data-reveal={i === 0 ? undefined : true} key={p.title}>
                <figure className="group lg:col-span-8">
                  <div className="overflow-hidden rounded-[22px] border border-white/10 bg-tdx-night">
                    <div aria-hidden="true" className="flex gap-1.5 border-b border-white/10 px-4 py-3">
                      <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                      <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                      <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                    </div>
                    <picture>
                      {i === 0 && (
                        <source
                          media="(max-width: 639px)"
                          sizes="calc(100vw - 40px)"
                          srcSet="/assets/work/product-ai-snapshot-384.webp 384w, /assets/work/product-ai-snapshot-640.webp 640w, /assets/work/product-ai-snapshot-828.webp 828w"
                          type="image/webp"
                        />
                      )}
                      <Image alt={p.alt} fetchPriority={i === 0 ? "high" : undefined} loading={i === 0 ? "eager" : "lazy"} className="h-auto w-full transition-transform duration-700 group-hover:scale-[1.015]" height={900} quality={60} sizes="(min-width: 1440px) 896px, (min-width: 1024px) 64vw, (min-width: 768px) calc(100vw - 64px), calc(100vw - 40px)" src={p.img} width={1440} />
                    </picture>
                  </div>
                  <figcaption className="sr-only">Screenshot captured 11 Dec 2026.</figcaption>
                </figure>
                <div className="lg:col-span-4">
                  <p className="t-kicker text-tdx-mute">{p.meta}</p>
                  <h2 className="t-h3 mt-4">{p.title}</h2>
                  <p className="mt-3 text-tdx-mute">{p.what}</p>
                  <a className="btn btn-ghost mt-6" data-cta-id={`work-${i}`} href={p.href}>
                    Visit live <span aria-hidden="true" className="arr">→</span>
                  </a>
                </div>
              </article>
            ))}
          </div>
        </Container>
      </section>

      <section className="on-paper bg-tdx-paper py-24 text-tdx-ink md:py-32">
        <Container>
          <Kicker tone="stone">Campaign creative · TDX Creative</Kicker>
          <h2 className="t-h2 mt-5 max-w-[16ch]">TDX Live workshop, <span className="t-serif text-tdx-sand-ink">Nov 2026.</span></h2>
          <p className="mt-5 max-w-[60ch] text-tdx-stone">Two concepts, each produced in landscape feed and 9:16 story formats for Meta placements. Our own campaign, so no performance claims are made here.</p>
          <div className="mt-12 grid gap-5 md:grid-cols-12">
            {[
              ["/assets/work/workshop-landscape.jpg", 1536, 1024, "md:col-span-8", "Concept A · Feed 3:2", "Workshop ad: 4-day AI marketing workshop with Gautam Punj, ₹999"],
              ["/assets/work/workshop-vertical.jpg", 941, 1672, "md:col-span-4", "Concept A · Story 9:16", "Workshop ad, vertical story version"],
              ["/assets/work/turn-ai-vertical.jpg", 941, 1672, "md:col-span-4", "Concept B · Story 9:16", "Ad: Turn AI into your business growth engine, vertical version"],
              ["/assets/work/turn-ai-landscape.jpg", 1536, 1024, "md:col-span-8", "Concept B · Feed 3:2", "Ad: Turn AI into your business growth engine, landscape version"],
            ].map(([src, w, h, span, cap, alt], i) => (
              <figure className={`${span}`} data-reveal key={src as string} style={{ ["--rv-i" as string]: i % 2 }}>
                <div className="flex h-full items-center justify-center overflow-hidden rounded-[20px] bg-tdx-ink">
                  <Image alt={alt as string} className="h-auto max-h-[620px] w-auto" height={h as number} sizes="(min-width: 768px) 60vw, 100vw" src={src as string} width={w as number} />
                </div>
                <figcaption className="t-kicker mt-3 text-tdx-stone">{cap}</figcaption>
              </figure>
            ))}
          </div>
        </Container>
      </section>

      <section className="bg-tdx-ink py-24">
        <Container className="flex flex-col items-start justify-between gap-8 md:flex-row md:items-end">
          <h2 className="t-h2 max-w-[18ch]">Want your work to be <span className="t-serif text-tdx-signal">next?</span></h2>
          <div className="flex flex-wrap gap-3">
            <Link className="btn btn-signal" data-cta-id="work-book" href="/contact?journey=business#start">Start a project <span aria-hidden="true" className="arr">→</span></Link>
            <Link className="btn btn-ghost" data-cta-id="work-creative" href="/services/creative-studio">Creative studio</Link>
          </div>
        </Container>
      </section>
    </>
  );
}
