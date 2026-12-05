import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
SECRET_KEY = os.environ.get("DJANGO_SECRET_KEY", "dev-only-change-this-before-deployment")
DEBUG = os.environ.get("DJANGO_DEBUG", "1").lower() in {"1", "true", "yes"}
ALLOWED_HOSTS = [host.strip() for host in os.environ.get(
    "DJANGO_ALLOWED_HOSTS", "127.0.0.1,localhost"
).split(",") if host.strip()]
CSRF_TRUSTED_ORIGINS = [origin.strip() for origin in os.environ.get(
    "DJANGO_CSRF_TRUSTED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
).split(",") if origin.strip()]

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "learning",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    # WhiteNoise serves the built frontend's static assets in production.
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"
TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]
WSGI_APPLICATION = "config.wsgi.application"
ASGI_APPLICATION = "config.asgi.application"

if os.environ.get("DB_ENGINE", "sqlite").lower() in {"postgres", "postgresql"}:
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.postgresql",
            "NAME": os.environ.get("POSTGRES_DB", "netquest"),
            "USER": os.environ.get("POSTGRES_USER", "netquest"),
            "PASSWORD": os.environ.get("POSTGRES_PASSWORD", ""),
            "HOST": os.environ.get("POSTGRES_HOST", "127.0.0.1"),
            "PORT": os.environ.get("POSTGRES_PORT", "5432"),
            "CONN_MAX_AGE": 60,
        }
    }
else:
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": BASE_DIR / "db.sqlite3",
            # WAL + a busy timeout let the web process and the grading workers
            # write concurrently without "database is locked" under load. SQLite
            # is for local dev only; set DB_ENGINE=postgres for real concurrency.
            "OPTIONS": {
                "timeout": 20,
                "transaction_mode": "IMMEDIATE",
                "init_command": (
                    "PRAGMA journal_mode=WAL;"
                    "PRAGMA synchronous=NORMAL;"
                    "PRAGMA foreign_keys=ON;"
                    "PRAGMA busy_timeout=20000;"
                ),
            },
        }
    }

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]
LANGUAGE_CODE = "en-us"
TIME_ZONE = "Asia/Kolkata"
USE_I18N = True
USE_TZ = True
STATIC_URL = "static/"
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_SAMESITE = "Lax"
SESSION_COOKIE_SECURE = os.environ.get(
    "DJANGO_SESSION_COOKIE_SECURE", "0" if DEBUG else "1"
).lower() in {"1", "true", "yes"}
CSRF_COOKIE_HTTPONLY = False  # React reads this cookie to send X-CSRFToken.
CSRF_COOKIE_SAMESITE = "Lax"
CSRF_COOKIE_SECURE = os.environ.get(
    "DJANGO_CSRF_COOKIE_SECURE", "0" if DEBUG else "1"
).lower() in {"1", "true", "yes"}
SECURE_CONTENT_TYPE_NOSNIFF = True
X_FRAME_OPTIONS = "DENY"


# ---------------------------------------------------------------------------
# Async grading pipeline (Celery + Redis)
# ---------------------------------------------------------------------------
# A Redis broker turns on real async grading: the web process enqueues a job and
# returns immediately, and a worker pool grades submissions with bounded Docker
# concurrency. With no broker URL set, Celery runs eagerly (inline) so local
# development needs neither Redis nor a worker and the API stays synchronous.
CELERY_BROKER_URL = os.environ.get("CELERY_BROKER_URL", "").strip()
CELERY_RESULT_BACKEND = os.environ.get("CELERY_RESULT_BACKEND", CELERY_BROKER_URL).strip()

# Eager mode is the default whenever no broker is configured.
CELERY_TASK_ALWAYS_EAGER = os.environ.get(
    "CELERY_TASK_ALWAYS_EAGER", "0" if CELERY_BROKER_URL else "1"
).lower() in {"1", "true", "yes"}
# In eager mode a task that raises should surface the error to the caller.
CELERY_TASK_EAGER_PROPAGATES = True
CELERY_TASK_SERIALIZER = "json"
CELERY_RESULT_SERIALIZER = "json"
CELERY_ACCEPT_CONTENT = ["json"]
CELERY_TIMEZONE = TIME_ZONE
# One task = one evaluator container. Keep prefetch at 1 so a slow grade does not
# hold back queued jobs, and cap how long a grade may run on the worker.
CELERY_WORKER_PREFETCH_MULTIPLIER = 1
CELERY_TASK_ACKS_LATE = True
CELERY_TASK_TIME_LIMIT = int(os.environ.get("NETQUEST_GRADE_TIME_LIMIT", "60"))
CELERY_TASK_SOFT_TIME_LIMIT = int(os.environ.get("NETQUEST_GRADE_SOFT_TIME_LIMIT", "45"))
# Retention for finished Submission rows' cached results in the broker backend.
CELERY_RESULT_EXPIRES = 3600

# Hint for operators: start the worker with --concurrency equal to how many
# evaluator containers the host can run at once (each is ~0.5 CPU / 128 MB).
NETQUEST_GRADE_CONCURRENCY = int(os.environ.get("NETQUEST_GRADE_CONCURRENCY", "4"))

# A learner may not pile up submissions for the same mission; one in-flight job
# per (learner, mission) protects the evaluator from a submit-spam loop.
NETQUEST_MAX_INFLIGHT_PER_MISSION = 1


# ---------------------------------------------------------------------------
# AI Mentor (Claude) — optional, flag-gated
# ---------------------------------------------------------------------------
# Set ANTHROPIC_API_KEY to enable the mentor. Without it the feature is disabled
# and the deterministic evaluator feedback stands on its own (no errors, no cost).
ANTHROPIC_API_KEY = os.environ.get("ANTHROPIC_API_KEY", "").strip()
# Default to the most capable model for the best coaching. Set to a cheaper model
# (e.g. claude-haiku-5-5 or claude-sonnet-5-5) to trade quality for cost at scale.
NETQUEST_MENTOR_MODEL = os.environ.get("NETQUEST_MENTOR_MODEL", "claude-opus-5-5").strip()
# Soft per-learner daily cap on mentor requests to bound cost.
NETQUEST_MENTOR_DAILY_LIMIT = int(os.environ.get("NETQUEST_MENTOR_DAILY_LIMIT", "40"))


# ---------------------------------------------------------------------------
# Logging — concise, leveled output for the web and worker processes
# ---------------------------------------------------------------------------
LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {
        "concise": {"format": "[{levelname}] {asctime} {name}: {message}", "style": "{"},
    },
    "handlers": {
        "console": {"class": "logging.StreamHandler", "formatter": "concise"},
    },
    "root": {"handlers": ["console"], "level": os.environ.get("DJANGO_LOG_LEVEL", "INFO")},
    "loggers": {
        "netquest": {"handlers": ["console"], "level": "INFO", "propagate": False},
        "netquest.grading": {"handlers": ["console"], "level": "INFO", "propagate": False},
        "netquest.tasks": {"handlers": ["console"], "level": "INFO", "propagate": False},
        "netquest.mentor": {"handlers": ["console"], "level": "INFO", "propagate": False},
    },
}


# ---------------------------------------------------------------------------
# Production hosting (Render / any PaaS) — safe no-ops in local dev
# ---------------------------------------------------------------------------
# Render (and most PaaS) terminate TLS at a proxy and forward the scheme here.
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")

# Trust the platform-provided external hostname automatically.
_RENDER_HOST = os.environ.get("RENDER_EXTERNAL_HOSTNAME", "").strip()
if _RENDER_HOST:
    ALLOWED_HOSTS.append(_RENDER_HOST)
    CSRF_TRUSTED_ORIGINS.append(f"https://{_RENDER_HOST}")

# A single DATABASE_URL (Neon, Supabase, Render, etc.) overrides the discrete
# POSTGRES_* settings when present. conn_health_checks keeps things working with
# serverless Postgres that auto-suspends when idle (e.g. Neon).
_DATABASE_URL = os.environ.get("DATABASE_URL", "").strip()
if _DATABASE_URL:
    import dj_database_url

    DATABASES["default"] = dj_database_url.parse(
        _DATABASE_URL, conn_max_age=600, conn_health_checks=True, ssl_require=True
    )

# Fail fast instead of silently running production on SQLite: the host disk is
# ephemeral on PaaS, so that would lose every account on the next restart. Set
# DATABASE_URL to a managed Postgres, or NETQUEST_ALLOW_SQLITE=1 only for a
# throwaway local run of the production image.
import sys as _sys

_TESTING = "test" in _sys.argv
if (
    not DEBUG
    and not _TESTING
    and DATABASES["default"]["ENGINE"].endswith("sqlite3")
    and os.environ.get("NETQUEST_ALLOW_SQLITE", "0").lower() not in {"1", "true", "yes"}
):
    from django.core.exceptions import ImproperlyConfigured

    raise ImproperlyConfigured(
        "Refusing to run with DEBUG=0 on SQLite — data on the host disk is ephemeral "
        "and will be lost on restart. Set DATABASE_URL to a managed Postgres "
        "(e.g. a free Neon database), or set NETQUEST_ALLOW_SQLITE=1 for a throwaway run."
    )

# Serve the built React SPA (Vite dist) same-origin, so session cookies + CSRF
# work without any cross-origin setup. WhiteNoise serves the hashed assets and
# index.html; a catch-all view (see urls.py) returns index.html for client routes.
FRONTEND_DIST = Path(
    os.environ.get("NETQUEST_FRONTEND_DIST", str(BASE_DIR.parent / "frontend" / "dist"))
)
STATIC_ROOT = BASE_DIR / "staticfiles"
STORAGES = {
    "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
    "staticfiles": {"BACKEND": "whitenoise.storage.CompressedStaticFilesStorage"},
}
if FRONTEND_DIST.exists():
    WHITENOISE_ROOT = str(FRONTEND_DIST)  # serve the SPA's assets + index.html at /
    WHITENOISE_INDEX_FILE = True

# The Python evaluator runs without a Docker daemon on PaaS hosts. Set
# NETQUEST_EVALUATOR_MODE=subprocess there (see sandbox.py for the tradeoffs).
NETQUEST_EVALUATOR_MODE = os.environ.get("NETQUEST_EVALUATOR_MODE", "docker")
