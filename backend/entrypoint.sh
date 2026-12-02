#!/usr/bin/env sh
# Prepare the app, then start the web server. Safe to run on every deploy:
# migrations are incremental and seed_demo uses update_or_create (idempotent).
set -e

echo "==> Applying database migrations"
python manage.py migrate --noinput

echo "==> Collecting static files"
python manage.py collectstatic --noinput

echo "==> Seeding curriculum (idempotent)"
python manage.py seed_demo

echo "==> Starting gunicorn on :${PORT:-8000}"
exec gunicorn config.wsgi:application \
    --bind "0.0.0.0:${PORT:-8000}" \
    --workers "${WEB_CONCURRENCY:-2}" \
    --threads 4 \
    --worker-class gthread \
    --timeout 120
