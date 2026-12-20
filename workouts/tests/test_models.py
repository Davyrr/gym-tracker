from datetime import timedelta
from decimal import Decimal

import pytest
from django.db import IntegrityError

from workouts.exercise_library import EXERCISES
from workouts.models import Exercise, Workout, WorkoutSet


@pytest.fixture
def bench(db):
    return Exercise.objects.get(name="Bench Press", owner=None)


@pytest.fixture
def workout(user):
    return Workout.objects.create(user=user)


def test_exercise_library_is_seeded(db):
    assert Exercise.objects.filter(owner=None).count() == len(EXERCISES)
    assert len(EXERCISES) >= 50


def test_builtin_exercise_names_are_unique(db):
    with pytest.raises(IntegrityError):
        Exercise.objects.create(name="Bench Press", muscle_group="chest")


def test_custom_exercise_visible_only_to_owner(user, other_user):
    custom = Exercise.objects.create(name="Zercher Squat", muscle_group="quads", owner=user)

    assert custom in Exercise.objects.available_to(user)
    assert custom not in Exercise.objects.available_to(other_user)
    assert custom.is_custom


def test_two_users_can_have_custom_exercises_with_same_name(user, other_user):
    Exercise.objects.create(name="My Curl", muscle_group="biceps", owner=user)
    Exercise.objects.create(name="My Curl", muscle_group="biceps", owner=other_user)
    assert Exercise.objects.filter(name="My Curl").count() == 2


@pytest.mark.parametrize(
    ("weight", "reps", "expected"),
    [
        ("100", 1, "100"),  # a single is its own 1RM
        ("100", 5, "116.7"),  # 100 × (1 + 5/30)
        ("80", 10, "106.7"),
        ("0", 12, "0.0"),  # bodyweight
    ],
)
def test_estimated_1rm_uses_epley(workout, bench, weight, reps, expected):
    s = WorkoutSet(workout=workout, exercise=bench, weight_kg=Decimal(weight), reps=reps)
    assert s.estimated_1rm == Decimal(expected)


def test_workout_total_volume(workout, bench):
    WorkoutSet.objects.create(workout=workout, exercise=bench, weight_kg=Decimal("100"), reps=5)
    WorkoutSet.objects.create(workout=workout, exercise=bench, weight_kg=Decimal("80"), reps=8)
    assert workout.total_volume == Decimal("1140")


def test_new_workout_is_active(workout):
    assert workout.is_active
    assert workout.duration is None


def test_finish_sets_duration(workout):
    workout.finish(at=workout.started_at + timedelta(minutes=55))
    workout.refresh_from_db()
    assert not workout.is_active
    assert workout.duration == timedelta(minutes=55)


def test_only_one_active_workout_per_user(workout, user):
    with pytest.raises(IntegrityError):
        Workout.objects.create(user=user)


def test_new_workout_allowed_after_finishing(workout, user):
    workout.finish()
    assert Workout.objects.create(user=user).is_active


def test_other_users_can_have_their_own_active_workout(workout, other_user):
    assert Workout.objects.create(user=other_user).is_active


def test_cannot_finish_before_starting(workout):
    workout.finished_at = workout.started_at - timedelta(seconds=1)
    with pytest.raises(IntegrityError):
        workout.save()
