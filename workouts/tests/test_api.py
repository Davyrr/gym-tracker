from decimal import Decimal

import pytest
from django.urls import reverse

from workouts.models import Exercise, Workout, WorkoutSet

URL = "api-exercises"


def names(response):
    return [e["name"] for e in response.json()]


@pytest.mark.parametrize("url_name", ["api-exercises", "api-exercise-choices", "api-workouts"])
def test_endpoints_require_login(api_client, db, url_name):
    assert api_client.get(reverse(url_name)).status_code == 403


def test_list_exercises(auth_client):
    response = auth_client.get(reverse(URL))
    assert response.status_code == 200
    data = response.json()
    assert len(data) == Exercise.objects.filter(owner=None).count()
    bench = next(e for e in data if e["name"] == "Bench Press")
    assert bench == {
        "id": bench["id"],
        "name": "Bench Press",
        "muscle_group": "chest",
        "muscle_group_label": "Chest",
        "equipment": "barbell",
        "equipment_label": "Barbell",
        "is_custom": False,
    }


def test_search_exercises(auth_client):
    found = names(auth_client.get(reverse(URL), {"q": "squat"}))
    assert "Back Squat" in found
    assert "Bench Press" not in found


def test_filter_by_muscle_group(auth_client):
    found = names(auth_client.get(reverse(URL), {"muscle": "calves"}))
    assert found and all("Calf" in n for n in found)


def test_invalid_muscle_filter_is_ignored(auth_client):
    found = names(auth_client.get(reverse(URL), {"muscle": "wings"}))
    assert len(found) == Exercise.objects.filter(owner=None).count()


def test_create_custom_exercise(auth_client, user):
    response = auth_client.post(
        reverse(URL),
        {"name": "  Meadows Row ", "muscle_group": "back", "equipment": "barbell"},
        format="json",
    )
    assert response.status_code == 201
    assert response.json()["is_custom"] is True
    exercise = Exercise.objects.get(name="Meadows Row")
    assert exercise.owner == user


def test_cannot_duplicate_an_existing_name(auth_client):
    response = auth_client.post(
        reverse(URL),
        {"name": "bench press", "muscle_group": "chest", "equipment": "barbell"},
        format="json",
    )
    assert response.status_code == 400
    assert response.json()["name"] == ["You already have an exercise with this name."]


def test_invalid_muscle_group_is_rejected(auth_client):
    response = auth_client.post(
        reverse(URL), {"name": "Wing Flap", "muscle_group": "wings"}, format="json"
    )
    assert response.status_code == 400
    assert "muscle_group" in response.json()


def test_users_do_not_see_each_others_custom_exercises(auth_client, other_user):
    Exercise.objects.create(name="Secret Lift", muscle_group="core", owner=other_user)
    assert "Secret Lift" not in names(auth_client.get(reverse(URL)))


def test_two_users_can_create_the_same_custom_name(auth_client, other_user):
    Exercise.objects.create(name="My Curl", muscle_group="biceps", owner=other_user)
    response = auth_client.post(
        reverse(URL), {"name": "My Curl", "muscle_group": "biceps"}, format="json"
    )
    assert response.status_code == 201


def test_choices(auth_client):
    data = auth_client.get(reverse("api-exercise-choices")).json()
    assert {"value": "chest", "label": "Chest"} in data["muscle_groups"]
    assert {"value": "barbell", "label": "Barbell"} in data["equipment"]


def test_workout_list_with_totals(auth_client, user, other_user):
    bench = Exercise.objects.get(name="Bench Press", owner=None)
    workout = Workout.objects.create(user=user)
    WorkoutSet.objects.create(workout=workout, exercise=bench, weight_kg=Decimal("100"), reps=5)
    WorkoutSet.objects.create(workout=workout, exercise=bench, weight_kg=Decimal("80"), reps=8)
    workout.finish()
    Workout.objects.create(user=user)  # empty, still in progress
    Workout.objects.create(user=other_user)  # not ours

    data = auth_client.get(reverse("api-workouts")).json()

    assert len(data) == 2
    totals = sorted((w["set_count"], Decimal(w["total_volume"])) for w in data)
    assert totals == [(0, Decimal("0")), (2, Decimal("1140"))]


def test_admin_works_without_a_trailing_slash(api_client, db):
    response = api_client.get("/admin")
    assert response.status_code == 301
    assert response.url == "/admin/"


def test_spa_is_served_for_frontend_routes(api_client, db):
    for path in ["/", "/login", "/exercises"]:
        assert api_client.get(path).status_code == 200
