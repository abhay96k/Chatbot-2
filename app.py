"""College + Personal Hybrid Chatbot - Flask backend.

Run:   python app.py      then open http://127.0.0.1:5000

Features
--------
* Hybrid AI: College FAQ (TF-IDF + Gemini RAG) & Personal Assistant (Gemini with memory)
* Graceful offline/no-key fallback for College FAQ mode
* Text + voice (browser Web Speech API, see static/js/app.js)
* Multilingual: English, Kannada, Hindi, Marathi
* Chat history stored in SQLite with per-session mode & conversation memory
* Clear current conversation & Download transcript as UTF-8 .txt
"""
import base64
import io
import json
import os
import re
from datetime import datetime

from flask import Flask, jsonify, render_template, request, send_file

from chatbot import academic
from chatbot import database as db
from chatbot import llm
from chatbot import plugins as plugin_mgr
from chatbot import research
from chatbot import translator
from chatbot import whatsapp
from chatbot.nlp import FAQEngine

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 25 * 1024 * 1024  # 25 MB max request size
db.init_db()
engine = FAQEngine()

MAX_ATTACHMENTS = 4
MAX_FILE_BYTES = 10 * 1024 * 1024
MAX_TEXT_CHARS = 60000
IMAGE_EXTS = {
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".gif": "image/gif",
}
TEXT_EXTS = {
    ".txt", ".md", ".csv", ".json", ".py", ".js", ".ts", ".jsx", ".tsx",
    ".html", ".css", ".java", ".c", ".cpp", ".h", ".xml", ".yaml", ".yml",
    ".sql", ".log", ".sh",
}

PERSONAL_SUGGESTIONS = [
    {
        "en": "Help me write a professional email",
        "kn": "ವೃತ್ತಿಪರ ಇಮೇಲ್ ಬರೆಯಲು ಸಹಾಯ ಮಾಡಿ",
        "hi": "एक पेशेवर ईमेल लिखने में मदद करें",
        "mr": "व्यावसायिक ईमेल लिहिण्यास मदत करा",
    },
    {
        "en": "Create a 7-day exam study plan",
        "kn": "7 ದಿನಗಳ ಪರೀಕ್ಷಾ ಅಧ್ಯಯನ ಯೋಜನೆ ಮಾಡಿ",
        "hi": "7 दिनों का परीक्षा अध्ययन प्लान बनाएँ",
        "mr": "7 दिवसांचे परीक्षा अभ्यासाचे वेळापत्रक तयार करा",
    },
    {
        "en": "Explain machine learning in simple words",
        "kn": "ಮೆಷಿನ್ ಲರ್ನಿಂಗ್ ಅನ್ನು ಸರಳವಾಗಿ ವಿವರಿಸಿ",
        "hi": "मशीन लर्निंग को सरल शब्दों में समझाएँ",
        "mr": "मशीन लर्निंग सोप्या शब्दांत समजावून सांगा",
    },
    {
        "en": "Write a Python function to reverse a string",
        "kn": "ಸ್ಟ್ರಿಂಗ್ ಅನ್ನು ರಿವರ್ಸ್ ಮಾಡುವ Python ಕೋಡ್ ಬರೆಯಿರಿ",
        "hi": "स्ट्रिंग को रिवर्स करने का Python कोड लिखें",
        "mr": "स्ट्रिंग उलट करण्यासाठी Python कोड लिहा",
    },
]


# ---------------------------------------------------------------- helpers
def client_id():
    """Anonymous browser id sent by the frontend in the X-Client-Id header."""
    cid = (request.headers.get("X-Client-Id") or request.args.get("client_id") or "").strip()
    return cid[:64] if cid else None


def owned_session(session_id):
    cid = client_id()
    if not cid:
        return None
    return db.get_session(session_id, cid)


def error(message, status=400):
    return jsonify({"error": message}), status


def valid_mode(mode):
    return mode if mode in ("college", "personal") else "college"


# ---------------------------------------------------------------- pages
@app.route("/")
def index():
    return render_template(
        "index.html",
        college_name=engine.college["name"],
        languages=[{"code": c, "name": v[0], "speech": v[1]} for c, v in translator.LANGUAGES.items()],
        ai_configured=llm.is_configured(),
    )


# ---------------------------------------------------------------- AI config
@app.route("/api/config", methods=["GET"])
def get_config():
    return jsonify(
        {
            "ai_configured": llm.is_configured(),
            "model": llm.get_model(),
            "search_configured": research.is_tavily_configured(),
            "whatsapp_configured": whatsapp.is_any_ready(),
        }
    )


@app.route("/api/whatsapp/status", methods=["GET"])
def whatsapp_status():
    bridge = whatsapp.get_bridge_status()
    return jsonify(
        {
            "cloud_configured": whatsapp.is_configured(),
            "bridge": bridge,
            "ready": whatsapp.is_configured() or bool(bridge and bridge.get("ready")),
        }
    )


# ---------------------------------------------------------------- PDF & WhatsApp resources
def _safe_pdf_filename(title):
    cleaned = re.sub(r"[^A-Za-z0-9._-]+", "_", (title or "document")).strip("_")[:64]
    if not cleaned.lower().endswith(".pdf"):
        cleaned += ".pdf"
    return cleaned or "document.pdf"


@app.route("/api/resources/view/<resource_id>", methods=["GET"])
def view_resource_pdf(resource_id):
    return _serve_cached_pdf(resource_id, as_attachment=False)


@app.route("/api/resources/download/<resource_id>", methods=["GET"])
def download_resource_pdf(resource_id):
    return _serve_cached_pdf(resource_id, as_attachment=True)


def _serve_cached_pdf(resource_id, as_attachment=False):
    cid = client_id() or request.remote_addr or "anon"
    allowed, retry_after = research.check_rate_limit(cid, "pdf_download", max_calls=12, window_sec=60)
    if not allowed:
        return error(f"Download rate limit reached. Try again in {retry_after}s.", 429)

    res = db.get_resource_by_id(resource_id)
    if not res or res.get("kind") != "pdf":
        return error("PDF resource not found", 404)

    try:
        raw = research.download_verified_pdf_bytes(res["url"])
    except Exception as exc:
        return error(f"Unable to fetch PDF safely: {exc}", 502)

    return send_file(
        io.BytesIO(raw),
        mimetype="application/pdf",
        as_attachment=as_attachment,
        download_name=_safe_pdf_filename(res.get("title")),
    )


@app.route("/api/resources/summarize", methods=["POST"])
def summarize_resource_pdf():
    payload = request.get_json(silent=True) or {}
    session_id = (payload.get("session_id") or "").strip()
    resource_id = (payload.get("resource_id") or "").strip()
    lang = payload.get("lang", "en")
    question = (payload.get("question") or "").strip()

    session = owned_session(session_id)
    if not session:
        return error("Chat not found", 404)
    if not translator.is_supported(lang):
        return error("Unsupported language")
    if not llm.is_configured():
        return error("Summarizing PDFs requires GEMINI_API_KEY configured on the server.", 503)

    cid = client_id() or "anon"
    allowed, retry_after = research.check_rate_limit(cid, "pdf_summarize", max_calls=8, window_sec=60)
    if not allowed:
        return error(f"Too many PDF summary requests. Try again in {retry_after}s.", 429)

    extracted_text, res, err = research.extract_pdf_text(resource_id)
    if err:
        return error(f"Could not extract PDF text: {err}", 422)

    lang_name = translator.LANGUAGES[lang][0]
    summary, llm_err = llm.summarize_pdf_content(
        title=res["title"],
        source_url=res["url"],
        extracted_text=extracted_text,
        lang_name=lang_name,
        question=question or None,
    )
    if llm_err:
        return error(f"Gemini error: {llm_err}", 502)

    ctx = db.get_academic_context(session_id)
    ctx["active_pdf_id"] = resource_id
    db.set_academic_context(session_id, ctx)

    user_note = question if question else f"Summarize PDF: {res['title']}"
    db.add_message(session_id, "user", user_note, lang)
    db.add_message(session_id, "bot", summary, lang)
    db.set_title_if_new(session_id, user_note)

    return jsonify(
        {
            "reply": summary,
            "resource_id": resource_id,
            "title": res["title"],
            "source_url": res["url"],
        }
    )


@app.route("/api/resources/send-whatsapp", methods=["POST"])
def send_resource_whatsapp():
    payload = request.get_json(silent=True) or {}
    session_id = (payload.get("session_id") or "").strip()
    resource_id = (payload.get("resource_id") or "").strip()
    to_phone = (payload.get("phone") or "").strip()

    if not owned_session(session_id):
        return error("Chat not found", 404)

    res = db.get_resource_by_id(resource_id)
    if not res:
        return error("Resource not found", 404)

    pdf_bytes = None
    bridge_status = whatsapp.get_bridge_status()
    if bridge_status and bridge_status.get("ready") and res.get("kind") == "pdf":
        try:
            pdf_bytes = research.download_verified_pdf_bytes(res["url"])
        except Exception as exc:
            return error(f"Could not download PDF for WhatsApp: {exc}", 502)

    ok, detail = whatsapp.send_resource_message(to_phone, res, pdf_bytes=pdf_bytes)
    if not ok:
        status = 503 if not whatsapp.is_any_ready() else 400
        return error(detail, status)
    return jsonify({"ok": True, "message": "Sent via WhatsApp!", "result": detail})


@app.route("/api/whatsapp/local-reply", methods=["POST"])
def whatsapp_local_reply():
    if request.remote_addr not in ("127.0.0.1", "::1", "::ffff:127.0.0.1"):
        return error("Loopback access only", 403)

    payload = request.get_json(silent=True) or {}
    sender = (payload.get("from") or "whatsapp").strip()[:64]
    text = (payload.get("message") or "").strip()
    if not text:
        return error("Empty message")

    cid = f"wa:{sender}"
    sessions = db.list_sessions(cid)
    sid = sessions[0]["id"] if sessions else db.create_session(cid, mode="college")

    prev_acad = db.get_academic_context(sid)
    new_acad = academic.extract_academic_entities(text)
    merged_acad = academic.merge_academic_context(prev_acad, new_acad)
    if merged_acad != prev_acad:
        db.set_academic_context(sid, merged_acad)
    acad_label = academic.format_academic_label(merged_acad)

    search_need = academic.classify_search_need(text, new_acad, merged_acad, "college")
    search_results = research.search_study_resources(text, merged_acad, search_kind=search_need) if search_need else None
    history = db.get_recent_messages(sid, limit=8)

    english_q, _ = translator.to_english(text, "en")
    top_faqs = engine.top_matches(english_q, k=3)
    relevant_faqs = [(i, s) for i, s in top_faqs if s >= 0.25]

    reply = None
    if llm.is_configured():
        reply, _ = llm.generate_reply(
            mode="college",
            user_text=text,
            lang_name="English",
            history=history,
            college_info=engine.college,
            faq_context=relevant_faqs,
            search_context={"academic_label": acad_label, "results": search_results},
        )
    if not reply:
        if search_results:
            reply = _offline_search_reply(search_results, acad_label)
        else:
            reply, _, _, _ = _faq_fallback_reply(text, "en", "")

    pdf_payload = None
    if search_results and search_results.get("pdfs"):
        top_pdf = search_results["pdfs"][0]
        try:
            raw_pdf = research.download_verified_pdf_bytes(top_pdf["url"])
            pdf_payload = {
                "base64": base64.b64encode(raw_pdf).decode("ascii"),
                "filename": _safe_pdf_filename(top_pdf.get("title")),
                "caption": f"{top_pdf['title']}\nSource: {top_pdf['source']}",
            }
        except Exception:
            pdf_payload = None

    db.add_message(sid, "user", text, "en")
    db.add_message(sid, "bot", reply, "en")
    return jsonify({"reply": reply, "pdf": pdf_payload})


@app.route("/api/whatsapp/webhook", methods=["GET", "POST"])
def whatsapp_webhook():
    if request.method == "GET":
        ok, challenge = whatsapp.verify_webhook(
            request.args.get("hub.mode"),
            request.args.get("hub.verify_token"),
            request.args.get("hub.challenge"),
        )
        if not ok:
            return error("Webhook verification failed", 403)
        return challenge, 200

    if not whatsapp.verify_signature(request.get_data(), request.headers.get("X-Hub-Signature-256")):
        return error("Invalid webhook signature", 403)

    payload = request.get_json(silent=True) or {}
    incoming = whatsapp.extract_incoming_messages(payload)
    processed = 0
    for item in incoming:
        sender = item.get("from")
        text = item.get("text")
        if not sender or not text:
            continue
        entities = academic.extract_academic_entities(text)
        res = research.search_study_resources(text, entities, search_kind="pdf", max_pdfs=2, max_links=2)
        if res.get("pdfs"):
            whatsapp.send_resource_message(sender, res["pdfs"][0])
        elif res.get("alternatives"):
            whatsapp.send_resource_message(sender, res["alternatives"][0])
        processed += 1
    return jsonify({"ok": True, "processed": processed})


# ---------------------------------------------------------------- plugins
@app.route("/api/plugins", methods=["GET"])
def list_plugins():
    cid = client_id()
    if not cid:
        return error("Missing client id")
    rows = db.list_plugins(cid)
    return jsonify(
        {
            "plugins": [plugin_mgr.serialize_plugin_row(r) for r in rows],
            "catalog": plugin_mgr.STARTER_PLUGINS,
        }
    )


@app.route("/api/plugins", methods=["POST"])
def add_plugin():
    cid = client_id()
    if not cid:
        return error("Missing client id")

    existing = db.list_plugins(cid)
    if len(existing) >= plugin_mgr.MAX_PLUGINS_PER_CLIENT:
        return error(f"Plugin limit reached (max {plugin_mgr.MAX_PLUGINS_PER_CLIENT} plugins).")

    payload = request.get_json(silent=True) or {}
    template_id = (payload.get("template_id") or "").strip()
    if template_id:
        tpl = next((t for t in plugin_mgr.STARTER_PLUGINS if t["template_id"] == template_id), None)
        if not tpl:
            return error("Starter plugin template not found.", 404)
        payload = tpl

    existing_slugs = {r["slug"] for r in existing}
    normalized, err = plugin_mgr.validate_and_normalize_plugin(payload, existing_slugs=existing_slugs)
    if err:
        return error(err, 400)

    pid = db.create_plugin(
        cid,
        normalized["name"],
        normalized["slug"],
        normalized["kind"],
        normalized["description"],
        json.dumps(normalized["config"]),
        enabled=1 if normalized["enabled"] else 0,
    )
    row = db.get_plugin(pid, cid)
    return jsonify({"plugin": plugin_mgr.serialize_plugin_row(row)}), 201


@app.route("/api/plugins/<plugin_id>", methods=["PUT"])
def edit_plugin(plugin_id):
    cid = client_id()
    if not cid:
        return error("Missing client id")
    current = db.get_plugin(plugin_id, cid)
    if not current:
        return error("Plugin not found", 404)

    payload = request.get_json(silent=True) or {}
    existing_slugs = {r["slug"] for r in db.list_plugins(cid) if r["id"] != plugin_id}
    normalized, err = plugin_mgr.validate_and_normalize_plugin(payload, existing_slugs=existing_slugs)
    if err:
        return error(err, 400)

    db.update_plugin(
        plugin_id,
        cid,
        normalized["name"],
        normalized["slug"],
        normalized["kind"],
        normalized["description"],
        json.dumps(normalized["config"]),
        enabled=1 if normalized["enabled"] else 0,
    )
    row = db.get_plugin(plugin_id, cid)
    return jsonify({"plugin": plugin_mgr.serialize_plugin_row(row)})


@app.route("/api/plugins/<plugin_id>/toggle", methods=["POST"])
def toggle_plugin(plugin_id):
    cid = client_id()
    if not cid:
        return error("Missing client id")
    current = db.get_plugin(plugin_id, cid)
    if not current:
        return error("Plugin not found", 404)

    payload = request.get_json(silent=True) or {}
    if "enabled" in payload:
        next_state = bool(payload.get("enabled"))
    else:
        next_state = not bool(current.get("enabled"))
    db.set_plugin_enabled(plugin_id, cid, next_state)
    row = db.get_plugin(plugin_id, cid)
    return jsonify({"plugin": plugin_mgr.serialize_plugin_row(row)})


@app.route("/api/plugins/<plugin_id>", methods=["DELETE"])
def remove_plugin(plugin_id):
    cid = client_id()
    if not cid:
        return error("Missing client id")
    if not db.get_plugin(plugin_id, cid):
        return error("Plugin not found", 404)
    db.delete_plugin(plugin_id, cid)
    return jsonify({"ok": True})


# ---------------------------------------------------------------- sessions / history
@app.route("/api/sessions", methods=["GET"])
def list_sessions():
    cid = client_id()
    if not cid:
        return error("Missing client id")
    return jsonify(db.list_sessions(cid))


@app.route("/api/sessions", methods=["POST"])
def new_session():
    cid = client_id()
    if not cid:
        return error("Missing client id")
    payload = request.get_json(silent=True) or {}
    mode = valid_mode(payload.get("mode"))
    return jsonify({"session_id": db.create_session(cid, mode=mode), "mode": mode}), 201


@app.route("/api/sessions/<session_id>", methods=["GET"])
def get_session_messages(session_id):
    session = owned_session(session_id)
    if not session:
        return error("Chat not found", 404)
    acad = db.get_academic_context(session_id)
    return jsonify(
        {
            "mode": valid_mode(session.get("mode")),
            "messages": db.get_messages(session_id),
            "academic_context": acad,
            "academic_label": academic.format_academic_label(acad),
        }
    )


@app.route("/api/sessions/<session_id>/mode", methods=["POST"])
def set_session_mode(session_id):
    if not owned_session(session_id):
        return error("Chat not found", 404)
    payload = request.get_json(silent=True) or {}
    mode = valid_mode(payload.get("mode"))
    db.set_session_mode(session_id, mode)
    return jsonify({"ok": True, "mode": mode})


@app.route("/api/sessions/<session_id>", methods=["DELETE"])
def delete_session(session_id):
    if not owned_session(session_id):
        return error("Chat not found", 404)
    db.delete_session(session_id)
    return jsonify({"ok": True})


# ---------------------------------------------------------------- clear conversation
@app.route("/api/sessions/<session_id>/clear", methods=["POST"])
def clear_session(session_id):
    if not owned_session(session_id):
        return error("Chat not found", 404)
    db.clear_session(session_id)
    return jsonify({"ok": True})


# ---------------------------------------------------------------- download conversation
@app.route("/api/sessions/<session_id>/download", methods=["GET"])
def download_session(session_id):
    session = owned_session(session_id)
    if not session:
        return error("Chat not found", 404)
    messages = db.get_messages(session_id)
    if not messages:
        return error("This chat is empty - nothing to download", 400)

    mode_label = "Personal Assistant" if session.get("mode") == "personal" else f"{engine.college['name']} Assistant"
    lines = [
        f"{mode_label} - Chat Transcript",
        f"Chat started : {session['created_at']}",
        f"Downloaded   : {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}",
        "=" * 60,
        "",
    ]
    for m in messages:
        who = "You" if m["role"] == "user" else "Bot"
        lines.append(f"[{m['created_at']}] {who}:")
        lines.append(m["text"])
        lines.append("")

    data = io.BytesIO("\n".join(lines).encode("utf-8"))  # utf-8 keeps Kannada/Hindi intact
    return send_file(
        data,
        mimetype="text/plain; charset=utf-8",
        as_attachment=True,
        download_name=f"chat_{session_id[:8]}.txt",
    )


# ---------------------------------------------------------------- chat
def _faq_fallback_reply(text, lang, hint_en):
    """Offline/no-key FAQ matching + translation fallback."""
    english_q, translated_ok = translator.to_english(text, lang)
    if not translated_ok and hint_en:
        english_q, translated_ok = hint_en, True

    intent, score = engine.match(english_q) if translated_ok or text.isascii() else (None, 0.0)

    if intent is None:
        return engine.fallback(lang), None, score, "fallback"
    if lang in intent.get("answers", {}):
        return intent["answers"][lang], intent["tag"], score, "faq"

    reply, ok = translator.from_english(intent["answer"], lang)
    if not ok:
        reply = f"{intent['answer']}\n{translator.TRANSLATION_NOTE.get(lang, '')}".strip()
    return reply, intent["tag"], score, "faq"


def _parse_attachments(uploaded_files):
    """Validate uploaded images, PDFs, and text/code files for Gemini multimodal input."""
    files = [f for f in (uploaded_files or []) if f and (f.filename or "").strip()]
    if len(files) > MAX_ATTACHMENTS:
        return None, f"You can attach up to {MAX_ATTACHMENTS} files per message."

    parsed = []
    for storage in files:
        name = os.path.basename(storage.filename.strip()) or "attachment"
        ext = os.path.splitext(name)[1].lower()
        mime = (storage.mimetype or "").lower()
        raw = storage.read(MAX_FILE_BYTES + 1)
        if len(raw) > MAX_FILE_BYTES:
            return None, f"'{name}' is too large (max 10 MB per file)."
        if not raw:
            continue

        if ext in IMAGE_EXTS or mime in IMAGE_EXTS.values():
            img_mime = IMAGE_EXTS.get(ext, mime)
            parsed.append({"kind": "bytes", "name": name, "mime_type": img_mime, "data": raw, "is_image": True})
        elif ext == ".pdf" or mime == "application/pdf":
            parsed.append({"kind": "bytes", "name": name, "mime_type": "application/pdf", "data": raw, "is_image": False})
        elif ext in TEXT_EXTS or mime.startswith("text/") or mime in ("application/json", "application/xml"):
            text_content = raw.decode("utf-8", errors="replace")[:MAX_TEXT_CHARS]
            parsed.append({"kind": "text", "name": name, "text": text_content, "is_image": False})
        else:
            return None, f"Unsupported file type for '{name}'. Upload images, PDFs, or text/code files."
    return parsed, None


@app.route("/api/chat", methods=["POST"])
def chat():
    if (request.content_type or "").startswith("multipart/form-data"):
        payload = request.form
        attachments, attach_err = _parse_attachments(request.files.getlist("files"))
        if attach_err:
            return error(attach_err, 400)
    else:
        payload = request.get_json(silent=True) or {}
        attachments = []

    raw_text = (payload.get("message") or "").strip()
    lang = payload.get("lang", "en")
    session_id = payload.get("session_id", "")
    hint_en = (payload.get("hint_en") or "").strip()

    if not raw_text and not attachments:
        return error("Please type a message or attach a file")
    if len(raw_text) > 2000:
        return error("Message is too long (max 2000 characters)")
    if not translator.is_supported(lang):
        return error("Unsupported language")

    session = owned_session(session_id)
    if not session:
        return error("Chat not found", 404)

    mode = valid_mode(payload.get("mode") or session.get("mode"))
    if mode != session.get("mode"):
        db.set_session_mode(session_id, mode)

    if attachments and not llm.is_configured():
        return error("Analyzing uploaded files or images requires GEMINI_API_KEY configured on the server.", 503)

    if raw_text:
        prompt_text = raw_text
    elif all(a["is_image"] for a in attachments):
        prompt_text = "What is in this image? Explain it clearly."
    else:
        prompt_text = "Please analyze the attached file(s) and summarize or explain clearly."

    history = db.get_recent_messages(session_id, limit=12)
    lang_name = translator.LANGUAGES[lang][0]
    cid = client_id()
    raw_plugins = db.list_plugins(cid) if cid else []
    plugin_ctx = plugin_mgr.prepare_plugin_context(raw_plugins, prompt_text, mode, lang)
    if plugin_ctx.get("error"):
        return error(plugin_ctx["error"], 502)

    effective_text = plugin_ctx["effective_text"] or prompt_text

    # Academic entity extraction + persistent session memory
    prev_acad = db.get_academic_context(session_id)
    new_acad = academic.extract_academic_entities(effective_text)
    merged_acad = academic.merge_academic_context(prev_acad, new_acad)
    if merged_acad != prev_acad:
        db.set_academic_context(session_id, merged_acad)
    academic_label = academic.format_academic_label(merged_acad)

    force_search = str(payload.get("web_search") or "").lower() in ("1", "true", "yes") or effective_text.lower().startswith("/search ")
    if effective_text.lower().startswith("/search "):
        effective_text = effective_text[8:].strip() or effective_text
    search_need = "pdf" if (force_search and academic.classify_search_need(effective_text, new_acad, merged_acad, mode) == "pdf") else (
        "web" if force_search else academic.classify_search_need(effective_text, new_acad, merged_acad, mode)
    )

    search_results = None
    message_resources = []
    if search_need:
        allowed, retry_after = research.check_rate_limit(cid or "anon", "web_search", max_calls=15, window_sec=60)
        if not allowed:
            return error(f"Search rate limit reached. Please wait {retry_after}s before searching again.", 429)
        search_results = research.search_study_resources(effective_text, merged_acad, search_kind=search_need)
        if search_results.get("pdfs"):
            message_resources = search_results["pdfs"]
        elif search_results.get("alternatives"):
            message_resources = search_results["alternatives"]

    active_pdf = None
    if merged_acad.get("active_pdf_id"):
        cached_pdf = db.get_resource_by_id(merged_acad["active_pdf_id"])
        if cached_pdf and cached_pdf.get("text_excerpt"):
            active_pdf = cached_pdf

    search_ctx = None
    if academic_label or search_results or active_pdf:
        search_ctx = {
            "academic_label": academic_label,
            "results": search_results,
            "active_pdf": active_pdf,
        }

    reply = None
    intent_tag = None
    score = 0.0
    source = "faq"

    if mode == "personal":
        if not llm.is_configured():
            if plugin_ctx["webhook_outputs"] or plugin_ctx["knowledge_snippets"]:
                chunks = plugin_ctx["webhook_outputs"] or plugin_ctx["knowledge_snippets"]
                reply = "\n\n".join(chunks)
                source = "plugin"
            elif search_results:
                reply = _offline_search_reply(search_results, academic_label)
                source = "search"
            else:
                return error("Personal Assistant is currently unavailable because GEMINI_API_KEY is not configured on the server.", 503)
        else:
            reply, err = llm.generate_reply(
                mode="personal",
                user_text=effective_text,
                lang_name=lang_name,
                history=history,
                attachments=attachments,
                plugin_context=plugin_ctx,
                search_context=search_ctx,
            )
            if err:
                return error(f"Gemini error: {err}", 502)
            source = "gemini+search" if search_results else "gemini"
    else:
        # College mode: retrieve relevant FAQs + real-time VTU/study resources, then use Gemini if configured.
        english_q, translated_ok = translator.to_english(effective_text, lang)
        if not translated_ok and hint_en:
            english_q, translated_ok = hint_en, True
        top_faqs = engine.top_matches(english_q, k=3) if (translated_ok or effective_text.isascii()) else []
        relevant_faqs = [(i, s) for i, s in top_faqs if s >= 0.25]
        if top_faqs:
            intent_tag = top_faqs[0][0]["tag"]
            score = top_faqs[0][1]

        if llm.is_configured():
            reply, err = llm.generate_reply(
                mode="college",
                user_text=effective_text,
                lang_name=lang_name,
                history=history,
                college_info=engine.college,
                faq_context=relevant_faqs,
                attachments=attachments,
                plugin_context=plugin_ctx,
                search_context=search_ctx,
            )
            if reply:
                source = "gemini+search" if search_results else "gemini"
            elif attachments:
                return error(f"Gemini error: {err}", 502)

        if not reply:
            if search_results:
                reply = _offline_search_reply(search_results, academic_label)
                source = "search"
            elif plugin_ctx["webhook_outputs"]:
                reply = "\n\n".join(plugin_ctx["webhook_outputs"])
                source = "plugin"
            elif plugin_ctx["explicit_plugin"] and plugin_ctx["knowledge_snippets"]:
                reply = "\n\n".join(plugin_ctx["knowledge_snippets"])
                source = "plugin"
            else:
                reply, intent_tag, score, source = _faq_fallback_reply(effective_text, lang, hint_en)
                if source == "fallback" and plugin_ctx["knowledge_snippets"]:
                    reply = "\n\n".join(plugin_ctx["knowledge_snippets"])
                    source = "plugin"

    if attachments:
        names = ", ".join(a["name"] for a in attachments)
        stored_user_text = f"[Attached: {names}]\n{raw_text}" if raw_text else f"[Attached: {names}]"
    else:
        stored_user_text = raw_text

    db.add_message(session_id, "user", stored_user_text, lang)
    db.add_message(session_id, "bot", reply, lang, resources=message_resources)
    db.set_title_if_new(session_id, raw_text or ", ".join(a["name"] for a in attachments))

    return jsonify(
        {
            "reply": reply,
            "intent": intent_tag,
            "confidence": round(score, 2),
            "source": source,
            "mode": mode,
            "plugins_used": plugin_ctx["used_plugins"],
            "resources": message_resources,
            "academic_context": merged_acad,
            "academic_label": academic_label,
        }
    )


def _offline_search_reply(search_results, academic_label):
    lines = []
    if academic_label:
        lines.append(f"**Academic Context:** {academic_label}")
    if search_results.get("tavily_answer"):
        lines.append(search_results["tavily_answer"])
    pdfs = search_results.get("pdfs") or []
    alts = search_results.get("alternatives") or []
    if pdfs:
        lines.append(f"Found {len(pdfs)} verified PDF document(s) below. You can view, download, or summarize any PDF directly from the cards.")
    elif not search_results.get("search_configured"):
        lines.append("Real-time Tavily web search is not configured yet (`TAVILY_API_KEY`). Meanwhile, here are trusted VTU and educational study portals:")
    elif alts:
        lines.append("No direct downloadable PDF matched all verification checks, so here are verified alternative study resources:")
    else:
        lines.append("No matching PDF or study links were found for that query.")
    return "\n\n".join(lines)


@app.route("/api/suggestions")
def suggestions():
    lang = request.args.get("lang", "en")
    mode = valid_mode(request.args.get("mode"))
    items_src = PERSONAL_SUGGESTIONS if mode == "personal" else engine.suggestions
    items = [{"label": s.get(lang, s["en"]), "hint_en": s["en"]} for s in items_src]
    return jsonify(items)


if __name__ == "__main__":
    app.run(debug=True)
