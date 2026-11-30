from django.contrib import admin
from .models import Learner, Mission, MissionAttempt, SkillProgress, Track


@admin.register(Learner)
class LearnerAdmin(admin.ModelAdmin):
    list_display = ("name", "user", "total_xp", "current_streak", "created_at")
    search_fields = ("name", "user__email", "user__username")


@admin.register(Track)
class TrackAdmin(admin.ModelAdmin):
    list_display = ("title", "level", "order")
    ordering = ("order",)


@admin.register(Mission)
class MissionAdmin(admin.ModelAdmin):
    list_display = ("title", "track", "day_number", "task_type", "xp_reward")
    list_filter = ("track", "task_type")
    search_fields = ("title", "slug")


admin.site.register(MissionAttempt)
admin.site.register(SkillProgress)
