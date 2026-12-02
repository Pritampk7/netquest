from .models import Mission, MissionAttempt

# Skills every learner starts with; also used to seed a new account.
DEFAULT_SKILLS = [
    ("python-fundamentals", "Python fundamentals"),
    ("networking", "Networking"),
    ("network-automation", "Network automation"),
    ("ansible", "Ansible"),
    ("version-control", "Version control (Git)"),
]

XP_PER_LEVEL = 250


def serialize_user(user, learner=None):
    from .models import Learner

    if learner is None:
        learner = Learner.objects.filter(user=user).first()
    display_name = learner.name if learner else (user.get_full_name().strip() or user.email or user.username)
    return {
        "id": user.id,
        "name": display_name,
        "email": user.email,
        "initials": "".join(part[0] for part in display_name.split()[:2]).upper() or "NQ",
    }


def profile_payload(learner):
    return {
        "name": learner.name,
        "total_xp": learner.total_xp,
        "current_streak": learner.current_streak,
        "longest_streak": learner.longest_streak,
        "rank": "Network Explorer",
        "level": max(1, learner.total_xp // XP_PER_LEVEL + 1),
        "xp_to_next_level": XP_PER_LEVEL - (learner.total_xp % XP_PER_LEVEL),
    }


def serialize_mission(mission, attempt=None, unlocked=False):
    if attempt and attempt.status == "completed":
        status = "completed"
    else:
        status = "available" if unlocked else "locked"
    return {
        "id": mission.id,
        "slug": mission.slug,
        "day_number": mission.day_number,
        "title": mission.title,
        "summary": mission.summary,
        "duration_minutes": mission.duration_minutes,
        "xp_reward": mission.xp_reward,
        "task_type": mission.task_type,
        "editor_language": "yaml" if mission.task_type == "ansible_playbook" else "python",
        "track_level": mission.track.level,
        "status": status,
        "score": attempt.score if attempt else 0,
        "xp_awarded": attempt.xp_awarded if attempt else 0,
        "attempts_count": attempt.attempts_count if attempt else 0,
    }


def get_learner_mission_state(learner):
    """Return per-learner attempts and unlock state in curriculum order."""
    missions = list(Mission.objects.select_related("track").order_by("track__order", "day_number", "id"))
    attempts = {
        attempt.mission_id: attempt
        for attempt in MissionAttempt.objects.filter(learner=learner)
    }
    unlocked = set()
    previous_completed = True
    for mission in missions:
        if previous_completed:
            unlocked.add(mission.id)
        attempt = attempts.get(mission.id)
        previous_completed = bool(attempt and attempt.status == "completed")
    return missions, attempts, unlocked


def serialize_track(track, attempts, unlocked):
    missions = list(track.missions.all())
    completed = sum(
        1 for mission in missions
        if attempts.get(mission.id) and attempts[mission.id].status == "completed"
    )
    return {
        "slug": track.slug,
        "title": track.title,
        "subtitle": track.subtitle,
        "description": track.description,
        "level": track.level,
        "order": track.order,
        "estimated_days": track.estimated_days,
        "icon": track.icon,
        "completed_count": completed,
        "mission_count": len(missions),
        "progress": round((completed / len(missions)) * 100) if missions else 0,
        "missions": [
            serialize_mission(mission, attempts.get(mission.id), mission.id in unlocked)
            for mission in missions
        ],
    }
