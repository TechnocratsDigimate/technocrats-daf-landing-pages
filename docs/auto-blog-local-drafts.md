# Auto Blog local drafting

The workflow stays disabled pending independent acceptance. Drafting and publication use separate jobs and opt-ins. No draft job writes to `content/blog`, pushes Git refs or opens a PR.

## Local provider and cost

Select `AUTO_BLOG_PROVIDER=local-openai`, set `AUTO_BLOG_MODEL` to an installed model, and optionally set `AUTO_BLOG_BASE_URL` (default `http://127.0.0.1:11434/v1`) and `AUTO_BLOG_TIMEOUT_SECONDS` (default 60). Supply `AUTO_BLOG_LOCAL_API_KEY` only if the local server needs it, through an environment variable or secret. The client permits literal loopback addresses and refuses redirects, remote endpoints and alternate providers. Use a local inference server with downloaded weights and no cloud proxy. The reported ₹0 covers API charges only. Existing machine resources still apply.

Qwen's [official Qwen3 documentation](https://github.com/QwenLM/Qwen3) identifies Qwen3-4B-Instruct-2507 and Qwen3-8B as local candidates, with Ollama and llama.cpp documented. Start with a quantized 4B instruct model on constrained equipment and benchmark 8B on existing hardware if it fits. Alibaba Cloud's [Model Studio free quota documentation](https://www.alibabacloud.com/help/en/model-studio/free-quota) is the account and region reference. Current quota terms, remaining credits and a hard spending stop were not verified. Hosted Qwen, Anthropic and any paid fallbacks are disabled. No local model was run during mocked acceptance.

## Draft and publication procedures

- From a clean checkout, capture open automation PRs with `gh pr list --state open --limit 1000 --json title,headRefName,body,isDraft`. Save the JSON locally, then run `python scripts/blog_drafts.py --pending-prs PATH --output PRIVATE_DRAFT_DIR`. A reviewed queue file can be supplied using `--briefs PATH`.
- The optional schedule runs at 02:00 UTC and requires an existing, trusted runner labelled `tdx-content-local`, `AUTO_BLOG_LOCAL_DRAFTS_ENABLED=true`, `AUTO_BLOG_LOCAL_MODEL`, and an absolute persistent `AUTO_BLOG_DRAFT_DIR`. Keep it private and outside published content. Optional `AUTO_BLOG_BRIEF_QUEUE` selects the reviewed queue on that runner. No runner or repository setting was provisioned.
- Eight seed briefs cover two per lane. Seeds are finite. Replenish the reviewed queue for sustained daily production. Duplicate topics, invalid drafts and unavailable sources can yield fewer than four drafts. Same-day reruns skip a lane with an existing candidate in the persistent directory.
- Read the dated `run.json` for lane outcomes, retries, provider/model, available token usage and API spend. Missing token counts are null. Automated checks cover request shape, source packet membership and reachability, differentiation and service links. Humans must verify that source text supports each claim and that the piece contributes useful original analysis.
- Publication requires manual dispatch on main with reviewed candidate JSON, `dry_run=false` and `AUTO_BLOG_PUBLICATION_ENABLED=true`. Existing validation, quality checks, isolated branch, PR and cadence still apply. A review-only draft remains manual-review unless an editor explicitly changes its mode. Automatic merging additionally requires `AUTO_BLOG_AUTO_MERGE_ENABLED=true` and passing required checks.
