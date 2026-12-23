from decimal import Decimal

import pytest
from django.db import IntegrityError
from django.urls import reverse

from workouts.models import Exercise, ExerciseSettings


@pytest.fixture
def bench(db):
    return Exercise.objects.get(name="Bench Press", owner=None)


@pytest.fixture
def squat(db):
    return Exercise.objects.get(name="Back Squat", owner=None)


def url(exercise):
    return reverse("api-exercise-settings", args=[exercise.id])


def test_defaults_for_an_upper_body_lift(auth_client, bench):
    assert auth_client.get(url(bench)).json() == {
        "rep_min": 8,
        "rep_max": 12,
        "increment_kg": "2.50",
        "is_custom": False,
    }


def test_defaults_for_a_big_lower_body_lift(auth_client, squat):
    assert auth_client.get(url(squat)).json()["increment_kg"] == "5.00"


def test_save_your_own_settings(auth_client, user, bench):
    response = auth_client.put(
        url(bench), {"rep_min": 4, "rep_max": 6, "increment_kg": "2.5"}, format="json"
    )

    assert response.status_code == 200
    assert response.json() == {
        "rep_min": 4,
        "rep_max": 6,
        "increment_kg": "2.50",
        "is_custom": True,
    }
    saved = ExerciseSettings.objects.get(user=user, exercise=bench)
    assert (saved.rep_min, saved.rep_max) == (4, 6)
    assert auth_client.get(url(bench)).json()["is_custom"] is True


def test_saving_again_updates_the_same_row(auth_client, user, bench):
    payload = {"rep_min": 4, "rep_max": 6, "increment_kg": "2.5"}
    auth_client.put(url(bench), payload, format="json")
    auth_client.put(url(bench), {**payload, "rep_max": 8}, format="json")

    assert ExerciseSettings.objects.filter(user=user, exercise=bench).count() == 1
    assert auth_client.get(url(bench)).json()["rep_max"] == 8


def test_reset_to_defaults(auth_client, user, bench):
    auth_client.put(url(bench), {"rep_min": 4, "rep_max": 6, "increment_kg": "2.5"}, format="json")

    response = auth_client.delete(url(bench))

    assert response.json()["is_custom"] is False
    assert response.json()["rep_min"] == 8
    assert not ExerciseSettings.objects.filter(user=user).exists()


@pytest.mark.parametrize(
    ("payload", "bad_field"),
    [
        ({"rep_min": 10, "rep_max": 8, "increment_kg": "2.5"}, "rep_max"),
        ({"rep_min": 0, "rep_max": 8, "increment_kg": "2.5"}, "rep_min"),
        ({"rep_min": 8, "rep_max": 101, "increment_kg": "2.5"}, "rep_max"),
        ({"rep_min": 8, "rep_max": 12, "increment_kg": "0"}, "increment_kg"),
        ({"rep_min": 8, "rep_max": 12, "increment_kg": "100"}, "increment_kg"),
        ({"rep_min": 8, "rep_max": 12}, "increment_kg"),
    ],
)
def test_invalid_settings_are_rejected(auth_client, bench, payload, bad_field):
    response = auth_client.put(url(bench), payload, format="json")
    assert response.status_code == 400
    assert bad_field in response.json()
    assert not ExerciseSettings.objects.exists()


def test_settings_are_per_user(auth_client, other_user, bench):
    ExerciseSettings.objects.create(
        user=other_user, exercise=bench, rep_min=3, rep_max=5, increment_kg=Decimal("5")
    )
    assert auth_client.get(url(bench)).json()["is_custom"] is False


def test_works_for_your_own_custom_exercise(auth_client, user):
    mine = Exercise.objects.create(
        name="Zercher Squat", muscle_group="quads", equipment="barbell", owner=user
    )
    assert auth_client.get(url(mine)).json()["increment_kg"] == "5.00"


def test_someone_elses_custom_exercise_is_404(auth_client, other_user):
    theirs = Exercise.objects.create(name="Secret Lift", muscle_group="core", owner=other_user)
    assert auth_client.get(url(theirs)).status_code == 404
    assert auth_client.put(url(theirs), {}, format="json").status_code == 404


def test_requires_login(api_client, bench):
    assert api_client.get(url(bench)).status_code == 403


def test_database_rejects_an_inverted_range(user, bench):
    with pytest.raises(IntegrityError):
        ExerciseSettings.objects.create(
            user=user, exercise=bench, rep_min=12, rep_max=8, increment_kg=Decimal("2.5")
        )
