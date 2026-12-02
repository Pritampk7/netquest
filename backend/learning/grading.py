"""Grade a submission and finalize its effects (XP, streak, skills, attempt).

This is the single implementation shared by the Celery task and the eager path,
so async and inline grading behave identically. It reads and writes the
Submission row it is given, recording a terminal state (done or error) that the
poll endpoint can report.
"""
import logging
from datetime import timedelta

from django.db import OperationalError, transaction
from django.db.models import F
from django.utils import timezone

from .evaluators import EvaluationConfigurationError, evaluate_submission
from .models import Learner, MissionAttempt, SkillProgress, Submission
from .sandbox import SandboxExecutionError, SandboxUnavailable
from .serializers import get_learner_mission_state, profile_payload, serialize_mission

logger = logging.getLogger("netquest.grading")

REQUIRED_RESULT_KEYS = {"passed", "score", "feedback", "checks"}


class GradingRejected(Exception):
    """A terminal, non-retryable rejection (e.g. the mission re-locked)."""

    def __init__(self, message, status=400):
        super().__init__(message)
        self.message = message
        self.status = status


def _validate_result(result):
    if not isinstance(result, dict) or not REQUIRED_RESULT_KEYS.issubset(result):
        raise GradingRejected("The evaluator returned an incomplete result.", 502)
    feedback = result.get("feedback", [])
    checks = result.get("checks", [])
    if not isinstance(feedback, list) or not isinstance(checks, list):
        raise GradingRejected("The evaluator returned an invalid result.", 502)
    return {
        "score": max(0, min(100, int(result.get("score", 0)))),
        "passed": bool(result.get("passed")),
        "feedback": feedback,
        "checks": checks,
    }


def _finalize(learner, mission, code, graded):
    """Apply a graded result to the learner's attempt, XP, streak and skills.

    Serialized per learner by a row lock; completion and XP are awarded once.
    Returns the submit-response payload the frontend consumes.
    """
    score = graded["score"]
    passed = graded["passed"]

    with transaction.atomic():
        learner = Learner.objects.select_for_update().get(pk=learner.pk)
        _missions, _attempts, unlocked = get_learner_mission_state(learner)
        if mission.id not in unlocked:
            raise GradingRejected(
                "This mission is locked. Complete the previous mission first.", 403
            )

        attempt, _ = MissionAttempt.objects.select_for_update().get_or_create(
            learner=learner, mission=mission
        )
        was_completed = attempt.status == "completed"
        attempt.submitted_code = code
        attempt.attempts_count = min(attempt.attempts_count + 1, 32767)
        attempt.score = max(attempt.score, score)  # keep the best score
        attempt.feedback = graded["feedback"]
        attempt.check_results = graded["checks"]

        newly_awarded = 0
        if passed and not was_completed:
            attempt.status = "completed"
            newly_awarded = mission.xp_reward
            attempt.xp_awarded = newly_awarded
            attempt.completed_at = timezone.now()
            learner.total_xp = F("total_xp") + newly_awarded
            today = timezone.localdate()
            if learner.last_activity_date == today - timedelta(days=1):
                learner.current_streak += 1
            elif learner.last_activity_date != today:
                learner.current_streak = 1
            learner.longest_streak = max(learner.longest_streak, learner.current_streak)
            learner.last_activity_date = today
            learner.save(update_fields=[
                "total_xp", "current_streak", "longest_streak", "last_activity_date"
            ])
            learner.refresh_from_db(fields=["total_xp"])

            config = mission.evaluation_config or {}
            skill_slug = config.get("skill_slug", "python-fundamentals")
            skill_title = config.get("skill_title", "Python fundamentals")
            skill_gain = int(config.get("skill_gain", 10))
            skill, _ = SkillProgress.objects.get_or_create(
                learner=learner, slug=skill_slug, defaults={"title": skill_title, "score": 0}
            )
            skill.score = min(100, skill.score + max(0, min(25, skill_gain)))
            skill.save(update_fields=["score"])
        elif not was_completed:
            attempt.status = "in_progress"

        attempt.save()

    return {
        "passed": passed,
        "score": score,
        "feedback": graded["feedback"],
        "checks": graded["checks"],
        "xp_awarded": newly_awarded,
        "already_completed": was_completed,
        "attempts_count": attempt.attempts_count,
        "profile": profile_payload(learner),
        "mission": serialize_mission(mission, attempt, True),
    }


def _record_error(submission, message, status):
    submission.status = Submission.STATUS_ERROR
    submission.error_message = message
    submission.error_status = status
    submission.save(update_fields=["status", "error_message", "error_status", "updated_at"])


def record_failure(submission_id, message, status):
    """Mark a submission terminally failed by id (used when retries are exhausted)."""
    submission = Submission.objects.filter(pk=submission_id).first()
    if submission and submission.status != Submission.STATUS_DONE:
        _record_error(submission, message, status)


def grade_and_finalize(submission_id):
    """Grade one Submission end to end, recording its terminal state.

    Idempotent: a submission already in a terminal state is returned untouched.
    Known evaluation failures are recorded as a learner-facing error; unexpected
    failures are recorded generically and re-raised so the worker logs/alerts.
    """
    submission = (
        Submission.objects.select_related("learner", "mission", "mission__track")
        .get(pk=submission_id)
    )
    if submission.status in (Submission.STATUS_DONE, Submission.STATUS_ERROR):
        return submission

    submission.status = Submission.STATUS_RUNNING
    submission.save(update_fields=["status", "updated_at"])

    try:
        raw = evaluate_submission(submission.mission, submission.submitted_code)
        graded = _validate_result(raw)
        payload = _finalize(submission.learner, submission.mission, submission.submitted_code, graded)
    except SandboxUnavailable as exc:
        _record_error(submission, str(exc), 503)
        return submission
    except SandboxExecutionError as exc:
        _record_error(submission, str(exc), 422)
        return submission
    except EvaluationConfigurationError as exc:
        _record_error(submission, str(exc), 501)
        return submission
    except GradingRejected as exc:
        _record_error(submission, exc.message, exc.status)
        return submission
    except OperationalError:
        # Transient DB contention (e.g. SQLite write lock). Leave the row in its
        # running state and let the task retry — do NOT record a terminal error.
        logger.warning("Transient DB error grading submission %s; will retry", submission_id)
        raise
    except Exception:  # pragma: no cover - defensive
        logger.exception("Unexpected grading failure for submission %s", submission_id)
        _record_error(submission, "The evaluator hit an unexpected error. Try again.", 500)
        raise

    submission.status = Submission.STATUS_DONE
    submission.result = payload
    submission.save(update_fields=["status", "result", "updated_at"])
    return submission
