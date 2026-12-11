# Deploy and rollback

**Production deploy = merge to `main`.** Hostinger auto-deploys `main`, and `main` has **no branch protection** (verified with the GitHub API, 404 "Branch not protected"). Nothing technical stops an accidental merge, so the owner should add protection first.

## Before merging (owner)
1. Turn on branch protection for `main`: require the `quality` workflow and one review.
2. Review the draft PR, the screenshots in `docs/tdx-2/screenshots/after/`, and `FINAL-REPORT.md` → "Owner decisions".
3. Check that the new lead `niche` values route correctly in HubSpot and in the Apps Script sheet: `TDX Business Enquiry`, `TDX Agency Partner`, `TDX AI Demo Request`, `TDX Strategic Partnership`. Send **one** labelled test (`utm_source=qa`, name "QA TEST") on the staging build or right after deploy, then delete that record.
4. Optional: set `NEXT_PUBLIC_BOOKING_URL` in Hostinger to show a "Pick a call time" button after enquiry success.
5. Confirm `LEADS_QA_ISOLATION` is **not** set in production. When unset (the default), behaviour is unchanged.

## Deploy
Merge the PR with a merge commit (not squash), so the pre-merge `main` SHA stays easy to reference. Hostinger builds with `npm run build`.

## After deploy (within 1 hour)
- `curl -sI https://technocratsdigimate.com/` should show the new security headers.
- `curl -sI https://technocratsdigimate.com/contact-us` should return 308 → `/contact`.
- Open `/`, `/agency-partners`, `/contact` and one service page on a phone.
- Submit one labelled test enquiry, confirm it reaches HubSpot and the sheet, then delete it.
- Search Console: submit the sitemap, then inspect `/` and `/agency-partners`.

## Rollback
Fastest:
```
git revert -m 1 <merge-commit-sha>
git push origin main        # Hostinger redeploys the previous site
```
Or redeploy the previous build in hPanel if Hostinger keeps deployment history.

The last known-good production SHA before TDX 2.0 is `86cf84c`. Nothing in this change touches databases, CRM configuration or Apps Script, so a code revert is a full rollback. The QA isolation flag is inert unless set.

## Risks to watch after launch
- Security headers: `X-Frame-Options: SAMEORIGIN` blocks third-party framing of site pages (none found in the repo). HSTS `max-age=1 year` is sticky in browsers. Keep HTTPS on.
- Lead routing for the new niche values (see step 3 above).
- Field LCP on mobile (see `lighthouse/after.md`).
