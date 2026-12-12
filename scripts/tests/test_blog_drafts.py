import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import Mock

from blog_drafts import BRIEFS, LANES, check_draft, run_batch
from blog_pipeline import CONFIG_PATH, fixture_article, load_json
from blog_provider import LocalChatProvider, ProviderError


def mock_article(brief):
    article = fixture_article()
    article.update(
        slug=brief["id"], title=brief["topic"], primaryQuery=brief["primaryQuery"],
        category=brief["category"],
        body=article["body"].replace("## Practical checklist", "## Decision framework checklist")
        + f"\n\nReview the [service scope]({brief['service']}).",
    )
    for i, source in enumerate(article["sources"]):
        source["url"] = brief["sources"][i]
    return article


class DraftTests(unittest.TestCase):
    def setUp(self):
        self.config = load_json(CONFIG_PATH)
        self.briefs = load_json(BRIEFS)

    def test_benchmark_packet_contract_for_all_eight_briefs(self):
        self.assertEqual(len(self.briefs), 8)
        for lane in LANES:
            self.assertEqual(sum(brief["lane"] == lane for brief in self.briefs), 2)
        for brief in self.briefs:
            with self.subTest(brief=brief["id"]):
                article = mock_article(brief)
                self.assertEqual(check_draft(article, brief, [], self.config, verify_urls=False), [])
                self.assertTrue(check_draft(article, brief, [article], self.config, verify_urls=False))
                article["sources"][0]["url"] = "https://unapproved.invalid"
                self.assertTrue(check_draft(article, brief, [], self.config, verify_urls=False))

    def test_duplicate_is_filtered_before_generation_and_rerun_is_idempotent(self):
        brief = self.briefs[0]
        other = self.briefs[1]
        provider = Mock()
        provider.generate.return_value = mock_article(other)
        with tempfile.TemporaryDirectory() as d:
            path = Path(d)
            kwargs = dict(day="2026-12-13", verify_urls=False)
            report = run_batch(provider, [brief, other], [dict(mock_article(brief), body="")], self.config, path, **kwargs)
            self.assertEqual(report["lanes"][brief["lane"]]["brief"], other["id"])
            self.assertEqual(report["lanes"][brief["lane"]]["status"], "draft")
            result = load_json(path / "2026-12-13" / brief["lane"] / "candidate.json")
            self.assertEqual(result["status"], "draft")
            self.assertEqual(result["publicationMode"], "manual-review")
            run_batch(provider, [brief, other], [], self.config, path, **kwargs)
            provider.generate.assert_called_once()

    def test_source_reachability_failure_rejects_candidate(self):
        from unittest.mock import patch

        brief = self.briefs[0]
        with patch("blog_pipeline.source_reachable", return_value=False):
            self.assertIn("unreachable", " ".join(check_draft(mock_article(brief), brief, [], self.config)))

    def test_missing_service_link_is_rejected(self):
        brief = self.briefs[0]
        article = mock_article(brief)
        article["body"] = article["body"].replace(brief["service"], "/contact")
        self.assertEqual(check_draft(article, brief, [], self.config, verify_urls=False),
                         ["Missing the brief's service-page link."])


class ProviderTests(unittest.TestCase):
    def provider(self, *responses):
        connection = Mock()
        connection.getresponse.side_effect = responses
        connect = Mock(return_value=connection)
        provider = LocalChatProvider({"AUTO_BLOG_PROVIDER": "local-openai", "AUTO_BLOG_MODEL": "qwen-local"},
                                     connect=connect, sleep=Mock())
        return provider, connection

    def test_config_refuses_cloud_and_redirects(self):
        for url in ("https://dashscope.aliyuncs.com/v1", "http://127.0.0.1.example.com/v1",
                    "http://127.0.0.1/v1?redirect=1"):
            with self.subTest(url=url), self.assertRaises(ProviderError):
                LocalChatProvider({"AUTO_BLOG_PROVIDER": "local-openai", "AUTO_BLOG_MODEL": "qwen",
                                   "AUTO_BLOG_BASE_URL": url})
        provider, connection = self.provider(Mock(status=307))
        with self.assertRaises(ProviderError):
            provider.generate("system", "prompt", [])
        self.assertEqual(connection.request.call_count, 1)

    def test_transient_failure_retries_with_json_constraint_and_usage(self):
        response = Mock(status=200)
        response.read.return_value = json.dumps({
            "choices": [{"finish_reason": "stop", "message": {"content": '{"slug":"example"}'}}],
            "usage": {"prompt_tokens": 50, "completion_tokens": 20},
        }).encode()
        provider, connection = self.provider(Mock(status=503), response)
        log = []
        self.assertEqual(provider.generate("system", "prompt", log), {"slug": "example"})
        self.assertEqual(connection.request.call_count, 2)
        self.assertEqual(json.loads(connection.request.call_args.args[2])["response_format"], {"type":"json_object"})
        self.assertEqual(log[-1]["completion_tokens"], 20)
        self.assertEqual(log[-1]["apiSpendINR"], 0)

    def test_invalid_and_truncated_responses_fail_without_fallback(self):
        invalid = Mock(status=200)
        invalid.read.return_value = b'{"choices":[{"finish_reason":"stop","message":{"content":"[]"}}]}'
        truncated = Mock(status=200)
        truncated.read.return_value = b'{"choices":[{"finish_reason":"length"}]}'
        provider, connection = self.provider(invalid, truncated)
        log = []
        with self.assertRaises(ProviderError):
            provider.generate("system", "prompt", log)
        self.assertEqual(connection.request.call_count, 2)
        self.assertEqual([a["status"] for a in log], ["invalid_output", "invalid_output"])
