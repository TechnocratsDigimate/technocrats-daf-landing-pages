import Link from "next/link";
import type { ReactNode } from "react";

export const SITE = "https://technocratsdigimate.com";

export function Container({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-[1440px] px-5 md:px-8 xl:px-12 ${className}`}>{children}</div>;
}

export function Kicker({ children, className = "", tone = "mute" }: { children: ReactNode; className?: string; tone?: "mute" | "signal" | "ice" | "sand" | "stone" }) {
  const c = { mute: "text-tdx-mute", signal: "text-tdx-signal-soft", ice: "text-tdx-ice", sand: "text-tdx-sand", stone: "text-tdx-stone" }[tone];
  return <p className={`t-kicker ${c} ${className}`}>{children}</p>;
}

export type Status = "Available" | "Pilot" | "In development";

export function StatusPill({ status, onPaper = false }: { status: Status; onPaper?: boolean }) {
  const tone =
    status === "Available"
      ? onPaper ? "border-[#1d7a4f]/40 text-[#16613e]" : "border-[#7ee2b0]/40 text-[#9cefc4]"
      : status === "Pilot"
        ? onPaper ? "border-tdx-ice-ink/40 text-tdx-ice-ink" : "border-tdx-ice/40 text-tdx-ice"
        : onPaper ? "border-tdx-sand-ink/40 text-tdx-sand-ink" : "border-tdx-sand/40 text-tdx-sand";
  return (
    <span className={`t-kicker inline-flex items-center gap-2 rounded-full border px-2.5 py-1 !text-[10px] ${tone}`}>
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
      {status}
    </span>
  );
}

export function ArrowLink({ href, children, className = "", cta }: { href: string; children: ReactNode; className?: string; cta?: string }) {
  return (
    <Link className={`link-arrow group inline-flex min-h-11 items-center gap-2 font-medium ${className}`} data-cta-id={cta} href={href}>
      <span className="link-u">{children}</span>
      <span aria-hidden="true" className="arr transition-transform">→</span>
    </Link>
  );
}

export function JsonLd({ data }: { data: unknown }) {
  return <script dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }} type="application/ld+json" />;
}

export function breadcrumbLd(items: [string, string][]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: `${SITE}${path}` })),
  };
}

/** Standard dark page hero used by commercial pages. */
export function PageHero({
  kicker,
  title,
  lead,
  status,
  actions,
  visual,
  tone = "signal",
}: {
  kicker: string;
  title: ReactNode;
  lead: ReactNode;
  status?: Status;
  actions?: ReactNode;
  visual?: ReactNode;
  tone?: "signal" | "ice" | "sand";
}) {
  return (
    <section className="relative overflow-hidden bg-tdx-ink pb-16 pt-32 md:pb-24 md:pt-40">
      <div aria-hidden="true" className="bg-grid-ink pointer-events-none absolute inset-0" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_70%_30%,transparent_0%,#040E18_70%)]" />
      <Container className="relative grid items-center gap-12 lg:grid-cols-[1.15fr_.85fr]">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <Kicker tone={tone}>{kicker}</Kicker>
            {status && <StatusPill status={status} />}
          </div>
          <h1 className="t-display mt-6 max-w-[14ch]">{title}</h1>
          <div className="t-lead mt-6 max-w-[54ch] text-tdx-mist/80">{lead}</div>
          {actions && <div className="mt-9 flex flex-wrap gap-3">{actions}</div>}
        </div>
        {visual && <div className="relative mx-auto w-full max-w-[560px]">{visual}</div>}
      </Container>
    </section>
  );
}
