import "@/components/tdx/tdx.css";
import { fontVariables } from "@/components/tdx/fonts";
import { SiteHeader } from "@/components/tdx/SiteHeader";
import { SiteFooter } from "@/components/tdx/SiteFooter";
import { Behaviours } from "@/components/tdx/Behaviours";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`tdx ${fontVariables}`}>
      {/* Marks TDX pages before first paint (replaces a costly html:has(.tdx) selector). */}
      <script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.add('tdx-site')" }} />
      <a className="skip" href="#main">Skip to content</a>
      <SiteHeader />
      <main id="main" tabIndex={-1} className="outline-none">{children}</main>
      <SiteFooter />
      <Behaviours />
    </div>
  );
}
