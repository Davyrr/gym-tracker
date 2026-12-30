from datetime import date, timedelta
from decimal import Decimal

import pytest
from django.urls import reverse
from django.utils import timezone

from workouts.models import Exercise, Workout, WorkoutSet

URL = reverse("api-weekly-muscle-sets")
WEDNESDAY = date(2026, 12, 30)


@pytest.fixture(autouse=True)
def on_a_wednesday(monkeypatch):
    monkeypatch.setattr("workouts.views.timezone.localdate", lambda: WEDNESDAY)


def log(user, *exercises, day, finished=True):
    """A workout with one set of each exercise given."""
    started = timezone.now()
    workout = Workout.objects.create(
        user=user, date=day, started_at=started, finished_at=started if finished else None
    )
    for order, exercise in enumerate(exercises, start=1):
        WorkoutSet.objects.create(
            workout=workout, exercise=exercise, weight_kg=Decimal("50"), reps=8, order=order
        )


def test_counts_sets_per_muscle_most_first(auth_client, user, bench, squat):
    fly = Exercise.objects.get(name="Pec Deck", owner=None)
    log(user, squat, bench, bench, day=WEDNESDAY - timedelta(days=1))
    log(user, fly, day=WEDNESDAY, finished=False)

    response = auth_client.get(URL)

    assert response.status_code == 200
    assert response.json() == {
        "week_start": "2026-12-28",
        "muscles": [
            {"muscle_group": "chest", "label": "Chest", "sets": 3},
            {"muscle_group": "quads", "label": "Quads", "sets": 1},
        ],
    }


def test_the_week_starts_on_monday(auth_client, user, bench, squat):
    log(user, bench, day=date(2026, 12, 27))  # Sunday
    log(user, squat, day=date(2026, 12, 28))  # Monday

    muscles = auth_client.get(URL).json()["muscles"]

    assert [m["muscle_group"] for m in muscles] == ["quads"]


def test_only_your_own_sets(auth_client, other_user, bench):
    log(other_user, bench, day=WEDNESDAY)

    assert auth_client.get(URL).json()["muscles"] == []


def test_needs_a_login(api_client, db):
    assert api_client.get(URL).status_code == 403


def test_a_set_says_which_muscle_it_trained(auth_client, workout, bench):
    response = auth_client.post(
        reverse("api-workout-sets", kwargs={"pk": workout.id}),
        {"exercise": bench.id, "weight_kg": "80", "reps": 8},
    )

    assert response.json()["muscle_group"] == "chest"
    assert response.json()["muscle_group_label"] == "Chest"
