# NetQuest production image — one service that serves the built React SPA and
# the Django API same-origin, grading Python submissions in an isolated
# subprocess (no Docker daemon needed, so it runs on a plain PaaS host).

# --- Stage 1: build the frontend ---
FROM node:20-alpine AS frontend
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# --- Stage 2: the Python app ---
FROM python:3.12-slim AS app
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    DJANGO_SETTINGS_MODULE=config.settings \
    NETQUEST_EVALUATOR_MODE=subprocess \
    NETQUEST_RUNNER_PATH=/app/evaluator/runner.py \
    NETQUEST_FRONTEND_DIST=/app/frontend/dist

WORKDIR /app/backend

COPY backend/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt

COPY backend/ /app/backend/
COPY evaluator/runner.py /app/evaluator/runner.py
COPY --from=frontend /app/frontend/dist /app/frontend/dist

# Run as a non-root user — a second line of defence for the subprocess grader.
RUN adduser --disabled-password --gecos "" --uid 10001 netquest \
    && mkdir -p /app/backend/staticfiles \
    && chown -R netquest:netquest /app
USER netquest

EXPOSE 8000
ENTRYPOINT ["/app/backend/entrypoint.sh"]
