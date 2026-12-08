/* Consent-gated Meta Pixel for TDX AI visibility education pages (hub, guides, AI Visibility
   blog posts). Nothing is requested from Meta until the visitor has chosen "accepted" in the
   site's shared td_tracking_consent preference. After acceptance it sends exactly one PageView
   and one ViewContent per page view, to dataset 357870675925394 only (trackSingle), with
   content_ids prefixed "tdx-aiv-edu-" so education visitors stay separate from the
   $99 audit audiences ("tdx-ai-visibility-audit") and from workshop visitors. No contact
   details, form values or identifiers are sent; automatic configuration is off.
   Static pages: also wires #cookie-panel / #cookie-preferences (same markup and storage as
   the pilot page). Next.js pages: the site banner dispatches td-cookie-consent-changed. */
(function () {
  "use strict";
  var w = window, d = document;
  if (w.tdxAiv) return; // loaded once per document
  var KEY = "td_tracking_consent", PIXEL = "357870675925394", PREFIX = "tdx-aiv-edu-";
  var started = false, revoked = false, sent = {}, pending = null;

  function readChoice() {
    var v = null;
    try { v = w.localStorage.getItem(KEY); } catch (e) { /* storage blocked */ }
    if (v !== "accepted" && v !== "rejected") {
      var m = (d.cookie || "").match(/(?:^|;\s*)td_tracking_consent=(accepted|rejected)(?:;|$)/);
      v = m ? m[1] : null;
    }
    return v;
  }

  function storeChoice(v) {
    try { w.localStorage.setItem(KEY, v); } catch (e) { /* storage blocked */ }
    d.cookie = KEY + "=" + v + "; Max-Age=31536000; Path=/; SameSite=Lax" + (w.location.protocol === "https:" ? "; Secure" : "");
    try { w.dispatchEvent(new CustomEvent("td-cookie-consent-changed", { detail: { choice: v } })); } catch (e) { /* old browser */ }
  }

  function rand() {
    try { return w.crypto.randomUUID(); } catch (e) { return Date.now().toString(36) + Math.random().toString(36).slice(2, 10); }
  }

  function installBase() {
    if (w.fbq) return;
    var n = w.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
    if (!w._fbq) w._fbq = n;
    n.push = n; n.loaded = true; n.version = "2.0"; n.queue = [];
    var s = d.createElement("script");
    s.async = true; s.src = "https://connect.facebook.net/en_US/fbevents.js";
    var first = d.getElementsByTagName("script")[0];
    (first && first.parentNode ? first.parentNode : d.head).insertBefore(s, first || null);
  }

  function start() {
    if (!started) {
      installBase();
      if (!w.__tdxAivPixelInit) {
        w.fbq("set", "autoConfig", false, PIXEL);
        w.fbq("init", PIXEL);
        w.__tdxAivPixelInit = true;
      }
      started = true;
    }
    if (revoked) { w.fbq("consent", "grant"); revoked = false; }
  }

  function cleanId(id) {
    id = String(id || "").toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "").slice(0, 80);
    return id ? PREFIX + id : PREFIX + "page";
  }

  // Sends PageView + ViewContent once per (path, content id) for this document.
  function view(meta) {
    meta = meta || {};
    pending = meta;
    if (readChoice() !== "accepted") return false;
    var id = cleanId(meta.id), key = w.location.pathname + "|" + id;
    if (sent[key]) return false;
    start();
    sent[key] = true;
    w.fbq("trackSingle", PIXEL, "PageView", {}, { eventID: "aiv-pv-" + rand() });
    w.fbq("trackSingle", PIXEL, "ViewContent", {
      content_ids: [id],
      content_type: "product",
      content_category: "ai_visibility_education",
      content_name: String(meta.name || d.title || "").slice(0, 120)
    }, { eventID: "aiv-view-" + rand() });
    return true;
  }

  function onChoice(v) {
    if (v === "accepted") { if (pending) view(pending); }
    else if (v === "rejected" && started && !revoked) { w.fbq("consent", "revoke"); revoked = true; }
  }

  w.addEventListener("td-cookie-consent-changed", function (e) { onChoice(e && e.detail && e.detail.choice); });

  // Static article pages carry their own preference panel (Next.js pages use the site banner).
  function wirePanel() {
    var panel = d.getElementById("cookie-panel"), prefs = d.getElementById("cookie-preferences");
    if (!panel) return;
    if (!readChoice()) panel.hidden = false;
    if (prefs) {
      prefs.hidden = false;
      prefs.addEventListener("click", function () { panel.hidden = false; var b = panel.querySelector("button"); if (b) b.focus(); });
    }
    var buttons = panel.querySelectorAll("[data-consent]");
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].addEventListener("click", function (e) {
        var v = e.currentTarget.getAttribute("data-consent");
        if (v !== "accepted" && v !== "rejected") return;
        panel.hidden = true;
        storeChoice(v);
      });
    }
  }

  w.tdxAiv = { view: view, choice: readChoice };
  wirePanel();
  var me = d.currentScript;
  var auto = me && me.getAttribute("data-aiv-content");
  if (auto) view({ id: auto, name: me.getAttribute("data-aiv-name") || d.title });
  var q = w.tdxAivQ || [];
  for (var j = 0; j < q.length; j++) view(q[j]);
  w.tdxAivQ = { push: function (m) { view(m); } };
})();
