"""Personal records: your best sets of an exercise.

Like the suggestion logic, this is plain Python with no database access.
Records are worked out from your sets each time instead of being stored, so
fixing a typo or deleting a set can never leave a wrong record behind.
"""

from __future__ import annotations

from collections.abc import Iterable, Sequence
from dataclasses import dataclass
from decimal import Decimal
from enum import StrEnum
from typing import Protocol


class Lift(Protocol):
    """Anything with a weight and reps, such as a WorkoutSet."""

    weight_kg: Decimal
    reps: int


class RecordKind(StrEnum):
    WEIGHT = "weight"  # heaviest weight, for any number of reps
    ESTIMATED_1RM = "estimated_1rm"  # best estimated one-rep max
    REPS = "reps"  # most reps without added weight


@dataclass(frozen=True)
class Record:
    kind: RecordKind
    set: Lift
    value: Decimal  # in kg, or a number of reps
    previous: Decimal | None = None  # what it beat, for a new record


def estimate_1rm(weight_kg: Decimal, reps: int) -> Decimal:
    """Estimated one-rep max using the Epley formula: w × (1 + reps / 30)."""
    if reps == 1:
        return weight_kg
    return (weight_kg * (1 + Decimal(reps) / 30)).quantize(Decimal("0.1"))


def strongest_set(sets: Iterable[Lift]) -> Lift | None:
    """The set with the best estimated 1-rep max; the first one if several are equal.

    None if every set was done without added weight.
    """
    weighted = [s for s in sets if s.weight_kg > 0]
    return max(weighted, key=lambda s: estimate_1rm(s.weight_kg, s.reps), default=None)


def best_sets(sets: Sequence[Lift]) -> list[Record]:
    """The best set of each kind; the earliest one if several are equal.

    `sets` are sets of one exercise, oldest first.
    """
    weighted = [s for s in sets if s.weight_kg > 0]
    bodyweight = [s for s in sets if s.weight_kg == 0]
    records = []
    if weighted:
        heaviest = max(weighted, key=lambda s: s.weight_kg)
        records.append(Record(RecordKind.WEIGHT, heaviest, heaviest.weight_kg))
        strongest = strongest_set(weighted)
        records.append(
            Record(
                RecordKind.ESTIMATED_1RM,
                strongest,
                estimate_1rm(strongest.weight_kg, strongest.reps),
            )
        )
    if bodyweight:
        longest = max(bodyweight, key=lambda s: s.reps)
        records.append(Record(RecordKind.REPS, longest, Decimal(longest.reps)))
    return records


def new_records(sets: Sequence[Lift], earlier: Sequence[Lift]) -> list[Record]:
    """The records that one workout's sets broke, at most one of each kind.

    `earlier` are the sets of the same exercise from all workouts before it.
    The first time you do an exercise there is nothing to beat, so it sets the
    starting point instead of making every set a record.
    """
    before = {record.kind: record.value for record in best_sets(earlier)}
    return [
        Record(best.kind, best.set, best.value, previous=before[best.kind])
        for best in best_sets(sets)
        if best.kind in before and best.value > before[best.kind]
    ]
