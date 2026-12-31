from datetime import date, timedelta
from decimal import Decimal

import pytest
from django.urls import reverse
from django.utils import timezone

from workouts.models import Workout, WorkoutSet

URL = reverse("api-weekly-volume")
THURSDAY = date(2026, 12, 31)
MONDAY = date(2026, 12, 28)


@pytest.fixture(autouse=True)
def on_a_thursday(monkeypatch):
    monkeypatch.setattr("workouts.views.timezone.localdate", lambda: THURSDAY)


def log(user, exercise, *sets, day, finished=True):
    """A workout with the given (weight, reps) sets of one exercise."""
    started = timezone.now()
    workout = Workout.objects.create(
        user=user, date=day, started_at=started, finished_at=started if finished else None
    )
    for order, (weight, reps) in enumerate(sets, start=1):
        WorkoutSet.objects.create(
            workout=workout, exercise=exercise, weight_kg=Decimal(weight), reps=reps, order=order
        )


def test_adds_up_each_week_oldest_first(auth_client, user, bench, squat):
    log(user, bench, ("80", 8), ("82.5", 5), day=MONDAY - timedelta(weeks=2))
    log(user, bench, ("60", 10), day=MONDAY)
    log(user, squat, ("100", 5), day=THURSDAY, finished=False)

    response = auth_client.get(URL, {"weeks": 3})

    assert response.status_code == 200
    assert response.json() == {
        "weeks": [
            {"week_start": "2026-12-14", "volume_kg": "1052.50", "sets": 2},
            {"week_start": "2026-12-21", "volume_kg": "0.00", "sets": 0},
            {"week_start": "2026-12-28", "volume_kg": "1100.00", "sets": 2},
        ]
    }


def test_weeks_run_from_monday_to_sunday(auth_client, user, bench):
    log(user, bench, ("50", 1), day=MONDAY - timedelta(days=8))  # Sunday, too old
    log(user, bench, ("50", 2), day=MONDAY - timedelta(days=7))  # Monday
    log(user, bench, ("50", 3), day=MONDAY - timedelta(days=1))  # Sunday
    log(user, bench, ("50", 4), day=MONDAY)

    weeks = auth_client.get(URL, {"weeks": 2}).json()["weeks"]

    assert [w["volume_kg"] for w in weeks] == ["250.00", "200.00"]


def test_twelve_weeks_by_default(auth_client):
    weeks = auth_client.get(URL).json()["weeks"]

    assert len(weeks) == 12
    assert weeks[0]["week_start"] == "2026-10-12"
    assert weeks[-1]["week_start"] == "2026-12-28"


def test_bodyweight_sets_count_but_add_no_volume(auth_client, user, bench):
    log(user, bench, ("0", 15), day=THURSDAY)

    week = auth_client.get(URL, {"weeks": 1}).json()["weeks"][0]

    assert (week["volume_kg"], week["sets"]) == ("0.00", 1)


@pytest.mark.parametrize("weeks", ["0", "53", "-1", "1.5", "all", "", "9" * 5000])
def test_rejects_a_bad_number_of_weeks(auth_client, weeks):
    response = auth_client.get(URL, {"weeks": weeks})

    assert response.status_code == 400
    assert "weeks" in response.json()


def test_only_your_own_sets(auth_client, other_user, bench):
    log(other_user, bench, ("80", 8), day=THURSDAY)

    assert auth_client.get(URL, {"weeks": 1}).json()["weeks"][0]["sets"] == 0


def test_needs_a_login(api_client, db):
    assert api_client.get(URL).status_code == 403
