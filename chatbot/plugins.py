"""User-extensible Plugin System for OrbitAI.

Supports three safe plugin kinds stored per browser client in SQLite:
1. prompt    - Custom AI persona / skill instructions (active automatically or via /slug)
2. knowledge - Custom notes, syllabus, club info, or FAQ snippets searched at runtime
3. webhook   - Safe HTTPS JSON/text API tools invoked via /slug <query>
"""
import ipaddress
import json
import re
import socket
import urllib.error
import urllib.parse
import urllib.request

MAX_PLUGINS_PER_CLIENT = 25
MAX_NAME_LEN = 60
MAX_DESC_LEN = 240
MAX_PROMPT_LEN = 4000
MAX_KNOWLEDGE_LEN = 20000
MAX_WEBHOOK_CHARS = 12000
WEBHOOK_TIMEOUT_SEC = 6

VALID_KINDS = ("prompt", "knowledge", "webhook")
VALID_SCOPES = ("both", "college", "personal")

STARTER_PLUGINS = [
    {
        "template_id": "exam-coach",
        "name": "VTU Exam Coach",
        "slug": "exam",
        "kind": "prompt",
        "description": "Structures study answers with crisp definitions, key points, examples, and viva questions.",
        "config": {
            "instructions": (
                "Format technical and academic explanations for university engineering exams: "
                "start with a 2-sentence definition, list numbered key points/steps, include a short "
                "example or ASCII diagram when helpful, and finish with 2 likely viva questions."
            ),
            "mode_scope": "both",
            "always_active": False,
        },
    },
    {
        "template_id": "code-reviewer",
        "name": "Code Debugger & Reviewer",
        "slug": "review",
        "kind": "prompt",
        "description": "Analyzes pasted or uploaded code for bugs, edge cases, complexity, and clean fixes.",
        "config": {
            "instructions": (
                "Act as a careful senior code reviewer. Check for logic bugs, edge cases, input validation issues, "
                "and time/space complexity. Show a clean corrected snippet and briefly explain why each fix matters."
            ),
            "mode_scope": "personal",
            "always_active": False,
        },
    },
    {
        "template_id": "wiki-lookup",
        "name": "Wikipedia Quick Lookup",
        "slug": "wiki",
        "kind": "webhook",
        "description": "Fetches live Wikipedia summaries via /wiki <topic> (e.g. /wiki Belagavi).",
        "config": {
            "url": "https://en.wikipedia.org/api/rest_v1/page/summary/{query}",
            "method": "GET",
            "headers": {"Accept": "application/json"},
            "mode_scope": "both",
        },
    },
    {
        "template_id": "study-planner",
        "name": "Concise Study Buddy",
        "slug": "brief",
        "kind": "prompt",
        "description": "Keeps OrbitAI replies ultra-concise with bullet points and action steps.",
        "config": {
            "instructions": (
                "Keep answers crisp, well-structured, and easy to scan in under 15 seconds using short bullet points."
            ),
            "mode_scope": "both",
            "always_active": True,
        },
    },
]


def slugify(raw, fallback="plugin"):
    """Normalize a /command trigger slug (lowercase letters, digits, hyphens)."""
    cleaned = re.sub(r"[^a-z0-9-]+", "-", (raw or "").strip().lower().lstrip("/"))
    cleaned = re.sub(r"-{2,}", "-", cleaned).strip("-")
    return (cleaned or fallback)[:24]


def _is_public_ip(ip_str):
    try:
        addr = ipaddress.ip_address(ip_str)
    except ValueError:
        return False
    return bool(
        addr.is_global
        and not addr.is_private
        and not addr.is_loopback
        and not addr.is_link_local
        and not addr.is_multicast
        and not addr.is_reserved
        and not addr.is_unspecified
    )


def validate_webhook_url(raw_url, resolve_dns=False):
    """Validate that a webhook URL uses HTTPS and targets a public host (SSRF protection)."""
    url = (raw_url or "").strip()
    if not url:
        return False, "Webhook URL is required."

    # Allow {query} placeholder during validation by temporarily replacing it.
    probe_url = url.replace("{query}", "sample")
    parsed = urllib.parse.urlparse(probe_url)
    if parsed.scheme.lower() != "https":
        return False, "Webhook URL must start with https://."
    host = (parsed.hostname or "").strip().lower()
    if not host:
        return False, "Webhook URL is missing a valid hostname."
    if host in ("localhost", "localhost.localdomain") or host.endswith((".local", ".internal", ".localhost")):
        return False, "Local or internal hostnames are not allowed for webhook plugins."

    try:
        ipaddress.ip_address(host)
        if not _is_public_ip(host):
            return False, "Private or loopback IP addresses are not allowed."
    except ValueError:
        pass

    if resolve_dns:
        try:
            infos = socket.getaddrinfo(host, parsed.port or 443, type=socket.SOCK_STREAM)
        except OSError:
            return False, f"Could not resolve webhook host '{host}'."
        ips = {info[4][0] for info in infos if info and len(info) > 4}
        if not ips or not all(_is_public_ip(ip) for ip in ips):
            return False, "Webhook host resolves to a non-public IP address."

    return True, None


def validate_and_normalize_plugin(payload, existing_slugs=None):
    """Validate incoming plugin payload and return (normalized_dict, error_message)."""
    if not isinstance(payload, dict):
        return None, "Plugin payload must be a JSON object."

    name = str(payload.get("name") or "").strip()[:MAX_NAME_LEN]
    if not name:
        return None, "Plugin name is required."

    kind = str(payload.get("kind") or "prompt").strip().lower()
    if kind not in VALID_KINDS:
        return None, "Plugin kind must be prompt, knowledge, or webhook."

    slug = slugify(payload.get("slug") or name, fallback=kind)
    if existing_slugs and slug in existing_slugs:
        base = slug[:20]
        idx = 2
        while f"{base}-{idx}" in existing_slugs:
            idx += 1
        slug = f"{base}-{idx}"

    description = str(payload.get("description") or "").strip()[:MAX_DESC_LEN]
    enabled = bool(payload.get("enabled", True))

    raw_cfg = payload.get("config") if isinstance(payload.get("config"), dict) else {}
    scope = str(raw_cfg.get("mode_scope") or payload.get("mode_scope") or "both").strip().lower()
    if scope not in VALID_SCOPES:
        scope = "both"

    if kind == "prompt":
        instructions = str(
            raw_cfg.get("instructions") or payload.get("instructions") or ""
        ).strip()[:MAX_PROMPT_LEN]
        if not instructions:
            return None, "Skill / Prompt plugins require instructions."
        always_active = bool(raw_cfg.get("always_active", payload.get("always_active", True)))
        config = {
            "instructions": instructions,
            "mode_scope": scope,
            "always_active": always_active,
        }
    elif kind == "knowledge":
        content = str(
            raw_cfg.get("content") or payload.get("content") or payload.get("knowledge_text") or ""
        ).strip()[:MAX_KNOWLEDGE_LEN]
        if not content:
            return None, "Knowledge plugins require notes or reference text."
        config = {
            "content": content,
            "mode_scope": scope,
        }
    else:
        url = str(raw_cfg.get("url") or payload.get("url") or "").strip()
        ok, err = validate_webhook_url(url, resolve_dns=False)
        if not ok:
            return None, err
        method = str(raw_cfg.get("method") or payload.get("method") or "GET").strip().upper()
        if method not in ("GET", "POST"):
            return None, "Webhook method must be GET or POST."

        raw_headers = raw_cfg.get("headers", payload.get("headers"))
        headers = {}
        if isinstance(raw_headers, str) and raw_headers.strip():
            try:
                raw_headers = json.loads(raw_headers)
            except ValueError:
                return None, "Webhook headers must be valid JSON."
        if isinstance(raw_headers, dict):
            for k, v in raw_headers.items():
                hk = str(k).strip()[:64]
                hv = str(v).strip()[:512]
                if hk and not any(ch in hk or ch in hv for ch in ("\r", "\n")):
                    headers[hk] = hv

        config = {
            "url": url,
            "method": method,
            "headers": headers,
            "mode_scope": scope,
        }

    return {
        "name": name,
        "slug": slug,
        "kind": kind,
        "description": description,
        "config": config,
        "enabled": enabled,
    }, None


def serialize_plugin_row(row):
    """Convert a SQLite plugins row into an API-safe dict."""
    try:
        cfg = json.loads(row.get("config_json") or "{}")
    except ValueError:
        cfg = {}
    return {
        "id": row["id"],
        "name": row["name"],
        "slug": row["slug"],
        "kind": row["kind"],
        "description": row.get("description") or "",
        "config": cfg,
        "enabled": bool(row.get("enabled")),
        "created_at": row.get("created_at") or "",
    }


def _scope_matches(plugin, mode):
    scope = (plugin.get("config") or {}).get("mode_scope", "both")
    return scope == "both" or scope == mode


def _tokenize(text):
    return set(re.findall(r"[a-z0-9]{2,}", (text or "").lower()))


def _match_knowledge_chunks(content, query, limit=3):
    """Return top matching paragraphs/entries from a knowledge plugin."""
    raw_blocks = [b.strip() for b in re.split(r"\n{2,}", content or "") if b.strip()]
    if len(raw_blocks) == 1 and len(raw_blocks[0]) > 600:
        raw_blocks = [line.strip() for line in (content or "").splitlines() if line.strip()]
    if not raw_blocks:
        return []

    q_tokens = _tokenize(query)
    q_lower = (query or "").strip().lower()
    scored = []
    for idx, block in enumerate(raw_blocks):
        b_tokens = _tokenize(block)
        overlap = len(q_tokens & b_tokens)
        substr_bonus = 2 if (len(q_lower) >= 4 and q_lower in block.lower()) else 0
        score = overlap + substr_bonus
        if score > 0 or not q_tokens:
            scored.append((score, -idx, block))

    if not scored:
        return raw_blocks[:1] if len(content or "") <= 1800 else []
    scored.sort(reverse=True)
    return [item[2] for item in scored[:limit]]


class _SafeRedirectHandler(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        ok, err = validate_webhook_url(newurl, resolve_dns=True)
        if not ok:
            raise urllib.error.URLError(err)
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def _format_webhook_response(raw_text, content_type=""):
    text = (raw_text or "").strip()
    if not text:
        return ""
    if "json" in (content_type or "").lower() or text.startswith(("{", "[")):
        try:
            data = json.loads(text)
            if isinstance(data, dict):
                parts = []
                for key in ("title", "displaytitle", "description", "extract", "summary", "answer", "reply", "text", "result"):
                    val = data.get(key)
                    if isinstance(val, str) and val.strip():
                        parts.append(f"{key}: {val.strip()}")
                if parts:
                    return "\n".join(parts)[:MAX_WEBHOOK_CHARS]
            return json.dumps(data, ensure_ascii=False, indent=2)[:MAX_WEBHOOK_CHARS]
        except ValueError:
            pass
    return text[:MAX_WEBHOOK_CHARS]


def _run_webhook_plugin(plugin, query, mode, lang):
    cfg = plugin.get("config") or {}
    raw_url = cfg.get("url", "")
    method = cfg.get("method", "GET")
    headers = dict(cfg.get("headers") or {})
    headers.setdefault("User-Agent", "OrbitAI-Plugin/1.0")

    clean_q = (query or "").strip() or plugin["name"]
    encoded_q = urllib.parse.quote(clean_q.replace(" ", "_") if "wikipedia.org" in raw_url else clean_q, safe="")
    target_url = raw_url.replace("{query}", encoded_q) if "{query}" in raw_url else raw_url

    ok, err = validate_webhook_url(target_url, resolve_dns=True)
    if not ok:
        return None, err

    body_bytes = None
    if method == "POST":
        headers.setdefault("Content-Type", "application/json")
        payload = {"query": clean_q, "mode": mode, "lang": lang}
        body_bytes = json.dumps(payload).encode("utf-8")

    req = urllib.request.Request(target_url, data=body_bytes, headers=headers, method=method)
    opener = urllib.request.build_opener(_SafeRedirectHandler)
    try:
        with opener.open(req, timeout=WEBHOOK_TIMEOUT_SEC) as resp:
            ctype = resp.headers.get("Content-Type", "")
            raw = resp.read(MAX_WEBHOOK_CHARS * 2).decode("utf-8", errors="replace")
            formatted = _format_webhook_response(raw, ctype)
            return formatted or "Webhook returned an empty response.", None
    except urllib.error.HTTPError as exc:
        return None, f"Plugin '{plugin['name']}' HTTP {exc.code}: {exc.reason}"
    except Exception as exc:
        return None, f"Plugin '{plugin['name']}' failed: {exc}"


def prepare_plugin_context(raw_plugins, user_text, mode, lang):
    """Inspect enabled plugins for a message, handle /slug invocation, and gather context.

    Returns dict:
      effective_text: str (without leading /slug when matched)
      prompt_instructions: list[str]
      knowledge_snippets: list[str]
      webhook_outputs: list[str]
      used_plugins: list[str]
      explicit_plugin: dict | None
      error: str | None
    """
    plugins = [serialize_plugin_row(r) for r in (raw_plugins or []) if r.get("enabled")]
    text = (user_text or "").strip()
    explicit = None
    effective_text = text

    m = re.match(r"^/([a-z0-9-]+)(?:\s+(.*))?$", text, flags=re.IGNORECASE | re.DOTALL)
    if m:
        cmd_slug = m.group(1).lower()
        rest = (m.group(2) or "").strip()
        for p in plugins:
            if p["slug"].lower() == cmd_slug:
                explicit = p
                effective_text = rest or f"Run plugin {p['name']}"
                break

    prompt_instructions = []
    knowledge_snippets = []
    webhook_outputs = []
    used_plugins = []

    if explicit:
        used_plugins.append(explicit["name"])
        kind = explicit["kind"]
        cfg = explicit.get("config") or {}
        if kind == "prompt":
            if cfg.get("instructions"):
                prompt_instructions.append(f"[{explicit['name']}] {cfg['instructions']}")
        elif kind == "knowledge":
            chunks = _match_knowledge_chunks(cfg.get("content", ""), effective_text, limit=4)
            if chunks:
                knowledge_snippets.append(f"[{explicit['name']}]\n" + "\n---\n".join(chunks))
            else:
                knowledge_snippets.append(f"[{explicit['name']}]\n{cfg.get('content', '')[:1800]}")
        elif kind == "webhook":
            out, err = _run_webhook_plugin(explicit, effective_text, mode, lang)
            if err:
                return {
                    "effective_text": effective_text,
                    "prompt_instructions": [],
                    "knowledge_snippets": [],
                    "webhook_outputs": [],
                    "used_plugins": used_plugins,
                    "explicit_plugin": explicit,
                    "error": err,
                }
            webhook_outputs.append(f"[{explicit['name']} API Output]\n{out}")

    for p in plugins:
        if explicit and p["id"] == explicit["id"]:
            continue
        if not _scope_matches(p, mode):
            continue
        cfg = p.get("config") or {}
        if p["kind"] == "prompt" and cfg.get("always_active", True) and cfg.get("instructions"):
            prompt_instructions.append(f"[{p['name']}] {cfg['instructions']}")
            used_plugins.append(p["name"])
        elif p["kind"] == "knowledge" and cfg.get("content"):
            chunks = _match_knowledge_chunks(cfg.get("content", ""), effective_text, limit=2)
            if chunks:
                knowledge_snippets.append(f"[{p['name']}]\n" + "\n---\n".join(chunks))
                used_plugins.append(p["name"])

    return {
        "effective_text": effective_text,
        "prompt_instructions": prompt_instructions,
        "knowledge_snippets": knowledge_snippets,
        "webhook_outputs": webhook_outputs,
        "used_plugins": used_plugins,
        "explicit_plugin": explicit,
        "error": None,
    }
