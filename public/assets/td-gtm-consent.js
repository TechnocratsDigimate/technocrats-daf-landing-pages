/* Consent-gated Google Tag Manager for standalone pages that do not use the React layout.
   Nothing optional loads before the visitor accepts. The choice is shared with the rest of the site
   (td_tracking_consent). Rejecting after accepting reloads the page, so loaded tags stop running. */
(() => {
  if (window.tdGtmConsent) return;
  const KEY = "td_tracking_consent", GTM = "GTM-T55Z3JH6";
  const live = ["technocratsdigimate.com", "www.technocratsdigimate.com"].includes(location.hostname);
  const panel = document.getElementById("td-consent"), settings = document.getElementById("td-consent-settings");
  const layer = (window.dataLayer = window.dataLayer || []);
  let loaded = false;

  function choice() {
    let v = null;
    try { v = localStorage.getItem(KEY); } catch { /* storage blocked */ }
    if (v !== "accepted" && v !== "rejected") v = document.cookie.split("; ").find((c) => c.startsWith(KEY + "="))?.split("=")[1];
    return v === "accepted" || v === "rejected" ? v : null;
  }
  function consent() { layer.push(arguments); }
  const state = (v) => ({ analytics_storage: v, ad_storage: v, ad_user_data: v, ad_personalization: v });

  function start() {
    if (loaded || !live || choice() !== "accepted") return;
    loaded = true;
    consent("consent", "update", state("granted"));
    layer.push({ event: "consent_granted" });
    layer.push({ "gtm.start": Date.now(), event: "gtm.js" });
    const s = document.createElement("script");
    s.id = "gtm-script"; s.async = true;
    s.src = "https://www.googletagmanager.com/gtm.js?id=" + GTM;
    document.head.appendChild(s);
  }
  function choose(v) {
    try { localStorage.setItem(KEY, v); } catch { /* storage blocked */ }
    document.cookie = KEY + "=" + v + "; Max-Age=31536000; Path=/; SameSite=Lax" + (location.protocol === "https:" ? "; Secure" : "");
    panel.hidden = true;
    window.dispatchEvent(new CustomEvent("td-cookie-consent-changed", { detail: { choice: v } }));
    if (v === "accepted") start();
    else if (loaded) location.reload();
  }
  consent("consent", "default", state("denied"));
  panel.querySelectorAll("[data-consent]").forEach((b) => b.addEventListener("click", () => choose(b.dataset.consent)));
  settings.addEventListener("click", () => { panel.hidden = false; panel.querySelector("button").focus(); });
  // A withdrawal in another tab also stops the tags here.
  window.addEventListener("storage", (e) => { if (e.key === KEY && loaded && e.newValue !== "accepted") location.reload(); });
  panel.hidden = choice() !== null;
  window.tdGtmConsent = true;
  start();
})();
