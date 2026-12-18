#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$ROOT_DIR/backend"
FRONTEND_DIR="$ROOT_DIR/frontend"
BACKEND_HOST="${BACKEND_HOST:-127.0.0.1}"
BACKEND_PORT="${BACKEND_PORT:-8000}"

# Load nvm if npm is not currently on PATH (common on macOS).
if ! command -v npm >/dev/null 2>&1 && [ -s "${HOME}/.nvm/nvm.sh" ]; then
  # shellcheck disable=SC1091
  source "${HOME}/.nvm/nvm.sh"
fi

# 1. Check backend Python virtual environment & uvicorn.
if [ -x "$BACKEND_DIR/venv/bin/uvicorn" ]; then
  UVICORN="$BACKEND_DIR/venv/bin/uvicorn"
elif [ -x "$ROOT_DIR/.venv/bin/uvicorn" ]; then
  UVICORN="$ROOT_DIR/.venv/bin/uvicorn"
elif command -v uvicorn >/dev/null 2>&1; then
  UVICORN="uvicorn"
else
  echo "Error: uvicorn was not found." >&2
  echo "Fix: Run the following commands to set up the backend:" >&2
  echo "  cd backend && python3 -m venv venv && source venv/bin/activate && pip install -r requirements.txt" >&2
  exit 1
fi

# 2. Check dataset file exists.
if [ ! -f "$BACKEND_DIR/data/service-usage.json" ]; then
  echo "Error: Dataset missing at backend/data/service-usage.json" >&2
  exit 1
fi

# 3. Check Node.js / npm & installed frontend packages.
if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
  echo "Error: Node.js / npm was not found on your PATH." >&2
  echo "Fix: Install Node.js from https://nodejs.org/ and reopen your terminal." >&2
  exit 1
fi

if [ ! -d "$FRONTEND_DIR/node_modules" ]; then
  echo "Error: Frontend dependencies are not installed (frontend/node_modules missing)." >&2
  echo "Fix: Run the following command first:" >&2
  echo "  cd frontend && npm install" >&2
  exit 1
fi

BACKEND_PID=""
FRONTEND_PID=""
CLEANED_UP=0

stop_tree() {
  local pid="$1"
  if [ -z "$pid" ]; then
    return 0
  fi
  # Stop child processes (e.g. uvicorn reload worker / vite child) before the parent.
  if command -v pkill >/dev/null 2>&1; then
    pkill -TERM -P "$pid" 2>/dev/null || true
  fi
  if kill -0 "$pid" 2>/dev/null; then
    kill -TERM "$pid" 2>/dev/null || true
  fi
}

cleanup() {
  if [ "$CLEANED_UP" -eq 1 ]; then
    return 0
  fi
  CLEANED_UP=1
  echo ""
  echo "Stopping NexOps..."
  stop_tree "$FRONTEND_PID"
  stop_tree "$BACKEND_PID"
  wait 2>/dev/null || true
  echo "All services stopped."
}

trap cleanup INT TERM EXIT

echo "Starting FastAPI backend at http://${BACKEND_HOST}:${BACKEND_PORT} ..."
(
  cd "$BACKEND_DIR"
  exec "$UVICORN" main:app --reload --host "$BACKEND_HOST" --port "$BACKEND_PORT"
) &
BACKEND_PID=$!

# Brief pause so backend startup errors are easy to spot.
sleep 1
if ! kill -0 "$BACKEND_PID" 2>/dev/null; then
  echo "Error: Backend failed to start. Check if port ${BACKEND_PORT} is already in use." >&2
  exit 1
fi

echo "Starting React/Vite frontend (Vite will print the exact URL and port below)..."
(
  cd "$FRONTEND_DIR"
  exec npm run dev
) &
FRONTEND_PID=$!

echo ""
echo "============================================================"
echo "  NexOps — Service Usage Operations Dashboard"
echo "  Backend API : http://${BACKEND_HOST}:${BACKEND_PORT}"
echo "  API Docs    : http://${BACKEND_HOST}:${BACKEND_PORT}/docs"
echo "  Frontend    : Check the Local URL printed by Vite below"
echo "                (defaults to 5173, or next free port if busy)"
echo "  Press Ctrl+C to stop both services."
echo "============================================================"
echo ""

wait
