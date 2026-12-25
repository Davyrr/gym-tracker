from datetime import timedelta
from decimal import Decimal

import pytest
from django.urls import reverse
from django.utils import timezone

from workouts.models import Exercise, ExerciseSettings, Workout, WorkoutSet


def url(exercise, **params):
    return reverse("api-exercise-suggestion", kwargs={"pk": exercise.id}, query=params)


def log(user, exercise, *sets, days_ago):
    """A finished workout: log(user, bench, ("80", 12), ("80", 11), days_ago=3)."""
    started = timezone.now() - timedelta(days=days_ago)
    workout = Workout.objects.create(
        user=user, started_at=started, finished_at=started + timedelta(hours=1)
    )
    add_sets(workout, exercise, *sets)
    return workout


def add_sets(workout, exercise, *sets):
    for order, (weight, reps) in enumerate(sets, start=1):
        WorkoutSet.objects.create(
            workout=workout, exercise=exercise, weight_kg=Decimal(weight), reps=reps, order=order
        )


def suggestion(client, exercise, **params):
    response = client.get(url(exercise, **params))
    assert response.status_code == 200
    return response.json()["suggestion"]


def test_null_for_a_new_exercise(auth_client, bench):
    assert auth_client.get(url(bench)).json() == {"suggestion": None}


def test_adds_weight_after_hitting_the_top_of_the_range(auth_client, user, bench):
    log(user, bench, ("80", 12), ("80", 12), days_ago=3)

    assert suggestion(auth_client, bench) == {
        "weight_kg": "82.50",
        "reps": 8,
        "kind": "increase",
        "reason": "You hit 12+ reps on every set at 80 kg last time, so go up to 82.5 kg.",
    }


def test_uses_the_default_jump_for_big_lower_body_lifts(auth_client, user, squat):
    log(user, squat, ("100", 12), days_ago=3)
    assert suggestion(auth_client, squat)["weight_kg"] == "105.00"


def test_uses_your_own_settings(auth_client, user, bench):
    ExerciseSettings.objects.create(
        user=user, exercise=bench, rep_min=4, rep_max=6, increment_kg=Decimal("1.25")
    )
    log(user, bench, ("80", 6), days_ago=3)

    result = suggestion(auth_client, bench)

    assert (result["weight_kg"], result["reps"]) == ("81.25", 4)


def test_ignores_other_users_settings_and_workouts(auth_client, user, other_user, bench):
    ExerciseSettings.objects.create(
        user=other_user, exercise=bench, rep_min=3, rep_max=5, increment_kg=Decimal("10")
    )
    log(other_user, bench, ("140", 5), days_ago=1)
    assert suggestion(auth_client, bench) is None

    log(user, bench, ("80", 10), days_ago=3)
    result = suggestion(auth_client, bench)
    assert (result["weight_kg"], result["reps"], result["kind"]) == ("80.00", 11, "more_reps")


def test_uses_the_most_recent_workout(auth_client, user, bench):
    # Logged out of order on purpose: the start time decides, not the id.
    log(user, bench, ("80", 9), days_ago=2)
    log(user, bench, ("70", 12), days_ago=9)
    assert suggestion(auth_client, bench)["weight_kg"] == "80.00"


def test_falling_short_once_repeats_and_twice_deloads(auth_client, user, bench):
    log(user, bench, ("80", 6), ("80", 5), days_ago=6)
    assert suggestion(auth_client, bench)["kind"] == "repeat"

    log(user, bench, ("80", 7), ("80", 6), days_ago=3)
    result = suggestion(auth_client, bench)
    assert (result["weight_kg"], result["kind"]) == ("70.00", "deload")


def test_other_exercises_in_the_same_workout_do_not_count(auth_client, user, bench, squat):
    workout = log(user, bench, ("80", 10), days_ago=3)
    add_sets(workout, squat, ("140", 3))
    log(user, squat, ("140", 3), days_ago=1)

    result = suggestion(auth_client, bench)

    assert (result["weight_kg"], result["reps"]) == ("80.00", 11)


def test_can_skip_the_current_workout(auth_client, user, bench):
    log(user, bench, ("80", 12), days_ago=3)
    current = Workout.objects.create(user=user)
    add_sets(current, bench, ("82.5", 8))

    result = suggestion(auth_client, bench, exclude_workout=current.id)

    assert (result["weight_kg"], result["reps"]) == ("82.50", 8)


@pytest.mark.parametrize("bad_id", ["abc", "²", "-1"])
def test_ignores_an_invalid_exclude(auth_client, user, bench, bad_id):
    log(user, bench, ("80", 10), days_ago=3)
    assert suggestion(auth_client, bench, exclude_workout=bad_id)["reps"] == 11


def test_bodyweight_exercise_only_adds_reps(auth_client, user, bench):
    log(user, bench, ("0", 20), days_ago=3)
    result = suggestion(auth_client, bench)
    assert (result["weight_kg"], result["reps"]) == ("0.00", 21)


def test_works_at_the_heaviest_weight_you_can_log(auth_client, user, bench):
    log(user, bench, ("9999.99", 12), days_ago=3)
    assert suggestion(auth_client, bench)["weight_kg"] == "10002.49"


def test_long_history_does_not_mean_more_queries(
    auth_client, user, bench, django_assert_max_num_queries
):
    for days_ago in range(1, 11):
        log(user, bench, ("80", 10), ("80", 9), days_ago=days_ago)
    with django_assert_max_num_queries(6):
        auth_client.get(url(bench))


def test_someone_elses_custom_exercise_is_404(auth_client, other_user):
    theirs = Exercise.objects.create(name="Secret Lift", muscle_group="core", owner=other_user)
    assert auth_client.get(url(theirs)).status_code == 404


def test_requires_login(api_client, bench):
    assert api_client.get(url(bench)).status_code == 403
