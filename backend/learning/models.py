from django.conf import settings
from django.db import models


class Learner(models.Model):
    # Nullable only to keep databases created by the original single-user demo
    # migratable. New learner profiles are always linked to an authenticated user.
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        related_name="learner_profile",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
    )
    name = models.CharField(max_length=80, default="Network Explorer")
    total_xp = models.PositiveIntegerField(default=0)
    current_streak = models.PositiveIntegerField(default=0)
    longest_streak = models.PositiveIntegerField(default=0)
    last_activity_date = models.DateField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.name


class Track(models.Model):
    LEVEL_CHOICES = [
        ("beginner", "Beginner"),
        ("intermediate", "Intermediate"),
        ("advanced", "Advanced"),
    ]
    slug = models.SlugField(unique=True)
    title = models.CharField(max_length=120)
    subtitle = models.CharField(max_length=180, blank=True)
    description = models.TextField(blank=True)
    level = models.CharField(max_length=20, choices=LEVEL_CHOICES)
    order = models.PositiveSmallIntegerField(default=0)
    estimated_days = models.PositiveSmallIntegerField(default=7)
    icon = models.CharField(max_length=32, default="network")

    class Meta:
        ordering = ["order"]

    def __str__(self):
        return self.title


class Mission(models.Model):
    track = models.ForeignKey(Track, related_name="missions", on_delete=models.CASCADE)
    slug = models.SlugField(unique=True)
    day_number = models.PositiveSmallIntegerField()
    title = models.CharField(max_length=140)
    summary = models.CharField(max_length=240)
    lesson = models.TextField(blank=True)
    challenge = models.TextField(blank=True)
    starter_code = models.TextField(blank=True)
    hint = models.TextField(blank=True)
    sample_input = models.TextField(blank=True)
    task_type = models.CharField(max_length=40, default="concept")
    # Private grader configuration. Do not serialize this field to the browser:
    # it can contain hidden test inputs and expected outputs.
    evaluation_config = models.JSONField(default=dict, blank=True)
    xp_reward = models.PositiveSmallIntegerField(default=50)
    duration_minutes = models.PositiveSmallIntegerField(default=10)

    class Meta:
        ordering = ["track__order", "day_number"]

    def __str__(self):
        return f"{self.track.title} · Day {self.day_number}: {self.title}"


class MissionAttempt(models.Model):
    learner = models.ForeignKey(Learner, related_name="attempts", on_delete=models.CASCADE)
    mission = models.ForeignKey(Mission, related_name="attempts", on_delete=models.CASCADE)
    submitted_code = models.TextField(blank=True)
    status = models.CharField(max_length=20, default="in_progress")
    score = models.PositiveSmallIntegerField(default=0)
    feedback = models.JSONField(default=list, blank=True)
    check_results = models.JSONField(default=list, blank=True)
    attempts_count = models.PositiveSmallIntegerField(default=0)
    xp_awarded = models.PositiveSmallIntegerField(default=0)
    completed_at = models.DateTimeField(null=True, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["learner", "mission"], name="unique_learner_mission_attempt")
        ]


class Submission(models.Model):
    """Append-only record of one grading job.

    Separate from MissionAttempt (which holds the per-learner/mission aggregate
    the dashboard reads): this is the history of every individual submission and
    its grading lifecycle, so the queue, polling and analytics all have a durable
    row to read and write.
    """

    STATUS_QUEUED = "queued"
    STATUS_RUNNING = "running"
    STATUS_DONE = "done"
    STATUS_ERROR = "error"
    STATUS_CHOICES = [
        (STATUS_QUEUED, "Queued"),
        (STATUS_RUNNING, "Running"),
        (STATUS_DONE, "Done"),
        (STATUS_ERROR, "Error"),
    ]

    learner = models.ForeignKey(Learner, related_name="submissions", on_delete=models.CASCADE)
    mission = models.ForeignKey(Mission, related_name="submissions", on_delete=models.CASCADE)
    submitted_code = models.TextField(blank=True)
    status = models.CharField(max_length=12, choices=STATUS_CHOICES, default=STATUS_QUEUED)
    # The full grade payload (same shape the submit endpoint returns) once done.
    result = models.JSONField(default=dict, blank=True)
    # A learner-facing message when status is error (evaluator unavailable, etc.).
    error_message = models.TextField(blank=True)
    # HTTP status the error maps to, so the poll endpoint can echo it.
    error_status = models.PositiveSmallIntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["learner", "mission", "status"]),
            models.Index(fields=["status", "created_at"]),
        ]

    def __str__(self):
        return f"Submission #{self.pk} · {self.mission_id} · {self.status}"


class GitLevelCompletion(models.Model):
    """One completed level of the gamified Git track. XP is awarded once per
    (learner, level); the unique constraint makes re-completes idempotent."""

    learner = models.ForeignKey(Learner, related_name="git_completions", on_delete=models.CASCADE)
    level_id = models.CharField(max_length=64)
    xp_awarded = models.PositiveSmallIntegerField(default=0)
    completed_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["learner", "level_id"], name="unique_learner_git_level")
        ]

    def __str__(self):
        return f"{self.learner_id} · git:{self.level_id}"


class SkillProgress(models.Model):
    learner = models.ForeignKey(Learner, related_name="skills", on_delete=models.CASCADE)
    slug = models.SlugField()
    title = models.CharField(max_length=100)
    score = models.PositiveSmallIntegerField(default=0)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["learner", "slug"], name="unique_learner_skill")
        ]
        ordering = ["title"]
