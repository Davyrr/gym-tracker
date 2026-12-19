from django.db import migrations

from workouts.exercise_library import EXERCISES


def seed_exercises(apps, schema_editor):
    Exercise = apps.get_model("workouts", "Exercise")
    for name, muscle_group, equipment in EXERCISES:
        # get_or_create keeps this idempotent if the library grows later.
        Exercise.objects.get_or_create(
            name=name,
            owner=None,
            defaults={"muscle_group": muscle_group, "equipment": equipment},
        )


def remove_exercises(apps, schema_editor):
    Exercise = apps.get_model("workouts", "Exercise")
    Exercise.objects.filter(owner=None, name__in=[e[0] for e in EXERCISES]).delete()


class Migration(migrations.Migration):
    dependencies = [
        ("workouts", "0001_initial"),
    ]

    operations = [
        migrations.RunPython(seed_exercises, remove_exercises),
    ]
