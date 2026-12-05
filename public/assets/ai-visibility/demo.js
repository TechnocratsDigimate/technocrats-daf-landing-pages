/* Illustrative UI only. This does not call, or simulate completion of, an audit. */
(() => {
  "use strict";
  const get = id => document.getElementById(id);
  const menu = document.querySelector(".menu-toggle");
  menu.hidden = false;
  menu.addEventListener("click", () => {
    const expanded = menu.getAttribute("aria-expanded") !== "true";
    menu.setAttribute("aria-expanded", String(expanded));
    get("mobile-nav").hidden = !expanded;
  });
  get("mobile-nav").querySelectorAll("a").forEach(link => link.addEventListener("click", () => {
    get("mobile-nav").hidden = true;
    menu.setAttribute("aria-expanded", "false");
  }));
  const source = document.querySelector(".source-toggle");
  source.addEventListener("click", () => {
    const expanded = source.getAttribute("aria-expanded") !== "true";
    source.setAttribute("aria-expanded", String(expanded));
    get("hero-sources").hidden = !expanded;
  });
  const samples = {
    chatgpt: { name: "ChatGPT", mentions: 3, citations: 2, competitor: 4 },
    gemini: { name: "Gemini", mentions: 3, citations: 1, competitor: 4 },
    perplexity: { name: "Perplexity", mentions: 2, citations: 2, competitor: 3 },
    google: { name: "Google AI Search", unavailable: true }
  };
  const tabs = [...document.querySelectorAll("[data-view]")];
  let selected = "visibility";
  function render() {
    const sample = samples[get("demo-platform").value];
    const missing = sample.unavailable;
    get("demo-title").textContent = { visibility: "Brand visibility overview", citations: "Citation evidence", answers: "AI response analysis" }[selected];
    get("demo-coverage").textContent = missing ? "Not collected in this illustrative example" : "5 illustrative answers · " + sample.name;
    get("demo-mentions").textContent = missing ? "—" : sample.mentions + " / 5";
    get("demo-rate").textContent = missing ? "Unavailable does not mean zero visibility" : sample.mentions * 20 + "% of collected sample answers";
    get("demo-citations").textContent = missing ? "—" : sample.citations + " / 5";
    get("demo-collected").textContent = missing ? "— / 5" : "5 / 5";
    get("demo-status").textContent = missing ? "No answers collected; excluded from calculations" : "All planned sample answers represented";
    get("business-count").textContent = missing ? "—" : sample.mentions + "/5";
    get("competitor-count").textContent = missing ? "—" : sample.competitor + "/5";
    get("business-bar").style.setProperty("--bar", missing ? "0%" : sample.mentions * 20 + "%");
    get("competitor-bar").style.setProperty("--bar", missing ? "0%" : sample.competitor * 20 + "%");
    for (const tab of tabs) {
      const active = tab.dataset.view === selected;
      tab.setAttribute("aria-selected", String(active));
      tab.tabIndex = active ? 0 : -1;
      get("view-" + tab.dataset.view).hidden = !active || missing;
    }
    get("demo-panel").setAttribute("aria-labelledby", "tab-" + selected);
    get("demo-announcement").textContent = missing ? sample.name + ": no evidence available in this example. No results or sources are inferred." : sample.name + " illustrative " + selected + " view. Not real product results.";
  }
  for (const [index, tab] of tabs.entries()) {
    tab.addEventListener("click", () => { selected = tab.dataset.view; render(); });
    tab.addEventListener("keydown", event => {
      const next = { ArrowRight: (index + 1) % tabs.length, ArrowLeft: (index + tabs.length - 1) % tabs.length, Home: 0, End: tabs.length - 1 }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      selected = tabs[next].dataset.view;
      render(); tabs[next].focus();
    });
  }
  get("demo-platform").addEventListener("change", render);
})();
