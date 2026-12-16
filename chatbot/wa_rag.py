"""WhatsApp Authorized Group Academic Classifier, Media Extractor (PyMuPDF), and RAG Retriever."""
import base64
import os
import re
import tempfile

import pymupdf

from chatbot import academic
from chatbot import database as db

_BASE_DIR = os.path.dirname(os.path.dirname(__file__))
MAX_WA_MEDIA_BYTES = 15 * 1024 * 1024
MAX_WA_PDF_CHARS = 45_000
MAX_WA_PDF_PAGES = 35

ALLOWED_DOC_MIMES = {
    "application/pdf": "pdf",
    "text/plain": "document",
    "text/csv": "document",
    "application/msword": "document",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "document",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation": "document",
    "application/vnd.ms-powerpoint": "document",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "document",
}
ALLOWED_IMAGE_MIMES = {"image/jpeg", "image/png", "image/webp"}

CATEGORY_PATTERNS = [
    ("exam_date", re.compile(r"\b(?:exam|exams|ia\s*[123]?|cie|see|internals?|external|viva|practical|reval|hall\s*ticket|test\s*date)\b", re.IGNORECASE)),
    ("timetable", re.compile(r"\b(?:time\s*table|timetable|schedule|slot|room\s*no|lab\s*batch|shift|timing)\b", re.IGNORECASE)),
    ("assignment", re.compile(r"\b(?:assignment|submit|submission|deadline|due\s*date|homework|record|journal)\b", re.IGNORECASE)),
    ("announcement", re.compile(r"\b(?:announcement|notice|circular|holiday|important|urgent|attention|meeting|event|workshop|seminar|hackathon)\b", re.IGNORECASE)),
    ("study_material", re.compile(r"\b(?:notes?|pdf|module|syllabus|question\s*bank|pyq|model\s*paper|ppt|slides|textbook|drive\.google|manual)\b", re.IGNORECASE)),
]

DATE_RE = re.compile(
    r"\b(?:\d{1,2}[-/]\d{1,2}(?:[-/]\d{2,4})?|"
    r"\d{1,2}(?:st|nd|rd|th)?\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*(?:\s+\d{4})?|"
    r"(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2}(?:st|nd|rd|th)?|"
    r"tomorrow|today|monday|tuesday|wednesday|thursday|friday|saturday)\b",
    re.IGNORECASE,
)


def _wa_media_dir():
    if os.getenv("VERCEL") or not os.access(_BASE_DIR, os.W_OK):
        root = os.path.join(tempfile.gettempdir(), "wa_media")
    else:
        root = os.path.join(_BASE_DIR, "instance", "wa_media")
    os.makedirs(root, exist_ok=True)
    return root


def classify_wa_message(body, filename=""):
    """Classify academic category and extract dates + VTU subject metadata."""
    combined = f"{body or ''} {filename or ''}".strip()
    category = "general"
    for cat, pat in CATEGORY_PATTERNS:
        if pat.search(combined):
            category = cat
            break
    if category == "general" and filename.lower().endswith((".pdf", ".ppt", ".pptx", ".doc", ".docx")):
        category = "study_material"

    entities = academic.extract_academic_entities(combined)
    dates = []
    for m in DATE_RE.finditer(combined):
        val = m.group(0).strip()
        if val not in dates:
            dates.append(val)
    if dates:
        entities["dates"] = dates[:5]
    return category, entities


def _safe_filename(raw_name, mimetype):
    cleaned = re.sub(r"[^A-Za-z0-9._-]+", "_", os.path.basename(raw_name or "attachment")).strip("_")[:80]
    if not cleaned:
        cleaned = "attachment"
    if mimetype == "application/pdf" and not cleaned.lower().endswith(".pdf"):
        cleaned += ".pdf"
    elif mimetype == "image/png" and not cleaned.lower().endswith(".png"):
        cleaned += ".png"
    elif mimetype == "image/jpeg" and not cleaned.lower().endswith((".jpg", ".jpeg")):
        cleaned += ".jpg"
    elif mimetype == "image/webp" and not cleaned.lower().endswith(".webp"):
        cleaned += ".webp"
    return cleaned


def _extract_pdf_bytes_text(raw_bytes):
    try:
        doc = pymupdf.open(stream=raw_bytes, filetype="pdf")
        try:
            parts = []
            chars = 0
            for idx in range(min(len(doc), MAX_WA_PDF_PAGES)):
                txt = (doc[idx].get_text("text") or "").strip()
                if not txt:
                    continue
                parts.append(f"[Page {idx + 1}]\n{txt}")
                chars += len(txt)
                if chars >= MAX_WA_PDF_CHARS:
                    break
            return "\n\n".join(parts)[:MAX_WA_PDF_CHARS].strip()
        finally:
            doc.close()
    except Exception:
        return ""


def ingest_wa_batch(group_id, group_name, messages, unavailable_count=0, unavailable_notes=""):
    """Ingest historical or real-time messages & media from an authorized group with deduplication."""
    if not db.is_wa_group_authorized(group_id):
        return {"ok": False, "error": "Group is not authorized.", "inserted_messages": 0, "inserted_media": 0}

    inserted_msgs = 0
    inserted_media = 0

    for item in messages or []:
        wa_msg_id = str(item.get("id") or "").strip()
        if not wa_msg_id:
            continue
        sender_name = str(item.get("senderName") or "Group Member").strip()[:80]
        body = str(item.get("body") or "").strip()[:8000]
        sent_at = str(item.get("sentAt") or "").strip()
        media = item.get("media") if isinstance(item.get("media"), dict) else None

        fname = str(media.get("filename") or "") if media else ""
        if not body and not media:
            continue

        category, acad_meta = classify_wa_message(body, fname)
        stored_body = body or f"[Shared {media.get('mimetype', 'file')}: {fname}]"
        if db.insert_wa_message_dedup(
            wa_msg_id=wa_msg_id,
            group_id=group_id,
            group_name=group_name,
            sender_name=sender_name,
            body=stored_body,
            category=category,
            academic_meta=acad_meta,
            sent_at=sent_at,
        ):
            inserted_msgs += 1

        if media and media.get("dataBase64"):
            mimetype = str(media.get("mimetype") or "").split(";")[0].strip().lower()
            kind = ALLOWED_DOC_MIMES.get(mimetype) or ("image" if mimetype in ALLOWED_IMAGE_MIMES else None)
            if not kind:
                continue
            try:
                raw_bytes = base64.b64decode(media["dataBase64"], validate=True)
            except Exception:
                continue
            if not raw_bytes or len(raw_bytes) > MAX_WA_MEDIA_BYTES:
                continue

            safe_name = _safe_filename(media.get("filename") or f"whatsapp_{wa_msg_id[:8]}", mimetype)
            safe_prefix = re.sub(r"[^A-Za-z0-9_-]+", "", wa_msg_id)[:24] or "wa"
            file_path = os.path.join(_wa_media_dir(), f"{safe_prefix}_{safe_name}")
            if not os.path.exists(file_path):
                with open(file_path, "wb") as f:
                    f.write(raw_bytes)

            excerpt = _extract_pdf_bytes_text(raw_bytes) if kind == "pdf" else ""
            _, media_new = db.insert_wa_media_dedup(
                wa_msg_id=wa_msg_id,
                group_id=group_id,
                group_name=group_name,
                sender_name=sender_name,
                filename=safe_name,
                mimetype=mimetype,
                kind=kind,
                size_bytes=len(raw_bytes),
                file_path=file_path,
                text_excerpt=excerpt,
                sent_at=sent_at,
            )
            if media_new:
                inserted_media += 1

    db.mark_wa_group_synced(group_id, unavailable_count=unavailable_count, unavailable_notes=unavailable_notes)
    return {
        "ok": True,
        "inserted_messages": inserted_msgs,
        "inserted_media": inserted_media,
        "unavailable_count": int(unavailable_count or 0),
    }


def _query_categories(query_text):
    cats = set()
    low = (query_text or "").lower()
    for cat, pat in CATEGORY_PATTERNS:
        if pat.search(low):
            cats.add(cat)
    if "whatsapp" in low or "group" in low or "shared" in low:
        cats.update({"exam_date", "assignment", "announcement", "timetable", "study_material"})
    return cats


def _format_size(size_bytes):
    if not size_bytes or size_bytes <= 0:
        return "File"
    if size_bytes < 1024 * 1024:
        return f"{max(1, round(size_bytes / 1024))} KB"
    return f"{size_bytes / (1024 * 1024):.1f} MB"


def _tokenize(text):
    return set(re.findall(r"[a-z0-9]{2,}", (text or "").lower()))


def retrieve_wa_context(query_text, academic_ctx=None, max_messages=6, max_media=4):
    """Retrieve authorized WhatsApp group messages and media relevant to a query."""
    all_msgs = db.get_authorized_wa_messages(limit=250)
    all_media = db.get_authorized_wa_media(limit=80)
    if not all_msgs and not all_media:
        return {"has_data": False, "messages": [], "media_cards": []}

    q_tokens = _tokenize(query_text)
    wanted_cats = _query_categories(query_text)
    ctx = academic_ctx or {}
    code_l = (ctx.get("subject_code") or "").lower()
    subj_tokens = _tokenize(ctx.get("subject_name") or "")
    low_q = (query_text or "").lower()
    wants_wa_explicit = any(k in low_q for k in ("whatsapp", "group", "exam", "ia", "assignment", "circular", "notice", "timetable", "schedule", "announcement", "shared"))

    scored_msgs = []
    for idx, m in enumerate(all_msgs):
        hay = f"{m.get('body', '')} {m.get('group_name', '')} {m.get('category', '')}".lower()
        m_tokens = _tokenize(hay)
        overlap = len(q_tokens & m_tokens)
        score = overlap * 3
        if m.get("category") in wanted_cats:
            score += 6
        if code_l and code_l in hay:
            score += 10
        if subj_tokens and (subj_tokens & m_tokens):
            score += 4
        if wants_wa_explicit and idx < 8:
            score += 2
        if score > 0:
            scored_msgs.append((score, -idx, m))

    scored_msgs.sort(reverse=True)
    top_msgs = [x[2] for x in scored_msgs[:max_messages]]

    # Also inspect media (matching filename, group name, or extracted PDF text)
    wants_pdf_or_file = any(k in low_q for k in ("pdf", "notes", "document", "file", "image", "photo", "timetable", "circular", "syllabus", "question", "whatsapp", "group", "shared"))
    scored_media = []
    for idx, f in enumerate(all_media):
        hay = f"{f.get('filename', '')} {f.get('group_name', '')} {f.get('text_excerpt', '')[:2500]}".lower()
        f_tokens = _tokenize(hay)
        overlap = len(q_tokens & f_tokens)
        score = overlap * 3
        if code_l and code_l in hay:
            score += 12
        if subj_tokens and (subj_tokens & f_tokens):
            score += 5
        if wants_pdf_or_file:
            score += 4
        if score > 0:
            scored_media.append((score, -idx, f))

    scored_media.sort(reverse=True)
    media_cards = []
    media_excerpts = []
    for _, _, f in scored_media[:max_media]:
        media_cards.append(
            {
                "id": f["id"],
                "title": f["filename"],
                "url": f"/api/whatsapp/media/{f['id']}?view=1",
                "source": f"WhatsApp · {f['group_name']}",
                "kind": "wa_pdf" if f["kind"] == "pdf" else ("wa_image" if f["kind"] == "image" else "wa_doc"),
                "size_bytes": f["size_bytes"],
                "size_label": _format_size(f["size_bytes"]),
                "sent_at": f["sent_at"],
                "sender_name": f["sender_name"],
                "group_name": f["group_name"],
            }
        )
        if f.get("text_excerpt"):
            media_excerpts.append(
                {
                    "title": f["filename"],
                    "group_name": f["group_name"],
                    "sent_at": f["sent_at"],
                    "excerpt": f["text_excerpt"][:3500],
                }
            )

    return {
        "has_data": True,
        "messages": top_msgs,
        "media_cards": media_cards,
        "media_excerpts": media_excerpts,
    }
