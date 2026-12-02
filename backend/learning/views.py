import json

from django.conf import settings
from django.contrib.auth import authenticate, get_user_model, login, logout
from django.contrib.auth.password_validation import validate_password
from django.core.cache import cache
from django.core.exceptions import ValidationError
from django.core.validators import validate_email
from django.db import IntegrityError, transaction
from django.http import HttpResponse, HttpResponseNotFound, JsonResponse, StreamingHttpResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.views.decorators.csrf import ensure_csrf_cookie
from django.views.decorators.http import require_GET, require_POST

from .git_levels import (
    GIT_LEVEL_IDS,
    GIT_LEVEL_XP,
    GIT_LEVELS,
    GIT_SKILL_SLUG,
    GIT_SKILL_TITLE,
    TOTAL_GIT_XP,
)
from .mentor import mentor_available, stream_mentor
from .models import (
    GitLevelCompletion,
    Learner,
    Mission,
    MissionAttempt,
    SkillProgress,
    Submission,
    Track,
)
from .rewards import grant_xp
from .serializers import (
    DEFAULT_SKILLS,
    get_learner_mission_state,
    profile_payload,
    serialize_mission,
    serialize_track,
    serialize_user,
)
from .tasks import grade_submission

User = get_user_model()


def api_error(message, status=400, **extra):
    return JsonResponse({"error": message, **extra}, status=status)


def require_authenticated(request):
    if not request.user.is_authenticated:
        return None, api_error("Please log in to continue.", 401)
    learner, _ = Learner.objects.get_or_create(
        user=request.user,
        defaults={"name": request.user.get_full_name().strip() or request.user.email or request.user.username},
    )
    return learner, None


@require_GET
@ensure_csrf_cookie
def csrf_token(request):
    from django.middleware.csrf import get_token
    return JsonResponse({"csrfToken": get_token(request)})


@require_GET
def auth_me(request):
    if not request.user.is_authenticated:
        return JsonResponse({"authenticated": False})
    learner, _ = Learner.objects.get_or_create(
        user=request.user,
        defaults={"name": request.user.get_full_name().strip() or request.user.email or request.user.username},
    )
    return JsonResponse({"authenticated": True, "user": serialize_user(request.user, learner)})


@require_POST
def register(request):
    try:
        payload = json.loads(request.body or "{}")
    except json.JSONDecodeError:
        return api_error("Request body must be valid JSON.")

    if not isinstance(payload, dict):
        return api_error("Request body must be a JSON object.")
    name = str(payload.get("name", "")).strip()
    email = str(payload.get("email", "")).strip().lower()
    password = payload.get("password", "")
    if not name or len(name) > 80:
        return api_error("Enter your name (up to 80 characters).")
    if len(email) > 150:
        return api_error("Use an email address with 150 characters or fewer.")
    try:
        validate_email(email)
    except ValidationError:
        return api_error("Enter a valid email address.")
    if not isinstance(password, str) or len(password) < 8:
        return api_error("Use a password with at least 8 characters.")
    if User.objects.filter(email__iexact=email).exists() or User.objects.filter(username__iexact=email).exists():
        return api_error("An account with this email already exists. Try logging in.", 409)

    user = User(username=email, email=email, first_name=name[:150])
    try:
        validate_password(password, user=user)
    except ValidationError as error:
        return api_error(" ".join(error.messages))

    try:
        with transaction.atomic():
            user.set_password(password)
            user.save()
            learner = Learner.objects.create(user=user, name=name)
            for slug, title in DEFAULT_SKILLS:
                SkillProgress.objects.create(learner=learner, slug=slug, title=title, score=0)
    except IntegrityError:
        return api_error("An account with this email already exists. Try logging in.", 409)
    login(request, user, backend="django.contrib.auth.backends.ModelBackend")
    return JsonResponse({"authenticated": True, "user": serialize_user(user, learner)}, status=201)


@require_POST
def login_view(request):
    try:
        payload = json.loads(request.body or "{}")
    except json.JSONDecodeError:
        return api_error("Request body must be valid JSON.")
    if not isinstance(payload, dict):
        return api_error("Request body must be a JSON object.")
    email = str(payload.get("email", "")).strip().lower()
    password = payload.get("password", "")
    if not email or not isinstance(password, str):
        return api_error("Enter your email and password.")
    user_record = User.objects.filter(email__iexact=email, is_active=True).first()
    user = authenticate(request, username=user_record.username, password=password) if user_record else None
    if user is None:
        return api_error("Email or password is incorrect.", 401)
    login(request, user)
    learner, _ = Learner.objects.get_or_create(
        user=user,
        defaults={"name": user.get_full_name().strip() or user.email or user.username},
    )
    return JsonResponse({"authenticated": True, "user": serialize_user(user, learner)})


@require_POST
def logout_view(request):
    logout(request)
    return JsonResponse({"authenticated": False})


@require_GET
def health(_request):
    return JsonResponse({"status": "ok", "service": "netquest-api"})


@require_GET
def dashboard(request):
    learner, error = require_authenticated(request)
    if error:
        return error

    missions, attempts, unlocked = get_learner_mission_state(learner)
    tracks = list(Track.objects.prefetch_related("missions").all())
    track_data = [serialize_track(track, attempts, unlocked) for track in tracks]
    completed_ids = {
        mission_id for mission_id, attempt in attempts.items()
        if attempt.status == "completed"
    }
    next_mission = next(
        (mission for mission in missions if mission.id in unlocked and mission.id not in completed_ids),
        None,
    )
    completed_count = len(completed_ids)
    total_missions = len(missions)

    saved_skills = {item.slug: item for item in learner.skills.all()}
    skills = [
        {"slug": slug, "title": title, "score": saved_skills[slug].score if slug in saved_skills else 0}
        for slug, title in DEFAULT_SKILLS
    ]

    leaderboard = [
        {
            "rank": index,
            "name": item.name,
            "xp": item.total_xp,
            "level": max(1, item.total_xp // 250 + 1),
            "is_current_user": item.id == learner.id,
        }
        for index, item in enumerate(
            Learner.objects.filter(user__isnull=False).order_by("-total_xp", "created_at", "id")[:10],
            start=1,
        )
    ]

    return JsonResponse({
        "profile": profile_payload(learner),
        "user": serialize_user(request.user, learner),
        "stats": {
            "completed_missions": completed_count,
            "total_missions": total_missions,
            "overall_progress": round((completed_count / total_missions) * 100) if total_missions else 0,
        },
        "tracks": track_data,
        "today_mission": serialize_mission(next_mission, attempts.get(next_mission.id), True) if next_mission else None,
        "skills": skills,
        "leaderboard": leaderboard,
    })


@require_GET
def mission_detail(request, slug):
    learner, error = require_authenticated(request)
    if error:
        return error
    mission = get_object_or_404(Mission.objects.select_related("track"), slug=slug)
    _, attempts, unlocked = get_learner_mission_state(learner)
    if mission.id not in unlocked:
        return api_error("This mission is locked. Complete the previous mission first.", 403)
    attempt = attempts.get(mission.id)
    return JsonResponse({
        **serialize_mission(mission, attempt, True),
        "track": {"slug": mission.track.slug, "title": mission.track.title, "level": mission.track.level},
        "lesson": mission.lesson,
        "challenge": mission.challenge,
        "starter_code": mission.starter_code,
        "hint": mission.hint,
        "sample_input": mission.sample_input,
        "last_feedback": attempt.feedback if attempt else [],
        "last_checks": attempt.check_results if attempt else [],
        "last_score": attempt.score if attempt else None,
        "task_type": mission.task_type,
        "editor_language": "yaml" if mission.task_type == "ansible_playbook" else "python",
        # Only public rubric labels/points are sent to the browser. The private
        # test inputs and expected outputs stay in evaluation_config on the server.
        "evaluation_criteria": mission.evaluation_config.get("criteria", []),
        "evaluation_mode": "yaml_structure" if mission.task_type == "ansible_playbook" else "isolated_python_tests",
        # Lets the frontend show the AI mentor panel only when it is enabled.
        "mentor_enabled": mentor_available(),
    })


def _owned_submission(request, submission_id):
    """Fetch a submission that belongs to the requester, or an error response."""
    learner, error = require_authenticated(request)
    if error:
        return None, error
    submission = Submission.objects.filter(pk=submission_id, learner=learner).first()
    if submission is None:
        return None, api_error("Submission not found.", 404)
    return submission, None


def _poll_payload(submission):
    """The body the frontend polls for; carries the full result once graded."""
    data = {"submission_id": submission.id, "status": submission.status}
    if submission.status == Submission.STATUS_DONE:
        data["result"] = submission.result
    elif submission.status == Submission.STATUS_ERROR:
        data["error"] = submission.error_message
        data["error_status"] = submission.error_status
    return data


@require_POST
def submit_mission(request, slug):
    """Enqueue a submission for grading and return a job the client can poll.

    In eager mode (no broker) the grade runs inline and the terminal result is
    returned immediately — the frontend handles both shapes without changing UI.
    """
    learner, error = require_authenticated(request)
    if error:
        return error
    try:
        payload = json.loads(request.body or "{}")
    except json.JSONDecodeError:
        return api_error("Request body must be valid JSON.")

    if not isinstance(payload, dict):
        return api_error("Request body must be a JSON object.")
    code = payload.get("code", payload.get("submission", ""))
    if not isinstance(code, str) or not code.strip():
        return api_error("Add your solution before submitting.")
    if len(code.encode("utf-8")) > 30_000:
        return api_error("Keep your submission under 30 KB.")

    mission = get_object_or_404(Mission.objects.select_related("track"), slug=slug)
    # Reject locked submissions before queuing any evaluator work. The lock is
    # re-checked under the transaction when the grade is finalized.
    _, _, preflight_unlocked = get_learner_mission_state(learner)
    if mission.id not in preflight_unlocked:
        return api_error("This mission is locked. Complete the previous mission first.", 403)

    # One in-flight submission per mission protects the evaluator from a
    # submit-spam loop and keeps the queue honest.
    inflight = Submission.objects.filter(
        learner=learner,
        mission=mission,
        status__in=[Submission.STATUS_QUEUED, Submission.STATUS_RUNNING],
    ).count()
    if inflight >= settings.NETQUEST_MAX_INFLIGHT_PER_MISSION:
        return api_error(
            "A submission for this mission is already being graded. Hang tight for the result.",
            429,
        )

    submission = Submission.objects.create(
        learner=learner,
        mission=mission,
        submitted_code=code,
        status=Submission.STATUS_QUEUED,
    )

    if settings.CELERY_TASK_ALWAYS_EAGER:
        # Grade inline (local dev / no broker). Errors are recorded on the row;
        # an unexpected failure is swallowed here because the row already carries
        # a learner-facing message.
        from .grading import grade_and_finalize

        try:
            grade_and_finalize(submission.id)
        except Exception:  # pragma: no cover - recorded on the row already
            pass
        submission.refresh_from_db()
        if submission.status == Submission.STATUS_ERROR:
            return api_error(
                submission.error_message or "Grading failed.",
                submission.error_status or 500,
                submission_id=submission.id,
            )
        return JsonResponse(_poll_payload(submission))

    # Async: hand off to a worker and let the client poll the status endpoint.
    grade_submission.delay(submission.id)
    return JsonResponse(
        {"submission_id": submission.id, "status": submission.status}, status=202
    )


@require_GET
def submission_status(request, submission_id):
    """Poll a submission's grading state and, once done, its full result."""
    submission, error = _owned_submission(request, submission_id)
    if error:
        return error
    return JsonResponse(_poll_payload(submission))


def _mentor_within_daily_limit(learner):
    """Soft per-learner daily cap on mentor requests to bound cost."""
    limit = settings.NETQUEST_MENTOR_DAILY_LIMIT
    if limit <= 0:
        return True
    key = f"mentor:{learner.id}:{timezone.localdate().isoformat()}"
    used = cache.get(key, 0)
    if used >= limit:
        return False
    # Count this request; expire the counter after a day.
    try:
        cache.set(key, used + 1, 60 * 60 * 24)
    except Exception:  # pragma: no cover - cache is best-effort
        pass
    return True


@require_POST
def mission_mentor(request, slug):
    """Stream AI-mentor coaching for a learner's submission (Server-Sent Events).

    Optional feature: returns 503 when no ANTHROPIC_API_KEY is configured, so the
    deterministic evaluator feedback always stands on its own.
    """
    learner, error = require_authenticated(request)
    if error:
        return error
    if not mentor_available():
        return api_error("The AI mentor is not enabled on this server.", 503)

    try:
        payload = json.loads(request.body or "{}")
    except json.JSONDecodeError:
        return api_error("Request body must be valid JSON.")
    if not isinstance(payload, dict):
        return api_error("Request body must be a JSON object.")

    mode = payload.get("mode", "hint")
    if mode not in ("hint", "review"):
        return api_error("mode must be 'hint' or 'review'.")
    code = payload.get("code", "")
    if not isinstance(code, str) or not code.strip():
        return api_error("Add some code before asking the mentor.")
    if len(code.encode("utf-8")) > 30_000:
        return api_error("Keep your submission under 30 KB.")

    if not _mentor_within_daily_limit(learner):
        return api_error("You've reached today's mentor limit. Try again tomorrow.", 429)

    mission = get_object_or_404(Mission.objects.select_related("track"), slug=slug)
    attempt = MissionAttempt.objects.filter(learner=learner, mission=mission).first()
    checks = attempt.check_results if attempt else []

    def event_stream():
        try:
            for chunk in stream_mentor(mission, code, checks, mode):
                yield f"data: {json.dumps({'type': 'delta', 'text': chunk})}\n\n"
            yield f"data: {json.dumps({'type': 'done'})}\n\n"
        except Exception:  # pragma: no cover - upstream/model failure
            import logging

            logging.getLogger("netquest.mentor").exception("Mentor stream failed")
            yield f"data: {json.dumps({'type': 'error', 'message': 'The mentor is unavailable right now. Please try again.'})}\n\n"

    response = StreamingHttpResponse(event_stream(), content_type="text/event-stream")
    response["Cache-Control"] = "no-cache"
    response["X-Accel-Buffering"] = "no"  # disable proxy buffering so tokens flow live
    return response



def _git_progress_payload(learner):
    ids = list(
        GitLevelCompletion.objects.filter(learner=learner).values_list("level_id", flat=True)
    )
    return {
        "completed_level_ids": ids,
        "earned_xp": sum(GIT_LEVEL_XP.get(i, 0) for i in ids),
        "total_xp": TOTAL_GIT_XP,
        "total_levels": len(GIT_LEVELS),
    }


@require_GET
def git_progress(request):
    """Which Git-track levels this learner has completed (server source of truth)."""
    learner, error = require_authenticated(request)
    if error:
        return error
    return JsonResponse(_git_progress_payload(learner))


@require_POST
def git_complete(request):
    """Record a completed Git level and award its XP once (counts on the dashboard)."""
    learner, error = require_authenticated(request)
    if error:
        return error
    try:
        payload = json.loads(request.body or "{}")
    except json.JSONDecodeError:
        return api_error("Request body must be valid JSON.")
    level_id = payload.get("level_id") if isinstance(payload, dict) else None
    if level_id not in GIT_LEVEL_IDS:
        return api_error("Unknown Git level.", 404)

    _completion, created = GitLevelCompletion.objects.get_or_create(
        learner=learner, level_id=level_id, defaults={"xp_awarded": GIT_LEVEL_XP[level_id]}
    )

    awarded = 0
    if created:
        awarded = GIT_LEVEL_XP[level_id]
        grant_xp(learner.id, awarded)
        # Version-control skill mastery tracks how much of the track is done.
        done = GitLevelCompletion.objects.filter(learner=learner).count()
        skill, _ = SkillProgress.objects.get_or_create(
            learner=learner, slug=GIT_SKILL_SLUG, defaults={"title": GIT_SKILL_TITLE, "score": 0}
        )
        skill.score = min(100, round(done / len(GIT_LEVELS) * 100))
        skill.save(update_fields=["score"])

    fresh = Learner.objects.get(pk=learner.id)
    return JsonResponse({
        "xp_awarded": awarded,
        "already_completed": not created,
        "profile": profile_payload(fresh),
        "progress": _git_progress_payload(fresh),
    })


def spa_index(request):
    """Serve the built React SPA's index.html for any non-API client route.

    WhiteNoise serves the hashed assets and the root index; this view backs deep
    links (e.g. /mission/foo) so a refresh or shared link loads the app.
    """
    index = settings.FRONTEND_DIST / "index.html"
    if index.exists():
        return HttpResponse(index.read_bytes(), content_type="text/html; charset=utf-8")
    return HttpResponseNotFound(
        "The frontend has not been built. Run 'npm run build' in frontend/ "
        "(or deploy the production image)."
    )
