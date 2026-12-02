#!/usr/bin/env bash
# Start NetQuest's full async stack for local development:
#   Redis broker (Docker) + Celery worker pool + Django web server.
#
# The worker grades submissions through the host's Docker evaluator with bounded
# concurrency, so a burst of submissions queues and drains instead of spawning a
# container per request. Press Ctrl-C to stop the web server; the worker and
# Redis are cleaned up on exit.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BACKEND="$ROOT/backend"
PY="$BACKEND/venv/bin/python"
CELERY="$BACKEND/venv/bin/celery"
EVALUATOR_IMAGE="${NETQUEST_EVALUATOR_IMAGE:-netquest-python-evaluator:local}"
export CELERY_BROKER_URL="${CELERY_BROKER_URL:-redis://localhost:6379/0}"
export OBJC_DISABLE_INITIALIZE_FORK_SAFETY=YES

echo "==> Ensuring Redis is up"
docker compose -f "$ROOT/docker-compose.yml" up -d redis

echo "==> Ensuring the Python evaluator image exists ($EVALUATOR_IMAGE)"
if ! docker image inspect "$EVALUATOR_IMAGE" >/dev/null 2>&1; then
  docker build -t "$EVALUATOR_IMAGE" "$ROOT/evaluator"
fi

echo "==> Applying migrations"
"$PY" "$BACKEND/manage.py" migrate --no-input

WORKER_PID=""
cleanup() {
  echo; echo "==> Stopping worker"
  [ -n "$WORKER_PID" ] && kill "$WORKER_PID" 2>/dev/null || true
}
trap cleanup EXIT INT TERM

echo "==> Starting Celery worker (concurrency ${NETQUEST_GRADE_CONCURRENCY:-4})"
( cd "$BACKEND" && "$CELERY" -A config worker \
    --loglevel=info --concurrency="${NETQUEST_GRADE_CONCURRENCY:-4}" ) &
WORKER_PID=$!

echo "==> Starting Django on http://127.0.0.1:8000"
cd "$BACKEND" && exec "$PY" manage.py runserver 8000
