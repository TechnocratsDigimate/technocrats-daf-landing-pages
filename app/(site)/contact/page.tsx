import type { Metadata } from "next";
import { EnquiryForm } from "@/components/tdx/EnquiryForm";
import { Container, JsonLd, Kicker, SITE, breadcrumbLd } from "@/components/tdx/Primitives";
import type { Journey } from "@/lib/site/enquiry";
import { COMPANY } from "@/lib/site/company";

const TITLE = "Contact Technocrats Digimate | Book a Strategy Call";
const DESC = "Talk to Technocrats Digimate about performance marketing, AI automation, AI search visibility, creative production or a white-label agency partnership.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESC,
  alternates: { canonical: `${SITE}/contact` },
  openGraph: { title: TITLE, description: DESC, url: `${SITE}/contact`, siteName: "Technocrats Digimate", type: "website" },
};

const VALID: Journey[] = ["business", "agency", "ai", "strategic"];

export default async function ContactPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const raw = typeof sp.journey === "string" ? sp.journey : "";
  const journey: Journey = (VALID as string[]).includes(raw) ? (raw as Journey) : "business";

  return (
    <>
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "ContactPage",
            url: `${SITE}/contact`,
            name: TITLE,
            about: { "@id": `${SITE}/#organization` },
          },
          breadcrumbLd([["Home", "/"], ["Contact", "/contact"]]),
        ]}
      />
      <section className="relative overflow-hidden bg-tdx-ink pb-24 pt-32 md:pt-40" id="start">
        <div aria-hidden="true" className="bg-grid-ink pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_20%_20%,black,transparent_60%)]" />
        <Container className="relative grid gap-14 lg:grid-cols-[.85fr_1.15fr]">
          <div>
            <Kicker tone="signal">Contact</Kicker>
            <h1 className="t-display mt-6 max-w-[10ch]">Tell us what you&apos;re <span className="t-serif text-tdx-signal">building.</span></h1>
            <p className="t-lead mt-6 max-w-[40ch] text-tdx-mist/75">Two short steps. A real person reads every request and replies with questions before any proposal.</p>
            <dl className="mt-12 space-y-6 border-t border-white/10 pt-8 text-[15px]">
              <div>
                <dt className="t-kicker text-tdx-mute">Email</dt>
                <dd className="mt-1"><a className="link-u text-white" href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a></dd>
              </div>
              <div>
                <dt className="t-kicker text-tdx-mute">Phone (US)</dt>
                <dd className="mt-1"><a className="link-u text-white" href={`tel:${COMPANY.usPhone.tel}`}>{COMPANY.usPhone.display}</a></dd>
              </div>
              <div>
                <dt className="t-kicker text-tdx-mute">WhatsApp</dt>
                <dd className="mt-1"><a className="link-u text-white" href={COMPANY.whatsapp.href} rel="noopener" target="_blank">{COMPANY.whatsapp.display}</a></dd>
              </div>
              <div>
                <dt className="t-kicker text-tdx-mute">How we work</dt>
                <dd className="mt-1 text-tdx-mist">Remote-first delivery across time zones.</dd>
              </div>
              <div>
                <dt className="t-kicker text-tdx-mute">Company</dt>
                <dd className="mt-1 text-[13px] leading-relaxed text-tdx-mute">
                  {COMPANY.legalName}
                  <br />
                  CIN {COMPANY.cin}
                  <br />
                  Registered office: {COMPANY.registeredOffice}
                </dd>
              </div>
            </dl>
          </div>
          <EnquiryForm journey={journey} source="contact" switchable />
        </Container>
      </section>
    </>
  );
}
