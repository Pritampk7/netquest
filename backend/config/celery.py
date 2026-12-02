"""Celery application for NetQuest.

Grading is CPU/Docker-bound, so it runs on a worker pool whose concurrency caps
how many evaluator containers run at once. When no broker is configured the app
runs tasks eagerly (inline, in the web process) — local development then needs
neither Redis nor a worker, and the submission API behaves synchronously.
"""
import os

from celery import Celery

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")

app = Celery("netquest")
app.config_from_object("django.conf:settings", namespace="CELERY")
app.autodiscover_tasks()


@app.task(bind=True)
def debug_task(self):
    return {"request_id": self.request.id}
