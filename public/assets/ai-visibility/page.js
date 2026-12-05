/* Standalone public page: shares the site's consent key and existing GTM container.
   No form values, email, domain, request ID or query strings enter analytics. */
(() => {
  "use strict";
  const consentKey = "td_tracking_consent";
  const pagePath = "/ai-visibility-pilot.html";
  const form = document.getElementById("snapshot-form");
  const submit = document.getElementById("submit-button");
  const status = document.getElementById("form-status");
  const panel = document.getElementById("cookie-panel");
  const preferences = document.getElementById("cookie-preferences");
  let choice = null;
  let tagsLoaded = false;
  let pageTracked = false;
  let started = false;
  let submitting = false;
  let requestId = null;
  let configPromise;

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
  form.addEventListener("input", () => {
    // An edited request is a new request; an unchanged retry retains its ID.
    if (!submitting) requestId = null;
    if (!started) {
      started = true;
      track("ai_visibility_form_start");
    }
  });
  const website = document.getElementById("website");
  website.addEventListener("input", () => website.setCustomValidity(""));
  function safeWebsite(value) {
    try {
      const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(value) ? value : "https://" + value);
      if (!["http:", "https:"].includes(url.protocol) || url.username || url.password ||
          !url.hostname.includes(".") || url.hostname === "localhost" || /^[\d.]+$/.test(url.hostname)) return null;
      return url.origin; // Discard potentially private paths, query values and fragments.
    } catch { return null; }
  }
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
    const utm = {};
    if (consented()) {
      const params = new URLSearchParams(location.search);
      for (const key of ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"]) {
        const value = params.get(key);
        if (value && /^[a-zA-Z0-9 _.-]{1,100}$/.test(value)) utm[key] = value;
      }
    }
    requestId ||= crypto.randomUUID();
    const body = {
      niche: "ai_visibility", page: "ai-visibility-pilot", pagePath,
      formType: "ai_visibility_snapshot", contactConsent: fields.get("contactConsent") === "on",
      consentStatus: "snapshot_request_consent_v1", requestId, utm,
      answers: {
        name: String(fields.get("name") || "").trim(),
        email: String(fields.get("email") || "").trim(),
        website: site, market: String(fields.get("market") || "").trim(),
        role: String(fields.get("role") || ""), companyFax: String(fields.get("companyFax") || "")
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
      document.getElementById("form-intro").hidden = true;
      document.getElementById("request-reference").textContent = requestId;
      const success = document.getElementById("success-panel");
      success.hidden = false;
      success.focus();
      if (result.duplicate !== true) track("ai_visibility_request_accepted");
    } catch (error) {
      status.textContent = error.name === "AbortError"
        ? "Confirmation is taking too long. Your request may have arrived. Retry with the same details or email us with reference " + requestId + "."
        : error.message === "Failed to fetch"
          ? "Connection interrupted. Your details are still here. Please retry or use the email link below."
          : error.message;
      track("ai_visibility_form_error", { error_type: error.name === "AbortError" ? "timeout" : "submission" });
      status.focus();
    } finally {
      clearTimeout(timeout);
      submitting = false;
      submit.disabled = false;
      submit.textContent = "Get my free AI snapshot";
      form.removeAttribute("aria-busy");
    }
  });
})();
