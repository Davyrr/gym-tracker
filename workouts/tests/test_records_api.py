from datetime import timedelta
from decimal import Decimal

import pytest
from django.urls import reverse
from django.utils import timezone

from workouts.models import Exercise, Workout, WorkoutSet


def log(user, *sets, days_ago):
    """A finished workout: log(user, (bench, "80", 8), (squat, "100", 5), days_ago=3)."""
    started = timezone.now() - timedelta(days=days_ago)
    workout = Workout.objects.create(
        user=user,
        date=timezone.localdate(started),
        started_at=started,
        finished_at=started + timedelta(hours=1),
    )
    add_sets(workout, *sets)
    return workout


def add_sets(workout, *sets):
    for order, (exercise, weight, reps) in enumerate(sets, start=1):
        WorkoutSet.objects.create(
            workout=workout, exercise=exercise, weight_kg=Decimal(weight), reps=reps, order=order
        )


def exercise_url(exercise):
    return reverse("api-exercise-records", kwargs={"pk": exercise.id})


def workout_url(workout):
    return reverse("api-workout-records", kwargs={"pk": workout.id})


def records(client, url):
    response = client.get(url)
    assert response.status_code == 200
    return response.json()["records"]


def summary(client, workout):
    """[(exercise name, kind, value, previous), ...] for the records a workout broke."""
    return [
        (r["exercise_name"], r["kind"], r["value"], r["previous"])
        for r in records(client, workout_url(workout))
    ]


# ---- All-time bests of an exercise ------------------------------------------


def test_no_records_for_a_new_exercise(auth_client, bench):
    assert records(auth_client, exercise_url(bench)) == []


def test_all_time_bests_with_the_set_and_workout_they_are_from(auth_client, user, bench):
    heavy = log(user, (bench, "100", 1), days_ago=9)
    strong = log(user, (bench, "60", 10), (bench, "90", 6), days_ago=3)
    log(user, (bench, "80", 8), days_ago=1)

    assert records(auth_client, exercise_url(bench)) == [
        {
            "kind": "weight",
            "value": "100.00",
            "set_id": heavy.sets.get().id,
            "weight_kg": "100.00",
            "reps": 1,
            "workout_id": heavy.id,
            "date": heavy.date.isoformat(),
        },
        {
            "kind": "estimated_1rm",
            "value": "108.0",
            "set_id": strong.sets.get(reps=6).id,
            "weight_kg": "90.00",
            "reps": 6,
            "workout_id": strong.id,
            "date": strong.date.isoformat(),
        },
    ]


def test_equal_bests_belong_to_the_workout_that_came_first(auth_client, user, bench):
    # Logged out of order on purpose: the start time decides, not the id.
    log(user, (bench, "80", 8), days_ago=2)
    first = log(user, (bench, "80", 8), days_ago=9)
    assert {r["workout_id"] for r in records(auth_client, exercise_url(bench))} == {first.id}


def test_bodyweight_best_is_a_whole_number_of_reps(auth_client, user, bench):
    log(user, (bench, "0", 12), days_ago=3)
    [record] = records(auth_client, exercise_url(bench))
    assert (record["kind"], record["value"]) == ("reps", "12")


def test_other_users_and_exercises_do_not_count(auth_client, user, other_user, bench, squat):
    log(other_user, (bench, "200", 5), days_ago=3)
    log(user, (squat, "140", 5), days_ago=2)
    assert records(auth_client, exercise_url(bench)) == []


def test_bests_take_one_query_for_all_sets(auth_client, user, bench, django_assert_max_num_queries):
    for days_ago in range(1, 11):
        log(user, (bench, "80", 10), (bench, "80", 9), days_ago=days_ago)
    with django_assert_max_num_queries(4):
        auth_client.get(exercise_url(bench))


def test_someone_elses_custom_exercise_is_404(auth_client, other_user):
    theirs = Exercise.objects.create(name="Secret Lift", muscle_group="core", owner=other_user)
    assert auth_client.get(exercise_url(theirs)).status_code == 404


# ---- Records broken in a workout --------------------------------------------


def test_records_broken_in_a_workout(auth_client, user, bench):
    log(user, (bench, "80", 8), days_ago=3)
    workout = log(user, (bench, "60", 10), (bench, "82.5", 8), days_ago=1)

    best = {
        "set_id": workout.sets.get(reps=8).id,
        "weight_kg": "82.50",
        "reps": 8,
        "exercise": bench.id,
        "exercise_name": "Bench Press",
    }
    assert records(auth_client, workout_url(workout)) == [
        {"kind": "weight", "value": "82.50", "previous": "80.00", **best},
        {"kind": "estimated_1rm", "value": "104.5", "previous": "101.3", **best},
    ]


def test_first_time_doing_an_exercise_breaks_no_records(auth_client, user, bench, squat):
    log(user, (squat, "100", 5), days_ago=3)
    workout = log(user, (bench, "80", 8), days_ago=1)
    assert summary(auth_client, workout) == []


def test_each_exercise_has_its_own_records(auth_client, user, bench, squat):
    log(user, (squat, "100", 5), (bench, "0", 10), days_ago=3)
    workout = log(user, (bench, "0", 12), (squat, "90", 5), (squat, "105", 1), days_ago=1)
    assert summary(auth_client, workout) == [
        ("Bench Press", "reps", "12", "10"),
        ("Back Squat", "weight", "105.00", "100.00"),
    ]


def test_a_record_stays_with_its_workout_after_a_better_one(auth_client, user, bench):
    log(user, (bench, "80", 1), days_ago=9)
    middle = log(user, (bench, "90", 1), days_ago=5)
    log(user, (bench, "100", 1), days_ago=1)
    assert ("Bench Press", "weight", "90.00", "80.00") in summary(auth_client, middle)


def test_works_for_the_workout_in_progress(auth_client, user, bench):
    log(user, (bench, "80", 8), days_ago=3)
    current = Workout.objects.create(user=user)
    add_sets(current, (bench, "80", 9))
    assert summary(auth_client, current) == [("Bench Press", "estimated_1rm", "104.0", "101.3")]


def test_fixing_an_old_typo_updates_the_records(auth_client, user, bench):
    typo = log(user, (bench, "800", 8), days_ago=3)
    workout = log(user, (bench, "82.5", 8), days_ago=1)
    assert summary(auth_client, workout) == []

    set_url = reverse("api-set-detail", kwargs={"pk": typo.sets.get().id})
    auth_client.patch(set_url, {"weight_kg": "80"}, format="json")

    assert ("Bench Press", "weight", "82.50", "80.00") in summary(auth_client, workout)


def test_someone_elses_history_is_not_what_you_beat(auth_client, user, other_user, bench):
    log(other_user, (bench, "60", 5), days_ago=3)
    assert summary(auth_client, log(user, (bench, "80", 5), days_ago=1)) == []


def test_more_exercises_do_not_mean_more_queries(
    auth_client, user, bench, squat, django_assert_max_num_queries
):
    for days_ago in range(1, 6):
        log(user, (bench, "80", 10), (squat, "100", 5), days_ago=days_ago + 1)
    workout = log(user, (bench, "85", 10), (squat, "105", 5), days_ago=1)
    with django_assert_max_num_queries(5):
        assert len(records(auth_client, workout_url(workout))) == 4


def test_empty_workout_has_no_records(auth_client, workout):
    assert records(auth_client, workout_url(workout)) == []


def test_someone_elses_workout_is_404(auth_client, other_user, bench):
    theirs = log(other_user, (bench, "80", 8), days_ago=1)
    assert auth_client.get(workout_url(theirs)).status_code == 404


@pytest.mark.parametrize("name", ["api-exercise-records", "api-workout-records"])
def test_requires_login(api_client, db, name):
    assert api_client.get(reverse(name, kwargs={"pk": 1})).status_code == 403
