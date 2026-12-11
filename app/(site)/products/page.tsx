import type { Metadata } from "next";
import Link from "next/link";
import { Container, JsonLd, Kicker, PageHero, SITE, StatusPill, type Status, breadcrumbLd } from "@/components/tdx/Primitives";

const TITLE = "Products: TDX AI Visibility, TDX Academy and more | Technocrats Digimate";
const DESC = "TDX products and their real status: what is available today, what is in pilot and what is in development. AI visibility snapshot and audit, TDX Academy, AI agents and automation.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESC,
  alternates: { canonical: `${SITE}/products` },
  openGraph: { title: TITLE, description: DESC, url: `${SITE}/products`, siteName: "Technocrats Digimate", type: "website" },
};

type P = { name: string; status: Status; line: string; detail: string; price?: string; cta?: [string, string]; division: string };

const PRODUCTS: P[] = [
  { name: "AI Visibility Snapshot", division: "TDX AI Visibility", status: "Available", price: "Free", line: "Do AI assistants mention you?", detail: "One website, five buyer prompts, up to two AI platforms, competitors named, three priorities. Human-reviewed.", cta: ["Get the free snapshot", "/ai-visibility-pilot.html#request"] },
  { name: "AI Visibility Audit", division: "TDX AI Visibility", status: "Available", price: "US$99 one-time", line: "The full picture, in a PDF.", detail: "Ten buyer-intent questions, two or more AI platforms, up to three competitors, mentions versus citations, prioritised fixes.", cta: ["Order the audit", "https://tdxlive.technocratsdigimate.com/ai-visibility-audit?utm_source=technocratsdigimate&utm_medium=referral&utm_campaign=tdx2_products"] },
  { name: "AI Visibility Pilot", division: "TDX AI Visibility", status: "Available", price: "From US$149", line: "Measure, fix, re-measure.", detail: "Paid pilots for businesses and agencies that want the fixes implemented and tracked over time.", cta: ["See pilot pricing", "/ai-visibility-pilot.html#pricing"] },
  { name: "TDX Academy", division: "Education", status: "Available", line: "Learn AI-powered performance marketing.", detail: "Courses and live workshops (TDX Live) taught by Gautam Punj, in Hinglish and English.", cta: ["Browse courses", "/courses"] },
  { name: "AI agents", division: "TDX Intelligence", status: "Pilot", line: "Assistants that qualify and answer.", detail: "Lead qualification, support and knowledge assistants with human review. Scoped per project.", cta: ["Request a demo", "/contact?journey=ai#start"] },
  { name: "Business automation", division: "TDX Intelligence", status: "Pilot", line: "Fewer manual hand-offs.", detail: "Lead routing, CRM updates, reporting and follow-up workflows, piloted on one process first.", cta: ["Request a demo", "/contact?journey=ai#start"] },
  { name: "TDX Automation Factory", division: "TDX Intelligence", status: "In development", line: "A library of proven automations.", detail: "Reusable, documented workflows for marketing and sales teams. Not available yet.", cta: ["Register interest", "/contact?journey=ai#start"] },
  { name: "TDX Digital Store", division: "TDX Academy", status: "In development", line: "Templates and toolkits.", detail: "Downloadable marketing templates and playbooks. Not available yet.", cta: ["Register interest", "/contact?journey=business#start"] },
];

export default function ProductsPage() {
  return (
    <>
      <JsonLd data={breadcrumbLd([["Home", "/"], ["Products", "/products"]])} />
      <PageHero
        kicker="Products"
        lead="Every product with its honest status: available today, in pilot, or in development."
        title={
          <>
            Tools we build, <span className="t-serif text-tdx-ice">and use.</span>
          </>
        }
        tone="ice"
      />
      <section className="bg-tdx-ink pb-24 md:pb-32">
        <Container>
          <div className="mb-8 flex flex-wrap gap-3">
            <StatusPill status="Available" />
            <StatusPill status="Pilot" />
            <StatusPill status="In development" />
          </div>
          <ul className="border-t border-white/10">
            {PRODUCTS.map((p, i) => (
              <li className="grid gap-5 border-b border-white/10 py-9 md:grid-cols-12 md:items-center" data-reveal key={p.name} style={{ ["--rv-i" as string]: i % 3 }}>
                <div className="md:col-span-4">
                  <p className="t-kicker text-tdx-mute">{p.division}</p>
                  <h2 className="mt-3 text-[clamp(1.6rem,2.6vw,2.3rem)] font-semibold tracking-[-0.035em]">{p.name}</h2>
                </div>
                <div className="md:col-span-5">
                  <p className="text-[18px] font-medium tracking-[-0.015em]">{p.line}</p>
                  <p className="mt-2 text-tdx-mute">{p.detail}</p>
                </div>
                <div className="flex flex-wrap items-center gap-4 md:col-span-3 md:flex-col md:items-end">
                  <div className="flex items-center gap-3">
                    {p.price && <span className="t-mono text-[14px] text-white">{p.price}</span>}
                    <StatusPill status={p.status} />
                  </div>
                  {p.cta && (
                    p.cta[1].startsWith("http") ? (
                      <a className={`btn ${p.status === "Available" ? "btn-signal" : "btn-ghost"} !min-h-10`} data-cta-id={`product-${i}`} href={p.cta[1]}>{p.cta[0]}</a>
                    ) : (
                      <Link className={`btn ${p.status === "Available" ? "btn-signal" : "btn-ghost"} !min-h-10`} data-cta-id={`product-${i}`} href={p.cta[1]}>{p.cta[0]}</Link>
                    )
                  )}
                </div>
              </li>
            ))}
          </ul>
        </Container>
      </section>
    </>
  );
}
