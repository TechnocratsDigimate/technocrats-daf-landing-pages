"""Discover and draft a guarded structured article candidate.

This script does not publish, commit, push, merge, deploy, or call the Google
Indexing API. The GitHub workflow passes its structured candidate through the
independent policy validator before any pull request can be merged.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
from datetime import datetime, timezone
from pathlib import Path

from blog_pipeline import (
    CONFIG_PATH,
    collision_report,
    existing_articles,
    load_json,
    normalize_text,
    publication_frequency,
    AUTOMATION_LOG_PATH,
    pending_topics,
    write_json,
)

try:
    from pytrends.request import TrendReq
except ImportError:
    TrendReq = None

try:
    import anthropic
except ImportError:
    anthropic = None


KEYWORDS = [
    ["AI marketing", "AI agents", "AI search", "Google AI Overviews"],
    ["Meta Ads", "Facebook Ads"],
    ["Google Ads", "PPC"],
    ["WhatsApp marketing", "Marketing Automation"],
    ["Performance Marketing", "Lead Generation"],
    ["Instagram Ads", "Social Media Marketing"],
    ["conversion tracking", "GA4"],
]

FALLBACK_TOPICS = [
    ("How to review an AI agent marketing brief", "ai agent marketing brief review", "AI Marketing Tools"),
    ("How to audit source citations in AI search results", "ai search source citation audit", "AEO & GEO"),
    ("How to verify Meta conversion tracking signals", "verify meta conversion tracking", "Tracking & Analytics"),
    ("How to diagnose Google Ads search term waste", "google ads search term waste", "Google Ads"),
    ("WhatsApp lead follow-up workflow checklist", "whatsapp lead follow up workflow", "WhatsApp & CRM Automation"),
    ("Landing page message-match audit process", "landing page message match audit", "Landing Pages & CRO"),
]

CATEGORY_MAP = {
    "AEO & GEO": ["ai search", "ai overviews", "answer engine optimisation", "generative engine optimisation"],
    "Meta Ads": ["meta ads", "facebook ads", "advantage+", "lead ads", "instagram ads"],
    "Google Ads": ["google ads", "ppc", "search ads", "performance max"],
    "AI Marketing Tools": ["ai", "chatgpt", "gemini", "artificial intelligence"],
    "WhatsApp & CRM Automation": ["whatsapp", "automation", "crm", "follow-up"],
    "Tracking & Analytics": ["tracking", "analytics", "pixel", "capi", "conversion", "ga4"],
    "Landing Pages & CRO": ["landing page", "cro", "conversion rate", "message match"],
}

SYSTEM_PROMPT = """You draft low-risk evergreen educational content for Technocrats
Digimate. Return one valid JSON object only. Do not wrap it in Markdown.

Rules:
- Never invent a URL, source, statistic, price, benchmark, client, case study,
  screenshot, certification, testimonial, campaign result or first-person experience.
- Use only official primary sources. Source IDs must be cited in the body as
  [source:source-id].
- Do not claim Google Trends proves a factual statement.
- Do not use precise percentages, currency amounts or performance benchmarks.
- Do not use "our campaigns", "our clients" or "we achieved".
- Use H2/H3 Markdown headings, a useful introduction, a practical framework and
  checklist, and at least two relevant Technocrats Digimate internal links.
- Links must use valid Markdown syntax.
- Do not include an H1 in the body.
- If the topic needs uncertain claims, set publicationMode to "manual-review".
- AI validation is not human fact-checking.
"""


def detect_category(value: str) -> str:
    lowered = value.lower()
    for category, terms in CATEGORY_MAP.items():
        if any(re.search(rf"(?<!\w){re.escape(term)}(?!\w)", lowered) for term in terms):
            return category
    return "Performance Marketing"


def get_trending_topics() -> list[dict[str, str]]:
    if TrendReq is None:
        return []
    selected = KEYWORDS[datetime.now(timezone.utc).timetuple().tm_yday % len(KEYWORDS)]
    collected: list[dict[str, str]] = []
    try:
        trends = TrendReq(hl="en-IN", tz=330, timeout=(10, 30), retries=0)
        trends.build_payload(selected, cat=0, timeframe="now 7-d", geo="IN")
        related = trends.related_queries()
        for keyword in selected:
            result = related.get(keyword) or {}
            for kind in ("rising", "top"):
                frame = result.get(kind)
                if frame is None or frame.empty:
                    continue
                for _, row in frame.head(5).iterrows():
                    query = str(row["query"]).strip()
                    if len(query) >= 12:
                        collected.append(
                            {
                                "topic": query,
                                "primaryQuery": query,
                                "baseKeyword": keyword,
                                "category": detect_category(f"{query} {keyword}"),
                                "source": "Google Trends topic discovery",
                            }
                        )
    except Exception as error:
        print(f"Google Trends unavailable ({type(error).__name__}); using evergreen topics.", file=sys.stderr)
    return collected


def topic_candidate(topic: str, query: str, category: str) -> dict[str, object]:
    return {
        "slug": re.sub(r"-+", "-", re.sub(r"[^a-z0-9]+", "-", query.lower())).strip("-")[:70],
        "title": topic,
        "primaryQuery": query,
        "searchIntent": "informational",
        "category": category,
        "body": "",
        "headings": [],
    }


def choose_differentiated_topic(
    pending_path: Path | None,
) -> tuple[dict[str, str] | None, list[dict[str, object]]]:
    config = load_json(CONFIG_PATH, {})
    records = existing_articles() + pending_topics(pending_path)
    discovered = get_trending_topics()
    fallback = [
        {
            "topic": topic,
            "primaryQuery": query,
            "baseKeyword": query,
            "category": category,
            "source": "approved evergreen fallback",
        }
        for topic, query, category in FALLBACK_TOPICS
    ]
    candidates = discovered + fallback
    skips: list[dict[str, object]] = []
    seen: set[str] = set()
    for candidate in candidates:
        key = normalize_text(candidate["primaryQuery"])
        if key in seen:
            continue
        seen.add(key)
        collision = collision_report(
            topic_candidate(
                candidate["topic"],
                candidate["primaryQuery"],
                candidate["category"],
            ),
            records,
            config,
        )
        if collision:
            skips.append(
                {
                    "topic": candidate["topic"],
                    "reason": "topic-cluster collision",
                    "collision": collision,
                }
            )
            continue
        return candidate, skips
    return None, skips


def generation_prompt(topic: dict[str, str]) -> str:
    today = datetime.now(timezone.utc).date().isoformat()
    return f"""Draft an article for this approved topic:
Topic: {topic['topic']}
Primary query: {topic['primaryQuery']}
Category: {topic['category']}
Audience: Indian business owners and performance marketers
Date: {today}

Return all fields:
slug, title, metaTitle, metaDescription, primaryQuery, searchIntent, category,
author, reviewer, datePublished, dateModified, summary, body, sources, faq,
checklist, relatedContent, ctaType, generationMethod, qualityChecks,
publicationMode, monetisationEligible, adEligible, status, image.

Use author "Gautam Punj", reviewer "Automated editorial gates", status "draft",
generationMethod "AI-assisted draft with automated source and policy validation",
and image "/opengraph-image". qualityChecks may contain {{"pending": true}}.
Sources need id, title, publisher and url. Use at least two official sources.
"""


def generate_candidate(topic: dict[str, str], api_key: str) -> dict[str, object]:
    if anthropic is None:
        raise RuntimeError("anthropic package is not installed")
    client = anthropic.Anthropic(api_key=api_key)
    response = client.messages.create(
        model=os.environ.get("AUTO_BLOG_MODEL", "claude-sonnet-4-6"),
        max_tokens=5000,
        system=SYSTEM_PROMPT,
        messages=[{"role": "user", "content": generation_prompt(topic)}],
    )
    if response.stop_reason != "end_turn":
        raise ValueError("Model response ended before a complete article was returned")
    raw = "\n".join(block.text for block in response.content if block.type == "text").strip()
    fenced = re.fullmatch(r"```(?:json)?\s*(.*?)\s*```", raw, re.DOTALL | re.IGNORECASE)
    article = json.loads(fenced.group(1) if fenced else raw)
    if not isinstance(article, dict):
        raise ValueError("Expected one JSON article object")
    article["primaryQuery"] = topic["primaryQuery"]
    article["category"] = topic["category"]
    return article


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--pending-prs", type=Path)
    parser.add_argument("--topic-only", action="store_true")
    args = parser.parse_args()

    if not args.topic_only:
        pending = load_json(args.pending_prs, []) if args.pending_prs else []
        if any(
            pr.get("headRefName", "").startswith("automation/blog-") and not pr.get("isDraft", False)
            for pr in pending
        ):
            reason = "An automatic article pull request is already pending."
            write_json(args.output, {"status": "skipped", "reason": reason})
            print(reason)
            return 4
        allowed, reason = publication_frequency(
            datetime.now(timezone.utc), load_json(CONFIG_PATH),
            load_json(AUTOMATION_LOG_PATH, {"publications": []}),
        )
        if not allowed:
            write_json(args.output, {"status": "skipped", "reason": reason})
            print(reason)
            return 4

    topic, skips = choose_differentiated_topic(args.pending_prs)
    if topic is None:
        summary = {
            "status": "skipped",
            "reason": "No sufficiently differentiated topic was available.",
            "skippedTopics": skips,
        }
        write_json(args.output, summary)
        print(json.dumps(summary, ensure_ascii=False, indent=2))
        return 4

    if args.topic_only:
        write_json(args.output, topic)
        print(json.dumps(topic, ensure_ascii=False, indent=2))
        return 0

    api_key = os.environ.get("ANTHROPIC_API_KEY", "")
    if not api_key:
        raise SystemExit("ANTHROPIC_API_KEY is required for generation")
    try:
        article = generate_candidate(topic, api_key)
    except Exception as error:
        status = getattr(error, "status_code", None)
        if status == 400 and "credit balance" in str(error).lower():
            message = "Anthropic rejected generation because the API credit balance is too low."
        elif status in (401, 403):
            message = "Anthropic rejected the configured API credential or model access."
        elif isinstance(error, ValueError):
            message = "Anthropic returned incomplete or invalid structured output."
        else:
            message = f"Generation failed ({type(error).__name__}, HTTP status: {status})."
        print(message, file=sys.stderr)
        return 1
    article["topicDiscovery"] = {
        "source": topic["source"],
        "query": topic["primaryQuery"],
    }
    write_json(args.output, article)
    print(f"Candidate drafted: {article.get('slug')}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
