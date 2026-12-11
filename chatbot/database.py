"""SQLite storage for chat sessions and messages (the "chat history" feature).

Tables
------
sessions(id, client_id, title, created_at)
messages(id, session_id, role, text, lang, created_at)

`client_id` is a random id kept in the browser's localStorage, so every
browser sees only its own conversations (no login needed for a mini project).
"""
import os
import sqlite3
import tempfile
import uuid
from datetime import datetime

_BASE_DIR = os.path.dirname(os.path.dirname(__file__))


def _resolve_db_path():
    env_path = os.getenv("DB_PATH", "").strip()
    if env_path:
        return env_path
    # Vercel serverless filesystems are read-only outside /tmp
    if os.getenv("VERCEL") or not os.access(_BASE_DIR, os.W_OK):
        return os.path.join(tempfile.gettempdir(), "chat.db")
    return os.path.join(_BASE_DIR, "instance", "chat.db")


DB_PATH = _resolve_db_path()

SCHEMA = """
CREATE TABLE IF NOT EXISTS sessions (
    id          TEXT PRIMARY KEY,
    client_id   TEXT NOT NULL,
    title       TEXT NOT NULL DEFAULT 'New chat',
    mode        TEXT NOT NULL DEFAULT 'college',
    created_at  TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS messages (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id  TEXT NOT NULL,
    role        TEXT NOT NULL CHECK (role IN ('user', 'bot')),
    text        TEXT NOT NULL,
    lang        TEXT NOT NULL DEFAULT 'en',
    created_at  TEXT NOT NULL,
    FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_messages_session ON messages(session_id);
CREATE INDEX IF NOT EXISTS idx_sessions_client ON sessions(client_id);
"""


def _now():
    return datetime.now().strftime("%Y-%m-%d %H:%M:%S")


def _connect():
    global DB_PATH
    try:
        os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
        conn = sqlite3.connect(DB_PATH)
    except OSError:
        DB_PATH = os.path.join(tempfile.gettempdir(), "chat.db")
        os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
        conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def init_db():
    conn = _connect()
    try:
        conn.executescript(SCHEMA)
        cols = {r["name"] for r in conn.execute("PRAGMA table_info(sessions)").fetchall()}
        if "mode" not in cols:
            conn.execute("ALTER TABLE sessions ADD COLUMN mode TEXT NOT NULL DEFAULT 'college'")
        conn.commit()
    finally:
        conn.close()


def _run(sql, params=(), fetch=None):
    """Run one statement, commit, close. fetch: None | 'one' | 'all'."""
    conn = _connect()
    try:
        cur = conn.execute(sql, params)
        data = None
        if fetch == "one":
            row = cur.fetchone()
            data = dict(row) if row else None
        elif fetch == "all":
            data = [dict(r) for r in cur.fetchall()]
        conn.commit()
        return data
    finally:
        conn.close()


def _valid_mode(mode):
    return mode if mode in ("college", "personal") else "college"


def create_session(client_id, mode="college"):
    sid = uuid.uuid4().hex
    _run(
        "INSERT INTO sessions (id, client_id, title, mode, created_at) VALUES (?, ?, 'New chat', ?, ?)",
        (sid, client_id, _valid_mode(mode), _now()),
    )
    return sid


def set_session_mode(session_id, mode):
    _run("UPDATE sessions SET mode = ? WHERE id = ?", (_valid_mode(mode), session_id))


def get_session(session_id, client_id):
    return _run(
        "SELECT * FROM sessions WHERE id = ? AND client_id = ?",
        (session_id, client_id),
        fetch="one",
    )


def list_sessions(client_id):
    return _run(
        """SELECT s.id, s.title, s.mode, s.created_at,
                  (SELECT COUNT(*) FROM messages m WHERE m.session_id = s.id) AS message_count
           FROM sessions s WHERE s.client_id = ?
           ORDER BY s.created_at DESC, s.rowid DESC""",
        (client_id,),
        fetch="all",
    )


def get_messages(session_id):
    return _run(
        "SELECT role, text, lang, created_at FROM messages WHERE session_id = ? ORDER BY id",
        (session_id,),
        fetch="all",
    )


def get_recent_messages(session_id, limit=12):
    rows = _run(
        "SELECT role, text, lang, created_at FROM messages WHERE session_id = ? ORDER BY id DESC LIMIT ?",
        (session_id, limit),
        fetch="all",
    )
    return list(reversed(rows))


def add_message(session_id, role, text, lang="en"):
    _run(
        "INSERT INTO messages (session_id, role, text, lang, created_at) VALUES (?, ?, ?, ?, ?)",
        (session_id, role, text, lang, _now()),
    )


def set_title_if_new(session_id, title):
    """Name the chat after the first question the student asks."""
    title = title.strip().replace("\n", " ")
    if len(title) > 40:
        title = title[:37] + "..."
    _run(
        "UPDATE sessions SET title = ? WHERE id = ? AND title = 'New chat'",
        (title, session_id),
    )


def clear_session(session_id):
    """Clear current conversation: delete its messages, keep the (now empty) chat."""
    _run("DELETE FROM messages WHERE session_id = ?", (session_id,))
    _run("UPDATE sessions SET title = 'New chat' WHERE id = ?", (session_id,))


def delete_session(session_id):
    _run("DELETE FROM messages WHERE session_id = ?", (session_id,))
    _run("DELETE FROM sessions WHERE id = ?", (session_id,))
