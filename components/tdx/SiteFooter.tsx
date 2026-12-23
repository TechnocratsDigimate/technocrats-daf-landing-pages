import Link from "next/link";
import { CookiePreferencesLink } from "@/components/CookiePreferencesLink";
import { TrackedAnchor } from "@/components/ui/TrackedAnchor";
import { COMPANY } from "@/lib/site/company";
import { BOOK_HREF } from "@/lib/site/nav";
import { Wordmark } from "./SiteHeader";

const COLUMNS: { title: string; links: [string, string][] }[] = [
  {
    title: "Growth",
    links: [
      ["Performance marketing", "/services/performance-marketing-lead-generation"],
      ["Conversion funnels", "/services/conversion-funnels"],
      ["Social media marketing", "/services/social-media-marketing"],
      ["Free growth audit", "/free-growth-audit"],
    ],
  },
  {
    title: "Intelligence",
    links: [
      ["AI search visibility", "/ai-visibility"],
      ["AI agents", "/services/ai-agents"],
      ["Business automation", "/services/business-automation"],
      ["Products", "/products"],
    ],
  },
  {
    title: "Creative",
    links: [
      ["Creative studio", "/services/creative-studio"],
      ["AI video production", "/services/ai-video-production"],
      ["Our work", "/work"],
    ],
  },
  {
    title: "Company",
    links: [
      ["About", "/about"],
      ["Agency partners", "/agency-partners"],
      ["Contact", "/contact"],
      ["Learning hub", "/blog"],
      ["Privacy policy", "/privacy-policy"],
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="relative overflow-hidden border-t border-white/[0.07] bg-tdx-ink text-tdx-paper">
      <div className="mx-auto max-w-[1440px] px-5 pb-10 pt-20 md:px-8 xl:px-12">
        <div className="grid gap-12 lg:grid-cols-[1.1fr_1.6fr]">
          <div>
            <p className="t-display max-w-[11ch]">
              Let&apos;s build what <span className="t-serif text-tdx-signal">grows.</span>
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link className="btn btn-signal" data-cta-id="footer-book-call" href={BOOK_HREF}>
                Book a strategy call <span aria-hidden="true" className="arr">→</span>
              </Link>
              <Link className="btn btn-ghost" data-cta-id="footer-partner" href="/agency-partners#start">
                Become an agency partner
              </Link>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-4">
            {COLUMNS.map((col) => (
              <div key={col.title}>
                <h2 className="t-kicker text-tdx-mute">{col.title}</h2>
                <ul className="mt-4 space-y-1">
                  {col.title === "Growth" && (
                    <>
                      <li><a className="link-u inline-flex min-h-9 items-center text-[14.5px] text-tdx-mist/85 hover:text-white" href="/scale?src=footer">Free SCALE™ diagnostic</a></li>
                      <li><a className="link-u inline-flex min-h-9 items-center text-[14.5px] text-tdx-mist/85 hover:text-white" href="/qualified-inquiry-calculator">Qualified inquiry calculator</a></li>
                    </>
                  )}
                  {col.links.map(([label, href]) => (
                    <li key={href}>
                      <Link className="link-u inline-flex min-h-9 items-center text-[14.5px] text-tdx-mist/85 hover:text-white" href={href}>
                        {label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-20 flex flex-col gap-6 border-t border-white/[0.07] pt-8 md:flex-row md:items-end md:justify-between">
          <Wordmark label="Technocrats Digimate" />
          <div className="flex flex-col gap-2 text-[13px] text-tdx-mute md:items-end">
            <p>
              <a className="link-u hover:text-white" href="mailto:info@technocratsdigimate.com">info@technocratsdigimate.com</a>
              <span className="px-2">·</span>
              <a className="link-u hover:text-white" href={`tel:${COMPANY.usPhone.tel}`}>{COMPANY.usPhone.display}</a>
              <span className="px-2">·</span>
              <TrackedAnchor className="link-u hover:text-white" href={COMPANY.whatsapp.href} rel="noopener" target="_blank" trackLocation="footer">WhatsApp {COMPANY.whatsapp.display}</TrackedAnchor>
            </p>
            <p>© {new Date().getFullYear()} {COMPANY.legalName} · CIN {COMPANY.cin}</p>
            <div className="[&_button]:min-h-9 [&_button]:text-tdx-mute [&_button:hover]:text-white">
              <CookiePreferencesLink />
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
