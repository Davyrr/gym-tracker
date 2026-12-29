from datetime import timedelta
from decimal import Decimal

import pytest
from django.urls import reverse
from django.utils import timezone

from workouts.models import Exercise, Workout, WorkoutSet


def log(user, *sets, days_ago, finished=True):
    """A workout: log(user, (bench, "80", 8), (squat, "100", 5), days_ago=3)."""
    started = timezone.now() - timedelta(days=days_ago)
    workout = Workout.objects.create(
        user=user,
        date=timezone.localdate(started),
        started_at=started,
        finished_at=started + timedelta(hours=1) if finished else None,
    )
    for order, (exercise, weight, reps) in enumerate(sets, start=1):
        WorkoutSet.objects.create(
            workout=workout, exercise=exercise, weight_kg=Decimal(weight), reps=reps, order=order
        )
    return workout


def progress_url(exercise):
    return reverse("api-exercise-progress", kwargs={"pk": exercise.id})


def progress(client, exercise):
    response = client.get(progress_url(exercise))
    assert response.status_code == 200
    return response.json()["progress"]


def estimates(client, exercise):
    return [point["estimated_1rm"] for point in progress(client, exercise)]


def test_nothing_for_a_new_exercise(auth_client, bench):
    assert progress(auth_client, bench) == []


def test_best_set_of_each_workout_oldest_first(auth_client, user, bench):
    # Logged out of order on purpose: the start time decides, not the id.
    newer = log(user, (bench, "60", 10), (bench, "82.5", 8), (bench, "85", 5), days_ago=1)
    older = log(user, (bench, "80", 8), (bench, "80", 7), days_ago=8)

    assert progress(auth_client, bench) == [
        {
            "workout_id": older.id,
            "date": older.date.isoformat(),
            "set_id": older.sets.get(reps=8).id,
            "weight_kg": "80.00",
            "reps": 8,
            "estimated_1rm": "101.3",
        },
        {
            "workout_id": newer.id,
            "date": newer.date.isoformat(),
            "set_id": newer.sets.get(reps=8).id,
            "weight_kg": "82.50",
            "reps": 8,
            "estimated_1rm": "104.5",
        },
    ]


def test_a_single_rep_counts_as_the_weight_itself(auth_client, user, bench):
    log(user, (bench, "100", 1), days_ago=1)
    assert estimates(auth_client, bench) == ["100.0"]


def test_a_worse_workout_still_shows_up(auth_client, user, bench):
    log(user, (bench, "100", 1), days_ago=9)
    log(user, (bench, "90", 1), days_ago=5)
    assert estimates(auth_client, bench) == ["100.0", "90.0"]


def test_the_workout_in_progress_is_left_out_until_it_is_finished(auth_client, user, bench):
    log(user, (bench, "80", 1), days_ago=3)
    current = log(user, (bench, "40", 1), days_ago=0, finished=False)
    assert estimates(auth_client, bench) == ["80.0"]

    current.finish()
    assert estimates(auth_client, bench) == ["80.0", "40.0"]


def test_workouts_without_added_weight_are_left_out(auth_client, user, bench):
    log(user, (bench, "0", 12), days_ago=5)
    log(user, (bench, "0", 12), (bench, "10", 1), days_ago=3)
    assert estimates(auth_client, bench) == ["10.0"]


def test_workouts_that_started_together_stay_separate(auth_client, user, bench):
    first = log(user, (bench, "80", 1), (bench, "70", 1), days_ago=3)
    second = log(user, (bench, "85", 1), (bench, "75", 1), days_ago=3)
    Workout.objects.update(started_at=first.started_at)
    assert [p["workout_id"] for p in progress(auth_client, bench)] == [first.id, second.id]


def test_other_users_and_exercises_do_not_count(auth_client, user, other_user, bench, squat):
    log(other_user, (bench, "200", 5), days_ago=3)
    log(user, (squat, "140", 5), days_ago=2)
    assert progress(auth_client, bench) == []


def test_more_workouts_do_not_mean_more_queries(
    auth_client, user, bench, django_assert_max_num_queries
):
    for days_ago in range(1, 11):
        log(user, (bench, "80", 10), (bench, "80", 9), days_ago=days_ago)
    with django_assert_max_num_queries(4):
        assert len(progress(auth_client, bench)) == 10


def test_exercise_detail(auth_client, bench):
    response = auth_client.get(reverse("api-exercise-detail", kwargs={"pk": bench.id}))
    assert response.status_code == 200
    assert response.json() == {
        "id": bench.id,
        "name": "Bench Press",
        "muscle_group": "chest",
        "muscle_group_label": "Chest",
        "equipment": "barbell",
        "equipment_label": "Barbell",
        "is_custom": False,
    }


@pytest.mark.parametrize("name", ["api-exercise-detail", "api-exercise-progress"])
def test_someone_elses_custom_exercise_is_404(auth_client, other_user, name):
    theirs = Exercise.objects.create(name="Secret Lift", muscle_group="core", owner=other_user)
    assert auth_client.get(reverse(name, kwargs={"pk": theirs.id})).status_code == 404


@pytest.mark.parametrize("name", ["api-exercise-detail", "api-exercise-progress"])
def test_requires_login(api_client, db, name):
    assert api_client.get(reverse(name, kwargs={"pk": 1})).status_code == 403
