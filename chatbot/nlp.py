"""FAQ matching engine.

How it works
------------
1. Every example question in data/knowledge_base.json is turned into a TF-IDF
   vector built from character n-grams (2-4 letters). Character n-grams make the
   bot tolerant to spelling mistakes ("hostle fees" still matches "hostel fees").
2. The student's (English) question is vectorised the same way.
3. Cosine similarity picks the closest example question. If the best score is
   below THRESHOLD the bot says it does not know and points to the college office.
"""
import json
import os
import re

from sklearn.feature_extraction.text import ENGLISH_STOP_WORDS, TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

KB_PATH = os.path.join(os.path.dirname(os.path.dirname(__file__)), "data", "knowledge_base.json")
THRESHOLD = 0.45

# Common words (the, what, is, how ...) carry no topic information and cause false matches.
# "hi", "hello" etc. are kept because they are real intents.
STOP_WORDS = set(ENGLISH_STOP_WORDS) - {"hi", "bye", "thank", "thanks"}

FALLBACK = {
    "en": "Sorry, I could not find an answer to that. Please try rephrasing your question, "
          "or contact the college office / check the notice board for exact details.",
    "kn": "ಕ್ಷಮಿಸಿ, ಈ ಪ್ರಶ್ನೆಗೆ ಉತ್ತರ ಸಿಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಬೇರೆ ರೀತಿಯಲ್ಲಿ ಕೇಳಿ, "
          "ಅಥವಾ ಕಾಲೇಜು ಕಚೇರಿಯನ್ನು ಸಂಪರ್ಕಿಸಿ / ನೋಟಿಸ್ ಬೋರ್ಡ್ ನೋಡಿ.",
    "hi": "क्षमा करें, मुझे इसका उत्तर नहीं मिला। कृपया प्रश्न दूसरे शब्दों में पूछें, "
          "या सही जानकारी के लिए कॉलेज कार्यालय से संपर्क करें / नोटिस बोर्ड देखें।",
    "mr": "क्षमस्व, मला याचे उत्तर सापडले नाही. कृपया प्रश्न वेगळ्या शब्दांत विचारा, "
          "किंवा अचूक माहितीसाठी कॉलेज कार्यालयाशी संपर्क साधा / सूचना फलक पहा.",
}


def _clean(text):
    text = text.lower()
    text = re.sub(r"[^a-z0-9\s]", " ", text)
    words = text.split()
    content = [w for w in words if w not in STOP_WORDS]
    return " ".join(content if content else words)   # never return an empty string


class FAQEngine:
    def __init__(self, kb_path=KB_PATH):
        with open(kb_path, encoding="utf-8") as f:
            kb = json.load(f)
        self.college = kb["college"]
        self.intents = kb["intents"]
        self.suggestions = kb.get("suggestions", [])

        self._questions = []   # flat list of example questions
        self._owner = []       # index of intent that owns each question
        for i, intent in enumerate(self.intents):
            for q in intent["questions"]:
                self._questions.append(_clean(q))
                self._owner.append(i)

        self.vectorizer = TfidfVectorizer(analyzer="char_wb", ngram_range=(2, 4), sublinear_tf=True)
        self.matrix = self.vectorizer.fit_transform(self._questions)

    def match(self, english_text):
        """Return (intent_dict | None, score)."""
        cleaned = _clean(english_text)
        if not cleaned:
            return None, 0.0
        scores = cosine_similarity(self.vectorizer.transform([cleaned]), self.matrix)[0]
        best = int(scores.argmax())
        score = float(scores[best])
        if score < THRESHOLD:
            return None, score
        return self.intents[self._owner[best]], score

    def top_matches(self, english_text, k=3):
        """Return up to k unique (intent_dict, score) pairs sorted by descending score."""
        cleaned = _clean(english_text)
        if not cleaned:
            return []
        scores = cosine_similarity(self.vectorizer.transform([cleaned]), self.matrix)[0]
        ranked = scores.argsort()[::-1]
        seen = set()
        results = []
        for idx in ranked:
            intent = self.intents[self._owner[int(idx)]]
            tag = intent["tag"]
            if tag in seen:
                continue
            seen.add(tag)
            results.append((intent, float(scores[int(idx)])))
            if len(results) >= k:
                break
        return results

    @staticmethod
    def fallback(lang):
        return FALLBACK.get(lang, FALLBACK["en"])
