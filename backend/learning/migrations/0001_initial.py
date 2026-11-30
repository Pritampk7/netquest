from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    initial = True
    dependencies = []
    operations = [
        migrations.CreateModel(
            name="Learner",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("name", models.CharField(default="Network Explorer", max_length=80)),
                ("total_xp", models.PositiveIntegerField(default=0)),
                ("current_streak", models.PositiveIntegerField(default=0)),
                ("longest_streak", models.PositiveIntegerField(default=0)),
                ("last_activity_date", models.DateField(blank=True, null=True)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
            ],
        ),
        migrations.CreateModel(
            name="Track",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("slug", models.SlugField(unique=True)),
                ("title", models.CharField(max_length=120)),
                ("subtitle", models.CharField(blank=True, max_length=180)),
                ("description", models.TextField(blank=True)),
                ("level", models.CharField(choices=[("beginner", "Beginner"), ("intermediate", "Intermediate"), ("advanced", "Advanced")], max_length=20)),
                ("order", models.PositiveSmallIntegerField(default=0)),
                ("estimated_days", models.PositiveSmallIntegerField(default=7)),
                ("icon", models.CharField(default="network", max_length=32)),
            ],
            options={"ordering": ["order"]},
        ),
        migrations.CreateModel(
            name="Mission",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("slug", models.SlugField(unique=True)),
                ("day_number", models.PositiveSmallIntegerField()),
                ("title", models.CharField(max_length=140)),
                ("summary", models.CharField(max_length=240)),
                ("lesson", models.TextField(blank=True)),
                ("challenge", models.TextField(blank=True)),
                ("starter_code", models.TextField(blank=True)),
                ("task_type", models.CharField(default="concept", max_length=40)),
                ("xp_reward", models.PositiveSmallIntegerField(default=50)),
                ("duration_minutes", models.PositiveSmallIntegerField(default=10)),
                ("is_available", models.BooleanField(default=False)),
                ("track", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="missions", to="learning.track")),
            ],
            options={"ordering": ["track__order", "day_number"]},
        ),
        migrations.CreateModel(
            name="MissionAttempt",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("submitted_code", models.TextField(blank=True)),
                ("status", models.CharField(default="in_progress", max_length=20)),
                ("score", models.PositiveSmallIntegerField(default=0)),
                ("feedback", models.JSONField(blank=True, default=list)),
                ("attempts_count", models.PositiveSmallIntegerField(default=0)),
                ("xp_awarded", models.PositiveSmallIntegerField(default=0)),
                ("completed_at", models.DateTimeField(blank=True, null=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                ("learner", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="attempts", to="learning.learner")),
                ("mission", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="attempts", to="learning.mission")),
            ],
        ),
        migrations.AddConstraint(
            model_name="missionattempt",
            constraint=models.UniqueConstraint(fields=("learner", "mission"), name="unique_learner_mission_attempt"),
        ),
        migrations.CreateModel(
            name="SkillProgress",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("slug", models.SlugField()),
                ("title", models.CharField(max_length=100)),
                ("score", models.PositiveSmallIntegerField(default=0)),
                ("learner", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="skills", to="learning.learner")),
            ],
            options={"ordering": ["title"]},
        ),
        migrations.AddConstraint(
            model_name="skillprogress",
            constraint=models.UniqueConstraint(fields=("learner", "slug"), name="unique_learner_skill"),
        ),
    ]
