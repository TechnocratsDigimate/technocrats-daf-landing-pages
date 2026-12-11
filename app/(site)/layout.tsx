import "@/components/tdx/tdx.css";
import { fontVariables } from "@/components/tdx/fonts";
import { SiteHeader } from "@/components/tdx/SiteHeader";
import { SiteFooter } from "@/components/tdx/SiteFooter";
import { Behaviours } from "@/components/tdx/Behaviours";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`tdx ${fontVariables}`}>
      <a className="skip" href="#main">Skip to content</a>
      <SiteHeader />
      <main id="main">{children}</main>
      <SiteFooter />
      <Behaviours />
    </div>
  );
}
