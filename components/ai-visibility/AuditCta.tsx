const AUDIT_URL = "https://tdxlive.technocratsdigimate.com/ai-visibility-audit";

/** Article-to-audit link with a unique utm_content per page, e.g. hub_audit_cta. */
export function auditHref(placement: string) {
  const content = `${placement.replace(/[^a-z0-9]+/gi, "_").toLowerCase()}_audit_cta`;
  return `${AUDIT_URL}?utm_source=technocratsdigimate&utm_medium=referral&utm_campaign=aiv_education&utm_content=${content}`;
}

/** Paid self-serve option shown beside (never instead of) the free snapshot offer. */
export function AuditCta({ placement, tone = "dark", className = "" }: { placement: string; tone?: "dark" | "light"; className?: string }) {
  const muted = tone === "dark" ? "text-slate-300" : "text-ink/80";
  const heading = tone === "dark" ? "text-white" : "text-ink";
  const box = tone === "dark" ? "border-gold/30 bg-gold/5" : "border-line bg-white";
  const button = tone === "dark" ? "bg-gold text-ink hover:bg-gold-soft" : "bg-ink text-white hover:bg-black";
  return (
    <aside className={`rounded-2xl border p-7 ${box} ${className}`} aria-labelledby={`audit-cta-${placement}`}>
      <p className={`text-sm font-bold uppercase tracking-widest ${muted}`}>Paid option · $99 one-time</p>
      <h2 id={`audit-cta-${placement}`} className={`mt-2 text-2xl font-bold ${heading}`}>Want a written audit of your own business?</h2>
      <p className={`mt-3 leading-7 ${muted}`}>
        The TDX AI Visibility Audit checks 10 buyer-intent questions about your business on at least 2 AI platforms,
        compares you with up to 3 competitors, and delivers a prioritised PDF within 48 hours.
        One-time $99, no subscription.
      </p>
      <a
        className={`mt-5 inline-flex min-h-12 items-center rounded-lg px-6 py-3 font-bold transition ${button}`}
        href={auditHref(placement)}
        data-cta="aiv_audit"
      >
        Get the $99 AI Visibility Audit
      </a>
      <p className={`mt-3 text-sm ${muted}`}>No guarantee of rankings, AI recommendations, traffic or revenue. The free snapshot remains available.</p>
    </aside>
  );
}
