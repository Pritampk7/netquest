"""Shared XP + streak granting, used anywhere a learner earns XP.

Serialized per learner by a row lock. The streak rule is idempotent for a second
activity on the same day, so earning XP from several sources in one day is safe.
"""
from datetime import timedelta

from django.db import transaction
from django.db.models import F
from django.utils import timezone

from .models import Learner


def grant_xp(learner_id, amount):
    """Add `amount` XP to a learner and roll their daily streak forward."""
    with transaction.atomic():
        learner = Learner.objects.select_for_update().get(pk=learner_id)
        learner.total_xp = F("total_xp") + amount
        today = timezone.localdate()
        if learner.last_activity_date == today - timedelta(days=1):
            learner.current_streak += 1
        elif learner.last_activity_date != today:
            learner.current_streak = 1
        learner.longest_streak = max(learner.longest_streak, learner.current_streak)
        learner.last_activity_date = today
        learner.save(
            update_fields=["total_xp", "current_streak", "longest_streak", "last_activity_date"]
        )
        learner.refresh_from_db()
    return learner
