import { COMPANY } from "@/lib/site/company";
import { interests } from "@/lib/site/contact-options";

// Standalone document so the global consent manager and tracking scripts never mount.
export function contactDocument() {
  return new Response(`<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Contact Gautam Punj | Technocrats Digimate</title>
<link rel="icon" href="/assets/brand/favicon.png.svg">
<link rel="canonical" href="https://technocratsdigimate.com/contact">
<meta name="description" content="Contact Gautam Punj, founder of Technocrats Digimate. Save his contact, schedule a meeting or enquire about marketing and business automation.">
<link rel="stylesheet" href="/visiting-card/card.css">
<script defer src="/visiting-card/card.js"></script>
</head><body><main>
<header id="start">
<img class="brand" src="/assets/brand/wide-logo.svg" alt="Technocrats Digimate">
<div class="profile"><img src="/assets/inquiry/gautam.webp" width="86" height="94" alt="">
<div><h1>Gautam Punj</h1><p>Founder,<br>Technocrats Digimate Pvt.&nbsp;Ltd.</p></div></div>
<nav aria-label="Contact Gautam">
<a href="/contact-assets/gautam.vcf" download>Save Contact</a>
<a href="${COMPANY.whatsapp.href}">WhatsApp</a>
<a href="https://calendly.com/punj-sunny/new-meeting">Schedule a Meeting</a>
<a href="#connect">Share Your Details</a>
</nav></header>
<section id="connect" tabindex="-1"><h2>Let’s Connect</h2>
<form method="post">
<label>Full Name<input name="name" autocomplete="name" maxlength="80" required></label>
<label>Mobile Number with country code<input name="mobile" type="tel" placeholder="+91 98765 43210" autocomplete="tel" maxlength="30" pattern="\\+.*" title="Include + and the country code" required></label>
<label>Company Name <small>(optional)</small><input name="company" autocomplete="organization" maxlength="100"></label>
<label>Email Address <small>(optional)</small><input name="email" type="email" autocomplete="email" maxlength="254"></label>
<label>Interested In <small>(optional)</small><select name="interest"><option value="">Choose an interest</option>${interests.map(i => "<option>"+i.replace("&","&amp;")+"</option>").join("")}</select></label>
<input hidden name="website" autocomplete="off" tabindex="-1">
<label class="consent"><input type="checkbox" autocomplete="off" name="consent" required><span>I agree to the <a href="/privacy-policy" target="_blank" rel="noopener noreferrer">Privacy Policy</a> and consent to being contacted regarding my enquiry.</span></label>
<button>Connect with Gautam</button>
</form><p role="status" tabindex="-1"></p></section>
<footer><a href="/contact?journey=business#start">Detailed business or agency enquiry</a>
<a href="/">Technocrats Digimate home</a></footer></main></body></html>`, { headers: {
    "Content-Type": "text/html; charset=utf-8",
    "Content-Security-Policy": "default-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
    "Referrer-Policy": "no-referrer",

  } });
}
