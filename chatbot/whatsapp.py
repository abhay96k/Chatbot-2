"""WhatsApp Cloud API + local WhatsApp Web.js bridge adapter for delivering verified PDFs and study links."""
import base64
import hashlib
import hmac
import os
import re

import requests
from dotenv import load_dotenv

BASE_DIR = os.path.dirname(os.path.dirname(__file__))
load_dotenv(os.path.join(BASE_DIR, ".env"), override=False)

GRAPH_API_VERSION = "v20.0"


def _bridge_config_issue():
    explicit = (os.getenv("WA_SERVICE_URL") or os.getenv("WHATSAPP_BRIDGE_URL") or "").strip().rstrip("/")
    if explicit:
        if "<" in explicit or ">" in explicit:
            return "WA_SERVICE_URL still contains a placeholder (<...>). Replace it with your live HTTPS whatsapp-service URL."
        if os.getenv("VERCEL") and any(h in explicit.lower() for h in ("127.0.0.1", "localhost", "0.0.0.0")):
            return (
                "WA_SERVICE_URL on Vercel cannot point to 127.0.0.1 or localhost. "
                "Set WA_SERVICE_URL to a public HTTPS whatsapp-service URL (or deploy on Render Docker)."
            )
    return None


def get_bridge_url():
    explicit = (os.getenv("WA_SERVICE_URL") or os.getenv("WHATSAPP_BRIDGE_URL") or "").strip().rstrip("/")
    if explicit:
        if _bridge_config_issue():
            return ""
        return explicit
    # Auto-detect local bridge when running on local machine (not serverless/cloud)
    if os.getenv("VERCEL") or os.getenv("RENDER"):
        return ""
    return "http://127.0.0.1:3001"


def _service_secret():
    return (os.getenv("WA_SERVICE_SECRET") or "").strip()


def verify_service_token(token):
    secret = _service_secret()
    if not secret or not token:
        return False
    return hmac.compare_digest(token.strip(), secret)


def _service_headers():
    secret = _service_secret()
    return {"X-WA-Service-Token": secret} if secret else {}


def _service_request(method, path, payload=None, timeout=4):
    bridge = get_bridge_url()
    if not bridge:
        return None, _bridge_config_issue() or "WhatsApp service URL is not configured for this deployment."
    try:
        resp = requests.request(
            method,
            f"{bridge}{path}",
            headers=_service_headers(),
            json=payload,
            timeout=timeout,
        )
        data = resp.json() if resp.content else {}
        if not resp.ok:
            return None, data.get("error") or f"WhatsApp service HTTP {resp.status_code}"
        return data, None
    except Exception as exc:
        return None, f"WhatsApp service unreachable: {exc}"


def get_bridge_status():
    """Query the local WhatsApp Web.js service if reachable."""
    data, _ = _service_request("GET", "/status", timeout=2)
    return data


def fetch_service_groups():
    return _service_request("GET", "/groups", timeout=10)


def authorize_service_groups(group_ids):
    return _service_request("POST", "/groups/authorize", payload={"groupIds": list(group_ids or [])}, timeout=5)


def sync_service_groups(group_ids, limit=60):
    return _service_request(
        "POST",
        "/groups/sync",
        payload={"groupIds": list(group_ids or []), "limit": int(limit)},
        timeout=45,
    )


def disconnect_service():
    return _service_request("POST", "/disconnect", timeout=6)


def reconnect_service():
    return _service_request("POST", "/reconnect", timeout=6)


def is_configured():
    return bool(
        (os.getenv("WHATSAPP_TOKEN") or "").strip()
        and (os.getenv("WHATSAPP_PHONE_NUMBER_ID") or "").strip()
    )


def is_any_ready():
    if is_configured():
        return True
    st = get_bridge_status()
    return bool(st and st.get("ready"))


def normalize_phone(raw_phone):
    """Normalize E.164 phone number without leading '+' (8-15 digits)."""
    digits = re.sub(r"[\s\-()+]+", "", (raw_phone or "").strip())
    if not re.match(r"^[1-9]\d{7,14}$", digits):
        return None
    return digits


def verify_webhook(mode, token, challenge):
    """Verify Meta WhatsApp webhook subscription challenge."""
    expected = (os.getenv("WHATSAPP_VERIFY_TOKEN") or "").strip()
    if mode == "subscribe" and expected and token and hmac.compare_digest(token, expected):
        return True, challenge or ""
    return False, None


def verify_signature(raw_body, signature_header):
    """Verify Meta X-Hub-Signature-256 header when WHATSAPP_APP_SECRET is set."""
    secret = (os.getenv("WHATSAPP_APP_SECRET") or "").strip()
    if not secret:
        return True
    if not signature_header or not signature_header.startswith("sha256="):
        return False
    expected = "sha256=" + hmac.new(secret.encode("utf-8"), raw_body or b"", hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, signature_header)


def _post_graph(payload):
    token = (os.getenv("WHATSAPP_TOKEN") or "").strip()
    phone_id = (os.getenv("WHATSAPP_PHONE_NUMBER_ID") or "").strip()
    url = f"https://graph.facebook.com/{GRAPH_API_VERSION}/{phone_id}/messages"
    resp = requests.post(
        url,
        headers={
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
        },
        json=payload,
        timeout=10,
    )
    if not resp.ok:
        return False, f"WhatsApp API HTTP {resp.status_code}: {resp.text[:200]}"
    return True, resp.json()


def _send_via_bridge(phone, title, source, url, kind, pdf_bytes=None):
    bridge = get_bridge_url()
    if not bridge:
        return False, "Local WhatsApp bridge URL is not configured."
    safe_name = re.sub(r"[^A-Za-z0-9._-]+", "_", title)[:64].strip("_") or "study_material"
    if not safe_name.lower().endswith(".pdf"):
        safe_name += ".pdf"

    caption = f"{title}\nSource: {source or url}"
    if kind == "pdf" and pdf_bytes:
        payload = {
            "phone": phone,
            "documentBase64": base64.b64encode(pdf_bytes).decode("ascii"),
            "filename": safe_name,
            "caption": caption[:1024],
        }
    else:
        payload = {
            "phone": phone,
            "text": f"{title}\nSource: {source}\n{url}",
        }

    try:
        resp = requests.post(f"{bridge}/send", json=payload, timeout=15)
        data = resp.json() if resp.content else {}
        if not resp.ok:
            return False, data.get("error") or f"Bridge HTTP {resp.status_code}"
        return True, data
    except Exception as exc:
        return False, f"WhatsApp Web.js bridge unavailable: {exc}"


def send_resource_message(to_phone, resource, pdf_bytes=None):
    """Send a verified PDF document (or verified study link) via local WhatsApp Web.js bridge or Cloud API."""
    phone = normalize_phone(to_phone)
    if not phone:
        return False, "Enter a valid phone number with country code (e.g. 919876543210)."

    title = (resource.get("title") or "Study Document").strip()[:100]
    source = (resource.get("source") or "").strip()
    url = (resource.get("url") or "").strip()
    kind = resource.get("kind") or "link"

    bridge_status = get_bridge_status()
    if bridge_status and bridge_status.get("ready"):
        return _send_via_bridge(phone, title, source, url, kind, pdf_bytes=pdf_bytes)

    if not is_configured():
        if bridge_status:
            return False, (
                f"WhatsApp Web.js bridge is running (status: {bridge_status.get('status')}). "
                "Scan the QR code at http://127.0.0.1:3001/qr first."
            )
        return False, (
            "WhatsApp is not connected. Start whatsapp-service (or configure WA_SERVICE_URL) "
            "and scan QR, or set WHATSAPP_TOKEN & WHATSAPP_PHONE_NUMBER_ID on the server."
        )

    caption = f"{title}\nSource: {source or url}"

    if kind == "pdf" and url.lower().startswith("https://"):
        safe_name = re.sub(r"[^A-Za-z0-9._-]+", "_", title)[:64].strip("_") or "study_material"
        if not safe_name.lower().endswith(".pdf"):
            safe_name += ".pdf"
        payload = {
            "messaging_product": "whatsapp",
            "to": phone,
            "type": "document",
            "document": {
                "link": url,
                "filename": safe_name,
                "caption": caption[:1024],
            },
        }
    else:
        payload = {
            "messaging_product": "whatsapp",
            "to": phone,
            "type": "text",
            "text": {
                "preview_url": True,
                "body": f"{title}\nSource: {source}\n{url}",
            },
        }
    return _post_graph(payload)


def extract_incoming_messages(webhook_payload):
    """Parse incoming WhatsApp text messages from Meta webhook JSON."""
    items = []
    for entry in (webhook_payload or {}).get("entry", []):
        for change in entry.get("changes", []):
            value = change.get("value") or {}
            for msg in value.get("messages") or []:
                if msg.get("type") == "text":
                    items.append(
                        {
                            "from": msg.get("from", ""),
                            "text": ((msg.get("text") or {}).get("body") or "").strip(),
                            "message_id": msg.get("id", ""),
                        }
                    )
    return items
