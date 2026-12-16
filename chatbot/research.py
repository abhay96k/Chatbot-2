"""Real-time Tavily search, BeautifulSoup PDF discovery, PDF verification, and PyMuPDF extraction."""
import hashlib
import ipaddress
import os
import re
import socket
import threading
import time
import urllib.parse
import urllib.robotparser

import pymupdf
import requests
from bs4 import BeautifulSoup
from dotenv import load_dotenv

from chatbot import database as db

BASE_DIR = os.path.dirname(os.path.dirname(__file__))
load_dotenv(os.path.join(BASE_DIR, ".env"), override=False)

USER_AGENT = "OrbitAI-StudyBot/1.0 (+https://vtu.ac.in; educational-assistant)"
MAX_HTML_BYTES = 1_500_000
MAX_PDF_BYTES = 15 * 1024 * 1024
MAX_EXTRACT_CHARS = 45_000
MAX_EXTRACT_PAGES = 35
REQUEST_TIMEOUT = 6
PDF_DOWNLOAD_TIMEOUT = 15
SEARCH_CACHE_TTL = 1800  # 30 minutes

PRIORITY_DOMAINS = [
    "vtucircle.com",
    "vtu.ac.in",
    "vturesource.com",
    "vtupulse.com",
    "azdocuments.in",
    "diginotes.in",
    "vtuupdates.com",
    "nptel.ac.in",
    "geeksforgeeks.org",
]

DOMAIN_WEIGHTS = {
    "vtucircle.com": 30,
    "vtu.ac.in": 28,
    "vturesource.com": 26,
    "vtupulse.com": 20,
    "azdocuments.in": 18,
    "diginotes.in": 16,
    "vtuupdates.com": 14,
    "nptel.ac.in": 14,
    "geeksforgeeks.org": 10,
}

CURATED_PORTALS = [
    {
        "title": "VTU Official Website (Circulars, Syllabus & Results)",
        "url": "https://vtu.ac.in/",
        "source": "vtu.ac.in",
        "kind": "link",
        "description": "Official Visvesvaraya Technological University portal for schemes, syllabus, and circulars.",
    },
    {
        "title": "VTU Circle — Notes, Question Papers & Model Papers",
        "url": "https://www.vtucircle.com/",
        "source": "vtucircle.com",
        "kind": "link",
        "description": "VTU student portal for scheme-wise notes, syllabus, and question papers.",
    },
    {
        "title": "VTU Resource — Study Materials & Question Banks",
        "url": "https://vturesource.com/",
        "source": "vturesource.com",
        "kind": "link",
        "description": "Organized VTU notes, lab manuals, and previous-year question papers.",
    },
    {
        "title": "NPTEL Courses & Lecture Materials",
        "url": "https://nptel.ac.in/",
        "source": "nptel.ac.in",
        "kind": "link",
        "description": "Free IIT/IISc engineering lecture notes and video courses.",
    },
]

_ROBOTS_LOCK = threading.Lock()
_ROBOTS_CACHE = {}  # host -> (timestamp, RobotFileParser | None)

_RATE_LOCK = threading.Lock()
_RATE_BUCKETS = {}  # (client_id, bucket) -> [timestamps]


def is_tavily_configured():
    return bool((os.getenv("TAVILY_API_KEY") or "").strip())


def check_rate_limit(client_id, bucket, max_calls=15, window_sec=60):
    """Sliding-window per-client rate limiter. Returns (allowed, retry_after_sec)."""
    key = (client_id or "anon", bucket)
    now = time.monotonic()
    cutoff = now - window_sec
    with _RATE_LOCK:
        stamps = [t for t in _RATE_BUCKETS.get(key, []) if t > cutoff]
        if len(stamps) >= max_calls:
            retry_after = max(1, int(window_sec - (now - stamps[0])))
            _RATE_BUCKETS[key] = stamps
            return False, retry_after
        stamps.append(now)
        _RATE_BUCKETS[key] = stamps
    return True, 0


_NAT64_NET = ipaddress.IPv6Network("64:ff9b::/96")


def _is_public_ip(ip_str):
    try:
        addr = ipaddress.ip_address(ip_str)
    except ValueError:
        return False
    # Handle DNS64/NAT64 synthesized IPv6 addresses (RFC 6052) by checking their embedded IPv4 address.
    if isinstance(addr, ipaddress.IPv6Address) and addr in _NAT64_NET:
        embedded_v4 = ipaddress.IPv4Address(int(addr) & 0xFFFFFFFF)
        return _is_public_ip(str(embedded_v4))
    return bool(
        addr.is_global
        and not addr.is_private
        and not addr.is_loopback
        and not addr.is_link_local
        and not addr.is_multicast
        and not addr.is_reserved
        and not addr.is_unspecified
    )


def validate_public_https_url(raw_url, resolve_dns=True):
    """Validate HTTPS URL and block private/loopback/internal hosts (SSRF defense)."""
    url = (raw_url or "").strip()
    if not url or len(url) > 2048:
        return False, "Invalid URL."
    parsed = urllib.parse.urlparse(url)
    if parsed.scheme.lower() != "https":
        return False, "Only HTTPS URLs are permitted."
    host = (parsed.hostname or "").strip().lower()
    if not host:
        return False, "Missing hostname."
    if host in ("localhost", "localhost.localdomain") or host.endswith((".local", ".internal", ".localhost")):
        return False, "Local/internal hosts are blocked."

    try:
        ipaddress.ip_address(host)
        if not _is_public_ip(host):
            return False, "Private or loopback IPs are blocked."
    except ValueError:
        pass

    if resolve_dns:
        try:
            infos = socket.getaddrinfo(host, parsed.port or 443, type=socket.SOCK_STREAM)
        except OSError:
            return False, f"DNS resolution failed for {host}."
        ips = {info[4][0] for info in infos if info and len(info) > 4}
        if not ips or not all(_is_public_ip(ip) for ip in ips):
            return False, "Resolved host IP is not publicly routable."

    return True, None


def _robots_allowed(url):
    """Respect robots.txt directives cleanly with a 15-minute host cache."""
    parsed = urllib.parse.urlparse(url)
    host = (parsed.hostname or "").lower()
    if not host:
        return False

    now = time.monotonic()
    with _ROBOTS_LOCK:
        cached = _ROBOTS_CACHE.get(host)
        if cached and (now - cached[0]) < 900:
            rp = cached[1]
            return True if rp is None else rp.can_fetch(USER_AGENT, url)

    robots_url = f"https://{host}/robots.txt"
    rp = urllib.robotparser.RobotFileParser()
    try:
        resp = requests.get(
            robots_url,
            headers={"User-Agent": USER_AGENT},
            timeout=3,
            allow_redirects=False,
        )
        if resp.status_code == 200 and resp.text:
            rp.parse(resp.text.splitlines())
        elif resp.status_code in (401, 403):
            rp = None
        else:
            rp.allow_all = True
    except Exception:
        rp = None

    with _ROBOTS_LOCK:
        _ROBOTS_CACHE[host] = (now, rp)

    return True if rp is None else rp.can_fetch(USER_AGENT, url)


def _safe_request(method, url, headers=None, timeout=REQUEST_TIMEOUT, stream=False, max_redirects=4):
    """Perform an HTTP request validating every redirect hop for HTTPS + public IP + robots.txt."""
    current = url
    req_headers = {"User-Agent": USER_AGENT}
    if headers:
        req_headers.update(headers)

    for _ in range(max_redirects + 1):
        ok, err = validate_public_https_url(current, resolve_dns=True)
        if not ok:
            raise ValueError(err)
        if not _robots_allowed(current):
            raise PermissionError(f"Blocked by robots.txt on {urllib.parse.urlparse(current).hostname}")

        resp = requests.request(
            method,
            current,
            headers=req_headers,
            timeout=timeout,
            stream=stream,
            allow_redirects=False,
        )
        if resp.status_code in (301, 302, 303, 307, 308):
            loc = resp.headers.get("Location", "").strip()
            resp.close()
            if not loc:
                raise ValueError("Empty redirect target.")
            current = urllib.parse.urljoin(current, loc)
            continue
        return resp, current
    raise ValueError("Too many redirects.")


def _domain_of(url):
    host = (urllib.parse.urlparse(url).hostname or "").lower()
    return host[4:] if host.startswith("www.") else host


def _domain_priority_score(url):
    dom = _domain_of(url)
    for known, weight in DOMAIN_WEIGHTS.items():
        if dom == known or dom.endswith("." + known):
            return weight
    if dom.endswith(".edu") or dom.endswith(".ac.in") or dom.endswith(".gov.in"):
        return 12
    return 0


def build_search_query(user_text, academic_ctx, search_kind="pdf"):
    """Compose a targeted query from user message + remembered session academic details."""
    ctx = academic_ctx or {}
    tokens = []
    if ctx.get("subject_code") and ctx["subject_code"].lower() not in (user_text or "").lower():
        tokens.append(ctx["subject_code"])
    if ctx.get("subject_name") and ctx["subject_name"].lower() not in (user_text or "").lower():
        tokens.append(ctx["subject_name"])
    if ctx.get("scheme") and ctx["scheme"] not in (user_text or ""):
        tokens.append(f"{ctx['scheme']} scheme")
    if ctx.get("semester") and f"sem {ctx['semester']}" not in (user_text or "").lower():
        tokens.append(f"sem {ctx['semester']}")
    if ctx.get("module") and f"module {ctx['module']}" not in (user_text or "").lower():
        tokens.append(f"module {ctx['module']}")

    base = (user_text or "").strip()
    if search_kind == "pdf":
        if "vtu" not in base.lower() and (ctx.get("subject_code") or ctx.get("scheme") or "vtu" in " ".join(tokens).lower()):
            tokens.insert(0, "VTU")
        if "pdf" not in base.lower():
            tokens.append("pdf")

    combined = f"{base} {' '.join(tokens)}".strip()
    return re.sub(r"\s+", " ", combined)[:280]


def _score_relevance(title, url, snippet, user_text, academic_ctx):
    """Score relevance (0-100+) using academic fields, query tokens, and trusted domain weights."""
    haystack = f"{title} {url} {snippet}".lower()
    score = _domain_priority_score(url)

    ctx = academic_ctx or {}
    if ctx.get("subject_code") and ctx["subject_code"].lower() in haystack:
        score += 35
    if ctx.get("scheme") and ctx["scheme"] in haystack:
        score += 12
    if ctx.get("semester"):
        sem = ctx["semester"]
        if re.search(rf"\b(?:sem(?:ester)?\s*{sem}|{sem}(?:st|nd|rd|th)\s*sem)\b", haystack):
            score += 10
    if ctx.get("module"):
        mod = ctx["module"]
        if re.search(rf"\b(?:mod(?:ule)?\s*{mod}|m{mod}|unit\s*{mod})\b", haystack):
            score += 14
    if ctx.get("subject_name"):
        for word in re.findall(r"[a-z0-9]{3,}", ctx["subject_name"].lower()):
            if word in haystack:
                score += 6

    for word in re.findall(r"[a-z0-9]{3,}", (user_text or "").lower()):
        if word not in ("give", "find", "need", "want", "please", "with", "for", "the", "and"):
            if word in haystack:
                score += 4

    if url.lower().split("?")[0].endswith(".pdf"):
        score += 10
    return score


def verify_pdf_url(url):
    """Verify live HTTP availability, public HTTPS safety, PDF MIME/magic bytes, and size <= 15 MB.

    Returns (is_valid, final_url, size_bytes).
    """
    try:
        resp, final_url = _safe_request("HEAD", url, timeout=REQUEST_TIMEOUT, stream=False)
        status = resp.status_code
        ctype = (resp.headers.get("Content-Type") or "").lower()
        clen_raw = resp.headers.get("Content-Length") or "0"
        resp.close()

        try:
            size_bytes = int(clen_raw)
        except ValueError:
            size_bytes = 0

        if size_bytes > MAX_PDF_BYTES:
            return False, final_url, size_bytes

        if status in (200, 206) and ("application/pdf" in ctype or (final_url.lower().split("?")[0].endswith(".pdf") and "text/html" not in ctype)):
            return True, final_url, size_bytes

        # Fallback: byte-range GET to inspect %PDF- magic header when HEAD is 405/blocked/generic
        if status in (200, 403, 405, 400) or "octet-stream" in ctype or "text/html" not in ctype:
            r2, final_url2 = _safe_request(
                "GET",
                url,
                headers={"Range": "bytes=0-1023"},
                timeout=REQUEST_TIMEOUT,
                stream=True,
            )
            try:
                if r2.status_code not in (200, 206):
                    return False, final_url2, 0
                c2 = (r2.headers.get("Content-Type") or "").lower()
                c_range = r2.headers.get("Content-Range") or ""
                clen2 = r2.headers.get("Content-Length") or "0"
                total_size = 0
                if "/" in c_range and c_range.split("/")[-1].isdigit():
                    total_size = int(c_range.split("/")[-1])
                elif clen2.isdigit():
                    total_size = int(clen2)
                if total_size > MAX_PDF_BYTES:
                    return False, final_url2, total_size

                head_bytes = next(r2.iter_content(chunk_size=512), b"")
                if head_bytes.startswith(b"%PDF-") or "application/pdf" in c2:
                    return True, final_url2, total_size
            finally:
                r2.close()
    except Exception:
        return False, url, 0
    return False, url, 0


def _clean_pdf_title(raw_title, url):
    title = re.sub(r"\s+", " ", (raw_title or "")).strip(" -|:\n\t")
    if title and len(title) >= 6 and title.lower() not in ("download", "pdf", "click here", "download pdf", "view"):
        return title[:120]
    path = urllib.parse.unquote(urllib.parse.urlparse(url).path)
    name = os.path.basename(path).replace("_", " ").replace("-", " ")
    name = re.sub(r"\.pdf$", "", name, flags=re.IGNORECASE).strip()
    return (name or f"PDF Document ({_domain_of(url)})")[:120]


def _extract_pdf_candidates_from_page(page_url, page_title, user_text, academic_ctx):
    """Fetch a permitted HTML page and extract relevant candidate PDF links using BeautifulSoup."""
    candidates = []
    try:
        resp, final_url = _safe_request("GET", page_url, timeout=REQUEST_TIMEOUT, stream=True)
        try:
            if resp.status_code != 200:
                return []
            ctype = (resp.headers.get("Content-Type") or "").lower()
            if "html" not in ctype and "xhtml" not in ctype:
                return []
            chunks = []
            total = 0
            for chunk in resp.iter_content(chunk_size=16384):
                chunks.append(chunk)
                total += len(chunk)
                if total >= MAX_HTML_BYTES:
                    break
            html = b"".join(chunks).decode(resp.encoding or "utf-8", errors="replace")
        finally:
            resp.close()

        soup = BeautifulSoup(html, "html.parser")
        seen = set()
        for a in soup.find_all("a", href=True):
            href = (a.get("href") or "").strip()
            if not href or href.startswith(("#", "javascript:", "mailto:", "tel:")):
                continue
            abs_url = urllib.parse.urljoin(final_url, href)
            if abs_url in seen or not abs_url.lower().startswith("https://"):
                continue
            anchor_text = a.get_text(" ", strip=True)
            lower_href = abs_url.lower().split("?")[0]
            looks_like_pdf = (
                lower_href.endswith(".pdf")
                or ("pdf" in abs_url.lower() and any(k in anchor_text.lower() for k in ("download", "pdf", "notes", "syllabus", "module", "paper")))
            )
            if not looks_like_pdf:
                continue
            seen.add(abs_url)
            title = _clean_pdf_title(anchor_text or page_title, abs_url)
            score = _score_relevance(title, abs_url, page_title, user_text, academic_ctx)
            candidates.append(
                {
                    "url": abs_url,
                    "title": title,
                    "source": _domain_of(abs_url),
                    "page_url": final_url,
                    "score": score,
                }
            )
    except Exception:
        return []
    candidates.sort(key=lambda x: x["score"], reverse=True)
    return candidates[:8]


def _tavily_search(query, search_kind="pdf"):
    """Run Tavily Search API prioritizing VTU & educational domains plus direct PDF discovery."""
    api_key = (os.getenv("TAVILY_API_KEY") or "").strip()
    if not api_key:
        return None, "TAVILY_API_KEY is not configured."

    try:
        from tavily import TavilyClient
    except ImportError:
        return None, "tavily-python package is not installed."

    client = TavilyClient(api_key=api_key)
    results = []
    answer = ""

    # 1. Domain-prioritized search (VTU Circle, VTU Official, VTU Resource, etc.)
    try:
        prio = client.search(
            query=query,
            search_depth="advanced",
            max_results=6,
            include_domains=PRIORITY_DOMAINS,
            include_answer=True,
        )
        answer = (prio.get("answer") or "").strip()
        results.extend(prio.get("results") or [])
    except Exception as exc:
        return None, f"Tavily search error: {exc}"

    # 2. Supplement with open educational / direct PDF web search
    if search_kind == "pdf" or len(results) < 4:
        try:
            broad = client.search(
                query=query,
                search_depth="basic",
                max_results=6,
                include_answer=not answer,
            )
            if not answer:
                answer = (broad.get("answer") or "").strip()
            existing_urls = {r.get("url") for r in results}
            for item in broad.get("results") or []:
                if item.get("url") not in existing_urls:
                    results.append(item)
                    existing_urls.add(item.get("url"))
        except Exception:
            pass

    return {"answer": answer, "results": results}, None


def search_study_resources(user_text, academic_ctx=None, search_kind="pdf", max_pdfs=4, max_links=4):
    """Execute cached real-time search, BeautifulSoup PDF discovery, and PDF verification.

    Returns dict:
      query: str
      tavily_answer: str
      pdfs: list[dict]          (each verified live, cached in resource_cache with id)
      alternatives: list[dict]  (verified web pages or curated portals when no PDF matches)
      search_configured: bool
      error: str | None
    """
    query = build_search_query(user_text, academic_ctx, search_kind=search_kind)
    cache_key = hashlib.sha256(f"{search_kind}:{query}".encode("utf-8")).hexdigest()[:24]
    cached = db.get_cached_search(cache_key, ttl_seconds=SEARCH_CACHE_TTL)
    if cached:
        return cached

    if not is_tavily_configured():
        out = {
            "query": query,
            "tavily_answer": "",
            "pdfs": [],
            "alternatives": CURATED_PORTALS[:max_links],
            "search_configured": False,
            "error": "TAVILY_API_KEY is not configured on the server.",
        }
        return out

    raw_search, err = _tavily_search(query, search_kind=search_kind)
    if err:
        return {
            "query": query,
            "tavily_answer": "",
            "pdfs": [],
            "alternatives": CURATED_PORTALS[:max_links],
            "search_configured": True,
            "error": err,
        }

    raw_results = raw_search.get("results") or []
    tavily_answer = raw_search.get("answer") or ""

    pdf_candidates = []
    web_results = []

    for r in raw_results:
        url = (r.get("url") or "").strip()
        if not url.lower().startswith("https://"):
            continue
        ok, _ = validate_public_https_url(url, resolve_dns=False)
        if not ok:
            continue
        title = (r.get("title") or _domain_of(url)).strip()
        snippet = (r.get("content") or "").strip()
        rel_score = _score_relevance(title, url, snippet, user_text, academic_ctx)

        if url.lower().split("?")[0].endswith(".pdf"):
            pdf_candidates.append(
                {
                    "url": url,
                    "title": _clean_pdf_title(title, url),
                    "source": _domain_of(url),
                    "page_url": url,
                    "snippet": snippet[:240],
                    "score": rel_score,
                }
            )
        else:
            web_results.append(
                {
                    "url": url,
                    "title": title[:120],
                    "source": _domain_of(url),
                    "kind": "link",
                    "description": snippet[:220],
                    "score": rel_score,
                }
            )

    web_results.sort(key=lambda x: x["score"], reverse=True)

    # Extract embedded PDF links from top 4 permitted HTML pages if searching for PDFs
    if search_kind == "pdf":
        for page in web_results[:4]:
            if len(pdf_candidates) >= 12:
                break
            extracted = _extract_pdf_candidates_from_page(
                page["url"], page["title"], user_text, academic_ctx
            )
            pdf_candidates.extend(extracted)

    # Deduplicate and rank candidates before live HTTP PDF verification
    dedup = {}
    for cand in pdf_candidates:
        u = cand["url"]
        if u not in dedup or cand["score"] > dedup[u]["score"]:
            dedup[u] = cand

    ranked_pdfs = sorted(dedup.values(), key=lambda x: x["score"], reverse=True)
    verified_pdfs = []
    seen_final_urls = set()

    for cand in ranked_pdfs[:10]:
        if len(verified_pdfs) >= max_pdfs:
            break
        if cand["score"] < 8 and academic_ctx:
            # Skip completely unrelated PDFs
            continue
        is_valid, final_url, size_bytes = verify_pdf_url(cand["url"])
        if not is_valid or final_url in seen_final_urls:
            continue
        seen_final_urls.add(final_url)
        rid = db.upsert_resource_cache(
            url=final_url,
            title=cand["title"],
            source=_domain_of(final_url),
            kind="pdf",
            size_bytes=size_bytes,
            meta={"page_url": cand.get("page_url", ""), "academic_context": academic_ctx or {}},
        )
        verified_pdfs.append(
            {
                "id": rid,
                "title": cand["title"],
                "url": final_url,
                "source": _domain_of(final_url),
                "kind": "pdf",
                "size_bytes": size_bytes,
                "size_label": _format_size(size_bytes),
                "page_url": cand.get("page_url", ""),
            }
        )

    alternatives = []
    for item in web_results[:max_links]:
        alternatives.append(
            {
                "title": item["title"],
                "url": item["url"],
                "source": item["source"],
                "kind": "link",
                "description": item["description"],
            }
        )
    if not alternatives and not verified_pdfs:
        alternatives = CURATED_PORTALS[:max_links]

    payload = {
        "query": query,
        "tavily_answer": tavily_answer,
        "pdfs": verified_pdfs,
        "alternatives": alternatives,
        "search_configured": True,
        "error": None,
    }
    db.set_cached_search(cache_key, payload)
    return payload


def _format_size(size_bytes):
    if not size_bytes or size_bytes <= 0:
        return "PDF"
    if size_bytes < 1024 * 1024:
        return f"{max(1, round(size_bytes / 1024))} KB"
    return f"{size_bytes / (1024 * 1024):.1f} MB"


def download_verified_pdf_bytes(url):
    """Safely stream and verify a public HTTPS PDF up to MAX_PDF_BYTES."""
    resp, _ = _safe_request("GET", url, timeout=PDF_DOWNLOAD_TIMEOUT, stream=True)
    try:
        if resp.status_code not in (200, 206):
            raise ValueError(f"Source returned HTTP {resp.status_code}.")
        chunks = []
        total = 0
        for chunk in resp.iter_content(chunk_size=32768):
            if not chunk:
                continue
            total += len(chunk)
            if total > MAX_PDF_BYTES:
                raise ValueError("PDF exceeds the 15 MB download limit.")
            chunks.append(chunk)
        raw = b"".join(chunks)
        if not raw.startswith(b"%PDF-"):
            ctype = (resp.headers.get("Content-Type") or "").lower()
            if "application/pdf" not in ctype:
                raise ValueError("Target URL did not return a valid PDF document.")
        return raw
    finally:
        resp.close()


def extract_pdf_text(resource_id):
    """Extract and cache readable text from a cached PDF resource using PyMuPDF (fitz)."""
    res = db.get_resource_by_id(resource_id)
    if not res:
        return None, None, "Document not found."

    if res.get("text_excerpt"):
        return res["text_excerpt"], res, None

    try:
        raw = download_verified_pdf_bytes(res["url"])
        doc = pymupdf.open(stream=raw, filetype="pdf")
        try:
            parts = []
            total_chars = 0
            page_count = len(doc)
            for idx in range(min(page_count, MAX_EXTRACT_PAGES)):
                txt = (doc[idx].get_text("text") or "").strip()
                if not txt:
                    continue
                parts.append(f"[Page {idx + 1}]\n{txt}")
                total_chars += len(txt)
                if total_chars >= MAX_EXTRACT_CHARS:
                    break
            excerpt = "\n\n".join(parts)[:MAX_EXTRACT_CHARS].strip()
        finally:
            doc.close()

        if not excerpt:
            return None, res, "PDF has no selectable text (it may be a scanned image PDF)."

        db.update_resource_excerpt(resource_id, excerpt, size_bytes=len(raw))
        res["text_excerpt"] = excerpt
        res["size_bytes"] = len(raw)
        return excerpt, res, None
    except Exception as exc:
        return None, res, str(exc)
