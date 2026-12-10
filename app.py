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
import io
import os
from datetime import datetime

from flask import Flask, jsonify, render_template, request, send_file

from chatbot import database as db
from chatbot import llm
from chatbot import translator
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
        }
    )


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
    return jsonify(
        {
            "mode": valid_mode(session.get("mode")),
            "messages": db.get_messages(session_id),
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

    reply = None
    intent_tag = None
    score = 0.0
    source = "faq"

    if mode == "personal":
        if not llm.is_configured():
            return error("Personal Assistant is currently unavailable because GEMINI_API_KEY is not configured on the server.", 503)
        reply, err = llm.generate_reply(
            mode="personal",
            user_text=prompt_text,
            lang_name=lang_name,
            history=history,
            attachments=attachments,
        )
        if err:
            return error(f"Gemini error: {err}", 502)
        source = "gemini"
    else:
        # College mode: retrieve relevant FAQs, then use Gemini (with memory/attachments) if configured, else FAQ fallback.
        english_q, translated_ok = translator.to_english(prompt_text, lang)
        if not translated_ok and hint_en:
            english_q, translated_ok = hint_en, True
        top_faqs = engine.top_matches(english_q, k=3) if (translated_ok or prompt_text.isascii()) else []
        relevant_faqs = [(i, s) for i, s in top_faqs if s >= 0.25]
        if top_faqs:
            intent_tag = top_faqs[0][0]["tag"]
            score = top_faqs[0][1]

        if llm.is_configured():
            reply, err = llm.generate_reply(
                mode="college",
                user_text=prompt_text,
                lang_name=lang_name,
                history=history,
                college_info=engine.college,
                faq_context=relevant_faqs,
                attachments=attachments,
            )
            if reply:
                source = "gemini"
            elif attachments:
                return error(f"Gemini error: {err}", 502)

        if not reply:
            reply, intent_tag, score, source = _faq_fallback_reply(prompt_text, lang, hint_en)

    if attachments:
        names = ", ".join(a["name"] for a in attachments)
        stored_user_text = f"[Attached: {names}]\n{raw_text}" if raw_text else f"[Attached: {names}]"
    else:
        stored_user_text = raw_text

    db.add_message(session_id, "user", stored_user_text, lang)
    db.add_message(session_id, "bot", reply, lang)
    db.set_title_if_new(session_id, raw_text or ", ".join(a["name"] for a in attachments))

    return jsonify(
        {
            "reply": reply,
            "intent": intent_tag,
            "confidence": round(score, 2),
            "source": source,
            "mode": mode,
        }
    )


@app.route("/api/suggestions")
def suggestions():
    lang = request.args.get("lang", "en")
    mode = valid_mode(request.args.get("mode"))
    items_src = PERSONAL_SUGGESTIONS if mode == "personal" else engine.suggestions
    items = [{"label": s.get(lang, s["en"]), "hint_en": s["en"]} for s in items_src]
    return jsonify(items)


if __name__ == "__main__":
    app.run(debug=True)
