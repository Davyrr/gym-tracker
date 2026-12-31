from decimal import Decimal

import pytest
from django.urls import reverse

from workouts.models import Exercise, Workout, WorkoutExercise, WorkoutSet


def url_for(workout, exercise):
    return reverse("api-workout-exercise", args=[workout.id, exercise.id])


def planned(workout):
    return [(e.exercise.name, e.target_sets) for e in workout.exercises.all()]


def test_add_an_exercise_with_a_number_of_sets(auth_client, workout, bench):
    response = auth_client.put(url_for(workout, bench), {"target_sets": 4}, format="json")

    assert response.status_code == 201
    assert response.json() == {
        "exercise": bench.id,
        "exercise_name": "Bench Press",
        "target_sets": 4,
    }


def test_change_the_number_without_losing_its_place(auth_client, workout, bench, squat):
    auth_client.put(url_for(workout, squat), {"target_sets": 3}, format="json")
    auth_client.put(url_for(workout, bench), {"target_sets": 3}, format="json")

    response = auth_client.put(url_for(workout, squat), {"target_sets": 5}, format="json")

    assert response.status_code == 200
    assert planned(workout) == [("Back Squat", 5), ("Bench Press", 3)]


def test_workout_lists_its_exercises(auth_client, workout, bench, squat):
    WorkoutExercise.objects.create(workout=workout, exercise=squat, target_sets=5)
    WorkoutExercise.objects.create(workout=workout, exercise=bench, target_sets=3)
    expected = [
        {"exercise": squat.id, "exercise_name": "Back Squat", "target_sets": 5},
        {"exercise": bench.id, "exercise_name": "Bench Press", "target_sets": 3},
    ]

    detail = auth_client.get(reverse("api-workout-detail", args=[workout.id])).json()
    active = auth_client.get(reverse("api-workout-active")).json()["workout"]

    assert detail["exercises"] == expected
    assert active["exercises"] == expected


def test_a_new_workout_has_no_exercises(auth_client, user):
    response = auth_client.post(reverse("api-workouts"), {}, format="json")

    assert response.json()["exercises"] == []


@pytest.mark.parametrize("target", [0, 21, -1, 2.5, "many", None])
def test_rejects_a_bad_number_of_sets(auth_client, workout, bench, target):
    response = auth_client.put(url_for(workout, bench), {"target_sets": target}, format="json")

    assert response.status_code == 400
    assert "target_sets" in response.json()
    assert planned(workout) == []


def test_the_number_is_required(auth_client, workout, bench):
    assert auth_client.put(url_for(workout, bench), {}, format="json").status_code == 400


def test_more_sets_than_planned_are_fine(auth_client, workout, bench):
    WorkoutExercise.objects.create(workout=workout, exercise=bench, target_sets=1)

    for _ in range(2):
        response = auth_client.post(
            reverse("api-workout-sets", args=[workout.id]),
            {"exercise": bench.id, "weight_kg": "80", "reps": 8},
            format="json",
        )
        assert response.status_code == 201


def test_take_an_exercise_out_but_keep_its_sets(auth_client, workout, bench):
    WorkoutExercise.objects.create(workout=workout, exercise=bench, target_sets=3)
    WorkoutSet.objects.create(workout=workout, exercise=bench, weight_kg=Decimal("80"), reps=8)

    assert auth_client.delete(url_for(workout, bench)).status_code == 204
    assert planned(workout) == []
    assert workout.sets.count() == 1


@pytest.mark.parametrize("method", ["put", "delete"])
def test_a_finished_workout_cannot_be_planned(auth_client, workout, bench, method):
    WorkoutExercise.objects.create(workout=workout, exercise=bench, target_sets=3)
    workout.finish()

    response = getattr(auth_client, method)(
        url_for(workout, bench), {"target_sets": 5}, format="json"
    )

    assert response.status_code == 400
    assert planned(workout) == [("Bench Press", 3)]


@pytest.mark.parametrize("method", ["put", "delete"])
def test_other_users_workouts_are_invisible(auth_client, other_user, bench, method):
    theirs = Workout.objects.create(user=other_user)

    response = getattr(auth_client, method)(
        url_for(theirs, bench), {"target_sets": 3}, format="json"
    )

    assert response.status_code == 404


def test_someone_elses_custom_exercise_is_404(auth_client, workout, other_user):
    theirs = Exercise.objects.create(name="Secret lift", muscle_group="back", owner=other_user)

    response = auth_client.put(url_for(workout, theirs), {"target_sets": 3}, format="json")

    assert response.status_code == 404


def test_needs_a_login(api_client, workout, bench):
    response = api_client.put(url_for(workout, bench), {"target_sets": 3}, format="json")

    assert response.status_code == 403
