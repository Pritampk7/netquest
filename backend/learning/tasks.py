"""Celery tasks for NetQuest.

The grading task is the bounded seam: worker --concurrency caps how many
evaluator containers run at once, so a burst of submissions queues and drains
instead of spawning one container per request. In eager mode (no broker) the
task runs inline in the web process and the submit endpoint stays synchronous.
"""
import logging

from celery import shared_task
from django.db import OperationalError

from .grading import grade_and_finalize, record_failure

logger = logging.getLogger("netquest.tasks")


@shared_task(
    name="learning.grade_submission",
    bind=True,
    max_retries=4,
    default_retry_delay=2,
    acks_late=True,
)
def grade_submission(self, submission_id):
    """Grade one submission.

    Transient DB contention is retried with backoff; once retries are exhausted
    the submission is marked terminally failed so the client stops polling. Any
    other failure has already been recorded on the row by grade_and_finalize.
    """
    try:
        submission = grade_and_finalize(submission_id)
    except OperationalError as exc:
        try:
            raise self.retry(exc=exc, countdown=min(2 ** self.request.retries, 8))
        except self.MaxRetriesExceededError:
            record_failure(
                submission_id,
                "The grader was busy and could not finish. Please submit again.",
                503,
            )
            return {"submission_id": submission_id, "status": "error"}
    except Exception:  # already recorded on the row as a terminal error
        return {"submission_id": submission_id, "status": "error"}
    return {"submission_id": submission_id, "status": submission.status}
