# Security review: TDX 2.0

| Area | Finding | Action |
|---|---|---|
| Secrets | No secret, token or internal CRM URL in code, docs or screenshots. `LEAD_WEBHOOK_URL` stays server-only. `.env*` and `.qa-leads.jsonl` are git-ignored. | Verified with `git grep` for Apps Script URLs, `hapikey`, Meta (`EAA…`) and `sk-` tokens and HubSpot `pat-` keys at HEAD 34039ce: no matches except a false-positive byte match inside an existing JPEG |
| Response headers | Baseline had only CSP `upgrade-insecure-requests` | Added HSTS (1 year, includeSubDomains), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: SAMEORIGIN`, and `Permissions-Policy` denying camera, microphone and geolocation |
| CSP script-src | Not added. GTM, Meta Pixel and HubSpot load dynamically after consent; a wrong policy would silently break attribution. | Recommended next step: a `Content-Security-Policy-Report-Only` header for 2 weeks, then enforce |
| Lead endpoint | Unchanged validation and rate behaviour in `/api/leads`. Added `LEADS_QA_ISOLATION` (skips HubSpot and CAPI only when explicitly `true`). | Production behaviour is unchanged while the variable is unset |
| Form abuse | Client honeypot, minimum completion time, email domain checks. Server still validates required fields. | Optional server-side rate limiting is still a gap from before |
| Dependencies | No dependency added or upgraded; `package.json` and the lockfile are unchanged. `npm audit --omit=dev` showed 0 vulnerabilities at baseline. | — |
| Third parties | No new third-party script, font CDN or API. Fonts are self-hosted. | — |
| Consent | New analytics events respect the existing consent gate. The consent banner component was not modified; only its position changed via scoped CSS. | — |
| Protected paths | 0 lines of diff on the protected funnel paths | — |
| Smoke test | `node scripts/security-smoke.mjs` | Pass |
