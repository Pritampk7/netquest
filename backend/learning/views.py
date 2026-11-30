import json
from datetime import timedelta

from django.contrib.auth import authenticate, get_user_model, login, logout
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.validators import validate_email
from django.db import IntegrityError, transaction
from django.db.models import F
from django.http import JsonResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.views.decorators.csrf import ensure_csrf_cookie
from django.views.decorators.http import require_GET, require_POST

from .evaluators import EvaluationConfigurationError, evaluate_submission
from .sandbox import SandboxExecutionError, SandboxUnavailable
from .models import Learner, Mission, MissionAttempt, SkillProgress, Track
from .serializers import get_learner_mission_state, serialize_mission, serialize_track

User = get_user_model()
DEFAULT_SKILLS = [
    ("python-fundamentals", "Python fundamentals"),
    ("networking", "Networking"),
    ("network-automation", "Network automation"),
    ("ansible", "Ansible"),
]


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


def serialize_user(user, learner=None):
    if learner is None:
        learner = Learner.objects.filter(user=user).first()
    return {
        "id": user.id,
        "name": learner.name if learner else (user.get_full_name().strip() or user.email or user.username),
        "email": user.email,
        "initials": "".join(part[0] for part in (learner.name if learner else user.get_full_name()).split()[:2]).upper() or "NQ",
    }


def profile_payload(learner):
    return {
        "name": learner.name,
        "total_xp": learner.total_xp,
        "current_streak": learner.current_streak,
        "longest_streak": learner.longest_streak,
        "rank": "Network Explorer",
        "level": max(1, learner.total_xp // 250 + 1),
        "xp_to_next_level": 250 - (learner.total_xp % 250),
    }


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
    })


@require_POST
def submit_mission(request, slug):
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
    # Reject locked submissions before spending evaluator resources. The lock
    # state is checked again under the transaction after the evaluator returns.
    _, _, preflight_unlocked = get_learner_mission_state(learner)
    if mission.id not in preflight_unlocked:
        return api_error("This mission is locked. Complete the previous mission first.", 403)

    # Evaluate before opening the transaction. The evaluator is an isolated
    # worker for Python or a safe YAML parser for Ansible; the Django process
    # never executes learner Python code.
    try:
        result = evaluate_submission(mission, code)
    except SandboxUnavailable as exc:
        return api_error(str(exc), 503)
    except SandboxExecutionError as exc:
        return api_error(str(exc), 422)
    except EvaluationConfigurationError as exc:
        return api_error(str(exc), 501)

    required_result_keys = {"passed", "score", "feedback", "checks"}
    if not isinstance(result, dict) or not required_result_keys.issubset(result):
        return api_error("The evaluator returned an incomplete result.", 502)

    score = max(0, min(100, int(result.get("score", 0))))
    passed = bool(result.get("passed"))
    feedback = result.get("feedback", [])
    checks = result.get("checks", [])
    if not isinstance(feedback, list) or not isinstance(checks, list):
        return api_error("The evaluator returned an invalid result.", 502)

    # Locking the learner row serializes completion requests for this learner.
    # The unique learner/mission constraint is a second line of protection.
    with transaction.atomic():
        learner = Learner.objects.select_for_update().get(pk=learner.pk)
        missions, attempts, unlocked = get_learner_mission_state(learner)
        if mission.id not in unlocked:
            return api_error("This mission is locked. Complete the previous mission first.", 403)

        attempt, _ = MissionAttempt.objects.select_for_update().get_or_create(
            learner=learner,
            mission=mission,
        )
        was_completed = attempt.status == "completed"
        attempt.submitted_code = code
        attempt.attempts_count = min(attempt.attempts_count + 1, 32767)
        # Retain the best score across attempts. Completion and XP are one-time.
        attempt.score = max(attempt.score, score)
        attempt.feedback = feedback
        attempt.check_results = checks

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
                learner=learner,
                slug=skill_slug,
                defaults={"title": skill_title, "score": 0},
            )
            skill.score = min(100, skill.score + max(0, min(25, skill_gain)))
            skill.save(update_fields=["score"])
        elif not was_completed:
            attempt.status = "in_progress"

        attempt.save()

    return JsonResponse({
        "passed": passed,
        "score": score,
        "feedback": feedback,
        "checks": checks,
        "xp_awarded": newly_awarded,
        "already_completed": was_completed,
        "attempts_count": attempt.attempts_count,
        "profile": profile_payload(learner),
        "mission": serialize_mission(mission, attempt, True),
    })

