"""Tests for the double-progression suggestion logic (no database needed)."""

from decimal import Decimal

import pytest

from workouts.progression import (
    LARGE_INCREMENT,
    SMALL_INCREMENT,
    Kind,
    LoggedSet,
    Session,
    Settings,
    default_increment,
    suggest_next,
)

DEFAULT = Settings()  # 8–12 reps, +2.5 kg


def session(*sets: tuple[str, int]) -> Session:
    """session(("80", 10), ("80", 9)) → a session with those sets."""
    return Session([LoggedSet(Decimal(w), r) for w, r in sets])


def suggest(*sessions: Session, settings: Settings = DEFAULT):
    return suggest_next(sessions, settings)


# ---- No history ------------------------------------------------------------


def test_no_history_means_no_suggestion():
    assert suggest() is None


def test_empty_sessions_are_ignored():
    assert suggest(Session([])) is None


# ---- Adding weight ---------------------------------------------------------


def test_top_of_range_on_every_set_adds_weight():
    s = suggest(session(("80", 12), ("80", 12), ("80", 13)))
    assert (s.weight_kg, s.reps, s.kind) == (Decimal("82.5"), 8, Kind.INCREASE)
    assert s.reason == ("You hit 12+ reps on every set at 80 kg last time, so go up to 82.5 kg.")


def test_one_set_below_the_top_means_no_weight_increase_yet():
    s = suggest(session(("80", 12), ("80", 12), ("80", 11)))
    assert (s.weight_kg, s.reps, s.kind) == (Decimal("80"), 12, Kind.MORE_REPS)


def test_uses_the_exercise_increment():
    s = suggest(session(("100", 12)), settings=Settings(increment_kg=LARGE_INCREMENT))
    assert s.weight_kg == Decimal("105")


def test_custom_rep_range():
    strength = Settings(rep_min=4, rep_max=6)
    s = suggest(session(("120", 6), ("120", 6)), settings=strength)
    assert (s.weight_kg, s.reps, s.kind) == (Decimal("122.5"), 4, Kind.INCREASE)


# ---- Adding reps -----------------------------------------------------------


def test_inside_the_range_aims_for_one_more_rep_than_the_weakest_set():
    s = suggest(session(("80", 10), ("80", 9), ("80", 8)))
    assert (s.weight_kg, s.reps, s.kind) == (Decimal("80"), 9, Kind.MORE_REPS)
    assert s.reason == "You did 10, 9, 8 reps at 80 kg last time. Aim for one more rep."


def test_warm_up_sets_are_ignored():
    # The 40 kg and 60 kg sets are warm-ups; only the 80 kg sets count.
    s = suggest(session(("40", 12), ("60", 6), ("80", 12), ("80", 12)))
    assert (s.weight_kg, s.reps, s.kind) == (Decimal("82.5"), 8, Kind.INCREASE)


def test_only_the_most_recent_session_decides_when_it_went_well():
    older_bad = session(("80", 5))
    s = suggest(session(("80", 9)), older_bad)
    assert s.kind == Kind.MORE_REPS


# ---- Falling short ---------------------------------------------------------


def test_falling_short_once_means_repeat_the_weight():
    s = suggest(session(("85", 8), ("85", 6)))
    assert (s.weight_kg, s.reps, s.kind) == (Decimal("85"), 8, Kind.REPEAT)
    assert s.reason == ("You did 8, 6 reps at 85 kg last time. Stay at 85 kg and aim for 8.")


def test_falling_short_twice_at_the_same_weight_deloads_about_10_percent():
    s = suggest(session(("85", 7)), session(("85", 6)))
    # 85 × 0.9 = 76.5, rounded down to a loadable 75 kg.
    assert (s.weight_kg, s.reps, s.kind) == (Decimal("75"), 8, Kind.DELOAD)
    assert s.reason == (
        "You've fallen short of 8 reps at 85 kg twice, so drop to 75 kg and build back up."
    )


def test_falling_short_after_a_weight_increase_is_not_a_deload():
    # Last time was the first try at 85 kg; the session before was at 82.5 kg.
    s = suggest(session(("85", 7)), session(("82.5", 6)))
    assert s.kind == Kind.REPEAT


def test_deload_rounds_to_the_exercise_increment():
    s = suggest(
        session(("140", 3)),
        session(("140", 4)),
        settings=Settings(rep_min=5, rep_max=8, increment_kg=LARGE_INCREMENT),
    )
    assert s.weight_kg == Decimal("125")  # 140 × 0.9 = 126 → 125


def test_deload_never_drops_to_zero():
    # 4 × 0.9 = 3.6, which rounds down to one 2.5 kg step.
    s = suggest(session(("4", 1)), session(("4", 1)))
    assert (s.weight_kg, s.kind) == (Decimal("2.5"), Kind.DELOAD)


@pytest.mark.parametrize("weight", ["2.5", "1"])
def test_nothing_lighter_to_drop_to_means_repeat_the_weight(weight):
    s = suggest(session((weight, 5)), session((weight, 4)))
    assert (s.weight_kg, s.reps, s.kind) == (Decimal(weight), 8, Kind.REPEAT)
    assert s.reason == (
        f"You did 5 reps at {weight} kg last time. Stay at {weight} kg and aim for 8."
    )


# ---- Bodyweight ------------------------------------------------------------


def test_bodyweight_exercises_just_add_reps_even_above_the_range():
    s = suggest(session(("0", 15), ("0", 14)))
    assert (s.weight_kg, s.reps, s.kind) == (Decimal("0"), 15, Kind.MORE_REPS)
    assert s.reason == "You did 15, 14 reps last time."


# ---- Settings and increments ----------------------------------------------


@pytest.mark.parametrize(
    ("rep_min", "rep_max", "increment"),
    [(0, 10, "2.5"), (10, 8, "2.5"), (8, 12, "0"), (8, 12, "-2.5")],
)
def test_invalid_settings_are_rejected(rep_min, rep_max, increment):
    with pytest.raises(ValueError):
        Settings(rep_min=rep_min, rep_max=rep_max, increment_kg=Decimal(increment))


@pytest.mark.parametrize(
    ("muscle_group", "equipment", "expected"),
    [
        ("quads", "barbell", LARGE_INCREMENT),  # squat
        ("hamstrings", "barbell", LARGE_INCREMENT),  # Romanian deadlift
        ("quads", "machine", LARGE_INCREMENT),  # leg press
        ("quads", "dumbbell", SMALL_INCREMENT),  # Bulgarian split squat
        ("chest", "barbell", SMALL_INCREMENT),  # bench press
        ("biceps", "dumbbell", SMALL_INCREMENT),
    ],
)
def test_default_increment(muscle_group, equipment, expected):
    assert default_increment(muscle_group, equipment) == expected
