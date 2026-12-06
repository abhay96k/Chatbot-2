"""Multilingual support.

Flow for a non-English chat:
    user text (any language) --translate--> English --match FAQ--> English answer
    English answer --translate--> user's language

Translation uses Google Translate through `deep-translator` (needs internet).
If it is unavailable, the bot degrades gracefully: it answers in English and
adds a short note in the chosen language instead of crashing.
"""
from deep_translator import GoogleTranslator

# code -> (display name, speech-recognition locale)
LANGUAGES = {
    "en": ("English", "en-IN"),
    "kn": ("ಕನ್ನಡ (Kannada)", "kn-IN"),
    "hi": ("हिन्दी (Hindi)", "hi-IN"),
    "mr": ("मराठी (Marathi)", "mr-IN"),
}

TRANSLATION_NOTE = {
    "kn": "(ಅನುವಾದ ಲಭ್ಯವಿಲ್ಲ - ಉತ್ತರ ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿದೆ)",
    "hi": "(अनुवाद उपलब्ध नहीं - उत्तर अंग्रेज़ी में है)",
    "mr": "(भाषांतर उपलब्ध नाही - उत्तर इंग्रजीत आहे)",
}


def is_supported(code):
    return code in LANGUAGES


def to_english(text, source_lang):
    """Return (english_text, ok). Plain-ASCII English input skips the network call."""
    if source_lang == "en" and text.isascii():
        return text, True
    try:
        result = GoogleTranslator(source="auto", target="en").translate(text)
        return (result or text), True
    except Exception:
        return text, False


def from_english(text, target_lang):
    """Return (translated_text, ok)."""
    if target_lang == "en":
        return text, True
    try:
        result = GoogleTranslator(source="en", target=target_lang).translate(text)
        return (result or text), True
    except Exception:
        return text, False
