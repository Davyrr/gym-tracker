"""Tests for finding personal records (no database needed)."""

from decimal import Decimal

import pytest

from workouts.progression import LoggedSet
from workouts.records import RecordKind, best_sets, estimate_1rm, new_records

WEIGHT, ESTIMATED_1RM, REPS = RecordKind.WEIGHT, RecordKind.ESTIMATED_1RM, RecordKind.REPS


def sets(*pairs: tuple[str, int]) -> list[LoggedSet]:
    """sets(("80", 10), ("80", 9)) → those sets, oldest first."""
    return [LoggedSet(Decimal(weight), reps) for weight, reps in pairs]


def broken(now, earlier) -> dict[RecordKind, tuple[Decimal, Decimal]]:
    """{kind: (new value, previous value)} for the records `now` broke."""
    return {r.kind: (r.value, r.previous) for r in new_records(now, earlier)}


# ---- Best sets -------------------------------------------------------------


def test_no_sets_means_no_bests():
    assert best_sets([]) == []


def test_heaviest_weight_and_best_1rm_can_be_different_sets():
    heavy, strong = sets(("100", 1), ("90", 6))
    # 90 kg × 6 is worth 108 kg for a single, more than the 100 kg single.
    assert [(r.kind, r.set, r.value) for r in best_sets([heavy, strong])] == [
        (WEIGHT, heavy, Decimal("100")),
        (ESTIMATED_1RM, strong, Decimal("108.0")),
    ]


def test_the_earliest_of_equal_sets_is_the_best():
    first, second = sets(("80", 8), ("80", 8))
    assert all(r.set is first for r in best_sets([first, second]))


def test_bodyweight_sets_count_reps():
    pull_ups = sets(("0", 8), ("0", 11), ("0", 9))
    assert [(r.kind, r.value) for r in best_sets(pull_ups)] == [(REPS, Decimal("11"))]


def test_weighted_and_bodyweight_sets_are_judged_separately():
    pull_ups = sets(("0", 15), ("10", 6))
    assert {r.kind: r.value for r in best_sets(pull_ups)} == {
        WEIGHT: Decimal("10"),
        ESTIMATED_1RM: Decimal("12.0"),
        REPS: Decimal("15"),
    }


# ---- New records -----------------------------------------------------------


def test_the_first_workout_is_a_starting_point_not_a_record():
    assert new_records(sets(("60", 10), ("80", 8)), earlier=[]) == []


def test_a_heavier_set_breaks_both_records():
    assert broken(sets(("82.5", 8)), earlier=sets(("80", 8))) == {
        WEIGHT: (Decimal("82.5"), Decimal("80")),
        ESTIMATED_1RM: (Decimal("104.5"), Decimal("101.3")),
    }


def test_more_reps_at_the_same_weight_is_only_a_1rm_record():
    assert broken(sets(("80", 9)), earlier=sets(("80", 8))) == {
        ESTIMATED_1RM: (Decimal("104.0"), Decimal("101.3")),
    }


def test_more_weight_for_fewer_reps_can_be_only_a_weight_record():
    assert broken(sets(("85", 5)), earlier=sets(("80", 10))) == {
        WEIGHT: (Decimal("85"), Decimal("80")),
    }


def test_matching_a_record_does_not_break_it():
    assert new_records(sets(("80", 8)), earlier=sets(("80", 8))) == []


def test_only_the_best_set_of_a_workout_gets_the_record():
    lighter, best, again = sets(("85", 5), ("90", 5), ("90", 5))
    records = new_records([lighter, best, again], earlier=sets(("80", 5)))
    assert [r.kind for r in records] == [WEIGHT, ESTIMATED_1RM]
    assert all(r.set is best for r in records)


def test_all_earlier_workouts_count_not_just_the_last_one():
    assert new_records(sets(("85", 5)), earlier=sets(("100", 5), ("80", 5))) == []


def test_more_bodyweight_reps_is_a_record():
    assert broken(sets(("0", 12)), earlier=sets(("0", 10))) == {
        REPS: (Decimal("12"), Decimal("10")),
    }


def test_adding_weight_for_the_first_time_has_nothing_to_beat():
    assert new_records(sets(("10", 6)), earlier=sets(("0", 12))) == []


# ---- Estimated 1RM ---------------------------------------------------------


@pytest.mark.parametrize(
    ("weight", "reps", "expected"), [("100", 1, "100"), ("100", 5, "116.7"), ("0", 12, "0.0")]
)
def test_estimate_1rm(weight, reps, expected):
    assert estimate_1rm(Decimal(weight), reps) == Decimal(expected)
