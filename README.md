# College Chatbot (Student Assistant)

A web chatbot that answers student questions about a college: admissions, courses, fees,
exams, hostel, transport, placements and more. Built for **Angadi Institute of Technology
and Management (AITM), Belagavi**, but you can change it to any college by editing one file.

## Features

| # | Requirement | How it is done |
|---|-------------|----------------|
| 1 | College / student queries domain | FAQ knowledge base in `data/knowledge_base.json` (34 topics), matched with TF-IDF + cosine similarity (`chatbot/nlp.py`) |
| 2 | Voice-based interaction | Mic button uses the browser Web Speech API (`static/js/app.js`). Replies can also be read aloud |
| 3 | Multilingual support | English, Kannada, Hindi, Marathi. Question -> English -> answer -> your language (`chatbot/translator.py`) |
| 4 | Chat history | Every chat is stored in SQLite (`instance/chat.db`) and listed in the sidebar; click one to reopen it |
| 5 | Clear conversation | "Clear chat" button deletes the messages of the current chat |
| 6 | Download conversation | "Download" button saves the chat as a UTF-8 `.txt` transcript |

## Folder structure

```
college-chatbot/
|-- app.py                      Flask server and API routes
|-- requirements.txt            Python packages
|-- README.md
|-- chatbot/
|   |-- __init__.py
|   |-- database.py             SQLite: sessions + messages (chat history)
|   |-- nlp.py                  FAQ matching engine (scikit-learn)
|   `-- translator.py           Language support (deep-translator)
|-- data/
|   `-- knowledge_base.json     All questions and answers - edit this for your college
|-- templates/
|   `-- index.html              Chat page
|-- static/
|   |-- css/style.css           Styling
|   `-- js/app.js               Chat, voice, language, history, clear, download
`-- instance/
    `-- chat.db                 Created automatically on first run
```

## How to run

1. Install Python 3.9 or newer.
2. Open a terminal in the `college-chatbot` folder and run:

```bash
python -m venv venv
venv\Scripts\activate          # Windows
# source venv/bin/activate     # Linux / macOS
pip install -r requirements.txt
python app.py
```

3. Open **http://127.0.0.1:5000** in **Chrome or Edge** (voice input needs a browser that
   supports the Web Speech API; Firefox does not).

Internet is needed for: Kannada / Hindi / Marathi translation and for voice recognition
(the browser sends audio to its speech service). English typing works fully offline.

## How the chatbot understands a question

1. The text is cleaned (lowercase, punctuation removed).
2. If the language is not English it is translated to English.
3. Character n-gram TF-IDF vectors are compared with every example question in the knowledge
   base; the highest cosine similarity wins. Character n-grams make it tolerant of spelling
   mistakes.
4. If the best score is below `THRESHOLD` (0.38 in `chatbot/nlp.py`) the bot gives a polite
   "I don't know, contact the office" reply.
5. The English answer is translated back to the student's language and saved to the history.

## Customising for your college

Open `data/knowledge_base.json` and, for each intent:

- add more example sentences to `"questions"` (more variety = better matching),
- change `"answer"` to your college's real details: fee amounts, phone numbers, bus routes,
  exam dates, department list and placement figures.
  The sample answers deliberately say "check the notice board" where numbers change every year.
- optionally add hand-written `"answers": {"kn": "...", "hi": "...", "mr": "..."}` for better
  translations than machine translation.

Restart the app after editing the file.

## Ideas to extend (for Phase-II / viva)

- Admin page to add or edit FAQs without touching JSON
- Campus map navigation with shortest path (Graph Theory: Dijkstra over a graph of buildings)
- Login with USN to show personal attendance and marks
- Replace TF-IDF with sentence embeddings or an LLM for better understanding
- Export the transcript as PDF
- Unit tests for the matching engine (accuracy on a test question set)

## Troubleshooting

| Problem | Fix |
|---------|-----|
| Mic button says voice is not supported | Use Chrome, Edge or Safari |
| "Microphone access was blocked" | Click the lock icon in the address bar and allow the microphone |
| Kannada / Hindi answers show in English with a note | Translation needs internet; check the connection |
| Bot says "could not find an answer" too often | Add more example questions to the matching topic, or lower `THRESHOLD` |
| Port 5000 already in use | Change the last line of `app.py` to `app.run(debug=True, port=5001)` |
