"""Zero-charge model transport for explicitly configured local inference."""
import http.client
import json
import os
import re
import time
from urllib.parse import urlsplit


class ProviderError(RuntimeError):
    pass


def parse_article(raw):
    fenced = re.fullmatch(r"```(?:json)?\s*(.*?)\s*```", raw.strip(), re.DOTALL | re.IGNORECASE)
    value = json.loads(fenced.group(1) if fenced else raw)
    if not isinstance(value, dict):
        raise ValueError("Expected one JSON article object")
    return value


class LocalChatProvider:
    """OpenAI-compatible JSON chat endpoint, such as an existing Ollama server."""

    def __init__(self, env=None, connect=http.client.HTTPConnection, sleep=time.sleep):
        env = os.environ if env is None else env
        self.name = env.get("AUTO_BLOG_PROVIDER", "")
        self.model = env.get("AUTO_BLOG_MODEL", "").strip()
        self.key = env.get("AUTO_BLOG_LOCAL_API_KEY", "")
        try:
            self.base = urlsplit(env.get("AUTO_BLOG_BASE_URL", "http://127.0.0.1:11434/v1"))
            self.port = self.base.port
            self.timeout = int(env.get("AUTO_BLOG_TIMEOUT_SECONDS", "60"))
        except ValueError:
            raise ProviderError("Invalid local endpoint, port or timeout") from None
        if self.name != "local-openai" or not self.model:
            raise ProviderError("Select local-openai and set AUTO_BLOG_MODEL; hosted providers are disabled")
        if (
            self.base.scheme != "http" or self.base.hostname not in {"127.0.0.1", "::1"}
            or self.base.username or self.base.password or self.base.query or self.base.fragment
            or self.base.path.rstrip("/") != "/v1" or not 5 <= self.timeout <= 180
        ):
            raise ProviderError("Use a loopback HTTP /v1 endpoint and a timeout between 5 and 180 seconds")
        self.connect = connect
        self.sleep = sleep

    def generate(self, system, prompt, log):
        payload = json.dumps({
            "model": self.model,
            "messages": [{"role": "system", "content": system}, {"role": "user", "content": prompt}],
            "response_format": {"type": "json_object"},
            "stream": False,
            "max_tokens": 5000,
        }).encode()
        headers = {"Content-Type": "application/json"}
        if self.key:
            headers["Authorization"] = f"Bearer {self.key}"
        for attempt in range(1, 3):
            connection = self.connect(self.base.hostname, self.port, timeout=self.timeout)
            entry = {"provider": self.name, "model": self.model, "attempt": attempt, "apiSpendINR": 0}
            log.append(entry)
            try:
                connection.request("POST", "/v1/chat/completions", payload, headers)
                response = connection.getresponse()
                entry["httpStatus"] = response.status
                if response.status not in {200, 429, 500, 502, 503, 504}:
                    entry["status"] = "http_error"
                    raise ProviderError(f"Local provider returned HTTP {response.status}")
                if response.status != 200:
                    entry["status"] = "transient_http_error"
                else:
                    raw = response.read(1_000_001)
                    if len(raw) > 1_000_000:
                        raise ValueError("Response exceeds limit")
                    data = json.loads(raw)
                    usage = data.get("usage") or {}
                    for name in ("prompt_tokens", "completion_tokens", "total_tokens"):
                        entry[name] = usage.get(name) if type(usage.get(name)) is int else None
                    choice = data["choices"][0]
                    if choice.get("finish_reason") != "stop":
                        raise ValueError("Incomplete response")
                    article = parse_article(choice["message"]["content"])
                    entry["status"] = "generated"
                    return article
            except (OSError, http.client.HTTPException):
                entry["status"] = "transport_error"
            except (ValueError, KeyError, IndexError, TypeError, AttributeError):
                entry["status"] = "invalid_output"
            finally:
                connection.close()
            if attempt == 1:
                self.sleep(2)
        raise ProviderError("Local generation exhausted two attempts; no fallback provider was called")
