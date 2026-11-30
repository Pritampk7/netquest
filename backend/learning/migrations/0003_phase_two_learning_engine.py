from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("learning", "0002_learner_user_remove_mission_is_available")]

    operations = [
        migrations.AddField(
            model_name="mission",
            name="hint",
            field=models.TextField(blank=True),
        ),
        migrations.AddField(
            model_name="mission",
            name="sample_input",
            field=models.TextField(blank=True),
        ),
        migrations.AddField(
            model_name="mission",
            name="evaluation_config",
            field=models.JSONField(blank=True, default=dict),
        ),
        migrations.AddField(
            model_name="missionattempt",
            name="check_results",
            field=models.JSONField(blank=True, default=list),
        ),
    ]
