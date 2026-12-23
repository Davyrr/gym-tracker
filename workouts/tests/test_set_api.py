from datetime import timedelta
from decimal import Decimal

import pytest
from django.urls import reverse

from workouts.models import Exercise, Workout, WorkoutSet


def sets_url(workout):
    return reverse("api-workout-sets", args=[workout.id])


def set_url(workout_set):
    return reverse("api-set-detail", args=[workout_set.id])


def last_url(exercise, **params):
    url = reverse("api-exercise-last-performance", args=[exercise.id])
    if params:
        url += "?" + "&".join(f"{k}={v}" for k, v in params.items())
    return url


def add(workout, exercise, weight, reps, *, order):
    return WorkoutSet.objects.create(
        workout=workout, exercise=exercise, weight_kg=Decimal(weight), reps=reps, order=order
    )


# ---- Adding sets -----------------------------------------------------------


def test_add_a_set(auth_client, workout, bench):
    response = auth_client.post(
        sets_url(workout),
        {"exercise": bench.id, "weight_kg": "82.5", "reps": 6, "rpe": "8"},
        format="json",
    )

    assert response.status_code == 201
    data = response.json()
    assert data["exercise_name"] == "Bench Press"
    assert data["weight_kg"] == "82.50"
    assert data["rpe"] == "8.0"
    assert data["order"] == 1
    assert data["estimated_1rm"] == "99.0"  # 82.5 × (1 + 6/30)


def test_sets_are_numbered_in_the_order_they_are_added(auth_client, workout, bench, squat):
    for exercise in [bench, bench, squat]:
        auth_client.post(
            sets_url(workout),
            {"exercise": exercise.id, "weight_kg": "50", "reps": 5},
            format="json",
        )

    orders = list(workout.sets.order_by("order").values_list("order", flat=True))
    assert orders == [1, 2, 3]


def test_order_continues_after_a_deleted_set(auth_client, workout, bench):
    add(workout, bench, "60", 5, order=1)
    middle = add(workout, bench, "60", 5, order=2)
    add(workout, bench, "60", 5, order=3)
    auth_client.delete(set_url(middle))

    response = auth_client.post(
        sets_url(workout), {"exercise": bench.id, "weight_kg": "60", "reps": 5}, format="json"
    )

    assert response.json()["order"] == 4


def test_rpe_is_optional(auth_client, workout, bench):
    response = auth_client.post(
        sets_url(workout), {"exercise": bench.id, "weight_kg": "0", "reps": 12}, format="json"
    )
    assert response.status_code == 201
    assert response.json()["rpe"] is None


@pytest.mark.parametrize(
    ("payload", "bad_field"),
    [
        ({"weight_kg": "-5", "reps": 5}, "weight_kg"),
        ({"weight_kg": "60", "reps": 0}, "reps"),
        ({"weight_kg": "60", "reps": 1000}, "reps"),
        ({"weight_kg": "60", "reps": 5, "rpe": "11"}, "rpe"),
        ({"weight_kg": "60", "reps": 5, "rpe": "0"}, "rpe"),
        ({"reps": 5}, "weight_kg"),
    ],
)
def test_invalid_sets_are_rejected(auth_client, workout, bench, payload, bad_field):
    response = auth_client.post(sets_url(workout), {"exercise": bench.id, **payload}, format="json")
    assert response.status_code == 400
    assert bad_field in response.json()


def test_can_use_own_custom_exercise(auth_client, workout, user):
    mine = Exercise.objects.create(name="Zercher Squat", muscle_group="quads", owner=user)
    response = auth_client.post(
        sets_url(workout), {"exercise": mine.id, "weight_kg": "70", "reps": 5}, format="json"
    )
    assert response.status_code == 201


def test_cannot_use_someone_elses_custom_exercise(auth_client, workout, other_user):
    theirs = Exercise.objects.create(name="Secret Lift", muscle_group="core", owner=other_user)
    response = auth_client.post(
        sets_url(workout), {"exercise": theirs.id, "weight_kg": "10", "reps": 5}, format="json"
    )
    assert response.status_code == 400
    assert response.json()["exercise"] == ["Unknown exercise."]


def test_cannot_add_sets_to_someone_elses_workout(auth_client, other_user, bench):
    theirs = Workout.objects.create(user=other_user)
    response = auth_client.post(
        sets_url(theirs), {"exercise": bench.id, "weight_kg": "60", "reps": 5}, format="json"
    )
    assert response.status_code == 404
    assert not theirs.sets.exists()


# ---- Editing and deleting --------------------------------------------------


def test_fix_a_typo_in_a_set(auth_client, workout, bench):
    workout_set = add(workout, bench, "800", 5, order=1)

    response = auth_client.patch(set_url(workout_set), {"weight_kg": "80"}, format="json")

    assert response.status_code == 200
    workout_set.refresh_from_db()
    assert workout_set.weight_kg == Decimal("80")
    assert workout_set.reps == 5


def test_sets_of_finished_workouts_can_still_be_corrected(auth_client, workout, bench):
    workout_set = add(workout, bench, "80", 5, order=1)
    workout.finish()

    response = auth_client.patch(set_url(workout_set), {"reps": 6}, format="json")

    assert response.status_code == 200


def test_order_cannot_be_changed_by_patch(auth_client, workout, bench):
    workout_set = add(workout, bench, "80", 5, order=1)
    auth_client.patch(set_url(workout_set), {"order": 9}, format="json")
    workout_set.refresh_from_db()
    assert workout_set.order == 1


def test_delete_a_set(auth_client, workout, bench):
    workout_set = add(workout, bench, "80", 5, order=1)
    assert auth_client.delete(set_url(workout_set)).status_code == 204
    assert not WorkoutSet.objects.exists()


@pytest.mark.parametrize("method", ["get", "patch", "delete"])
def test_other_users_sets_are_invisible(auth_client, other_user, bench, method):
    theirs = add(Workout.objects.create(user=other_user), bench, "100", 5, order=1)

    response = getattr(auth_client, method)(set_url(theirs), {"reps": 1}, format="json")

    assert response.status_code == 404
    theirs.refresh_from_db()
    assert theirs.reps == 5


# ---- Last performance ------------------------------------------------------


def test_last_performance_is_null_for_a_new_exercise(auth_client, bench):
    assert auth_client.get(last_url(bench)).json() == {"last": None}


def test_last_performance_returns_the_most_recent_sets(auth_client, user, bench, squat):
    older = Workout.objects.create(user=user)
    Workout.objects.filter(pk=older.pk).update(started_at=older.started_at - timedelta(days=3))
    older.refresh_from_db()
    add(older, bench, "75", 8, order=1)
    older.finish(at=older.started_at + timedelta(hours=1))

    recent = Workout.objects.create(user=user)
    add(recent, squat, "100", 5, order=1)
    add(recent, bench, "80", 8, order=2)
    add(recent, bench, "80", 7, order=3)
    recent.finish()

    last = auth_client.get(last_url(bench)).json()["last"]

    assert last["workout_id"] == recent.id
    assert last["sets"] == [
        {"weight_kg": "80.00", "reps": 8, "rpe": None},
        {"weight_kg": "80.00", "reps": 7, "rpe": None},
    ]


def test_last_performance_can_skip_the_current_workout(auth_client, user, bench):
    previous = Workout.objects.create(user=user)
    add(previous, bench, "75", 8, order=1)
    previous.finish()
    current = Workout.objects.create(user=user)
    add(current, bench, "77.5", 8, order=1)

    last = auth_client.get(last_url(bench, exclude_workout=current.id)).json()["last"]

    assert last["workout_id"] == previous.id
    assert last["sets"][0]["weight_kg"] == "75.00"


@pytest.mark.parametrize("bad_id", ["abc", "²", "-1"])
def test_last_performance_ignores_an_invalid_exclude(auth_client, bench, bad_id):
    response = auth_client.get(last_url(bench, exclude_workout=bad_id))
    assert response.status_code == 200


def test_last_performance_ignores_other_users(auth_client, other_user, bench):
    theirs = Workout.objects.create(user=other_user)
    add(theirs, bench, "140", 3, order=1)
    assert auth_client.get(last_url(bench)).json() == {"last": None}


def test_last_performance_for_someone_elses_custom_exercise_is_404(auth_client, other_user):
    theirs = Exercise.objects.create(name="Secret Lift", muscle_group="core", owner=other_user)
    assert auth_client.get(last_url(theirs)).status_code == 404
