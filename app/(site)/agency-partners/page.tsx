import type { Metadata } from "next";
import Link from "next/link";
import { EnquiryForm } from "@/components/tdx/EnquiryForm";
import { PartnershipMotion } from "@/components/tdx/PartnershipMotion";
import { ArrowLink, Container, JsonLd, Kicker, PageHero, SITE, StatusPill, breadcrumbLd } from "@/components/tdx/Primitives";

const TITLE = "White-Label Agency Partner: Performance, AI & Creative Delivery | Technocrats Digimate";
const DESC =
  "White-label delivery for marketing, creative and web agencies: performance marketing, lead generation, AI automation, AEO/GEO and creative production. Confidential, agency-branded, project or retainer.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESC,
  alternates: { canonical: `${SITE}/agency-partners` },
  openGraph: { title: TITLE, description: DESC, url: `${SITE}/agency-partners`, siteName: "Technocrats Digimate", type: "website" },
};

const CAPABILITIES: [string, string, "Available" | "Pilot"][] = [
  ["Performance marketing", "Meta and Google Ads planning, build and weekly optimisation.", "Available"],
  ["Lead generation & funnels", "Landing pages, forms, tracking and CRM hand-off.", "Available"],
  ["AEO / GEO", "AI search visibility snapshots, audits and fixes, agency-labelled.", "Available"],
  ["Reporting & attribution", "Clean measurement and reports in your brand.", "Available"],
  ["Creative production", "Ad creatives, social content and AI-assisted video.", "Available"],
  ["AI automation", "Lead routing, reporting and follow-up workflows.", "Pilot"],
];

const STEPS = [
  ["Fit call", "We learn your clients, services and standards. Confidentiality agreed up front."],
  ["Pilot project", "One scoped client project to prove quality, speed and communication."],
  ["Working rhythm", "Shared briefs, your templates, agreed turnaround and a named lead on our side."],
  ["Scale", "Add services or capacity by project or retainer as your pipeline grows."],
];

const FAQ = [
  ["Will my clients know you exist?", "Not unless you want them to. Deliverables, reports and documents carry your branding. We do not contact your clients directly unless you ask us to."],
  ["How is pricing structured?", "Per project or monthly retainer, quoted per scope after the fit call. We do not publish a rate card because scopes vary."],
  ["Do you sign NDAs?", "Yes. We are happy to sign your NDA or provide ours before any client details are shared."],
  ["Which agencies is this for?", "Marketing, creative, video and web development agencies, independent consultants and technology implementation partners, in India or internationally."],
  ["Do you need logins to client ad accounts?", "For managed campaigns, access is granted through business manager partner permissions, never shared passwords. AEO/GEO audits need no account access."],
];

export default function AgencyPartnersPage() {
  return (
    <>
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "Service",
            name: "White-label agency delivery",
            description: DESC,
            url: `${SITE}/agency-partners`,
            provider: { "@id": `${SITE}/#organization` },
            audience: { "@type": "BusinessAudience", audienceType: "Marketing, creative and web agencies" },
            areaServed: "Worldwide",
          },
          breadcrumbLd([["Home", "/"], ["Agency partners", "/agency-partners"]]),
        ]}
      />
      <PageHero
        actions={
          <>
            <Link className="btn btn-signal" data-cta-id="partners-hero-apply" href="#start">
              Become an agency partner <span aria-hidden="true" className="arr">→</span>
            </Link>
            <Link className="btn btn-ghost" data-cta-id="partners-hero-aeo" href="/white-label-aeo-geo-services.html">
              White-label AEO / GEO
            </Link>
          </>
        }
        kicker="Agency partners · White label"
        lead="Confidential delivery for agencies and consultants. You keep the strategy and the relationship. We execute behind your brand."
        title={
          <>
            Your clients. Your brand. <span className="t-serif text-tdx-signal">Our execution.</span>
          </>
        }
        visual={
          <div aria-hidden="true" className="rounded-[28px] border border-white/10 bg-tdx-night p-6">
            <p className="t-kicker text-tdx-mute">Client report · preview</p>
            <div className="mt-4 rounded-2xl bg-tdx-paper p-5 text-tdx-ink">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 font-semibold"><span className="h-6 w-6 rounded-md border-2 border-dashed border-tdx-stone/60" /> Your Agency</span>
                <span className="t-kicker text-tdx-stone">Weekly · Illustrative</span>
              </div>
              <div className="mt-5 grid grid-cols-3 gap-3">
                {["Spend", "Qualified leads", "Pipeline"].map((k) => (
                  <div className="rounded-xl bg-tdx-bone p-3" key={k}>
                    <p className="text-[11px] text-tdx-stone">{k}</p>
                    <div className="mt-2 h-3 w-12 rounded bg-tdx-stone/30" />
                  </div>
                ))}
              </div>
              <div className="mt-4 flex h-20 items-end gap-1.5">
                {[30, 42, 38, 55, 48, 62, 70, 66, 80].map((h, i) => (
                  <span className="flex-1 rounded-t bg-tdx-ink/80" key={i} style={{ height: `${h}%` }} />
                ))}
              </div>
            </div>
            <p className="mt-4 text-[12.5px] text-tdx-mute">Your logo, your colours. No Technocrats Digimate branding.</p>
          </div>
        }
      />

      <section className="on-paper bg-tdx-paper py-24 text-tdx-ink md:py-28">
        <Container>
          <Kicker tone="stone">What you can resell</Kicker>
          <h2 className="t-h2 mt-5 max-w-[16ch]" data-reveal>Six capabilities. <span className="t-serif text-tdx-signal-ink">One team.</span></h2>
          <ul className="mt-14 grid border-t border-tdx-ink/15 md:grid-cols-2">
            {CAPABILITIES.map(([t, d, s], i) => (
              <li className="flex items-start justify-between gap-6 border-b border-tdx-ink/15 py-7 md:odd:pr-10 md:even:border-l md:even:pl-10" data-reveal key={t} style={{ ["--rv-i" as string]: i % 2 }}>
                <div>
                  <h3 className="text-[22px] font-semibold tracking-[-0.025em]">{t}</h3>
                  <p className="mt-2 text-tdx-stone">{d}</p>
                </div>
                <StatusPill onPaper status={s} />
              </li>
            ))}
          </ul>
        </Container>
      </section>

      <section className="bg-tdx-ink py-24 md:py-28">
        <Container className="grid gap-14 lg:grid-cols-[.8fr_1.2fr]">
          <div data-reveal>
            <Kicker tone="signal">How it works</Kicker>
            <h2 className="t-h2 mt-5 max-w-[12ch]">From first call to <span className="t-serif">steady capacity.</span></h2>
            <ul className="mt-10 space-y-4 text-tdx-mist">
              {["Confidential: NDA on request, no client contact unless asked", "Agency-branded reports and deliverables", "Flexible: per project or retainer", "India-based team, remote delivery across time zones"].map((x) => (
                <li className="flex gap-3" key={x}><span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-tdx-signal" />{x}</li>
              ))}
            </ul>
            <PartnershipMotion />
          </div>
          <ol className="relative border-l border-white/10 pl-8">
            {STEPS.map(([t, d], i) => (
              <li className="relative pb-12 last:pb-0" data-reveal key={t} style={{ ["--rv-i" as string]: i }}>
                <span aria-hidden="true" className="t-mono absolute -left-[49px] grid h-8 w-8 place-items-center rounded-full border border-white/15 bg-tdx-ink text-[11px] text-tdx-signal">0{i + 1}</span>
                <h3 className="text-[24px] font-semibold tracking-[-0.025em]">{t}</h3>
                <p className="mt-2 max-w-[48ch] text-tdx-mute">{d}</p>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      <section className="border-y border-white/[0.07] bg-tdx-night py-16">
        <Container className="grid items-center gap-6 md:grid-cols-[auto_1fr_auto]">
          <span className="t-kicker w-fit rounded-full border border-[#7ee2b0]/40 px-3 py-1.5 text-[#9cefc4]">Live offer</span>
          <div>
            <h2 className="t-h3">White-label AI visibility for agencies.</h2>
            <p className="mt-2 max-w-[70ch] text-tdx-mute">Agency-labelled AEO/GEO snapshots and audits, with client contact coordinated through you and no passwords required.</p>
          </div>
          <ArrowLink className="text-tdx-paper" cta="partners-aeo-article" href="/white-label-aeo-geo-services.html">How it works</ArrowLink>
        </Container>
      </section>

      <section className="on-paper bg-tdx-paper py-24 text-tdx-ink md:py-28">
        <Container className="grid gap-10 lg:grid-cols-[.8fr_1.2fr]">
          <div>
            <Kicker tone="stone">Questions</Kicker>
            <h2 className="t-h2 mt-5">Partner FAQ.</h2>
          </div>
          <div className="border-t border-tdx-ink/15">
            {FAQ.map(([q, a]) => (
              <details className="group border-b border-tdx-ink/15" key={q}>
                <summary className="flex min-h-[72px] cursor-pointer list-none items-center justify-between gap-6 py-5 text-[18px] font-medium tracking-[-0.015em]">
                  {q}
                  <span aria-hidden="true" className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-tdx-ink/20 transition-transform duration-300 group-open:rotate-45">+</span>
                </summary>
                <p className="max-w-[64ch] pb-6 text-[16px] leading-7 text-tdx-stone">{a}</p>
              </details>
            ))}
          </div>
        </Container>
      </section>

      <section className="scroll-mt-20 bg-tdx-ink py-24 md:py-28" id="start">
        <Container className="grid gap-12 lg:grid-cols-[.8fr_1.2fr]">
          <div>
            <Kicker tone="signal">Partner enquiry</Kicker>
            <h2 className="t-h2 mt-5 max-w-[12ch]">Let&apos;s see if we <span className="t-serif">fit.</span></h2>
            <p className="mt-5 max-w-[40ch] text-tdx-mute">Tell us about your agency. We reply personally and propose a short fit call. Commercial terms are agreed per scope.</p>
          </div>
          <EnquiryForm journey="agency" source="agency-partners" />
        </Container>
      </section>
    </>
  );
}
