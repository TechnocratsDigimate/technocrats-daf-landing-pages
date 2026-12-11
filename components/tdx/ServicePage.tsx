import type { Metadata } from "next";
import Link from "next/link";
import { BOOK_HREF } from "@/lib/site/nav";
import type { ServiceData } from "@/lib/site/services";
import { EnquiryForm } from "./EnquiryForm";
import { Container, JsonLd, Kicker, PageHero, SITE, breadcrumbLd } from "./Primitives";
import { Visual } from "./visuals";

const TONE = { growth: "signal", intelligence: "ice", creative: "sand" } as const;
const ACCENT = { growth: "text-tdx-signal", intelligence: "text-tdx-ice", creative: "text-tdx-sand" } as const;
const DIVISION = { growth: "TDX Growth", intelligence: "TDX Intelligence", creative: "TDX Creative" } as const;

// Approved TDX 2.0 artworks (scripts/tdx-art/build-art.mjs). Decorative mood pieces, so alt="".
const ART: Record<string, { stem: string; widths: number[] }> = {
  performance: { stem: "svc-performance", widths: [480, 800, 1120] },
  social: { stem: "svc-social", widths: [480, 800, 1120] },
  funnels: { stem: "svc-funnels", widths: [480, 800, 1120] },
  agents: { stem: "svc-agents", widths: [480, 800, 1120] },
  automation: { stem: "svc-automation", widths: [480, 800, 1120] },
  "creative-studio": { stem: "svc-creative", widths: [480, 800, 1120] },
  "ai-video": { stem: "svc-ai-video", widths: [480, 720, 900] },
};

function ArtPanel({ name }: { name: string }) {
  const a = ART[name];
  if (!a) return <Visual name={name} />;
  const src = (w: number) => `/assets/tdx/art/${a.stem}-${w}.webp`;
  return (
    <div className="tdx-art-frame mx-auto max-w-[420px] lg:max-w-none" data-art={a.stem}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        alt=""
        decoding="async"
        fetchPriority="high"
        height={1400}
        loading="eager"
        sizes="(min-width: 1024px) 36vw, (min-width: 640px) 420px, calc(100vw - 40px)"
        src={src(a.widths[1])}
        srcSet={a.widths.map((w) => `${src(w)} ${w}w`).join(", ")}
        width={1120}
      />
    </div>
  );
}

export function serviceMetadata(s: ServiceData): Metadata {
  const url = `${SITE}${s.path}`;
  return {
    title: s.seo.title,
    description: s.seo.description,
    alternates: { canonical: url },
    openGraph: { title: s.seo.title, description: s.seo.description, url, siteName: "Technocrats Digimate", type: "website" },
  };
}

export function ServicePage({ s }: { s: ServiceData }) {
  const tone = TONE[s.division];
  return (
    <>
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "Service",
            "@id": `${SITE}${s.path}#service`,
            name: s.seo.title.split("|")[0].trim(),
            description: s.seo.description,
            url: `${SITE}${s.path}`,
            provider: { "@id": `${SITE}/#organization` },
            areaServed: "Worldwide",
            serviceType: s.kicker,
          },
          breadcrumbLd([["Home", "/"], [DIVISION[s.division], s.path], [s.kicker, s.path]]),
        ]}
      />

      <PageHero
        actions={
          <>
            <Link className="btn btn-signal" data-cta-id={`${s.slug}-hero-start`} href="#start">
              {s.cta.title} <span aria-hidden="true" className="arr">→</span>
            </Link>
            <Link className="btn btn-ghost" data-cta-id={`${s.slug}-hero-work`} href="/work">
              See our work
            </Link>
          </>
        }
        kicker={`${DIVISION[s.division]} · ${s.kicker}`}
        lead={s.lead}
        status={s.status === "Available" ? undefined : s.status}
        title={
          <>
            {s.title} <span className={`t-serif ${ACCENT[s.division]}`}>{s.accent}</span>
          </>
        }
        tone={tone}
        visual={<ArtPanel name={s.visual} />}
      />

      {/* Problem: editorial statement + numbered list on paper */}
      <section className="on-paper bg-tdx-paper py-20 text-tdx-ink md:py-28">
        <Container className="grid gap-12 lg:grid-cols-[.9fr_1.1fr]">
          <div data-reveal>
            <Kicker tone="stone">The problem</Kicker>
            <h2 className="t-h2 mt-5 max-w-[16ch]">{s.problem.title}</h2>
          </div>
          <ol className="border-t border-tdx-ink/15">
            {s.problem.points.map((p, i) => (
              <li className="grid grid-cols-[3rem_1fr] gap-4 border-b border-tdx-ink/15 py-6" data-reveal key={p} style={{ ["--rv-i" as string]: i }}>
                <span className="t-mono pt-1 text-[13px] text-tdx-signal-ink">{String(i + 1).padStart(2, "0")}</span>
                <p className="text-[18px] leading-7 tracking-[-0.01em]">{p}</p>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      {/* Explanation + deliverables */}
      <section className="bg-tdx-ink py-20 md:py-28">
        <Container className="grid gap-14 lg:grid-cols-2">
          <div data-reveal>
            <Kicker tone={tone}>How we solve it</Kicker>
            <h2 className="t-h2 mt-5 max-w-[16ch]">{s.explain.title}</h2>
            <p className="t-lead mt-6 max-w-[52ch] text-tdx-mist/75">{s.explain.body}</p>
            {ART[s.visual] && (
              <div className="mt-10 max-w-[520px]" data-visual={s.visual}>
                <Visual name={s.visual} />
              </div>
            )}
          </div>
          <div data-reveal>
            <Kicker>Deliverables</Kicker>
            <ul className="mt-5 divide-y divide-white/10 border-y border-white/10">
              {s.deliverables.map((d) => (
                <li className="flex items-start gap-4 py-4 text-[16.5px] text-tdx-paper" key={d}>
                  <span aria-hidden="true" className={`mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full ${tone === "signal" ? "bg-tdx-signal" : tone === "ice" ? "bg-tdx-ice" : "bg-tdx-sand"}`} />
                  {d}
                </li>
              ))}
            </ul>
          </div>
        </Container>
      </section>

      {/* Proof / demonstration band */}
      <section className="border-y border-white/[0.07] bg-tdx-night py-16 md:py-20">
        <Container className="grid items-center gap-8 md:grid-cols-[auto_1fr_auto]" >
          <span className={`t-kicker w-fit rounded-full border px-3 py-1.5 ${s.proof.kind === "verified" ? "border-[#7ee2b0]/40 text-[#9cefc4]" : "border-tdx-sand/40 text-tdx-sand"}`}>
            {s.proof.kind === "verified" ? "Verified evidence" : s.proof.kind === "demonstration" ? "Labelled demonstration" : "Proof in progress"}
          </span>
          <div data-reveal>
            <h2 className="t-h3">{s.proof.title}</h2>
            <p className="mt-2 max-w-[70ch] text-tdx-mute">{s.proof.body}</p>
          </div>
          {s.proof.href && (
            <Link className="btn btn-ghost" data-cta-id={`${s.slug}-proof`} href={s.proof.href}>
              {s.proof.linkLabel || "View"} <span aria-hidden="true" className="arr">→</span>
            </Link>
          )}
        </Container>
      </section>

      {/* Process timeline */}
      <section className="bg-tdx-ink py-20 md:py-28">
        <Container>
          <Kicker tone={tone}>Process</Kicker>
          <h2 className="t-h2 mt-5 max-w-[18ch]" data-reveal>How an engagement runs.</h2>
          <ol className={`mt-12 grid gap-px overflow-hidden rounded-[24px] border border-white/10 bg-white/10 md:grid-cols-2 ${s.process.length >= 4 ? "xl:grid-cols-4" : "xl:grid-cols-3"}`}>
            {s.process.map((p, i) => (
              <li className="bg-tdx-ink p-7" data-reveal key={p.title} style={{ ["--rv-i" as string]: i }}>
                <span className={`t-mono text-[13px] ${ACCENT[s.division]}`}>{String(i + 1).padStart(2, "0")}</span>
                <h3 className="mt-6 text-[20px] font-semibold tracking-[-0.02em]">{p.title}</h3>
                <p className="mt-2 text-[15px] leading-6 text-tdx-mute">{p.body}</p>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      {/* FAQ */}
      <section className="on-paper bg-tdx-paper py-20 text-tdx-ink md:py-28">
        <Container className="grid gap-10 lg:grid-cols-[.8fr_1.2fr]">
          <div>
            <Kicker tone="stone">Questions</Kicker>
            <h2 className="t-h2 mt-5">Straight answers.</h2>
          </div>
          <div className="border-t border-tdx-ink/15">
            {s.faqs.map((f) => (
              <details className="group border-b border-tdx-ink/15" key={f.q}>
                <summary className="flex min-h-[72px] cursor-pointer list-none items-center justify-between gap-6 py-5 text-[18px] font-medium tracking-[-0.015em]">
                  {f.q}
                  <span aria-hidden="true" className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-tdx-ink/20 transition-transform duration-300 group-open:rotate-45">+</span>
                </summary>
                <p className="max-w-[64ch] pb-6 text-[16px] leading-7 text-tdx-stone">{f.a}</p>
              </details>
            ))}
          </div>
        </Container>
      </section>

      {/* Conversion */}
      <section className="scroll-mt-20 bg-tdx-ink py-20 md:py-28" id="start">
        <Container className="grid gap-12 lg:grid-cols-[.8fr_1.2fr]">
          <div>
            <Kicker tone={tone}>Start here</Kicker>
            <h2 className="t-h2 mt-5 max-w-[14ch]">{s.cta.title}.</h2>
            <p className="mt-5 max-w-[44ch] text-tdx-mute">Two short steps. We read every request and reply personally, usually with questions before any proposal.</p>
            <div className="mt-10">
              <Kicker>Related</Kicker>
              <ul className="mt-3">
                {s.related.map((r) => (
                  <li key={r.href}>
                    <Link className="link-arrow group inline-flex min-h-11 items-center gap-2 text-tdx-mist hover:text-white" href={r.href}>
                      <span className="link-u">{r.label}</span> <span aria-hidden="true" className="arr">→</span>
                    </Link>
                  </li>
                ))}
                <li>
                  <Link className="link-arrow group inline-flex min-h-11 items-center gap-2 text-tdx-mist hover:text-white" href={BOOK_HREF}>
                    <span className="link-u">General strategy call</span> <span aria-hidden="true" className="arr">→</span>
                  </Link>
                </li>
              </ul>
            </div>
          </div>
          <EnquiryForm defaultService={s.cta.service} journey={s.cta.journey} source={`service-${s.slug}`} />
        </Container>
      </section>
    </>
  );
}
