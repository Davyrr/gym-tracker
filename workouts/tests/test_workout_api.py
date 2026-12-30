from datetime import timedelta
from decimal import Decimal

import pytest
from django.urls import reverse
from django.utils import timezone

from workouts.models import Exercise, Workout, WorkoutSet


def detail_url(workout):
    return reverse("api-workout-detail", args=[workout.id])


def finish_url(workout):
    return reverse("api-workout-finish", args=[workout.id])


# ---- Starting and resuming ------------------------------------------------


def test_start_a_workout(auth_client, user):
    response = auth_client.post(reverse("api-workouts"), {"notes": "Push day"}, format="json")

    assert response.status_code == 201
    data = response.json()
    assert data["is_active"] is True
    assert data["notes"] == "Push day"
    assert data["sets"] == []
    assert data["finished_at"] is None
    assert data["duration_seconds"] is None
    assert Workout.objects.get(id=data["id"]).user == user


def test_cannot_start_a_second_workout(auth_client, workout):
    response = auth_client.post(reverse("api-workouts"), {}, format="json")

    assert response.status_code == 409
    assert response.json()["active_workout_id"] == workout.id
    assert Workout.objects.count() == 1


def test_active_workout_is_null_when_none_in_progress(auth_client, workout):
    workout.finish()
    assert auth_client.get(reverse("api-workout-active")).json() == {"workout": None}


def test_active_workout_returns_the_one_in_progress(auth_client, workout, bench):
    WorkoutSet.objects.create(workout=workout, exercise=bench, weight_kg=Decimal("60"), reps=10)

    data = auth_client.get(reverse("api-workout-active")).json()["workout"]

    assert data["id"] == workout.id
    assert data["sets"][0]["exercise_name"] == "Bench Press"


def test_active_workout_ignores_other_users(auth_client, other_user):
    Workout.objects.create(user=other_user)
    assert auth_client.get(reverse("api-workout-active")).json() == {"workout": None}


# ---- Detail, notes, delete -----------------------------------------------


def test_workout_detail_includes_sets_in_order(auth_client, workout, bench):
    squat = Exercise.objects.get(name="Back Squat", owner=None)
    WorkoutSet.objects.create(
        workout=workout, exercise=squat, order=2, weight_kg=Decimal("100"), reps=5
    )
    WorkoutSet.objects.create(
        workout=workout,
        exercise=bench,
        order=1,
        weight_kg=Decimal("80"),
        reps=8,
        rpe=Decimal("8.5"),
    )

    sets = auth_client.get(detail_url(workout)).json()["sets"]

    assert [s["exercise_name"] for s in sets] == ["Bench Press", "Back Squat"]
    assert sets[0] == {
        "id": sets[0]["id"],
        "exercise": bench.id,
        "exercise_name": "Bench Press",
        "muscle_group": "chest",
        "muscle_group_label": "Chest",
        "order": 1,
        "weight_kg": "80.00",
        "reps": 8,
        "rpe": "8.5",
        "estimated_1rm": "101.3",
    }


def test_update_notes(auth_client, workout):
    response = auth_client.patch(detail_url(workout), {"notes": "Felt strong"}, format="json")

    assert response.status_code == 200
    workout.refresh_from_db()
    assert workout.notes == "Felt strong"


def test_cannot_change_times_through_patch(auth_client, workout):
    original = workout.started_at
    auth_client.patch(
        detail_url(workout),
        {"started_at": "2020-01-01T00:00:00Z", "finished_at": "2020-01-01T01:00:00Z"},
        format="json",
    )
    workout.refresh_from_db()
    assert workout.started_at == original
    assert workout.finished_at is None


def test_put_is_not_allowed(auth_client, workout):
    assert auth_client.put(detail_url(workout), {}, format="json").status_code == 405


def test_discard_a_workout(auth_client, workout, bench):
    WorkoutSet.objects.create(workout=workout, exercise=bench, weight_kg=Decimal("60"), reps=5)

    assert auth_client.delete(detail_url(workout)).status_code == 204
    assert not Workout.objects.exists()
    assert not WorkoutSet.objects.exists()


# ---- Finishing -------------------------------------------------------------


def test_finish_a_workout(auth_client, workout, bench):
    WorkoutSet.objects.create(workout=workout, exercise=bench, weight_kg=Decimal("60"), reps=5)
    Workout.objects.filter(id=workout.id).update(started_at=timezone.now() - timedelta(minutes=45))

    response = auth_client.post(finish_url(workout))

    assert response.status_code == 200
    data = response.json()
    assert data["is_active"] is False
    assert 45 * 60 <= data["duration_seconds"] < 46 * 60


def test_cannot_finish_an_empty_workout(auth_client, workout):
    response = auth_client.post(finish_url(workout))
    assert response.status_code == 400
    assert "at least one set" in response.json()["detail"]


def test_cannot_finish_twice(auth_client, workout, bench):
    WorkoutSet.objects.create(workout=workout, exercise=bench, weight_kg=Decimal("60"), reps=5)
    workout.finish()

    response = auth_client.post(finish_url(workout))

    assert response.status_code == 400
    assert response.json()["detail"] == "This workout is already finished."


def test_can_start_again_after_finishing(auth_client, workout, bench):
    WorkoutSet.objects.create(workout=workout, exercise=bench, weight_kg=Decimal("60"), reps=5)
    auth_client.post(finish_url(workout))

    assert auth_client.post(reverse("api-workouts"), {}, format="json").status_code == 201


def test_list_includes_times_and_duration(auth_client, workout, bench):
    WorkoutSet.objects.create(workout=workout, exercise=bench, weight_kg=Decimal("60"), reps=5)
    workout.finish(at=workout.started_at + timedelta(minutes=30))

    data = auth_client.get(reverse("api-workouts")).json()[0]

    assert data["duration_seconds"] == 30 * 60
    assert data["started_at"] and data["finished_at"]


# ---- Privacy ---------------------------------------------------------------


@pytest.mark.parametrize(
    ("method", "url_for"),
    [
        ("get", detail_url),
        ("patch", detail_url),
        ("delete", detail_url),
        ("post", finish_url),
    ],
)
def test_other_users_workouts_are_invisible(auth_client, other_user, method, url_for):
    theirs = Workout.objects.create(user=other_user)

    response = getattr(auth_client, method)(url_for(theirs), {}, format="json")

    assert response.status_code == 404
    assert Workout.objects.filter(id=theirs.id, finished_at__isnull=True).exists()


@pytest.mark.parametrize("url_name", ["api-workout-active"])
def test_requires_login(api_client, db, url_name):
    assert api_client.get(reverse(url_name)).status_code == 403


def test_list_includes_exercise_names_in_order(auth_client, workout, bench):
    squat = Exercise.objects.get(name="Back Squat", owner=None)
    for order, exercise in enumerate([squat, bench, squat], start=1):
        WorkoutSet.objects.create(
            workout=workout, exercise=exercise, order=order, weight_kg=Decimal("50"), reps=5
        )

    data = auth_client.get(reverse("api-workouts")).json()[0]

    assert data["exercise_names"] == ["Back Squat", "Bench Press"]
    assert data["set_count"] == 3


def test_list_uses_a_fixed_number_of_queries(
    auth_client, user, bench, django_assert_max_num_queries
):
    for _ in range(5):
        w = Workout.objects.create(user=user)
        WorkoutSet.objects.create(workout=w, exercise=bench, weight_kg=Decimal("50"), reps=5)
        w.finish()

    # Session + user + workouts + prefetched sets, however many workouts there are.
    with django_assert_max_num_queries(5):
        auth_client.get(reverse("api-workouts"))


def test_list_is_newest_first(auth_client, user):
    # Created out of order on purpose: the date decides, not the id.
    now = timezone.now()
    ids = {}
    for days_ago in [3, 9, 1, 6]:
        started = now - timedelta(days=days_ago)
        ids[days_ago] = Workout.objects.create(
            user=user,
            date=timezone.localdate(started),
            started_at=started,
            finished_at=started + timedelta(hours=1),
        ).id

    listed = [w["id"] for w in auth_client.get(reverse("api-workouts")).json()]

    assert listed == [ids[1], ids[3], ids[6], ids[9]]
