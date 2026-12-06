"""Google Gemini AI integration for Personal mode and smart College mode."""
import os
from dotenv import dotenv_values, load_dotenv, set_key
from google import genai
from google.genai import types

BASE_DIR = os.path.dirname(os.path.dirname(__file__))
ENV_PATH = os.path.join(BASE_DIR, ".env")
DEFAULT_MODEL = "gemini-2.5-flash"

load_dotenv(ENV_PATH)


def get_api_key():
    """Return the configured Gemini API key from env or .env."""
    key = os.getenv("GEMINI_API_KEY", "").strip()
    if key:
        return key
    if os.path.exists(ENV_PATH):
        vals = dotenv_values(ENV_PATH)
        key = (vals.get("GEMINI_API_KEY") or "").strip()
        if key:
            os.environ["GEMINI_API_KEY"] = key
    return key


def get_model():
    return (os.getenv("GEMINI_MODEL") or DEFAULT_MODEL).strip() or DEFAULT_MODEL


def is_configured():
    return bool(get_api_key())


def masked_key():
    key = get_api_key()
    if not key:
        return ""
    if len(key) <= 8:
        return "****"
    return f"{key[:4]}...{key[-4:]}"


def test_api_key(api_key):
    """Verify a Gemini API key with a minimal request. Returns (ok, error_message)."""
    key = (api_key or "").strip()
    if not key:
        return False, "API key is empty."
    try:
        client = genai.Client(api_key=key)
        client.models.generate_content(
            model=get_model(),
            contents="Reply with OK",
            config=types.GenerateContentConfig(max_output_tokens=8),
        )
        return True, ""
    except Exception as exc:
        return False, str(exc)


def save_api_key(api_key):
    """Persist GEMINI_API_KEY to .env and update the current process environment."""
    key = (api_key or "").strip()
    if not os.path.exists(ENV_PATH):
        with open(ENV_PATH, "w", encoding="utf-8") as f:
            f.write(f"GEMINI_MODEL={get_model()}\n")
    set_key(ENV_PATH, "GEMINI_API_KEY", key)
    if key:
        os.environ["GEMINI_API_KEY"] = key
    else:
        os.environ.pop("GEMINI_API_KEY", None)


def _build_system_instruction(mode, lang_name, college_info=None, faq_context=None):
    if mode == "personal":
        return (
            "You are a versatile, accurate, and friendly Personal AI Assistant. "
            "Help the user with personal productivity, writing, studying, coding, explanations, "
            "math, and general questions. Use the conversation history for context. "
            f"Respond clearly and concisely in {lang_name}. Use markdown formatting when helpful."
        )

    college_name = (college_info or {}).get("name", "the college")
    city = (college_info or {}).get("city", "")
    location_part = f" in {city}" if city else ""

    lines = [
        f"You are the official Student Assistant for {college_name}{location_part}.",
        "Answer questions clearly, politely, and concisely using the conversation history for follow-ups.",
        "RULES FOR COLLEGE FACTS:",
        "- Prioritize the Reference FAQ entries below when they are relevant.",
        "- Never invent specific fee amounts, exact dates, phone numbers, or seat counts that are not in the Reference FAQ.",
        "- If exact figures/dates are missing, tell the student to check the college notice board, administrative office, or official website.",
        f"- Reply in {lang_name}.",
    ]
    if faq_context:
        lines.append("\nReference FAQ entries:")
        for intent, score in faq_context:
            lines.append(f"- [{intent['tag']} | relevance={score:.2f}]: {intent['answer']}")
    return "\n".join(lines)


def _build_contents(history, current_user_text):
    """Convert stored chat history + current prompt into alternating Gemini Content turns."""
    turns = []
    for msg in history or []:
        text = (msg.get("text") or "").strip()
        if not text:
            continue
        role = "model" if msg.get("role") == "bot" else "user"
        if turns and turns[-1]["role"] == role:
            turns[-1]["text"] += "\n" + text
        else:
            turns.append({"role": role, "text": text})

    if turns and turns[-1]["role"] == "user":
        turns[-1]["text"] += "\n" + current_user_text
    else:
        turns.append({"role": "user", "text": current_user_text})

    return [
        types.Content(role=t["role"], parts=[types.Part.from_text(text=t["text"])])
        for t in turns
    ]


def generate_reply(mode, user_text, lang_name, history=None, college_info=None, faq_context=None):
    """Generate a Gemini response. Returns (reply_text | None, error_message | None)."""
    key = get_api_key()
    if not key:
        return None, "Gemini API key is not configured."

    try:
        client = genai.Client(api_key=key)
        system_instruction = _build_system_instruction(
            mode=mode,
            lang_name=lang_name,
            college_info=college_info,
            faq_context=faq_context,
        )
        contents = _build_contents(history, user_text)
        response = client.models.generate_content(
            model=get_model(),
            contents=contents,
            config=types.GenerateContentConfig(
                system_instruction=system_instruction,
                temperature=0.3 if mode == "college" else 0.7,
            ),
        )
        text = (response.text or "").strip()
        if not text:
            return None, "Empty response from Gemini."
        return text, None
    except Exception as exc:
        return None, str(exc)
