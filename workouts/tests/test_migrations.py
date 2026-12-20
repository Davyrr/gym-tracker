"""The 0003 migration must cope with workouts that existed before it."""

import pytest
from django.db import connection
from django.db.migrations.executor import MigrationExecutor

BEFORE = [("workouts", "0002_seed_exercise_library")]
AFTER = [("workouts", "0003_workout_start_and_finish_times")]


@pytest.mark.django_db(transaction=True)
def test_existing_workouts_are_closed_by_migration(django_user_model):
    executor = MigrationExecutor(connection)
    executor.migrate(BEFORE)
    old_apps = executor.loader.project_state(BEFORE).apps
    user = old_apps.get_model("auth", "User").objects.create(username="old")
    OldWorkout = old_apps.get_model("workouts", "Workout")
    OldWorkout.objects.create(user_id=user.id)
    OldWorkout.objects.create(user_id=user.id)

    executor = MigrationExecutor(connection)
    executor.loader.build_graph()
    executor.migrate(AFTER)
    new_apps = executor.loader.project_state(AFTER).apps
    workouts = new_apps.get_model("workouts", "Workout").objects.all()

    assert workouts.count() == 2
    assert all(w.finished_at == w.created_at == w.started_at for w in workouts)

    # Leave the database fully migrated for the other tests.
    executor = MigrationExecutor(connection)
    executor.loader.build_graph()
    executor.migrate(executor.loader.graph.leaf_nodes())
