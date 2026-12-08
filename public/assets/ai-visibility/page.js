/* Standalone public page: shares the site's consent key and existing GTM container.
   No form values, email, domain, request ID or query strings enter analytics. */
(() => {
  "use strict";
  const consentKey = "td_tracking_consent";
  const pagePath = "/ai-visibility-pilot.html";
  const panel = document.getElementById("cookie-panel");
  const preferences = document.getElementById("cookie-preferences");
  let choice = null;
  let tagsLoaded = false;
  let pageTracked = false;
  let configPromise;
  let metaPixelId = null;
  let ga4Id = null;

  try { choice = localStorage.getItem(consentKey); } catch { /* Storage is optional. */ }
  if (choice !== "accepted" && choice !== "rejected") {
    choice = document.cookie.split("; ").find(value => value.startsWith(consentKey + "="))?.split("=")[1];
  }
  const consented = () => choice === "accepted";
  window.dataLayer = window.dataLayer || [];
  function consentCommand() { window.dataLayer.push(arguments); }
  function updateConsent(value) {
    const state = value ? "granted" : "denied";
    consentCommand("consent", value ? "update" : "default", {
      analytics_storage: state, ad_storage: state, ad_user_data: state, ad_personalization: state
    });
  }
  updateConsent(false);
  function track(event, properties = {}) {
    if (!consented()) return;
    window.dataLayer.push({ event, page_path: pagePath, funnel_type: "ai_visibility", ...properties });
  }
  async function enableTracking() {
    updateConsent(true);
    if (!pageTracked) {
      track("ai_visibility_page_view");
      pageTracked = true;
    }
    // First-party configuration contains only the public container ID.
    configPromise ||= fetch("/api/ai-visibility/config", { cache: "no-store" })
      .then(response => response.ok ? response.json() : {}).catch(() => ({}));
    const config = await configPromise;
    if (!consented() || tagsLoaded || !/^GTM-[A-Z0-9]+$/.test(config.gtmId || "")) return;
    metaPixelId = /^\d{5,20}$/.test(config.metaPixelId || "") ? config.metaPixelId : null;
    ga4Id = /^G-[A-Z0-9]+$/.test(config.ga4Id || "") ? config.ga4Id : null;
    window.dataLayer.push({ event: "consent_granted", pixel_id: metaPixelId,
      consent: { analytics_storage: "granted", ad_storage: "granted", ad_user_data: "granted", ad_personalization: "granted" } });
    tagsLoaded = true;
    window.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
    const script = document.createElement("script");
    script.async = true;
    script.id = "gtm-script";
    script.src = "https://www.googletagmanager.com/gtm.js?id=" + encodeURIComponent(config.gtmId);
    document.head.appendChild(script);
  }
  preferences.hidden = false;
  panel.hidden = choice === "accepted" || choice === "rejected";
  if (consented()) void enableTracking();
  preferences.addEventListener("click", () => {
    panel.hidden = false;
    panel.querySelector("button").focus();
  });
  document.querySelectorAll("[data-consent]").forEach(button => {
    button.addEventListener("click", () => {
      const wasAccepted = consented();
      choice = button.dataset.consent;
      try { localStorage.setItem(consentKey, choice); } catch { /* Cookie fallback below. */ }
      document.cookie = consentKey + "=" + choice + "; Max-Age=31536000; Path=/; SameSite=Lax" +
        (location.protocol === "https:" ? "; Secure" : "");
      panel.hidden = true;
      preferences.focus({ preventScroll: true });
      if (consented()) void enableTracking();
      else if (wasAccepted) location.reload(); // Unload previously granted vendor scripts.
    });
  });
  document.querySelectorAll("[data-cta]").forEach(link => {
    link.addEventListener("click", () => track("ai_visibility_cta_click", { cta_location: link.dataset.cta }));
  });
  function safeWebsite(value) {
    try {
      const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(value) ? value : "https://" + value);
      if (!["http:", "https:"].includes(url.protocol) || url.username || url.password ||
          !/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,63}$/i.test(url.hostname) ||
          /\.(local|localhost|internal)$/i.test(url.hostname)) return null;
      return url.origin;
    } catch { return null; }
  }
  const starter = document.getElementById("hero-capture");
  const starterWebsite = document.getElementById("hero-website");
  if (starter && starterWebsite) {
    starterWebsite.addEventListener("input", () => starterWebsite.setCustomValidity(""));
    starter.addEventListener("submit", event => {
      event.preventDefault();
      if (!starter.reportValidity()) return;
      const site = safeWebsite(starterWebsite.value.trim());
      if (!site) {
        starterWebsite.setCustomValidity("Enter a public website, such as example.com.");
        starterWebsite.reportValidity(); return;
      }
      const target = document.getElementById("website");
      target.value = site;
      target.dispatchEvent(new Event("input", { bubbles: true }));
      document.getElementById("name").focus();
      // Only prefill the contact step; no lead or conversion is sent here.
    });
  }
  function renderAvailability(zone) {
    const label = document.getElementById("availability-label");
    const list = document.getElementById("availability-windows");
    if (!label || !list) return;
    try {
      const dateFormat = new Intl.DateTimeFormat(undefined, { timeZone: zone, weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
      const timeFormat = new Intl.DateTimeFormat(undefined, { timeZone: zone, hour: "numeric", minute: "2-digit", timeZoneName: "short" });
      const now = new Date();
      const parts = Object.fromEntries(new Intl.DateTimeFormat("en", { timeZone: "Asia/Kolkata", year: "numeric", month: "numeric", day: "numeric" }).formatToParts(now).map(p => [p.type, p.value]));
      const start = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), 13, 30);
      const rows = [];
      for (let day = 0; day < 8 && rows.length < 6; day++) {
        const from = new Date(start + day * 86400000), to = new Date(from.getTime() + 4 * 3600000);
        if (from.getUTCDay() === 0 || to <= now) continue;
        const item = document.createElement("li");
        item.textContent = dateFormat.format(from) + " – " + timeFormat.format(to);
        rows.push(item);
      }
      label.textContent = "Upcoming consultation windows in " + zone + ":";
      list.replaceChildren(...rows);
    } catch {
      label.textContent = "Enter a valid timezone to see local dates. Base hours: Mon–Sat, 7–11 PM IST (UTC+5:30).";
      list.replaceChildren();
    }
  }
  function bindForm(isDemo) {
  const form = document.getElementById(isDemo ? "demo-form" : "snapshot-form");
  if (!form) return;
  const submit = document.getElementById(isDemo ? "demo-submit" : "submit-button");
  const status = document.getElementById(isDemo ? "demo-form-status" : "form-status");
  const originalLabel = submit.textContent;
  let started = false, submitting = false, requestId = null;
  const timezone = isDemo ? document.getElementById("demo-timezone") : null;
  if (timezone) {
    try { timezone.value = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { /* Visitor can enter it. */ }
    renderAvailability(timezone.value);
    timezone.addEventListener("input", () => { timezone.setCustomValidity(""); renderAvailability(timezone.value.trim()); });
  }
  form.addEventListener("input", () => {
    // An edited request is a new request; an unchanged retry retains its ID.
    if (!submitting) requestId = null;
    if (!started) {
      started = true;
      track(isDemo ? "ai_visibility_demo_form_start" : "ai_visibility_form_start");
    }
  });
  const website = document.getElementById(isDemo ? "demo-website" : "website");
  website.addEventListener("input", () => website.setCustomValidity(""));
  submit.disabled = false;
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (submitting || !form.reportValidity()) return;
    const fields = new FormData(form);
    const site = safeWebsite(String(fields.get("website") || "").trim());
    if (!site) {
      website.setCustomValidity("Enter a public website, such as example.com.");
      website.reportValidity();
      return;
    }
    if (isDemo) try {
      if (!String(fields.get("timezone") || "").trim()) throw new Error("missing");
      new Intl.DateTimeFormat("en", { timeZone: String(fields.get("timezone")).trim() });
    } catch {
      timezone.setCustomValidity("Enter a timezone such as America/New_York or Asia/Kolkata.");
      timezone.reportValidity(); return;
    }
    const utm = {};
    if (consented()) {
      const params = new URLSearchParams(location.search);
      let stored = {};
      try { stored = JSON.parse(sessionStorage.getItem("td_utm_attribution") || "{}"); } catch { /* Storage is optional. */ }
      for (const key of ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"]) {
        const value = params.get(key) || stored[key];
        if (value && /^[a-zA-Z0-9 _.-]{1,100}$/.test(value)) utm[key] = value;
      }
      if (!utm.utm_source) try {
        const host = new URL(document.referrer).hostname.replace(/^www\./, "");
        const ai = ["chatgpt.com", "chat.openai.com", "perplexity.ai", "gemini.google.com", "copilot.microsoft.com", "claude.ai"];
        const search = ["google.com", "google.co.in", "google.co.uk", "bing.com", "duckduckgo.com", "search.yahoo.com"];
        if (ai.includes(host) || search.includes(host)) {
          utm.utm_source = host; utm.utm_medium = ai.includes(host) ? "ai_referral" : "organic";
        }
      } catch { /* Missing referrer is unknown, not proof of direct traffic. */ }
    }
    requestId ||= crypto.randomUUID();
    const body = {
      niche: "ai_visibility", page: "ai-visibility-pilot", pagePath,
      formType: isDemo ? "ai_visibility_demo" : "ai_visibility_snapshot", contactConsent: fields.get("contactConsent") === "on",
      consentStatus: isDemo ? "demo_request_consent_v1" : "snapshot_request_consent_v1", requestId, utm,
      // Optional promotional email opt-in, kept separate from the required request consent.
      ...(isDemo ? {} : { marketingConsent: fields.get("marketingConsent") === "on" }),
      answers: {
        name: String(fields.get("name") || "").trim(),
        email: String(fields.get("email") || "").trim(),
        website: site,
        ...(isDemo ? { businessType: String(fields.get("businessType") || ""),
        preferredTime: String(fields.get("preferredTime") || "").trim(),
        timezone: String(fields.get("timezone") || "").trim(),
        phone: String(fields.get("phone") || "").trim() } : {
          service: String(fields.get("service") || "").trim(),
          market: String(fields.get("market") || "").trim() }),
        companyFax: String(fields.get("companyFax") || "")
      }
    };
    submitting = true;
    submit.disabled = true;
    submit.textContent = "Sending your request…";
    form.setAttribute("aria-busy", "true");
    status.textContent = "";
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch("/api/leads", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body), signal: controller.signal
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || result.ok !== true || result.requestId !== requestId) {
        const message = response.status === 429
          ? "Too many attempts. Please wait a few minutes or use the email link below."
          : "We couldn’t confirm your request. Your details are still here. Try again or use the email link below.";
        throw new Error(message);
      }
      form.hidden = true;
      if (!isDemo) document.getElementById("form-intro").hidden = true;
      document.getElementById(isDemo ? "demo-reference" : "request-reference").textContent = requestId;
      const success = document.getElementById(isDemo ? "demo-success" : "success-panel");
      if (!isDemo && result.waitlist === true) {
        // Weekly capacity reached: the request is stored and queued, not accepted for this week.
        document.getElementById("success-title").textContent = "You’re on the waitlist.";
        document.getElementById("success-message").textContent = "This week’s free snapshots are fully booked. Your request is saved and we’ll email you when a slot opens, usually within a week.";
      }
      success.hidden = false;
      success.focus();
      if (result.duplicate !== true) {
        track(isDemo ? "ai_visibility_demo_request_accepted" : "ai_visibility_request_accepted");
        // The existing container has a Google tag but no lead-event mapping.
        // Queue one event to that destination; never initialise a second tag.
        if (consented() && ga4Id) consentCommand("event", "generate_lead", {
          send_to: ga4Id, enquiry_type: isDemo ? "strategy_call" : "snapshot",
          funnel_type: "ai_visibility", page_location: location.origin + pagePath
        });
        // Reuse only the already configured pixel loaded by the existing container.
        // No advanced matching or form values are sent.
        if (consented() && metaPixelId && typeof window.fbq === "function") {
          window.fbq("trackSingle", metaPixelId, "Lead", {
            content_name: isDemo ? "AI visibility strategy call" : "AI visibility snapshot",
            content_category: "ai_visibility"
          });
        }
      }
    } catch (error) {
      status.textContent = error.name === "AbortError"
        ? "Confirmation is taking too long. Your request may have arrived. Retry with the same details or email us with reference " + requestId + "."
        : error.message === "Failed to fetch"
          ? "Connection interrupted. Your details are still here. Please retry or use the email link below."
          : error.message;
      track(isDemo ? "ai_visibility_demo_form_error" : "ai_visibility_form_error", { error_type: error.name === "AbortError" ? "timeout" : "submission" });
      status.focus();
    } finally {
      clearTimeout(timeout);
      submitting = false;
      submit.disabled = false;
      submit.textContent = originalLabel;
      form.removeAttribute("aria-busy");
    }
  });
  }
  bindForm(false);
  bindForm(true);
})();
