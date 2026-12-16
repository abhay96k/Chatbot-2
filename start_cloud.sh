#!/bin/sh
set -eu

PORT="${PORT:-10000}"
export WA_SERVICE_PORT="${WA_SERVICE_PORT:-3001}"
export WA_SERVICE_HOST="${WA_SERVICE_HOST:-127.0.0.1}"
export WA_SERVICE_URL="${WA_SERVICE_URL:-http://127.0.0.1:3001}"
export ORBITAI_FLASK_URL="${ORBITAI_FLASK_URL:-http://127.0.0.1:${PORT}}"
export WA_LAZY_START="${WA_LAZY_START:-1}"
export OPENBLAS_NUM_THREADS="${OPENBLAS_NUM_THREADS:-1}"

if [ -z "${WA_SERVICE_SECRET:-}" ]; then
  WA_SERVICE_SECRET="$(python3 -c 'import secrets; print(secrets.token_hex(24))')"
  export WA_SERVICE_SECRET
fi

# Prefer Render Persistent Disk at /var/data when attached; fallback to /app/instance
if [ -d "/var/data" ] && [ -w "/var/data" ]; then
  export DB_PATH="${DB_PATH:-/var/data/chat.db}"
  export WA_AUTH_DIR="${WA_AUTH_DIR:-/var/data/wwebjs_auth}"
else
  mkdir -p /app/instance
  export DB_PATH="${DB_PATH:-/app/instance/chat.db}"
  export WA_AUTH_DIR="${WA_AUTH_DIR:-/app/instance/wwebjs_auth}"
fi

mkdir -p "$(dirname "$DB_PATH")" "$WA_AUTH_DIR"

echo "[OrbitAI Cloud] Starting WhatsApp Web.js service on ${WA_SERVICE_HOST}:${WA_SERVICE_PORT}..."
node --max-old-space-size=128 /app/whatsapp-service/index.js &
WA_PID=$!

cleanup() {
  kill -TERM "$WA_PID" 2>/dev/null || true
}
trap cleanup INT TERM EXIT

# Wait briefly for Express port 3001 to start listening before gunicorn serves requests
python3 - <<'PY'
import socket, time, os
port = int(os.environ.get("WA_SERVICE_PORT", "3001"))
for _ in range(16):
    s = socket.socket()
    try:
        s.connect(("127.0.0.1", port))
        s.close()
        break
    except OSError:
        s.close()
        time.sleep(0.5)
PY

echo "[OrbitAI Cloud] Starting OrbitAI Gunicorn server on 0.0.0.0:${PORT}..."
exec gunicorn --bind "0.0.0.0:${PORT}" --workers 1 --threads 8 --timeout 120 --access-logfile - --error-logfile - app:app
