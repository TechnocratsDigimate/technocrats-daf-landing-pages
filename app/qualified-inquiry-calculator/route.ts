// Render a standalone document with opt-in measurement and no third-party booking embed.
import { emailEnabled, whatsappEnabled } from "@/lib/site/calculator-followup";
export const dynamic = "force-static";

export function GET() {
  return new Response(page, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Referrer-Policy": "no-referrer",
      "Content-Security-Policy": "default-src 'self'; script-src 'self' https://www.googletagmanager.com https://connect.facebook.net https://www.googleadservices.com; connect-src 'self' https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com https://*.google.com https://*.googleadservices.com https://*.doubleclick.net https://*.facebook.com https://connect.facebook.net; img-src 'self' data: https://*.facebook.com https://*.google.com https://*.googletagmanager.com https://*.google-analytics.com https://*.googleadservices.com https://*.doubleclick.net; frame-src https://*.googletagmanager.com https://*.doubleclick.net; style-src 'self' 'unsafe-inline'; form-action 'self'; base-uri 'none'; object-src 'none'",
    },
  });
}

const email = emailEnabled();
const wa = whatsappEnabled();
const page = `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="canonical" href="https://technocratsdigimate.com/qualified-inquiry-calculator">
<title>Free Qualified Inquiry Calculator | Technocrats Digimate</title>
<meta name="description" content="Compare two paid campaigns on cost per qualified inquiry, qualification rate and cost per attended call. A free calculator for marketing agency owners.">
<link rel="stylesheet" href="/assets/inquiry/style.css?v=4"><script defer src="/assets/td-attribution.js?v=2"></script><script defer src="/assets/inquiry/measure.js?v=3"></script><script defer src="/assets/inquiry/app.js?v=4"></script>
</head><body>
<svg xmlns="http://www.w3.org/2000/svg" class="symbols" aria-hidden="true">
<symbol id="arrow" viewBox="0 0 24 24"><path d="M4 12h16m-7-7 7 7-7 7"/></symbol>
<symbol id="up" viewBox="0 0 24 24"><path d="M5 19 19 5M6 5h13v13"/></symbol>
<symbol id="lock" viewBox="0 0 24 24"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 5v2"/></symbol>
<symbol id="calc" viewBox="0 0 24 24"><rect x="4" y="2" width="16" height="20" rx="2"/><path d="M8 6h8M8 11h.1m3.9 0h.1m3.9 0h.1M8 15h.1m3.9 0h.1m3.9 0v3M8 18h.1m3.9 0h.1"/></symbol>
<symbol id="mail" viewBox="0 0 24 24"><rect x="2" y="4.5" width="20" height="15" rx="3"/><path d="m3 6 9 7 9-7"/></symbol>
<symbol id="goal" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/></symbol>
<symbol id="bars" viewBox="0 0 24 24"><path d="M3 20h18M5 16V9h3v7m3 0V4h3v12m3 0v-5h3v5"/></symbol>
<symbol id="phone" viewBox="0 0 24 24"><path d="M6 3H4a2 2 0 0 0-2 2c.5 9 8 16.5 17 17a2 2 0 0 0 2-2v-3l-5-2-2 2c-3-1-6-4-7-7l2-2-2-5Z"/><path d="M14 3c4 0 7 3 7 7m-7-3c1.5 0 3 1.5 3 3"/></symbol>
</svg>
<header><nav class="wrap" aria-label="Main"><a href="#top" class="brand"><span class="mark"><img src="/assets/inquiry/logo.png" alt=""></span>Technocrats<br>Digimate</a>
<div class="links"><a href="#how">How it works</a><a href="#faq">FAQ</a><a class="book dark" href="https://calendly.com/punj-sunny/new-meeting" target="_blank" rel="noopener noreferrer">Book a discovery call <svg><use href="#up"/></svg></a></div></nav></header>
<main id="top">
<div id="intro" class="wrap hero">
<div class="pitch">
<div class="eyebrow"><svg><use href="#calc"/></svg>Free qualified inquiry calculator</div>
<h1>Which campaign<br>brings you<br><em>better leads?</em></h1>
<p class="lead">Compare two ad campaigns to see what your agency pays per qualified inquiry and attended sales call.</p>
<div class="start"><button id="openGate" class="red">Compare my campaigns <svg><use href="#arrow"/></svg></button>
<button class="later" id="later" ${email ? "" : "hidden"}>Email me a reminder</button></div>
<div class="fine"><svg><use href="#lock"/></svg>No email required. Your numbers stay in this browser.</div>
<div id="accessStatus" role="status"></div>
<section id="alternative" hidden aria-labelledby="waHeading">
<button id="hideAlternative" class="close" aria-label="Dismiss WhatsApp option">×</button>
<h2 id="waHeading">Prefer WhatsApp?</h2>
${wa ? "" : '<p>Start a chat with our team to ask for the calculator link. You choose whether to send the message.</p><a class="dark" href="https://wa.me/919467744000?text=Please%20share%20the%20Qualified%20Inquiry%20Calculator%20link." target="_blank" rel="noopener noreferrer" id="chat">Open WhatsApp ↗</a>'}
<form id="wa" method="post" ${wa ? "" : "hidden"}>
<label for="mobile">Mobile number with country code</label>
<input id="mobile" type="tel" inputmode="tel" autocomplete="tel" placeholder="+1 415 555 0123" maxlength="24" required>
<label class="check"><input type="checkbox" id="waOk" required>Send me one WhatsApp message from Technocrats Digimate with the calculator link.</label>
<button class="dark">Request WhatsApp link</button><p role="alert" class="error"></p>
</form><p id="waResult" role="status"></p>
</section>
</div>
<figure aria-label="Interactive example comparing campaigns A and B">
<div class="switch" role="group" aria-label="Example cost metric"><button aria-pressed="false" data-mode="raw">Cost per lead</button><button aria-pressed="true" data-mode="fit">Cost per qualified inquiry</button></div>
<div class="art">
<svg id="chart" viewBox="0 0 540 395" role="img" aria-label="Campaign A costs $200 and campaign B costs $100 per qualified inquiry">
<defs>
<pattern id="mesh" width="60" height="30" patternUnits="userSpaceOnUse"><path d="M0 0 60 30M60 0 0 30" stroke="#b5aa9c" stroke-width=".7" opacity=".63"/></pattern>
<radialGradient id="fog"><stop offset="0" stop-color="white"/><stop offset=".57" stop-color="white"/><stop offset="1" stop-color="white" stop-opacity="0"/></radialGradient>
<mask id="fade"><ellipse cx="270" cy="290" rx="292" ry="135" fill="url(#fog)"/></mask>
<linearGradient id="slate" x1="0" x2=".45" y2="1"><stop stop-color="#586477"/><stop offset="1" stop-color="#273246"/></linearGradient>
<linearGradient id="hot" x1="0" x2=".4" y2="1"><stop stop-color="#ff6654"/><stop offset="1" stop-color="#f13721"/></linearGradient>
<filter id="soft" x="-50%" y="-100%" width="200%" height="300%"><feGaussianBlur stdDeviation="9"/></filter>
<g id="block"><path d="M-83 0 0 40 83 0V34L0 74-83 34Z" fill="currentColor"/><path d="M-83 0 0 40 83 0 0-40Z" fill="var(--top)"/><path d="M-83 0 0 40V74L-83 34Z" fill="var(--side)"/><path d="M-83 0 0 40 83 0M0 40V74" stroke="#fff" stroke-width="1" stroke-opacity=".38" fill="none"/></g>
</defs>
<rect x="0" width="540" y="148" height="245" fill="url(#mesh)" mask="url(#fade)"/>
<g opacity=".24" filter="url(#soft)" fill="#35231e"><path d="M29 311 141 269 233 303 138 349Z"/><path d="M258 307 378 268 478 304 372 350Z"/></g>
<g id="leftStack" transform="translate(150 272)" style="--side:url(#slate);--top:#8490a2;color:#1b2536"></g>
<g id="rightStack" transform="translate(390 272)" style="--side:url(#hot);--top:#ff9480;color:#cb281b"></g>
<g id="annotation" fill="none" stroke="#272932" stroke-width="1.6"><path d="M222 57Q309 41 348 103" stroke-dasharray="5 5"/><path d="m334 99 16 7-1-16"/></g>
<g class="prices" text-anchor="middle"><text id="leftPrice" x="150" y="64">$200</text><text id="rightPrice" x="390" y="138">$100</text></g>
<g class="caption" text-anchor="middle"><text x="150" y="383">Campaign A</text><text x="390" y="383">Campaign B</text></g>
</svg>
</div>
<figcaption aria-live="polite"><span>Example</span><b id="exampleText">B costs 50% less per qualified inquiry.</b></figcaption>
</figure>
</div>
<section class="wrap" id="tool" hidden tabindex="-1">
<div class="eyebrow"><svg><use href="#calc"/></svg>Qualified inquiry calculator</div>
<h2>Compare <em>your campaigns.</em></h2>
<p>Use the same dates and qualification rules. Count each prospect once. All dollar amounts are USD.</p>
<div class="controls"><button class="dark" id="clear">Clear numbers</button><button id="sample">Load example</button><button id="print">Print / PDF</button><strong id="state"></strong></div>
<div id="cards"></div>
<div class="results" aria-live="polite"><h3 id="headline"></h3><p id="note"></p><div id="nextSteps" hidden>
<button class="red" id="planButton">Get my action plan</button>
<p id="planInfo">Optional · Enter a work email to see your next steps here.</p>
<section id="plan" hidden tabindex="-1"><h3>Your next steps</h3><p id="advice"></p><p>Before moving budget, compare the cost per signed client for the same dates. Use Print / PDF to keep this plan.</p></section>
</div><a class="book red" href="https://calendly.com/punj-sunny/new-meeting" target="_blank" rel="noopener noreferrer">Book a discovery call <svg><use href="#up"/></svg></a></div>
</section>
<section class="features"><div class="wrap thirds">
<div><svg><use href="#goal"/></svg><div><h3>Cost per qualified inquiry</h3><p>See what you pay for a prospect who fits your agency.</p></div></div>
<div><svg><use href="#bars"/></svg><div><h3>Qualification rate</h3><p>Find out which campaign attracts a higher share of good-fit leads.</p></div></div>
<div><svg><use href="#phone"/></svg><div><h3>Cost per attended call</h3><p>Check what it costs to get a qualified buyer on a call.</p></div></div>
</div></section>
<section id="how" class="wrap info"><div><div class="kicker">How it works</div><h2>Four numbers.<br><em>One comparison.</em></h2>
<p>For each campaign, enter ad spend, total inquiries, qualified inquiries and qualified prospects who attended a call.</p>
<p>In this example, A gets leads for half the price. But B gets twice as many qualified prospects on the same budget.</p><a class="textlink" id="compare" href="#top">Compare my campaigns <svg><use href="#arrow"/></svg></a></div>
<table><caption>Example campaign data</caption><thead><tr><th scope="col">Metric</th><th scope="col">A</th><th scope="col">B</th></tr></thead>
<tbody><tr><th>Ad spend</th><td>$1,200</td><td>$1,200</td></tr><tr><th>Inquiries</th><td>60</td><td>30</td></tr><tr><th>Qualified inquiries</th><td>6</td><td>12</td></tr><tr><th>Attended calls</th><td>4</td><td>8</td></tr><tr><th>Cost per lead</th><td>$20</td><td>$40</td></tr><tr><th>Cost per qualified inquiry</th><td>$200</td><td>$100</td></tr></tbody></table></section>
<section class="consult wrap"><div><div class="kicker">Technocrats Digimate</div><h2>Where should your next<br>ad dollar go?</h2><p>Talk with our team about who you want to reach, where leads drop off and whether we can manage paid campaigns for your agency. Choose a 15-minute Zoom call on Calendly.</p><a class="book red" href="https://calendly.com/punj-sunny/new-meeting" target="_blank" rel="noopener noreferrer">Book a discovery call <svg><use href="#up"/></svg></a></div>
<div class="portrait"><img src="/assets/inquiry/gautam.webp" alt="Gautam Punj, founder of Technocrats Digimate" loading="lazy"><span>Gautam Punj <small>Founder, Technocrats Digimate</small></span></div></section>
<section id="faq" class="wrap info"><h2>Common <em>questions</em></h2><div>
<details><summary>What counts as a qualified inquiry?</summary><p>Choose a service need, a minimum agency fee and a realistic start window. Count someone as qualified when all three are confirmed. Keep pending inquiries in the total and update your comparison after follow-up.</p></details>
<details><summary>How do you calculate the costs?</summary><p>Divide media spend by total inquiries, qualified inquiries or qualified attendees for each cost. Qualification rate is qualified inquiries divided by all inquiries. A dash means the denominator is zero or a value is missing.</p></details>
<details><summary>Is the calculator free?</summary><p>Yes. Compare campaigns and print results without an email. A work email unlocks an optional action plan on this page. No payment details, ad account connection or discovery call required. Print your results or save them as a PDF before closing the tab.</p></details>
<details><summary>What happens to my data?</summary><p>Technocrats Digimate records your email and the name of this tool in our CRM when you request a plan. The figures you enter stay in your browser. Calendly collects booking details only if you choose to schedule a call. You aren't signed up for a newsletter.</p></details>
<details><summary>How do I book a discovery call?</summary><p>Choose a time for a 15-minute Zoom call on Calendly and complete the booking there. Calendly will confirm your appointment. Your calculator figures stay private.</p></details>
</div></section>
</main>
<footer><div class="wrap"><span>© Technocrats Digimate</span><button id="settings">Cookie choices</button><button id="privacy">Privacy &amp; data use</button><a href="#top">Back to top ↑</a></div></footer>
<dialog id="signup" aria-labelledby="signupTitle">
<button class="close" id="closeGate" aria-label="Close calculator form">×</button>
<div class="kicker">Qualified inquiry calculator</div>
<h3 id="signupTitle">Get your action plan</h3><p id="instructions"></p>
<form id="gate" method="post">
<label for="email">Work email</label><input id="email" name="email" type="email" autocomplete="email" placeholder="you@youragency.com" maxlength="254" required>
<button class="red" id="submitEmail">Show my plan</button><p class="error" role="alert"></p>
</form>
<button class="later" id="switchMode" ${email ? "" : "hidden"}>Email me a reminder instead</button></dialog>
<section hidden id="cookies" aria-label="Optional measurement"><div class="wrap">
<p>Allow Google and Meta to measure visits and conversions? If you agree, Meta may also receive a hashed email for matching. The calculator works either way.</p>
<div><button id="deny">Decline</button><button id="allow">Accept</button></div></div></section>
<dialog id="policy" aria-labelledby="policyTitle"><button class="close" aria-label="Close">×</button><h3 id="policyTitle">Privacy &amp; data use</h3><p>Technocrats Digimate stores your email, the time of your request and the tool name in our CRM. We include campaign tags only with analytics consent. These help us record access and understand which campaigns attract inquiries. ${email ? "Plan access includes one confirmation email. We send a reminder only if you request one and have not submitted with the same email before it is due." : ""} ${wa ? "We record your phone number and share it with Wati to send the one WhatsApp message you request." : "Opening WhatsApp takes you to a separate service. You choose whether to message our team."} No newsletter signup.</p><p>Booking opens Calendly in a new tab. We do not prefill it with your email or results. We do not receive the campaign figures you enter. Your browser remembers calculator access in this tab. Close the tab to end the session. Change optional ad measurement at any time under Cookie choices.</p></dialog>
<noscript>Please enable JavaScript to use the calculator.</noscript>
</body></html>`;
