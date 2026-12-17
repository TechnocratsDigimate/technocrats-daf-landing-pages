"""Prepare one unpublished, review-only draft per editorial lane."""
from __future__ import annotations

import argparse
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlsplit

from blog_pipeline import (
    CONFIG_PATH, MARKDOWN_LINK_PATTERN, ROOT, collision_report, existing_articles,
    load_json, normalize_text, pending_topics, validate_article, write_json,
)
from blog_provider import LocalChatProvider, ProviderError

LANES = ("ai-trends", "performance", "automation", "search-visibility")
BRIEFS = ROOT / "config" / "blog-benchmark-briefs.json"
SYSTEM = (
    "Return one valid JSON article only. Use the provided official sources, cite each with "
    "[source:id], and make no unsourced numerical or performance claims. Address the buyer "
    "decision with original evaluation criteria and trade-offs. Include a Decision framework "
    "heading, actionable checklist, a body link to the specified service and another relevant "
    "TDX link. Use H2/H3 Markdown, no raw HTML and no H1. Do not invent examples or client outcomes."
)


def check_draft(article, brief, records, config, *, verify_urls=True):
    supplied = article.get("sources")
    urls = [s.get("url") for s in supplied if isinstance(s, dict)] if isinstance(supplied, list) else []
    if any(not isinstance(url, str) or url not in brief["sources"] for url in urls) or len(set(urls)) < 2:
        return ["Use two distinct URLs from the brief's source packet."]
    body = article.get("body")
    if not isinstance(body, str):
        return ["Expected a Markdown body."]
    links = {url for _, url in MARKDOWN_LINK_PATTERN.findall(body)}
    if brief["service"] not in links and "https://technocratsdigimate.com" + brief["service"] not in links:
        return ["Missing the brief's service-page link."]
    if not any("decision framework" in normalize_text(line) for line in body.splitlines() if line.startswith("## ")):
        return ["Missing the buyer decision framework."]
    # Additional official domains are permitted only in this draft-only path and only from the packet.
    draft_config = dict(config, allowedAutomaticSourceDomains=[
        *config["allowedAutomaticSourceDomains"], *(urlsplit(url).hostname for url in brief["sources"]),
    ])
    result = validate_article(article, draft_config, records, verify_urls=verify_urls)
    return result.errors


def run_batch(provider, briefs, records, config, output, *, day, verify_urls=True):
    report = {"day": day, "mode": "draft-only", "apiSpendINR": 0, "lanes": {}}
    records = list(records)
    for lane in LANES:
        path = output / day / lane / "candidate.json"
        log = {"attempts": [], "status": "skipped", "skippedBriefs": []}
        report["lanes"][lane] = log
        if path.exists():
            log["reason"] = "Draft already exists for this lane and UTC date"
            continue
        options = [brief for brief in briefs if brief["lane"] == lane]
        for brief in options:
            query = normalize_text(brief["primaryQuery"])
            probe = {"slug": query.replace(" ", "-"), "title": brief["topic"], "primaryQuery": brief["primaryQuery"],
                     "category": brief["category"], "searchIntent": "informational", "body": ""}
            if any(query == normalize_text(record.get("primaryQuery", "")) for record in records) or collision_report(probe, records, config):
                log["skippedBriefs"].append(brief["id"])
                continue
            log["brief"] = brief["id"]
            prompt = (
                f"Topic: {brief['topic']}\nBuyer decision: {brief['decision']}\n"
                f"Required service path: {brief['service']}\nApproved sources: {brief['sources']}\n"
                "Return slug, title, metaTitle, metaDescription, author, datePublished, dateModified, "
                "summary, body, sources (id/title/publisher/url), faq, checklist, relatedContent, ctaType, "
                "generationMethod, qualityChecks and image."
            )
            try:
                article = provider.generate(SYSTEM, prompt, log["attempts"])
            except ProviderError as error:
                log.update(status="provider_error", reason=str(error))
                break
            article.update(primaryQuery=brief["primaryQuery"], category=brief["category"], searchIntent="informational",
                           status="draft", publicationMode="manual-review", monetisationEligible=False, adEligible=False)
            errors = check_draft(article, brief, records, config, verify_urls=verify_urls)
            if errors:
                log.update(status="rejected", errors=errors)
                break
            write_json(path, article)
            records.append(article)
            log.update(status="draft", sourceReachabilityChecked=verify_urls, editorialFactCheck="pending")
            break
        else:
            log["reason"] = "No differentiated brief remains in the lane"
    return report


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", required=True, type=Path)
    parser.add_argument("--pending-prs", required=True, type=Path)
    parser.add_argument("--briefs", type=Path, default=BRIEFS)
    args = parser.parse_args()
    output = args.output.resolve()
    if output == ROOT or output.is_relative_to(ROOT / "content"):
        parser.error("Use a draft workspace outside the published content tree")
    if not isinstance(load_json(args.pending_prs), list):
        parser.error("A current pending PR snapshot is required")
    briefs = load_json(args.briefs)
    required = ("id", "topic", "primaryQuery", "category", "service", "decision")
    if not isinstance(briefs, list) or not briefs or any(
        not isinstance(brief, dict) or brief.get("lane") not in LANES
        or any(not isinstance(brief.get(key), str) or not brief[key].strip() for key in required)
        or not brief["service"].startswith(("/services/", "/agency-partners", "/ai-visibility"))
        or not isinstance(brief.get("sources"), list) or len(brief["sources"]) < 2
        or any(not isinstance(url, str) or not url.startswith("https://") for url in brief["sources"])
        for brief in briefs
    ):
        parser.error("Supply reviewed briefs with lane, service, buyer decision and HTTPS sources")
    day = datetime.now(timezone.utc).date().isoformat()
    try:
        provider = LocalChatProvider()
    except ProviderError as error:
        write_json(output / day / "run.json", {"status": "configuration_error", "reason": str(error), "apiSpendINR": 0})
        return 1
    history = [load_json(path) for path in output.glob("*/*/candidate.json")]
    report = run_batch(provider, briefs, existing_articles() + pending_topics(args.pending_prs) + history,
                       load_json(CONFIG_PATH), output, day=day)
    write_json(output / day / "run.json", report)
    return int(any(lane["status"] in {"provider_error", "rejected"} for lane in report["lanes"].values()))


if __name__ == "__main__":
    raise SystemExit(main())
