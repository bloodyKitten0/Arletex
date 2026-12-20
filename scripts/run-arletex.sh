#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$PROJECT_DIR"

if [ -f "$PROJECT_DIR/.env" ]; then
  set -a
  source "$PROJECT_DIR/.env"
  set +a
fi

PORT="${LLAMA_PORT:-8080}"
SPECIALIST_PORT="${ARLETEX_SPECIALISTS_PORT:-39282}"
UI_MODE="${ARLETEX_VIEW_MODE:-human}"

# Determine model from ARLETEX_MODEL_TIER or explicit ARLETEX_MODEL_PATH
MODEL_TIER="${ARLETEX_MODEL_TIER:-${ARLETEX_MODEL_SIZE:-}}"
DEFAULT_MODEL=""
MODEL_NAME="Qwen Cognitive Model"

if [ -n "$MODEL_TIER" ]; then
  case "${MODEL_TIER,,}" in
    9b|9)
      DEFAULT_MODEL="${HOME}/models/qwen-heretic/Qwen3.5-9B-Heretic-Q4_K_M.gguf"
      export MMPROJ_PATH="${MMPROJ_PATH:-${HOME}/models/qwen-heretic/Qwen3.5-9B-mmproj-BF16.gguf}"
      MODEL_NAME="Qwen 3.5-9B Heretic (Vision Enabled, Fast)"
      ;;
    14b|14)
      DEFAULT_MODEL="${HOME}/models/qwen-14b-abliterated/Qwen2.5-14B-Instruct-abliterated-v2.Q4_K_M.gguf"
      export MMPROJ_PATH=""
      MODEL_NAME="Qwen 2.5-14B Instruct (Abliterated)"
      ;;
  esac
fi

MODEL_PATH=""
if [ -n "${ARLETEX_MODEL_PATH:-}" ]; then
  if [[ "${ARLETEX_MODEL_PATH}" = /* ]]; then
    MODEL_PATH="${ARLETEX_MODEL_PATH}"
  else
    MODEL_PATH="$PROJECT_DIR/${ARLETEX_MODEL_PATH}"
  fi
  MODEL_NAME="Arle Cognitive Model ($(basename "$MODEL_PATH"))"
elif [ -n "$DEFAULT_MODEL" ]; then
  MODEL_PATH="$DEFAULT_MODEL"
elif [ -f "$PROJECT_DIR/models/Arle-9B-Q4_K_M.gguf" ]; then
  MODEL_PATH="$PROJECT_DIR/models/Arle-9B-Q4_K_M.gguf"
  MODEL_NAME="Arle-9B-Q4_K_M (Fine-Tuned)"
else
  MODEL_PATH="${HOME}/models/qwen-heretic/Qwen3.5-9B-Heretic-Q4_K_M.gguf"
fi

for arg in "$@"; do
  case "$arg" in
    --mode=human|--human)
      UI_MODE="human"
      ;;
    --mode=full|--mode=arletex|--full|--arletex)
      UI_MODE="arletex"
      ;;
    9b|--9b|--9B)
      MODEL_PATH="${HOME}/models/qwen-heretic/Qwen3.5-9B-Heretic-Q4_K_M.gguf"
      export MMPROJ_PATH="${HOME}/models/qwen-heretic/Qwen3.5-9B-mmproj-BF16.gguf"
      MODEL_NAME="Qwen 3.5-9B Heretic (Vision Enabled, Fast)"
      ;;
    14b|--14b|--14B)
      MODEL_PATH="${HOME}/models/qwen-14b-abliterated/Qwen2.5-14B-Instruct-abliterated-v2.Q4_K_M.gguf"
      export MMPROJ_PATH=""
      MODEL_NAME="Qwen 2.5-14B Instruct (Abliterated)"
      ;;
    *.gguf)
      MODEL_PATH="$arg"
      MODEL_NAME="Custom Model ($(basename "$arg"))"
      ;;
  esac
done

if [ -z "${MODEL_NAME:-}" ] || [ "$MODEL_NAME" = "Qwen Cognitive Model" ]; then
  if [[ "$MODEL_PATH" == *"9B"* ]] || [[ "$MODEL_PATH" == *"9b"* ]]; then
    MODEL_NAME="Qwen 3.5-9B Heretic (Vision Enabled, Fast)"
  else
    MODEL_NAME="Qwen 2.5-14B Instruct (Abliterated)"
  fi
fi

export ARLETEX_VIEW_MODE="$UI_MODE"

echo "=========================================================="
echo " Starting Arletex (Arle Artificial Individual)"
echo " UI Launch Mode:      $UI_MODE"
echo " Cognitive Engine:    $MODEL_NAME"
echo " Cognitive Port:      $PORT (Vulkan on Radeon 780M)"
echo " Specialist Services: EmbeddingGemma, Whisper, Kokoro"
echo " Specialist Port:     $SPECIALIST_PORT"
echo " UI Specification:    v0.2 (Human Presence & Full Architecture)"
echo " Device Profile:      ASUS ROG Ally X (24GB Unified LPDDR5X)"
echo "=========================================================="

# 1. Start llama-server if not already running
if ! curl -s "http://127.0.0.1:$PORT/v1/models" >/dev/null 2>&1; then
  echo "Starting llama-server Vulkan inference engine..."
  ./scripts/start-llama-server.sh "$MODEL_PATH" "$PORT" >/tmp/arletex-llama.log 2>&1 &
  LLAMA_PID=$!

  cleanup() {
    echo ""
    echo "Stopping Arletex and releasing memory..."
    "$PROJECT_DIR/scripts/stop-llama.sh" "$PORT" 2>/dev/null || true
    if [ -n "${SPECIALISTS_PID:-}" ]; then
      kill "$SPECIALISTS_PID" 2>/dev/null || true
    fi
    exit 0
  }
  trap cleanup INT TERM EXIT

  echo "Waiting for inference engine to come online..."
  for i in {1..30}; do
    if curl -s "http://127.0.0.1:$PORT/v1/models" >/dev/null 2>&1; then
      echo "Vulkan engine is online and ready!"
      break
    fi
    sleep 1
  done
else
  echo "Cognitive inference engine is already online on port $PORT."
  cleanup() {
    exit 0
  }
  trap cleanup INT TERM EXIT
fi

# 2. Start specialist ML services if not already running
if ! curl -s "http://127.0.0.1:$SPECIALIST_PORT/health" >/dev/null 2>&1; then
  echo "Starting Specialist ML Services on port $SPECIALIST_PORT..."
  PYTHON_BIN="${PYTHON_BIN:-}"
  if [ -z "$PYTHON_BIN" ]; then
    if [ -x "$PROJECT_DIR/.venv/bin/python" ]; then
      PYTHON_BIN="$PROJECT_DIR/.venv/bin/python"
    elif [ -x "$PROJECT_DIR/.venv/bin/python3" ]; then
      PYTHON_BIN="$PROJECT_DIR/.venv/bin/python3"
    elif command -v python3 >/dev/null 2>&1; then
      PYTHON_BIN="$(command -v python3)"
    else
      PYTHON_BIN="python"
    fi
  fi
  "$PYTHON_BIN" apps/desktop/py-services/specialists_server.py "$SPECIALIST_PORT" >/tmp/arletex-specialists.log 2>&1 &
  SPECIALISTS_PID=$!
  echo "Waiting for specialist services to come online..."
  for i in {1..20}; do
    if curl -s "http://127.0.0.1:$SPECIALIST_PORT/health" >/dev/null 2>&1; then
      echo "Specialist ML services online and ready!"
      break
    fi
    sleep 1
  done
else
  echo "Specialist ML services already online on port $SPECIALIST_PORT."
fi

# 3. Launch the Electron Desktop application
echo "Building latest distribution (native C++ engine + core + packages + desktop)..."
pnpm run build

echo "Opening Arletex Desktop App..."
pnpm start
