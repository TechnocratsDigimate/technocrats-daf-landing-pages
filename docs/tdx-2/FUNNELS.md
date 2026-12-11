# Funnels: TDX 2.0

## Journeys (one form component, four routes)
`components/tdx/EnquiryForm.tsx` with the pure logic in `lib/site/enquiry.ts`.

| Journey | Where | `niche` sent to /api/leads | Qualifier on step 2 |
|---|---|---|---|
| business | Contact (default), every service page, homepage pathway | TDX Business Enquiry | Monthly budget: INR bands if India, USD otherwise |
| agency | `/agency-partners#start`, contact `?journey=agency` | TDX Agency Partner | Client projects per month |
| ai | AI agents / automation pages, contact `?journey=ai` | TDX AI Demo Request | Budget (INR / USD) |
| strategic | About → partnerships, contact `?journey=strategic` | TDX Strategic Partnership | Stage |

Step 1 is required: name, work email, company or website, country (15 plus Other), service, consent. Step 2 is optional: budget, timeline, phone (international with `+` country code, or a 10-digit Indian mobile when the country is India), and a message.

Spam controls: honeypot field and a 3-second minimum, both giving bots a silent success. Placeholder and disposable email domains are rejected.

After submit: inline confirmation, a WhatsApp link, and a booking link if `NEXT_PUBLIC_BOOKING_URL` is set.

## CRM routing
The existing pipeline is unchanged: HubSpot Forms → Meta CAPI (if token) → Apps Script (Sheet plus email). Routing by `niche`, `answers.journey` and `answers.helpNeeded` needs one-off owner configuration:
- HubSpot: workflow branch on the niche / category property
- Sheet: filter or tab per niche

## White-label agency funnel (P0)
`/agency-partners`:
- outcome hero with an illustrative branded-report mock
- 6 capabilities with honest status
- 4-step process
- confidentiality commitments
- link to the live white-label AEO/GEO offer
- 5 FAQs (no prices or contract terms published)
- agency form

Homepage section 9 and the footer CTA both lead here.

## Products funnel
`/products` lists only what can be bought or used today as Available: free AI snapshot, US$99 audit on tdxlive, pilot from US$149, TDX Academy. Pilot and In-development items get "Register interest" (agency or AI journeys), never "Buy".

## Existing funnels untouched
`/free-growth-audit`, `/real-estate-growth-audit`, `/study-abroad-growth-audit`, AI-visibility pages, courses and thank-you pages are unchanged and still linked from navigation and the footer.
