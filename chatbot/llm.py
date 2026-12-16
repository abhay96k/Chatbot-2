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


def _append_plugin_sections(lines, plugin_context):
    if not plugin_context:
        return
    if plugin_context.get("prompt_instructions"):
        lines.append("\nActive Plugin Instructions:")
        for item in plugin_context["prompt_instructions"]:
            lines.append(f"- {item}")
    if plugin_context.get("knowledge_snippets"):
        lines.append("\nCustom Plugin Knowledge Snippets:")
        for item in plugin_context["knowledge_snippets"]:
            lines.append(item)
    if plugin_context.get("webhook_outputs"):
        lines.append("\nLive Plugin Tool Output (ground your answer in this output when relevant):")
        for item in plugin_context["webhook_outputs"]:
            lines.append(item)


def _append_search_sections(lines, search_context):
    if not search_context:
        return
    acad = search_context.get("academic_label")
    if acad:
        lines.append(f"\nRemembered Academic Context for this conversation: {acad}")
        lines.append("Use these remembered academic details automatically without asking the student to repeat them.")

    res = search_context.get("results") or {}
    if res:
        lines.append(
            "\nSTRICT SOURCE RULE: Never fabricate or guess PDF URLs or external website URLs. "
            "Only reference URLs explicitly listed below."
        )
        if res.get("tavily_answer"):
            lines.append(f"\nReal-Time Search Summary:\n{res['tavily_answer']}")
        pdfs = res.get("pdfs") or []
        if pdfs:
            lines.append("\nVerified Retrieved PDF Documents (shown as interactive cards below your reply):")
            for p in pdfs:
                lines.append(f"- {p['title']} | source: {p['source']} | url: {p['url']}")
        alts = res.get("alternatives") or []
        if alts and not pdfs:
            lines.append("\nNo direct verified PDF was found. Alternative Verified Study Resources:")
            for a in alts:
                lines.append(f"- {a['title']} ({a['source']}) | url: {a['url']} — {a.get('description', '')}")

    active_pdf = search_context.get("active_pdf")
    if active_pdf and active_pdf.get("text_excerpt"):
        lines.append(
            f"\nRecently Summarized PDF Document in this session ({active_pdf['title']} | source: {active_pdf['url']}):\n"
            f"{active_pdf['text_excerpt'][:18000]}"
        )

    wa_ctx = search_context.get("wa_context")
    if wa_ctx and (wa_ctx.get("messages") or wa_ctx.get("media_cards")):
        lines.append(
            "\nAuthorized WhatsApp College Group Context (RAG):\n"
            "CITATION RULE: When answering using these WhatsApp group updates or shared files, "
            "ALWAYS cite the exact Group Name, Sender, and original Message Date/Time."
        )
        for m in wa_ctx.get("messages") or []:
            lines.append(
                f"- [Group: {m.get('group_name')} | Date: {m.get('sent_at')} | "
                f"Sender: {m.get('sender_name')} | Category: {m.get('category')}]: {m.get('body')}"
            )
        for card in wa_ctx.get("media_cards") or []:
            lines.append(
                f"- [Shared Group File: {card.get('title')} | Group: {card.get('group_name')} | "
                f"Date: {card.get('sent_at')} | Sender: {card.get('sender_name')}]"
            )
        for ex in wa_ctx.get("media_excerpts") or []:
            lines.append(
                f"  Extracted PDF text from {ex['title']} ({ex['group_name']}, {ex['sent_at']}): "
                f"{ex['excerpt']}"
            )


def _build_system_instruction(
    mode, lang_name, college_info=None, faq_context=None, plugin_context=None, search_context=None
):
    if mode == "personal":
        lines = [
            "You are a versatile, accurate, and friendly Personal AI Assistant. "
            "Help the user with personal productivity, writing, studying, coding, explanations, "
            "math, and general questions. Use the conversation history for context. "
            f"Respond clearly and concisely in {lang_name}. Use markdown formatting when helpful."
        ]
        _append_plugin_sections(lines, plugin_context)
        _append_search_sections(lines, search_context)
        return "\n".join(lines)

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
    _append_plugin_sections(lines, plugin_context)
    _append_search_sections(lines, search_context)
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


def generate_reply(
    mode,
    user_text,
    lang_name,
    history=None,
    college_info=None,
    faq_context=None,
    attachments=None,
    plugin_context=None,
    search_context=None,
):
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
            plugin_context=plugin_context,
            search_context=search_context,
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


def summarize_pdf_content(title, source_url, extracted_text, lang_name, question=None):
    """Use Gemini to summarize or answer a question over PyMuPDF-extracted PDF content."""
    key = get_api_key()
    if not key:
        return None, "Gemini API key is not configured on the server."

    task_prompt = (
        f"Answer the student's question using ONLY the PDF document below:\nQuestion: {question}"
        if question
        else (
            "Summarize this study PDF clearly for an engineering student in structured markdown:\n"
            "1. **Overview** (2-3 sentences)\n"
            "2. **Key Topics & Concepts** (concise bullets)\n"
            "3. **Important Exam Points / Definitions**\n"
            "4. **Source** (cite the exact source URL below)"
        )
    )
    system_instruction = (
        f"You are OrbitAI Study Assistant. Reply clearly in {lang_name}. "
        "Base your answer strictly on the provided PDF text and never fabricate external URLs."
    )
    content = (
        f"Document Title: {title}\n"
        f"Verified Source URL: {source_url}\n\n"
        f"Extracted PDF Content:\n{extracted_text}\n\n"
        f"Task:\n{task_prompt}"
    )
    try:
        client = genai.Client(api_key=key)
        response = client.models.generate_content(
            model=get_model(),
            contents=[types.Content(role="user", parts=[types.Part.from_text(text=content)])],
            config=types.GenerateContentConfig(
                system_instruction=system_instruction,
                temperature=0.25,
            ),
        )
        text = (response.text or "").strip()
        if not text:
            return None, "Empty response from Gemini."
        return text, None
    except Exception as exc:
        return None, str(exc)
