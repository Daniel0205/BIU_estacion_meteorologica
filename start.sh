#!/usr/bin/env bash
# Inicia el backend (FastAPI) y el dashboard (React/Vite) para desarrollo local.
#
# Uso:
#   ./start.sh            Equivale a "./start.sh local"
#   ./start.sh local      Backend local (uvicorn :8000) + dashboard apuntando a http://localhost:8000
#   ./start.sh real       Dashboard apuntando al backend desplegado en AWS (no inicia el backend local)
#   Ctrl+C                 Detiene los servicios iniciados
#
# El destino de la API se pasa como VITE_API_URL al proceso de Vite (no modifica dashboard/.env).

set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"

RAIZ="$(pwd)"
BACKEND="$RAIZ"
DASHBOARD="$RAIZ/dashboard"

URL_LOCAL="http://localhost:8000"
URL_REAL="http://biuestacionmeteorologica-env.eba-vv7ed3ik.us-east-1.elasticbeanstalk.com"

# Libera un puerto matando todos los procesos que lo ocupen (puede haber más de uno).
# lsof devuelve código 1 cuando no hay procesos en el puerto: el "|| true" evita que
# "set -e pipefail" aborte el script en ese caso normal (puerto ya libre).
liberar_puerto() {
  local puerto="$1" pid
  lsof -ti:"$puerto" 2>/dev/null | while read -r pid; do
    [ -n "$pid" ] || continue
    echo "==> Puerto $puerto ocupado (PID $pid); deteniéndolo…"
    kill "$pid" 2>/dev/null || true
  done || true
  sleep 1
}

ENTORNO="${1:-local}"
case "$ENTORNO" in
  local)
    API_URL="$URL_LOCAL"
    INICIAR_BACKEND=1
    ;;
  real)
    API_URL="$URL_REAL"
    INICIAR_BACKEND=0
    ;;
  *)
    echo "Uso: $0 [local|real]" >&2
    exit 1
    ;;
esac

# --- Dashboard: dependencias de Node ------------------------------------------
if [ ! -d "$DASHBOARD/node_modules" ]; then
  echo "==> Instalando dependencias de Node (dashboard)…"
  (cd "$DASHBOARD" && npm install)
fi

if [ ! -f "$DASHBOARD/.env" ]; then
  echo "==> No existe dashboard/.env; copiando .env.example."
  cp "$DASHBOARD/.env.example" "$DASHBOARD/.env"
fi

PIDS=()
detener() {
  echo
  echo "==> Deteniendo servicios…"
  kill "${PIDS[@]}" 2>/dev/null || true
  wait "${PIDS[@]}" 2>/dev/null || true
  exit 0
}
trap detener INT TERM

if [ "$INICIAR_BACKEND" = "1" ]; then
  # --- Backend: entorno virtual y dependencias --------------------------------
  if [ ! -d "$BACKEND/.venv" ]; then
    echo "==> Creando entorno virtual (.venv)…"
    python3 -m venv "$BACKEND/.venv"
  fi

  # shellcheck disable=SC1091
  source "$BACKEND/.venv/bin/activate"
  if ! python -c "import fastapi" 2>/dev/null; then
    echo "==> Instalando dependencias de Python…"
    python -m pip install --upgrade pip -q
    python -m pip install -r "$BACKEND/requirements.txt" -q
  fi

  if [ ! -f "$BACKEND/.env" ]; then
    echo "==> No existe backend/.env; copiando .env.example (edítalo con tus credenciales de Supabase)."
    cp "$BACKEND/.env.example" "$BACKEND/.env"
  fi

  liberar_puerto 8000

  echo "==> Iniciando backend local en $URL_LOCAL (docs: /docs)…"
  (cd "$BACKEND" && python -m uvicorn main:app --reload --host 0.0.0.0 --port 8000) &
  PIDS+=("$!")
else
  echo "==> Entorno 'real': no se inicia el backend local."
  echo "    Verifique que CORS_ORIGINS en el backend desplegado incluya http://localhost:5173."
fi

liberar_puerto 5173

echo "==> Iniciando dashboard en http://localhost:5173 (API: $API_URL)…"
(cd "$DASHBOARD" && VITE_API_URL="$API_URL" npm run dev) &
PIDS+=("$!")

wait "${PIDS[@]}"
