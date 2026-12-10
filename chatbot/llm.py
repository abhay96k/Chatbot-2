"""Google Gemini AI integration for Personal mode and smart College mode."""
import os
from dotenv import load_dotenv
from google import genai
from google.genai import types

BASE_DIR = os.path.dirname(os.path.dirname(__file__))
ENV_PATH = os.path.join(BASE_DIR, ".env")
DEFAULT_MODEL = "gemini-3.5-flash-lite"

load_dotenv(ENV_PATH, override=False)


def get_api_key():
    """Return the configured Gemini API key from the server environment."""
    return os.getenv("GEMINI_API_KEY", "").strip()


def get_model():
    return (os.getenv("GEMINI_MODEL") or DEFAULT_MODEL).strip() or DEFAULT_MODEL


def is_configured():
    return bool(get_api_key())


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


def _build_contents(history, current_user_text, attachments=None):
    """Convert stored chat history + current prompt/attachments into alternating Gemini Content turns."""
    turns = []
    for msg in history or []:
        text = (msg.get("text") or "").strip()
        if not text:
            continue
        role = "model" if msg.get("role") == "bot" else "user"
        if turns and turns[-1]["role"] == role:
            turns[-1]["parts"].append(types.Part.from_text(text=text))
        else:
            turns.append({"role": role, "parts": [types.Part.from_text(text=text)]})

    current_parts = []
    for att in attachments or []:
        if att.get("kind") == "bytes":
            current_parts.append(types.Part.from_bytes(data=att["data"], mime_type=att["mime_type"]))
        elif att.get("kind") == "text":
            current_parts.append(types.Part.from_text(text=f"--- Attached file: {att['name']} ---\n{att['text']}"))
    current_parts.append(types.Part.from_text(text=current_user_text))

    if turns and turns[-1]["role"] == "user":
        turns[-1]["parts"].extend(current_parts)
    else:
        turns.append({"role": "user", "parts": current_parts})

    return [types.Content(role=t["role"], parts=t["parts"]) for t in turns]


def generate_reply(mode, user_text, lang_name, history=None, college_info=None, faq_context=None, attachments=None):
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
        contents = _build_contents(history, user_text, attachments=attachments)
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
