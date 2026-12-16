"use strict";

const path = require("path");
require("dotenv").config({ path: path.join(__dirname, ".env") });

const crypto = require("crypto");
const express = require("express");
const fs = require("fs");
const { Client, LocalAuth } = require("whatsapp-web.js");
const qrcode = require("qrcode-terminal");
const QRCode = require("qrcode");

function resolveChromePath() {
  const explicit = (process.env.CHROME_EXECUTABLE_PATH || "").trim();
  if (explicit) return explicit;
  if (process.platform === "win32") {
    return "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
  }
  const candidates = [
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/usr/bin/google-chrome",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  ];
  return candidates.find((p) => fs.existsSync(p)) || candidates[0];
}

const CHROME_EXECUTABLE_PATH = resolveChromePath();
const PORT = Number(process.env.WA_SERVICE_PORT || process.env.PORT || 3001);
const HOST = process.env.WA_SERVICE_HOST || process.env.HOST || "127.0.0.1";
const FLASK_URL = (process.env.ORBITAI_FLASK_URL || "http://127.0.0.1:5000").replace(/\/+$/, "");
const WA_SERVICE_SECRET = (process.env.WA_SERVICE_SECRET || "").trim();

const AUTH_DATA_PATH = (process.env.WA_AUTH_DIR || "").trim() || path.join(__dirname, ".wwebjs_auth");
const AUTHORIZED_GROUPS_FILE = path.join(AUTH_DATA_PATH, "authorized_groups.json");
const SERVICE_LOCK_FILE = path.join(AUTH_DATA_PATH, "service.lock");

const MAX_MEDIA_BYTES = 15 * 1024 * 1024;
const ALLOWED_MIMES = new Set([
  "application/pdf",
  "text/plain",
  "text/csv",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "image/jpeg",
  "image/png",
  "image/webp",
]);

function verifyChromeExecutable(chromePath) {
  if (!chromePath || !fs.existsSync(chromePath)) {
    throw new Error(`Google Chrome executable not found at: ${chromePath}`);
  }
  const stats = fs.statSync(chromePath);
  if (!stats.isFile()) {
    throw new Error(`Configured Chrome path is not a file: ${chromePath}`);
  }
}

try {
  verifyChromeExecutable(CHROME_EXECUTABLE_PATH);
  console.log(`[WhatsApp] Verified Google Chrome executable: ${CHROME_EXECUTABLE_PATH}`);
} catch (err) {
  console.error(`[WhatsApp] Startup error: ${err.message}`);
  process.exit(1);
}

if (!WA_SERVICE_SECRET) {
  console.error("[WhatsApp] WA_SERVICE_SECRET is not set in whatsapp-service/.env. Refusing unauthenticated startup.");
  process.exit(1);
}

function isPidAlive(pid) {
  if (!pid || Number.isNaN(Number(pid))) return false;
  try {
    process.kill(Number(pid), 0);
    return true;
  } catch (e) {
    return e && e.code === "EPERM";
  }
}

function acquireSingletonLock() {
  fs.mkdirSync(AUTH_DATA_PATH, { recursive: true });
  if (fs.existsSync(SERVICE_LOCK_FILE)) {
    try {
      const existingPid = Number(fs.readFileSync(SERVICE_LOCK_FILE, "utf8").trim());
      if (existingPid && existingPid !== process.pid && isPidAlive(existingPid)) {
        console.error(
          `[WhatsApp] Another whatsapp-service instance is already running (PID ${existingPid}). ` +
          "Refusing to start a duplicate Chrome session against LocalAuth."
        );
        process.exit(1);
      }
    } catch (e) { /* stale or unreadable lock */ }
  }
  fs.writeFileSync(SERVICE_LOCK_FILE, String(process.pid), "utf8");
}

function releaseSingletonLock() {
  try {
    if (fs.existsSync(SERVICE_LOCK_FILE)) {
      const ownerPid = Number(fs.readFileSync(SERVICE_LOCK_FILE, "utf8").trim());
      if (!ownerPid || ownerPid === process.pid) {
        fs.unlinkSync(SERVICE_LOCK_FILE);
      }
    }
  } catch (e) { /* ignore */ }
}

acquireSingletonLock();

function loadAuthorizedGroups() {
  try {
    if (fs.existsSync(AUTHORIZED_GROUPS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(AUTHORIZED_GROUPS_FILE, "utf8"));
      if (Array.isArray(parsed)) {
        return new Set(parsed.filter((id) => typeof id === "string" && id.endsWith("@g.us")));
      }
    }
  } catch (err) {
    console.warn("[WhatsApp] Could not read authorized_groups.json:", err.message);
  }
  return new Set();
}

function saveAuthorizedGroups(groupSet) {
  try {
    fs.mkdirSync(AUTH_DATA_PATH, { recursive: true });
    fs.writeFileSync(AUTHORIZED_GROUPS_FILE, JSON.stringify(Array.from(groupSet), null, 2), "utf8");
  } catch (err) {
    console.warn("[WhatsApp] Could not save authorized_groups.json:", err.message);
  }
}

const authorizedGroupIds = loadAuthorizedGroups();

const LAZY_START = process.env.WA_LAZY_START === "1" || process.env.WA_LAZY_START === "true";

const state = {
  status: LAZY_START ? "disconnected" : "initializing",
  ready: false,
  phone: null,
  chromePath: CHROME_EXECUTABLE_PATH,
  qrDataUrl: null,
  lastSyncAt: null,
  lastError: null,
};

let client = null;
let isInitializing = false;

function createClient() {
  const c = new Client({
    authStrategy: new LocalAuth({
      clientId: "whatsapp-service",
      dataPath: AUTH_DATA_PATH,
    }),
    puppeteer: {
      executablePath: CHROME_EXECUTABLE_PATH,
      headless: process.env.WA_HEADLESS !== "false",
      args: [
        "--no-sandbox",
        "--disable-setuid-sandbox",
        "--disable-dev-shm-usage",
        "--disable-gpu",
        "--disable-software-rasterizer",
        "--disable-extensions",
        "--disable-background-networking",
        "--mute-audio",
        ...(process.platform === "win32" ? [] : ["--no-zygote", "--renderer-process-limit=1"]),
      ],
    },
  });

  c.on("qr", async (qr) => {
    state.status = "qr";
    state.ready = false;
    state.lastError = null;
    try {
      state.qrDataUrl = await QRCode.toDataURL(qr, { width: 240, margin: 2 });
    } catch (e) {
      state.qrDataUrl = null;
    }
    console.log("\n[WhatsApp] Status: QR_RECEIVED");
    console.log("[WhatsApp] Scan this QR code with WhatsApp -> Linked Devices -> Link a Device:\n");
    qrcode.generate(qr, { small: true });
    console.log("\n[WhatsApp] Waiting for QR code scan...\n");
  });

  c.on("loading_screen", (percent, message) => {
    state.status = "loading";
    console.log(`[WhatsApp] Status: LOADING (${percent}%) - ${message}`);
  });

  c.on("authenticated", () => {
    state.status = "authenticated";
    state.qrDataUrl = null;
    state.lastError = null;
    console.log("[WhatsApp] Status: AUTHENTICATED - Session saved persistently via LocalAuth.");
  });

  c.on("auth_failure", (msg) => {
    state.status = "auth_failure";
    state.ready = false;
    state.qrDataUrl = null;
    state.lastError = msg || "Authentication failed";
    console.error(`[WhatsApp] Status: AUTH_FAILURE - ${state.lastError}`);
  });

  c.on("ready", () => {
    state.status = "ready";
    state.ready = true;
    state.qrDataUrl = null;
    state.lastError = null;
    state.phone = c.info && c.info.wid ? c.info.wid.user : "unknown";
    console.log(`[WhatsApp] Status: READY - Connected to WhatsApp (${state.phone}).`);
  });

  c.on("disconnected", (reason) => {
    state.status = "disconnected";
    state.ready = false;
    state.qrDataUrl = null;
    state.phone = null;
    state.lastError = String(reason || "Disconnected");
    console.warn(`[WhatsApp] Status: DISCONNECTED - Reason: ${state.lastError}`);
  });

  // Real-time incoming message sync (ONLY authorized groups; excludes all personal chats)
  c.on("message", async (msg) => {
    try {
      if (!msg || !msg.from || !msg.from.endsWith("@g.us")) return;
      if (!authorizedGroupIds.has(msg.from)) return;

      const chat = await msg.getChat();
      if (!chat || !chat.isGroup || !authorizedGroupIds.has(chat.id._serialized)) return;

      const formatted = await serializeMessage(msg);
      if (formatted.unavailableReason && !formatted.record) return;
      if (!formatted.record) return;

      await pushIngestToFlask(chat.id._serialized, chat.name || chat.id._serialized, [formatted.record], 0, "");
      state.lastSyncAt = new Date().toISOString();
    } catch (err) {
      console.error("[WhatsApp] Real-time sync error:", err.message);
    }
  });

  return c;
}

async function startSingleClient() {
  if (isInitializing) return state.status;
  if (state.ready || state.status === "loading" || state.status === "qr" || state.status === "authenticated") {
    return state.status;
  }
  isInitializing = true;
  state.status = "initializing";
  state.qrDataUrl = null;
  state.lastError = null;

  try {
    if (client) {
      try {
        await client.destroy();
      } catch (e) { /* ignore */ }
      client = null;
    }
    client = createClient();
    await client.initialize();
  } catch (err) {
    state.status = "auth_failure";
    state.ready = false;
    state.lastError = err.message || "Failed to initialize WhatsApp client";
    console.error("[WhatsApp] Initialization failed:", state.lastError);
  } finally {
    isInitializing = false;
  }
  return state.status;
}

function formatSentAt(tsSeconds) {
  const dt = tsSeconds ? new Date(tsSeconds * 1000) : new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return (
    `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())} ` +
    `${pad(dt.getHours())}:${pad(dt.getMinutes())}:${pad(dt.getSeconds())}`
  );
}

const senderCache = new Map();

async function resolveSenderName(msg) {
  const notify = msg && msg._data && (msg._data.notifyName || msg._data.senderName);
  if (notify && String(notify).trim()) return String(notify).trim();
  const rawAuthor = msg.author || msg.from || "";
  if (rawAuthor && senderCache.has(rawAuthor)) return senderCache.get(rawAuthor);
  const shortId = rawAuthor.replace(/@.+$/, "");
  if (shortId) senderCache.set(rawAuthor, shortId);
  return shortId || "Group Member";
}

function withTimeout(promise, ms, errMsg) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error(errMsg)), ms)),
  ]);
}

async function serializeMessage(msg) {
  const msgId = msg.id && msg.id._serialized ? msg.id._serialized : String(msg.timestamp || Date.now());
  const body = (msg.body || "").trim();
  const sentAt = formatSentAt(msg.timestamp);
  const senderName = await resolveSenderName(msg);

  let mediaObj = null;
  let unavailableReason = null;

  if (msg.hasMedia) {
    try {
      const downloaded = await withTimeout(
        msg.downloadMedia(),
        4000,
        "Attachment download timed out on WhatsApp Web"
      );
      if (!downloaded || !downloaded.data) {
        unavailableReason = "Attachment unavailable on WhatsApp Web (expired or not cached on phone).";
      } else {
        const mime = String(downloaded.mimetype || "").split(";")[0].trim().toLowerCase();
        const estBytes = Math.floor((downloaded.data.length * 3) / 4);
        if (!ALLOWED_MIMES.has(mime)) {
          unavailableReason = `Skipped unsupported attachment type (${mime || "unknown"}).`;
        } else if (estBytes > MAX_MEDIA_BYTES) {
          unavailableReason = `Attachment exceeded 15 MB limit (${downloaded.filename || mime}).`;
        } else {
          mediaObj = {
            filename: downloaded.filename || `file_${msgId.slice(-8)}`,
            mimetype: mime,
            dataBase64: downloaded.data,
          };
        }
      }
    } catch (err) {
      unavailableReason = `Could not download attachment: ${err.message}`;
    }
  }

  if (!body && !mediaObj) {
    let reason = unavailableReason;
    if (!reason && msg.type === "revoked") reason = "Revoked message unavailable.";
    else if (!reason && msg.type === "ciphertext") reason = "Encrypted message not yet decrypted in WhatsApp Web.";
    return { record: null, unavailableReason: reason };
  }

  return {
    record: {
      id: msgId,
      senderName,
      body,
      sentAt,
      media: mediaObj,
    },
    unavailableReason,
  };
}

async function pushIngestToFlask(groupId, groupName, messages, unavailableCount, unavailableNotes) {
  const resp = await fetch(`${FLASK_URL}/api/whatsapp/ingest`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-WA-Service-Token": WA_SERVICE_SECRET,
    },
    body: JSON.stringify({
      groupId,
      groupName,
      messages,
      unavailableCount,
      unavailableNotes,
    }),
  });
  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(`Flask ingest HTTP ${resp.status}: ${errText.slice(0, 160)}`);
  }
  return resp.json();
}

async function syncGroupChat(chat, limit = 60) {
  if (!chat || !chat.isGroup || !authorizedGroupIds.has(chat.id._serialized)) {
    throw new Error("Group is not authorized.");
  }
  let rawMessages = [];
  let unavailableCount = 0;
  const notes = [];

  try {
    rawMessages = await chat.fetchMessages({ limit: Math.min(Math.max(Number(limit) || 60, 1), 150) });
  } catch (err) {
    unavailableCount += 1;
    notes.push(`Historical fetch failed: ${err.message}`);
    return {
      groupId: chat.id._serialized,
      groupName: chat.name || chat.id._serialized,
      fetched: 0,
      messages: [],
      unavailableCount,
      unavailableNotes: notes.join(" | "),
    };
  }

  const records = [];
  for (const m of rawMessages) {
    const { record, unavailableReason } = await serializeMessage(m);
    if (unavailableReason) {
      unavailableCount += 1;
      if (notes.length < 4 && !notes.includes(unavailableReason)) {
        notes.push(unavailableReason);
      }
    }
    if (record) records.push(record);
  }

  if (rawMessages.length === 0) {
    notes.push("No historical messages currently cached in WhatsApp Web for this group.");
  }

  return {
    groupId: chat.id._serialized,
    groupName: chat.name || chat.id._serialized,
    fetched: rawMessages.length,
    messages: records,
    unavailableCount,
    unavailableNotes: notes.join(" | "),
  };
}

// Express API secured with X-WA-Service-Token
const app = express();
app.use(express.json({ limit: "25mb" }));

function requireServiceAuth(req, res, next) {
  const hdr = (req.headers["x-wa-service-token"] || "").trim();
  const auth = (req.headers.authorization || "").replace(/^Bearer\s+/i, "").trim();
  const token = hdr || auth;
  if (!token || token.length !== WA_SERVICE_SECRET.length) {
    return res.status(401).json({ error: "Unauthorized WhatsApp service request." });
  }
  try {
    if (!crypto.timingSafeEqual(Buffer.from(token), Buffer.from(WA_SERVICE_SECRET))) {
      return res.status(401).json({ error: "Unauthorized WhatsApp service request." });
    }
  } catch (e) {
    return res.status(401).json({ error: "Unauthorized WhatsApp service request." });
  }
  return next();
}

app.use(requireServiceAuth);

app.get("/status", (req, res) => {
  res.json({
    status: state.status,
    ready: state.ready,
    phone: state.phone,
    chromePath: state.chromePath,
    hasQr: Boolean(state.qrDataUrl),
    qrDataUrl: state.qrDataUrl,
    authorizedGroupIds: Array.from(authorizedGroupIds),
    lastSyncAt: state.lastSyncAt,
    lastError: state.lastError,
  });
});

app.get("/groups", async (req, res) => {
  if (!state.ready) {
    return res.status(503).json({ error: `WhatsApp client is not ready (status: ${state.status}).` });
  }
  try {
    const chats = await client.getChats();
    // Strictly exclude personal chats; expose only WhatsApp groups
    const groups = chats
      .filter((c) => Boolean(c && c.isGroup && c.id && c.id._serialized && c.id._serialized.endsWith("@g.us")))
      .map((c) => ({
        id: c.id._serialized,
        name: c.name || "Unnamed Group",
        participantCount: Array.isArray(c.participants) ? c.participants.length : 0,
        unreadCount: Number(c.unreadCount || 0),
        timestamp: Number(c.timestamp || 0),
        authorized: authorizedGroupIds.has(c.id._serialized),
      }))
      .sort((a, b) => b.timestamp - a.timestamp);
    return res.json({ groups });
  } catch (err) {
    return res.status(500).json({ error: `Failed to fetch WhatsApp groups: ${err.message}` });
  }
});

app.post("/groups/authorize", (req, res) => {
  const rawIds = Array.isArray(req.body && req.body.groupIds) ? req.body.groupIds : [];
  authorizedGroupIds.clear();
  for (const id of rawIds) {
    if (typeof id === "string" && id.endsWith("@g.us")) {
      authorizedGroupIds.add(id);
    }
  }
  saveAuthorizedGroups(authorizedGroupIds);
  return res.json({ ok: true, authorizedGroupIds: Array.from(authorizedGroupIds) });
});

app.post("/groups/sync", async (req, res) => {
  if (!state.ready) {
    return res.status(503).json({ error: `WhatsApp client is not ready (status: ${state.status}).` });
  }
  const requested = Array.isArray(req.body && req.body.groupIds) && req.body.groupIds.length
    ? req.body.groupIds
    : Array.from(authorizedGroupIds);
  const limit = Number((req.body && req.body.limit) || 60);

  const validIds = requested.filter((id) => typeof id === "string" && id.endsWith("@g.us") && authorizedGroupIds.has(id));
  if (!validIds.length) {
    return res.status(400).json({ error: "No authorized college groups selected to sync." });
  }

  try {
    const chats = await client.getChats();
    const byId = new Map(chats.filter((c) => c && c.isGroup).map((c) => [c.id._serialized, c]));
    const results = [];
    for (const gid of validIds) {
      const chat = byId.get(gid);
      if (!chat) {
        results.push({
          groupId: gid,
          groupName: gid,
          fetched: 0,
          messages: [],
          unavailableCount: 1,
          unavailableNotes: "Group not currently accessible in WhatsApp Web chat list.",
        });
        continue;
      }
      const synced = await syncGroupChat(chat, limit);
      results.push(synced);
    }
    state.lastSyncAt = new Date().toISOString();
    return res.json({ ok: true, syncedAt: state.lastSyncAt, groups: results });
  } catch (err) {
    return res.status(500).json({ error: `Sync failed: ${err.message}` });
  }
});

app.post("/disconnect", async (req, res) => {
  try {
    state.ready = false;
    state.status = "disconnected";
    state.qrDataUrl = null;
    state.phone = null;
    if (client) {
      await client.destroy();
      client = null;
    }
    return res.json({ ok: true, status: state.status });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

app.post("/reconnect", async (req, res) => {
  if (isInitializing || state.ready || state.status === "loading" || state.status === "qr" || state.status === "authenticated") {
    return res.json({ ok: true, status: state.status, ready: state.ready });
  }
  startSingleClient();
  return res.json({ ok: true, status: state.status });
});

const server = app.listen(PORT, HOST, () => {
  console.log(`[WhatsApp] Secured API listening on http://${HOST}:${PORT}`);
  console.log(`[WhatsApp] Using LocalAuth session storage at: ${AUTH_DATA_PATH}`);
  const hasSavedSession = fs.existsSync(path.join(AUTH_DATA_PATH, "session-whatsapp-service"));
  if (LAZY_START && !hasSavedSession) {
    console.log("[WhatsApp] Status: DISCONNECTED (lazy mode - click Connect WhatsApp to launch browser).");
    return;
  }
  const delayMs = LAZY_START ? 6000 : 0;
  setTimeout(() => {
    console.log("[WhatsApp] Status: INITIALIZING - Starting single WhatsApp Web client...");
    startSingleClient();
  }, delayMs);
});

async function shutdown(signal) {
  console.log(`\n[WhatsApp] Received ${signal}. Closing WhatsApp client...`);
  try {
    if (client) {
      await client.destroy();
      client = null;
    }
  } catch (err) {
    console.error("[WhatsApp] Error during shutdown:", err.message);
  }
  releaseSingletonLock();
  server.close(() => process.exit(0));
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("uncaughtException", (err) => {
  const msg = String((err && err.message) || err || "");
  if (msg.includes("EBUSY") || msg.includes("lockfile")) {
    console.warn("[WhatsApp] Ignored Windows Chrome lockfile cleanup race:", msg);
    state.ready = false;
    state.status = "disconnected";
    return;
  }
  console.error("[WhatsApp] Uncaught exception:", err);
});
process.on("unhandledRejection", (reason) => {
  const msg = String((reason && reason.message) || reason || "");
  if (msg.includes("EBUSY") || msg.includes("lockfile")) {
    console.warn("[WhatsApp] Ignored async lockfile cleanup race:", msg);
    return;
  }
  console.error("[WhatsApp] Unhandled rejection:", reason);
});
