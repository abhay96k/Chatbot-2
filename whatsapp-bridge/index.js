"use strict";

const fs = require("fs");
const http = require("http");
const path = require("path");
const { Client, LocalAuth, MessageMedia } = require("whatsapp-web.js");
const qrcodeTerminal = require("qrcode-terminal");
const QRCode = require("qrcode");

const CHROME_PATH =
  process.env.CHROME_EXECUTABLE_PATH ||
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const BRIDGE_PORT = Number(process.env.WHATSAPP_BRIDGE_PORT || 3001);
const BRIDGE_HOST = process.env.WHATSAPP_BRIDGE_HOST || "127.0.0.1";
const FLASK_URL = (process.env.ORBITAI_FLASK_URL || "http://127.0.0.1:5000").replace(/\/+$/, "");

// 1. Verify the local Google Chrome executable BEFORE initializing WhatsApp Web.js
function verifyChromePath(chromePath) {
  if (!chromePath || !fs.existsSync(chromePath)) {
    throw new Error(`Google Chrome executable not found at: ${chromePath}`);
  }
  const stat = fs.statSync(chromePath);
  if (!stat.isFile()) {
    throw new Error(`Configured Chrome path is not a file: ${chromePath}`);
  }
  return chromePath;
}

try {
  verifyChromePath(CHROME_PATH);
  console.log(`[OrbitAI WhatsApp] Verified Google Chrome executable: ${CHROME_PATH}`);
} catch (err) {
  console.error(`[OrbitAI WhatsApp] Startup aborted: ${err.message}`);
  process.exit(1);
}

const state = {
  status: "initializing",
  chromePath: CHROME_PATH,
  qr: null,
  qrDataUrl: null,
  lastError: null,
  phone: null,
};

// 2. Configure WhatsApp Web.js with LocalAuth + local Google Chrome
const client = new Client({
  authStrategy: new LocalAuth({
    clientId: "orbitai-whatsapp",
    dataPath: path.join(__dirname, ".wwebjs_auth"),
  }),
  puppeteer: {
    executablePath: CHROME_PATH,
    headless: process.env.WA_HEADLESS !== "false",
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-dev-shm-usage",
      "--disable-gpu",
    ],
  },
});

client.on("qr", async (qr) => {
  state.status = "qr";
  state.qr = qr;
  state.lastError = null;
  try {
    state.qrDataUrl = await QRCode.toDataURL(qr, { width: 280, margin: 2 });
  } catch (e) {
    state.qrDataUrl = null;
  }
  console.log("\n[OrbitAI WhatsApp] Scan this QR code in WhatsApp (Settings -> Linked Devices):");
  qrcodeTerminal.generate(qr, { small: true });
  console.log(`[OrbitAI WhatsApp] Or open http://${BRIDGE_HOST}:${BRIDGE_PORT}/qr in your browser.\n`);
});

client.on("loading_screen", (percent, message) => {
  state.status = "loading";
  console.log(`[OrbitAI WhatsApp] Loading ${percent}% - ${message}`);
});

client.on("authenticated", () => {
  state.status = "authenticated";
  state.qr = null;
  state.qrDataUrl = null;
  state.lastError = null;
  console.log("[OrbitAI WhatsApp] Authenticated cleanly with LocalAuth session.");
});

client.on("ready", () => {
  state.status = "ready";
  state.qr = null;
  state.qrDataUrl = null;
  state.lastError = null;
  state.phone = client.info && client.info.wid ? client.info.wid.user : null;
  console.log(`[OrbitAI WhatsApp] Client is ready! Connected as ${state.phone || "WhatsApp Web"}.`);
});

client.on("auth_failure", (msg) => {
  state.status = "auth_failure";
  state.lastError = msg || "Authentication failed";
  console.error("[OrbitAI WhatsApp] Auth failure:", state.lastError);
});

client.on("disconnected", (reason) => {
  state.status = "disconnected";
  state.phone = null;
  state.lastError = String(reason || "Disconnected");
  console.warn("[OrbitAI WhatsApp] Disconnected:", state.lastError);
});

// 3. Forward direct incoming WhatsApp queries to OrbitAI Flask backend
client.on("message", async (msg) => {
  try {
    if (!msg || msg.fromMe) return;
    if (!msg.from || msg.from === "status@broadcast" || msg.from.endsWith("@g.us")) return;
    const text = (msg.body || "").trim();
    if (!text) return;

    const resp = await fetch(`${FLASK_URL}/api/whatsapp/local-reply`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ from: msg.from, message: text }),
    });
    if (!resp.ok) return;
    const data = await resp.json();
    if (data.reply) {
      await msg.reply(data.reply);
    }
    if (data.pdf && data.pdf.base64 && data.pdf.filename) {
      const media = new MessageMedia("application/pdf", data.pdf.base64, data.pdf.filename);
      await client.sendMessage(msg.from, media, {
        caption: data.pdf.caption || data.pdf.filename,
      });
    }
  } catch (err) {
    console.error("[OrbitAI WhatsApp] Failed handling incoming message:", err.message);
  }
});

function readJsonBody(req, maxBytes = 22 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error("Payload too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        const raw = Buffer.concat(chunks).toString("utf8");
        resolve(raw ? JSON.parse(raw) : {});
      } catch (e) {
        reject(new Error("Invalid JSON body"));
      }
    });
    req.on("error", reject);
  });
}

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
  });
  res.end(body);
}

// 4. Local HTTP control & delivery server (loopback only)
const server = http.createServer(async (req, res) => {
  const reqUrl = new URL(req.url, `http://${BRIDGE_HOST}:${BRIDGE_PORT}`);

  if (req.method === "GET" && reqUrl.pathname === "/status") {
    return sendJson(res, 200, {
      status: state.status,
      ready: state.status === "ready",
      chromePath: state.chromePath,
      phone: state.phone,
      hasQr: Boolean(state.qrDataUrl),
      qrDataUrl: state.qrDataUrl,
      lastError: state.lastError,
    });
  }

  if (req.method === "GET" && reqUrl.pathname === "/qr") {
    if (reqUrl.searchParams.get("format") === "json") {
      return sendJson(res, 200, { status: state.status, qrDataUrl: state.qrDataUrl });
    }
    const html = `<!doctype html>
<html><head><meta charset="utf-8"><meta http-equiv="refresh" content="4">
<title>OrbitAI WhatsApp Login</title>
<style>body{font-family:system-ui,sans-serif;background:#181c23;color:#edf1f7;display:grid;place-items:center;min-height:100vh;margin:0}
.card{background:#1d232d;border:1px solid rgba(255,255,255,.12);border-radius:18px;padding:24px 28px;text-align:center;max-width:360px}
img{border-radius:12px;background:#fff;padding:8px;margin-top:12px}</style></head>
<body><div class="card"><h2>OrbitAI WhatsApp</h2>
<p>Status: <strong>${state.status}</strong></p>
${state.qrDataUrl ? `<img src="${state.qrDataUrl}" alt="WhatsApp QR Code"><p>Open WhatsApp &rarr; Linked Devices &rarr; Link a Device</p>` : state.status === "ready" ? `<p>Connected as ${state.phone || "WhatsApp Web"}.</p>` : `<p>Waiting for QR / session...</p>`}
</div></body></html>`;
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    return res.end(html);
  }

  if (req.method === "POST" && reqUrl.pathname === "/send") {
    if (state.status !== "ready") {
      return sendJson(res, 503, {
        error: `WhatsApp Web client is not ready (status: ${state.status}). Scan the QR code first.`,
        status: state.status,
      });
    }
    try {
      const body = await readJsonBody(req);
      const digits = String(body.phone || "").replace(/\D+/g, "");
      if (!digits || digits.length < 8 || digits.length > 15) {
        return sendJson(res, 400, { error: "Invalid phone number with country code." });
      }
      const numberId = await client.getNumberId(digits);
      if (!numberId) {
        return sendJson(res, 404, { error: "Phone number is not registered on WhatsApp." });
      }
      const chatId = numberId._serialized;

      if (body.documentBase64 && body.filename) {
        const media = new MessageMedia("application/pdf", body.documentBase64, body.filename);
        await client.sendMessage(chatId, media, { caption: body.caption || body.text || "" });
      } else if (body.text) {
        await client.sendMessage(chatId, String(body.text));
      } else {
        return sendJson(res, 400, { error: "Missing text or document payload." });
      }
      return sendJson(res, 200, { ok: true, to: chatId });
    } catch (err) {
      return sendJson(res, 500, { error: err.message || "Failed to send WhatsApp message." });
    }
  }

  return sendJson(res, 404, { error: "Not found" });
});

server.listen(BRIDGE_PORT, BRIDGE_HOST, () => {
  console.log(`[OrbitAI WhatsApp] Bridge listening at http://${BRIDGE_HOST}:${BRIDGE_PORT}`);
  client.initialize();
});

process.on("SIGINT", async () => {
  console.log("\n[OrbitAI WhatsApp] Shutting down...");
  try {
    await client.destroy();
  } catch (e) { /* ignore */ }
  server.close(() => process.exit(0));
});
