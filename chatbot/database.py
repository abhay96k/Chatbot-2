"""SQLite storage for chat sessions and messages (the "chat history" feature).

Tables
------
sessions(id, client_id, title, created_at)
messages(id, session_id, role, text, lang, created_at)

`client_id` is a random id kept in the browser's localStorage, so every
browser sees only its own conversations (no login needed for a mini project).
"""
import hashlib
import json
import os
import sqlite3
import tempfile
import uuid
from datetime import datetime, timedelta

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
    id               TEXT PRIMARY KEY,
    client_id        TEXT NOT NULL,
    title            TEXT NOT NULL DEFAULT 'New chat',
    mode             TEXT NOT NULL DEFAULT 'college',
    academic_context TEXT NOT NULL DEFAULT '{}',
    created_at       TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS messages (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id     TEXT NOT NULL,
    role           TEXT NOT NULL CHECK (role IN ('user', 'bot')),
    text           TEXT NOT NULL,
    lang           TEXT NOT NULL DEFAULT 'en',
    resources_json TEXT NOT NULL DEFAULT '[]',
    created_at     TEXT NOT NULL,
    FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_messages_session ON messages(session_id);
CREATE INDEX IF NOT EXISTS idx_sessions_client ON sessions(client_id);
CREATE TABLE IF NOT EXISTS plugins (
    id          TEXT PRIMARY KEY,
    client_id   TEXT NOT NULL,
    name        TEXT NOT NULL,
    slug        TEXT NOT NULL,
    kind        TEXT NOT NULL CHECK (kind IN ('prompt', 'knowledge', 'webhook')),
    description TEXT NOT NULL DEFAULT '',
    config_json TEXT NOT NULL DEFAULT '{}',
    enabled     INTEGER NOT NULL DEFAULT 1,
    created_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_plugins_client ON plugins(client_id);
CREATE TABLE IF NOT EXISTS resource_cache (
    id           TEXT PRIMARY KEY,
    url          TEXT NOT NULL UNIQUE,
    title        TEXT NOT NULL,
    source       TEXT NOT NULL DEFAULT '',
    kind         TEXT NOT NULL DEFAULT 'pdf',
    size_bytes   INTEGER NOT NULL DEFAULT 0,
    text_excerpt TEXT NOT NULL DEFAULT '',
    meta_json    TEXT NOT NULL DEFAULT '{}',
    created_at   TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS search_cache (
    cache_key    TEXT PRIMARY KEY,
    payload_json TEXT NOT NULL,
    created_at   TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS wa_groups (
    group_id          TEXT PRIMARY KEY,
    name              TEXT NOT NULL,
    participant_count INTEGER NOT NULL DEFAULT 0,
    authorized        INTEGER NOT NULL DEFAULT 0,
    last_sync_at      TEXT NOT NULL DEFAULT '',
    unavailable_count INTEGER NOT NULL DEFAULT 0,
    unavailable_notes TEXT NOT NULL DEFAULT '',
    updated_at        TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS wa_messages (
    wa_msg_id     TEXT PRIMARY KEY,
    group_id      TEXT NOT NULL,
    group_name    TEXT NOT NULL DEFAULT '',
    sender_name   TEXT NOT NULL DEFAULT '',
    body          TEXT NOT NULL DEFAULT '',
    category      TEXT NOT NULL DEFAULT 'general',
    academic_json TEXT NOT NULL DEFAULT '{}',
    sent_at       TEXT NOT NULL,
    created_at    TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_wa_msg_group ON wa_messages(group_id);
CREATE INDEX IF NOT EXISTS idx_wa_msg_cat ON wa_messages(category);
CREATE TABLE IF NOT EXISTS wa_media (
    id           TEXT PRIMARY KEY,
    wa_msg_id    TEXT NOT NULL UNIQUE,
    group_id     TEXT NOT NULL,
    group_name   TEXT NOT NULL DEFAULT '',
    sender_name  TEXT NOT NULL DEFAULT '',
    filename     TEXT NOT NULL,
    mimetype     TEXT NOT NULL DEFAULT 'application/octet-stream',
    kind         TEXT NOT NULL DEFAULT 'document',
    size_bytes   INTEGER NOT NULL DEFAULT 0,
    file_path    TEXT NOT NULL DEFAULT '',
    text_excerpt TEXT NOT NULL DEFAULT '',
    sent_at      TEXT NOT NULL,
    created_at   TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_wa_media_group ON wa_media(group_id);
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
        if "academic_context" not in cols:
            conn.execute("ALTER TABLE sessions ADD COLUMN academic_context TEXT NOT NULL DEFAULT '{}'")
        msg_cols = {r["name"] for r in conn.execute("PRAGMA table_info(messages)").fetchall()}
        if "resources_json" not in msg_cols:
            conn.execute("ALTER TABLE messages ADD COLUMN resources_json TEXT NOT NULL DEFAULT '[]'")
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
    rows = _run(
        "SELECT role, text, lang, resources_json, created_at FROM messages WHERE session_id = ? ORDER BY id",
        (session_id,),
        fetch="all",
    )
    for row in rows:
        try:
            row["resources"] = json.loads(row.pop("resources_json", "[]") or "[]")
        except ValueError:
            row["resources"] = []
    return rows


def get_recent_messages(session_id, limit=12):
    rows = _run(
        "SELECT role, text, lang, created_at FROM messages WHERE session_id = ? ORDER BY id DESC LIMIT ?",
        (session_id, limit),
        fetch="all",
    )
    return list(reversed(rows))


def add_message(session_id, role, text, lang="en", resources=None):
    res_json = json.dumps(resources or [], ensure_ascii=False)
    _run(
        "INSERT INTO messages (session_id, role, text, lang, resources_json, created_at) VALUES (?, ?, ?, ?, ?, ?)",
        (session_id, role, text, lang, res_json, _now()),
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
    _run("UPDATE sessions SET title = 'New chat', academic_context = '{}' WHERE id = ?", (session_id,))


def delete_session(session_id):
    _run("DELETE FROM messages WHERE session_id = ?", (session_id,))
    _run("DELETE FROM sessions WHERE id = ?", (session_id,))


def _valid_plugin_kind(kind):
    return kind if kind in ("prompt", "knowledge", "webhook") else "prompt"


def list_plugins(client_id):
    return _run(
        """SELECT id, client_id, name, slug, kind, description, config_json, enabled, created_at
           FROM plugins WHERE client_id = ?
           ORDER BY created_at DESC, rowid DESC""",
        (client_id,),
        fetch="all",
    )


def get_plugin(plugin_id, client_id):
    return _run(
        """SELECT id, client_id, name, slug, kind, description, config_json, enabled, created_at
           FROM plugins WHERE id = ? AND client_id = ?""",
        (plugin_id, client_id),
        fetch="one",
    )


def create_plugin(client_id, name, slug, kind, description="", config_json="{}", enabled=1):
    pid = uuid.uuid4().hex
    _run(
        """INSERT INTO plugins (id, client_id, name, slug, kind, description, config_json, enabled, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        (pid, client_id, name, slug, _valid_plugin_kind(kind), description, config_json, 1 if enabled else 0, _now()),
    )
    return pid


def update_plugin(plugin_id, client_id, name, slug, kind, description, config_json, enabled):
    _run(
        """UPDATE plugins
           SET name = ?, slug = ?, kind = ?, description = ?, config_json = ?, enabled = ?
           WHERE id = ? AND client_id = ?""",
        (name, slug, _valid_plugin_kind(kind), description, config_json, 1 if enabled else 0, plugin_id, client_id),
    )


def set_plugin_enabled(plugin_id, client_id, enabled):
    _run(
        "UPDATE plugins SET enabled = ? WHERE id = ? AND client_id = ?",
        (1 if enabled else 0, plugin_id, client_id),
    )


def delete_plugin(plugin_id, client_id):
    _run("DELETE FROM plugins WHERE id = ? AND client_id = ?", (plugin_id, client_id))


def get_academic_context(session_id):
    row = _run("SELECT academic_context FROM sessions WHERE id = ?", (session_id,), fetch="one")
    if not row:
        return {}
    try:
        data = json.loads(row.get("academic_context") or "{}")
        return data if isinstance(data, dict) else {}
    except ValueError:
        return {}


def set_academic_context(session_id, context):
    _run(
        "UPDATE sessions SET academic_context = ? WHERE id = ?",
        (json.dumps(context or {}, ensure_ascii=False), session_id),
    )


def resource_id_for_url(url):
    return hashlib.sha256((url or "").encode("utf-8")).hexdigest()[:20]


def upsert_resource_cache(url, title, source="", kind="pdf", size_bytes=0, text_excerpt="", meta=None):
    rid = resource_id_for_url(url)
    existing = get_resource_by_id(rid)
    final_excerpt = text_excerpt if text_excerpt else (existing.get("text_excerpt", "") if existing else "")
    final_size = size_bytes or (existing.get("size_bytes", 0) if existing else 0)
    meta_json = json.dumps(meta or {}, ensure_ascii=False)
    _run(
        """INSERT INTO resource_cache (id, url, title, source, kind, size_bytes, text_excerpt, meta_json, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
               title = excluded.title,
               source = excluded.source,
               kind = excluded.kind,
               size_bytes = COALESCE(NULLIF(excluded.size_bytes, 0), resource_cache.size_bytes),
               text_excerpt = CASE WHEN excluded.text_excerpt != '' THEN excluded.text_excerpt ELSE resource_cache.text_excerpt END,
               meta_json = excluded.meta_json""",
        (rid, url, title, source, kind, final_size, final_excerpt, meta_json, _now()),
    )
    return rid


def get_resource_by_id(resource_id):
    row = _run("SELECT * FROM resource_cache WHERE id = ?", (resource_id,), fetch="one")
    if row:
        try:
            row["meta"] = json.loads(row.get("meta_json") or "{}")
        except ValueError:
            row["meta"] = {}
    return row


def update_resource_excerpt(resource_id, text_excerpt, size_bytes=0):
    _run(
        """UPDATE resource_cache
           SET text_excerpt = ?,
               size_bytes = CASE WHEN ? > 0 THEN ? ELSE size_bytes END
           WHERE id = ?""",
        (text_excerpt, size_bytes, size_bytes, resource_id),
    )


def get_cached_search(cache_key, ttl_seconds=1800):
    row = _run("SELECT payload_json, created_at FROM search_cache WHERE cache_key = ?", (cache_key,), fetch="one")
    if not row:
        return None
    try:
        created = datetime.strptime(row["created_at"], "%Y-%m-%d %H:%M:%S")
        if datetime.now() - created > timedelta(seconds=ttl_seconds):
            return None
        return json.loads(row["payload_json"])
    except Exception:
        return None


def set_cached_search(cache_key, payload):
    _run(
        """INSERT INTO search_cache (cache_key, payload_json, created_at)
           VALUES (?, ?, ?)
           ON CONFLICT(cache_key) DO UPDATE SET
               payload_json = excluded.payload_json,
               created_at = excluded.created_at""",
        (cache_key, json.dumps(payload, ensure_ascii=False), _now()),
    )


def upsert_wa_group(group_id, name, participant_count=0, authorized=None):
    existing = _run("SELECT authorized FROM wa_groups WHERE group_id = ?", (group_id,), fetch="one")
    auth_val = (
        (1 if authorized else 0)
        if authorized is not None
        else (int(existing["authorized"]) if existing else 0)
    )
    _run(
        """INSERT INTO wa_groups (group_id, name, participant_count, authorized, updated_at)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(group_id) DO UPDATE SET
               name = excluded.name,
               participant_count = excluded.participant_count,
               authorized = CASE WHEN ? IS NOT NULL THEN excluded.authorized ELSE wa_groups.authorized END,
               updated_at = excluded.updated_at""",
        (group_id, name, int(participant_count or 0), auth_val, _now(), 1 if authorized is not None else None),
    )


def set_authorized_wa_groups(group_entries):
    """Authorize only selected group_ids (unauthorizing deselected ones)."""
    selected = {g["id"]: g for g in (group_entries or []) if g.get("id") and str(g["id"]).endswith("@g.us")}
    existing = list_wa_groups()
    for row in existing:
        if row["group_id"] not in selected and row["authorized"]:
            _run("UPDATE wa_groups SET authorized = 0, updated_at = ? WHERE group_id = ?", (_now(), row["group_id"]))
    for gid, info in selected.items():
        upsert_wa_group(gid, info.get("name") or gid, info.get("participantCount", 0), authorized=True)


def list_wa_groups(authorized_only=False):
    sql = """SELECT g.*,
                    (SELECT COUNT(*) FROM wa_messages m WHERE m.group_id = g.group_id) AS message_count,
                    (SELECT COUNT(*) FROM wa_media f WHERE f.group_id = g.group_id) AS media_count
             FROM wa_groups g """
    if authorized_only:
        sql += "WHERE g.authorized = 1 "
    sql += "ORDER BY g.authorized DESC, g.name ASC"
    return _run(sql, fetch="all")


def is_wa_group_authorized(group_id):
    if not group_id or not str(group_id).endswith("@g.us"):
        return False
    row = _run("SELECT authorized FROM wa_groups WHERE group_id = ?", (group_id,), fetch="one")
    return bool(row and row.get("authorized"))


def mark_wa_group_synced(group_id, unavailable_count=0, unavailable_notes=""):
    _run(
        """UPDATE wa_groups
           SET last_sync_at = ?, unavailable_count = ?, unavailable_notes = ?, updated_at = ?
           WHERE group_id = ?""",
        (_now(), int(unavailable_count or 0), unavailable_notes[:1000], _now(), group_id),
    )


def insert_wa_message_dedup(wa_msg_id, group_id, group_name, sender_name, body, category, academic_meta, sent_at):
    """Insert message once; returns True if inserted, False if duplicate."""
    conn = _connect()
    try:
        cur = conn.execute(
            """INSERT OR IGNORE INTO wa_messages
               (wa_msg_id, group_id, group_name, sender_name, body, category, academic_json, sent_at, created_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                wa_msg_id,
                group_id,
                group_name,
                sender_name,
                body,
                category,
                json.dumps(academic_meta or {}, ensure_ascii=False),
                sent_at,
                _now(),
            ),
        )
        conn.commit()
        return cur.rowcount > 0
    finally:
        conn.close()


def insert_wa_media_dedup(
    wa_msg_id, group_id, group_name, sender_name, filename, mimetype, kind, size_bytes, file_path, text_excerpt, sent_at
):
    mid = hashlib.sha256(wa_msg_id.encode("utf-8")).hexdigest()[:20]
    conn = _connect()
    try:
        cur = conn.execute(
            """INSERT OR IGNORE INTO wa_media
               (id, wa_msg_id, group_id, group_name, sender_name, filename, mimetype, kind, size_bytes, file_path, text_excerpt, sent_at, created_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                mid,
                wa_msg_id,
                group_id,
                group_name,
                sender_name,
                filename,
                mimetype,
                kind,
                int(size_bytes or 0),
                file_path,
                text_excerpt or "",
                sent_at,
                _now(),
            ),
        )
        conn.commit()
        return mid, cur.rowcount > 0
    finally:
        conn.close()


def get_authorized_wa_messages(limit=250, category=None):
    sql = """SELECT m.*
             FROM wa_messages m
             JOIN wa_groups g ON g.group_id = m.group_id
             WHERE g.authorized = 1 """
    params = []
    if category:
        sql += "AND m.category = ? "
        params.append(category)
    sql += "ORDER BY m.sent_at DESC, m.rowid DESC LIMIT ?"
    params.append(int(limit))
    rows = _run(sql, tuple(params), fetch="all")
    for r in rows:
        try:
            r["academic"] = json.loads(r.get("academic_json") or "{}")
        except ValueError:
            r["academic"] = {}
    return rows


def get_authorized_wa_media(limit=80, kind=None):
    sql = """SELECT f.*
             FROM wa_media f
             JOIN wa_groups g ON g.group_id = f.group_id
             WHERE g.authorized = 1 """
    params = []
    if kind:
        sql += "AND f.kind = ? "
        params.append(kind)
    sql += "ORDER BY f.sent_at DESC, f.rowid DESC LIMIT ?"
    params.append(int(limit))
    return _run(sql, tuple(params), fetch="all")


def get_wa_media_by_id(media_id):
    return _run(
        """SELECT f.*
           FROM wa_media f
           JOIN wa_groups g ON g.group_id = f.group_id
           WHERE f.id = ? AND g.authorized = 1""",
        (media_id,),
        fetch="one",
    )


def update_wa_media_excerpt(media_id, text_excerpt):
    _run("UPDATE wa_media SET text_excerpt = ? WHERE id = ?", (text_excerpt or "", media_id))


def get_wa_sync_summary():
    groups = list_wa_groups(authorized_only=True)
    msg_row = _run(
        """SELECT COUNT(*) AS total,
                  SUM(CASE WHEN m.category = 'exam_date' THEN 1 ELSE 0 END) AS exam_dates,
                  SUM(CASE WHEN m.category = 'assignment' THEN 1 ELSE 0 END) AS assignments,
                  SUM(CASE WHEN m.category = 'announcement' THEN 1 ELSE 0 END) AS announcements,
                  SUM(CASE WHEN m.category = 'timetable' THEN 1 ELSE 0 END) AS timetables,
                  SUM(CASE WHEN m.category = 'study_material' THEN 1 ELSE 0 END) AS study_materials,
                  MAX(m.created_at) AS last_ingested_at
           FROM wa_messages m
           JOIN wa_groups g ON g.group_id = m.group_id
           WHERE g.authorized = 1""",
        fetch="one",
    ) or {}
    media_row = _run(
        """SELECT COUNT(*) AS total,
                  SUM(CASE WHEN f.kind = 'pdf' THEN 1 ELSE 0 END) AS pdfs,
                  SUM(CASE WHEN f.kind = 'image' THEN 1 ELSE 0 END) AS images
           FROM wa_media f
           JOIN wa_groups g ON g.group_id = f.group_id
           WHERE g.authorized = 1""",
        fetch="one",
    ) or {}
    last_sync = max([g.get("last_sync_at") or "" for g in groups], default="")
    unavailable_total = sum(int(g.get("unavailable_count") or 0) for g in groups)
    unavailable_notes = [
        f"{g['name']}: {g['unavailable_notes']}"
        for g in groups
        if g.get("unavailable_notes")
    ]
    return {
        "authorized_group_count": len(groups),
        "last_sync_at": last_sync or msg_row.get("last_ingested_at") or "",
        "message_count": int(msg_row.get("total") or 0),
        "media_count": int(media_row.get("total") or 0),
        "pdf_count": int(media_row.get("pdfs") or 0),
        "image_count": int(media_row.get("images") or 0),
        "unavailable_count": unavailable_total,
        "unavailable_notes": unavailable_notes,
        "categories": {
            "exam_date": int(msg_row.get("exam_dates") or 0),
            "assignment": int(msg_row.get("assignments") or 0),
            "announcement": int(msg_row.get("announcements") or 0),
            "timetable": int(msg_row.get("timetables") or 0),
            "study_material": int(msg_row.get("study_materials") or 0),
        },
    }
