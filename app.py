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
from datetime import datetime

from flask import Flask, jsonify, render_template, request, send_file

from chatbot import database as db
from chatbot import llm
from chatbot import translator
from chatbot.nlp import FAQEngine

app = Flask(__name__)
db.init_db()
engine = FAQEngine()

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
            "masked_key": llm.masked_key(),
        }
    )


@app.route("/api/config", methods=["POST"])
def update_config():
    payload = request.get_json(silent=True) or {}
    api_key = (payload.get("api_key") or "").strip()
    if not api_key:
        llm.save_api_key("")
        return jsonify({"ok": True, "ai_configured": False, "model": llm.get_model(), "masked_key": ""})

    ok, err = llm.test_api_key(api_key)
    if not ok:
        return error(f"Invalid or unreachable Gemini API key: {err}", 400)

    llm.save_api_key(api_key)
    return jsonify(
        {
            "ok": True,
            "ai_configured": True,
            "model": llm.get_model(),
            "masked_key": llm.masked_key(),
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


@app.route("/api/chat", methods=["POST"])
def chat():
    payload = request.get_json(silent=True) or {}
    text = (payload.get("message") or "").strip()
    lang = payload.get("lang", "en")
    session_id = payload.get("session_id", "")
    hint_en = (payload.get("hint_en") or "").strip()

    if not text:
        return error("Please type or say something")
    if len(text) > 2000:
        return error("Message is too long (max 2000 characters)")
    if not translator.is_supported(lang):
        return error("Unsupported language")

    session = owned_session(session_id)
    if not session:
        return error("Chat not found", 404)

    mode = valid_mode(payload.get("mode") or session.get("mode"))
    if mode != session.get("mode"):
        db.set_session_mode(session_id, mode)

    history = db.get_recent_messages(session_id, limit=12)
    lang_name = translator.LANGUAGES[lang][0]

    reply = None
    intent_tag = None
    score = 0.0
    source = "faq"

    if mode == "personal":
        if not llm.is_configured():
            return error("Personal Assistant requires a Gemini API key. Open 'AI Setup' in the sidebar to add your free key.", 400)
        reply, err = llm.generate_reply(
            mode="personal",
            user_text=text,
            lang_name=lang_name,
            history=history,
        )
        if err:
            return error(f"Gemini error: {err}", 502)
        source = "gemini"
    else:
        # College mode: retrieve relevant FAQs, then use Gemini (with memory) if configured, else FAQ fallback.
        english_q, translated_ok = translator.to_english(text, lang)
        if not translated_ok and hint_en:
            english_q, translated_ok = hint_en, True
        top_faqs = engine.top_matches(english_q, k=3) if (translated_ok or text.isascii()) else []
        relevant_faqs = [(i, s) for i, s in top_faqs if s >= 0.25]
        if top_faqs:
            intent_tag = top_faqs[0][0]["tag"]
            score = top_faqs[0][1]

        if llm.is_configured():
            reply, err = llm.generate_reply(
                mode="college",
                user_text=text,
                lang_name=lang_name,
                history=history,
                college_info=engine.college,
                faq_context=relevant_faqs,
            )
            if reply:
                source = "gemini"

        if not reply:
            reply, intent_tag, score, source = _faq_fallback_reply(text, lang, hint_en)

    db.add_message(session_id, "user", text, lang)
    db.add_message(session_id, "bot", reply, lang)
    db.set_title_if_new(session_id, text)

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
