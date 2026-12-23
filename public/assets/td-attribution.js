/* First- and last-touch lead attribution. One source of truth: React pages import this file, static pages
   load it with <script>. Nothing is stored before the visitor accepts optional tracking (td_tracking_consent);
   rejecting or withdrawing deletes the cookie. The cookie td_attribution holds campaign labels, the landing
   path and the referring host only: never a full URL, query string, click id or anything typed in a form.
   /api/leads reads and re-validates it (lib/site/attribution.ts), so no form has to send it. */
(() => {
  const root = typeof globalThis === "undefined" ? window : globalThis;
  if (root.tdAttribution) return;
  const COOKIE = "td_attribution", CONSENT = "td_tracking_consent", MAX_AGE = 60 * 60 * 24 * 90;
  const OWN = "technocratsdigimate.com";
  // Visits returning from sign-in, booking or payment are the same visit, not a new source.
  const PASS_THROUGH = /(^|\.)(accounts\.google\.com|calendly\.com|razorpay\.com)$/;

  // Platform names accepted in utm_source or our own ?src= links -> [source, unpaid channel].
  const PLATFORMS = {
    google: ["google", "organic_search"], bing: ["bing", "organic_search"],
    facebook: ["facebook", "organic_social"], fb: ["facebook", "organic_social"], meta: ["meta", "organic_social"],
    instagram: ["instagram", "organic_social"], ig: ["instagram", "organic_social"],
    linkedin: ["linkedin", "organic_social"], x: ["x", "organic_social"], twitter: ["x", "organic_social"],
    youtube: ["youtube", "organic_video"], reddit: ["reddit", "community"], quora: ["quora", "community"],
    substack: ["substack", "newsletter"], newsletter: ["newsletter", "newsletter"],
    whatsapp: ["whatsapp", "messaging"], email: ["email", "email"],
    partner: ["partner", "partner_referral"], directory: ["directory", "referral"],
    chatgpt: ["chatgpt.com", "ai_referral"], perplexity: ["perplexity.ai", "ai_referral"],
    gemini: ["gemini.google.com", "ai_referral"], copilot: ["copilot.microsoft.com", "ai_referral"], claude: ["claude.ai", "ai_referral"]
  };
  // Referring hosts, first match wins (AI, mail and app hosts sit before the general Google rule).
  const HOSTS = [
    [/^(chatgpt\.com|chat\.openai\.com)$/, "chatgpt.com", "ai_referral"],
    [/^perplexity\.ai$/, "perplexity.ai", "ai_referral"],
    [/^(gemini\.google\.com|copilot\.microsoft\.com|claude\.ai|grok\.com|chat\.deepseek\.com|you\.com)$/, "", "ai_referral"],
    [/^(mail\.google\.com|com\.google\.android\.gm|outlook\.(live|office|office365)\.com|mail\.yahoo\.com)$/, "email", "email"],
    [/^(wa\.me|(api|web)\.whatsapp\.com|com\.whatsapp(\.w4b)?)$/, "whatsapp", "messaging"],
    [/^(google\.[a-z]{2,3}(\.[a-z]{2})?|com\.google\.android\.googlequicksearchbox)$/, "google", "organic_search"],
    [/^bing\.com$/, "bing", "organic_search"], [/^duckduckgo\.com$/, "duckduckgo", "organic_search"],
    [/(^|\.)search\.yahoo\.com$/, "yahoo", "organic_search"], [/^(search\.brave\.com|ecosia\.org)$/, "", "organic_search"],
    [/(^|\.)facebook\.com$|^com\.facebook\.katana$/, "facebook", "organic_social"],
    [/(^|\.)instagram\.com$|^com\.instagram\.android$/, "instagram", "organic_social"],
    [/(^|\.)linkedin\.com$|^lnkd\.in$|^com\.linkedin\.android$/, "linkedin", "organic_social"],
    [/^(t\.co|(mobile\.)?(x|twitter)\.com|com\.twitter\.android)$/, "x", "organic_social"],
    [/(^|\.)youtube\.com$|^youtu\.be$/, "youtube", "organic_video"],
    [/(^|\.)reddit\.com$|^com\.reddit\.frontpage$/, "reddit", "community"],
    [/(^|\.)quora\.com$/, "quora", "community"], [/(^|\.)substack\.com$/, "substack", "newsletter"]
  ];
  // Ad click ids prove a paid click. fbclid does not: Facebook adds it to unpaid links too.
  const PAID_CLICKS = [["gclid", "google"], ["gbraid", "google"], ["wbraid", "google"], ["msclkid", "bing"],
    ["li_fat_id", "linkedin"], ["twclid", "x"], ["rdt_cid", "reddit"], ["ttclid", "tiktok"]];
  const TYPES = {
    organic_search: "organic", organic_social: "organic", organic_video: "organic", community: "organic",
    newsletter: "organic", messaging: "organic", email: "organic", paid: "paid",
    partner_referral: "referral", ai_referral: "referral", referral: "referral", direct: "direct", unknown: "unknown"
  };

  /** Campaign label, or "" when it could hold an email address, a phone number or a spreadsheet formula. */
  function label(value) {
    const v = String(value || "").trim();
    if (!/^[A-Za-z0-9([][A-Za-z0-9 _.|:~()[\]&,/+-]{0,79}$/.test(v)) return "";
    // 10-13 digits in a row look like a phone number; longer runs are ad platform ids.
    const phone = (v.match(/\d(?:[ .()-]?\d)+/g) || []).some((run) => /^\d{10,13}$/.test(run.replace(/\D/g, "")));
    return phone ? "" : v;
  }
  function pathOnly(path) {
    return /^\/[A-Za-z0-9/_.-]{0,119}$/.test(path || "") ? path : "/";
  }
  function hostOf(url) {
    try { return new URL(url).hostname.toLowerCase().replace(/^www\./, ""); } catch { return ""; }
  }
  function channelFromMedium(medium) {
    const m = medium.toLowerCase().replace(/[ -]/g, "_");
    if (/^(cpc|ppc|cpm|cpv|cpa|display|banner|retargeting|remarketing|ads?)$/.test(m) || /^paid|_(paid|cpc|ads)$/.test(m)) return "paid";
    if (/^(organic_search|organic_social|organic_video|community|newsletter|messaging|email|ai_referral|partner_referral|referral)$/.test(m)) return m;
    if (/^(social|social_media)$/.test(m)) return "organic_social";
    if (/^(partner|affiliate)$/.test(m)) return "partner_referral";
    if (/^(sms|whatsapp)$/.test(m)) return "messaging";
    return "";
  }

  /** Describes one page load. Returns null for internal navigation, which is never a new touch. */
  function detect(page) {
    const q = new URLSearchParams(page.search || "");
    const ref = hostOf(page.referrer);
    const own = ref && (ref === OWN || ref.endsWith("." + OWN) || ref === (page.host || "").replace(/^www\./, ""));
    if (own) return null;
    const touch = { t: "", c: "", s: "", m: "", n: "", o: "", k: "", l: pathOnly(page.path), r: ref.slice(0, 80) };
    const set = (channel, source, medium) => {
      touch.c = channel; touch.t = TYPES[channel]; touch.s = source; touch.m = medium;
      return touch;
    };
    const click = PAID_CLICKS.find(([key]) => q.get(key));
    const known = HOSTS.find(([re]) => re.test(ref));

    if (q.get("utm_source") || q.get("utm_medium")) {
      const source = label(q.get("utm_source")), medium = label(q.get("utm_medium"));
      touch.n = label(q.get("utm_campaign")); touch.o = label(q.get("utm_content")); touch.k = label(q.get("utm_term"));
      const platform = PLATFORMS[source.toLowerCase()];
      const viaSource = HOSTS.find(([re]) => re.test(source.toLowerCase()));
      const stated = medium ? channelFromMedium(medium) : "";
      const inferred = platform ? platform[1] : viaSource ? viaSource[2] : "";
      // "organic" alone means unpaid; the platform says which kind.
      const channel = stated || (click ? "paid" : !medium || medium.toLowerCase() === "organic" ? inferred : "") ||
        (medium.toLowerCase() === "organic" ? "organic_search" : "unknown");
      return set(channel, source, medium);
    }
    if (click) return set("paid", click[1], "cpc");
    const viaSrc = Object.hasOwn(PLATFORMS, q.get("src") || "") ? PLATFORMS[q.get("src")] : null;
    if (viaSrc) return set(viaSrc[1], viaSrc[0], viaSrc[1]);
    if (PASS_THROUGH.test(ref)) return null;
    if (known) return set(known[2], known[1] || ref, known[2]);
    if (q.get("fbclid")) return set("organic_social", "meta", "organic_social");
    if (ref) return set("referral", ref.slice(0, 80), "referral");
    return set("direct", "", "");
  }

  /** First touch is written once. Last touch is the latest identifiable source; a direct visit never replaces one. */
  function merge(saved, touch, path, at) {
    const next = saved && saved.f ? { v: 1, f: saved.f, l: saved.l || saved.f } : null;
    if (!next) {
      // Consent given after the landing page was left: the source was not recorded, which is not "direct".
      const first = { ...(touch || { t: "unknown", c: "unknown", s: "", m: "", n: "", o: "", k: "", l: pathOnly(path), r: "" }), a: at };
      return { v: 1, f: first, l: first };
    }
    if (!touch || touch.t === "direct" || touch.t === "unknown" && !touch.s) return next;
    const same = ["c", "s", "m", "n", "o", "k", "r"].every((key) => next.l[key] === touch[key]);
    return same ? next : { ...next, l: { ...touch, a: at } };
  }

  root.tdAttribution = { detect, merge };
  if (typeof document === "undefined" || typeof location === "undefined") return;

  // Team devices: opening any page once with ?tdx_device=internal marks this browser, ?tdx_device=visitor unmarks
  // it. The marker holds no identity; it only labels this browser's own GA4 hits (traffic_type=internal), which the
  // GA4 "Internal Traffic" data filter matches. It never loads a tag: consent still decides that.
  try {
    const q = new URLSearchParams(location.search), device = q.get("tdx_device");
    if (device === "internal" || device === "visitor") {
      const on = device === "internal";
      document.cookie = "td_internal=" + (on ? "1; Max-Age=31536000" : "; Max-Age=0") + "; Path=/; SameSite=Lax" + (location.protocol === "https:" ? "; Secure" : "");
      q.delete("tdx_device");
      history.replaceState(history.state, "", location.pathname + (String(q) ? "?" + q : "") + location.hash);
      const note = () => {
        const box = document.createElement("p");
        box.setAttribute("role", "status");
        box.textContent = on ? "This browser is now marked as internal. Its visits are labelled in GA4."
          : "This browser is no longer marked as internal.";
        box.style.cssText = "position:fixed;top:12px;left:12px;right:12px;z-index:9999;margin:0 auto;max-width:460px;padding:14px 18px;border-radius:10px;background:#fff;color:#111;font:600 15px/1.4 system-ui,sans-serif;box-shadow:0 6px 28px rgba(0,0,0,.3)";
        document.body.appendChild(box);
        setTimeout(() => box.remove(), 8000);
      };
      if (document.readyState === "complete") setTimeout(note, 0);
      else window.addEventListener("load", () => setTimeout(note, 0));
    }
    if (document.cookie.split("; ").includes("td_internal=1")) {
      const layer = (window.dataLayer = window.dataLayer || []);
      (function () { layer.push(arguments); })("set", { traffic_type: "internal" });
    }
  } catch { /* a label must never break a page */ }

  // Read once at load and kept in memory only, so client-side navigation before consent does not lose it.
  const landing = { search: location.search, referrer: document.referrer, host: location.hostname, path: location.pathname };
  const readCookie = (name) => document.cookie.split("; ").find((c) => c.startsWith(name + "="))?.slice(name.length + 1);
  const secure = location.protocol === "https:" ? "; Secure" : "";
  let applied = "";
  function sync() {
    try {
      const choice = readCookie(CONSENT) || "";
      if (choice === applied) return;
      applied = choice;
      const raw = readCookie(COOKIE);
      if (choice !== "accepted") {
        if (raw) document.cookie = COOKIE + "=; Max-Age=0; Path=/; SameSite=Lax" + secure;
        return;
      }
      let saved = null;
      try { saved = JSON.parse(decodeURIComponent(raw || "")); } catch { /* absent or damaged: start again */ }
      const value = encodeURIComponent(JSON.stringify(merge(saved, detect(landing), landing.path, new Date().toISOString().slice(0, 16) + "Z")));
      if (value.length < 3500 && value !== raw) document.cookie = COOKIE + "=" + value + "; Max-Age=" + MAX_AGE + "; Path=/; SameSite=Lax" + secure;
    } catch { /* attribution must never break a page */ }
  }
  sync();
  window.addEventListener("td-cookie-consent-changed", sync);
  window.addEventListener("storage", sync);
  // Static pages have their own consent buttons and no shared event; their choice is saved during the click.
  document.addEventListener("click", () => setTimeout(sync, 0));
})();
