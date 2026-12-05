/* Organic attribution for AI visibility articles. Stores only campaign parameters or a
   recognised search/AI referrer hostname, and only after the visitor accepted tracking on
   this site (shared td_tracking_consent key). Loads no third-party script. The landing page
   reads the same session key when a request form is submitted. */
(() => {
  let consent = null;
  try { consent = localStorage.getItem("td_tracking_consent"); } catch { /* optional */ }
  if (!consent) consent = document.cookie.split("; ").find(v => v.startsWith("td_tracking_consent="))?.split("=")[1];
  if (consent !== "accepted") return;
  const key = "td_utm_attribution";
  try { if (JSON.parse(sessionStorage.getItem(key) || "{}").utm_source) return; } catch { /* optional */ }
  const params = new URLSearchParams(location.search), utm = {};
  for (const k of ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"]) {
    const v = params.get(k); if (v && /^[a-zA-Z0-9 _.-]{1,100}$/.test(v)) utm[k] = v;
  }
  if (!utm.utm_source) try {
    const host = new URL(document.referrer).hostname.replace(/^www\./, "");
    const ai = ["chatgpt.com", "chat.openai.com", "perplexity.ai", "gemini.google.com", "copilot.microsoft.com", "claude.ai"];
    const search = ["google.com", "google.co.in", "google.co.uk", "bing.com", "duckduckgo.com", "search.yahoo.com"];
    if (ai.includes(host) || search.includes(host)) { utm.utm_source = host; utm.utm_medium = ai.includes(host) ? "ai_referral" : "organic"; }
  } catch { /* missing referrer stays unattributed */ }
  if (utm.utm_source) try { sessionStorage.setItem(key, JSON.stringify(utm)); } catch { /* optional */ }
})();
