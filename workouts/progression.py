"""Progressive overload: what should you lift next time?

This uses *double progression*, a common way to get stronger steadily:

1. Each exercise has a rep range, for example 8–12.
2. Keep the same weight and add reps until you hit the top of the range on
   every working set.
3. Then add weight and start again from the bottom of the range.
4. If you fall short of the bottom of the range twice in a row at the same
   weight, take about 10% off (a "deload") and build back up.

Everything here is plain Python with no database access, so it is quick to
test and easy to reason about. The API layer gathers your recent sessions
and passes them in.
"""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from decimal import ROUND_FLOOR, Decimal
from enum import StrEnum

DEFAULT_REP_MIN = 8
DEFAULT_REP_MAX = 12
SMALL_INCREMENT = Decimal("2.5")
LARGE_INCREMENT = Decimal("5")
DELOAD_FACTOR = Decimal("0.9")
SESSIONS_NEEDED = 2  # suggest_next never looks further back than this

# Big lower-body lifts can take bigger jumps than, say, a curl.
_LOWER_BODY = {"quads", "hamstrings", "glutes"}
_HEAVY_EQUIPMENT = {"barbell", "machine"}


def default_increment(muscle_group: str, equipment: str) -> Decimal:
    """+5 kg for lower-body barbell/machine lifts, +2.5 kg for everything else."""
    if muscle_group in _LOWER_BODY and equipment in _HEAVY_EQUIPMENT:
        return LARGE_INCREMENT
    return SMALL_INCREMENT


@dataclass(frozen=True)
class LoggedSet:
    weight_kg: Decimal
    reps: int


@dataclass(frozen=True)
class Session:
    """All sets of one exercise in one workout, in the order they were done."""

    sets: Sequence[LoggedSet]

    @property
    def top_weight(self) -> Decimal:
        return max(s.weight_kg for s in self.sets)

    @property
    def working_sets(self) -> list[LoggedSet]:
        """Sets at the heaviest weight; lighter ones count as warm-ups."""
        top = self.top_weight
        return [s for s in self.sets if s.weight_kg == top]


class Kind(StrEnum):
    INCREASE = "increase"  # hit the top of the range: add weight
    MORE_REPS = "more_reps"  # inside the range: same weight, one more rep
    REPEAT = "repeat"  # fell short once: try the same weight again
    DELOAD = "deload"  # fell short twice: take ~10% off


@dataclass(frozen=True)
class Suggestion:
    weight_kg: Decimal
    reps: int
    kind: Kind
    reason: str


@dataclass(frozen=True)
class Settings:
    rep_min: int = DEFAULT_REP_MIN
    rep_max: int = DEFAULT_REP_MAX
    increment_kg: Decimal = SMALL_INCREMENT

    def __post_init__(self) -> None:
        if not 1 <= self.rep_min <= self.rep_max:
            raise ValueError("Need 1 <= rep_min <= rep_max.")
        if self.increment_kg <= 0:
            raise ValueError("The weight increment must be positive.")


def suggest_next(sessions: Sequence[Session], settings: Settings) -> Suggestion | None:
    """Suggest the next session's weight and reps.

    `sessions` are past sessions of one exercise, **most recent first**.
    Returns None when there is no history to go on.
    """
    sessions = [s for s in sessions if s.sets]
    if not sessions:
        return None

    last = sessions[0]
    weight = last.top_weight
    reps = [s.reps for s in last.working_sets]
    lowest = min(reps)
    kg = _kg(weight)

    # Bodyweight exercises (0 kg) can only progress by adding reps.
    if weight == 0:
        return Suggestion(weight, lowest + 1, Kind.MORE_REPS, f"You did {_reps(reps)} last time.")

    if lowest >= settings.rep_max:
        new_weight = weight + settings.increment_kg
        return Suggestion(
            new_weight,
            settings.rep_min,
            Kind.INCREASE,
            f"You hit {settings.rep_max}+ reps on every set at {kg} kg last time, "
            f"so go up to {_kg(new_weight)} kg.",
        )

    if lowest >= settings.rep_min:
        return Suggestion(
            weight,
            lowest + 1,
            Kind.MORE_REPS,
            f"You did {_reps(reps)} at {kg} kg last time. Aim for one more rep.",
        )

    # Fell short of the range. Twice in a row at this weight means it's time to back off.
    if len(sessions) > 1 and _fell_short_at(sessions[1], weight, settings.rep_min):
        new_weight = _round_down(weight * DELOAD_FACTOR, settings.increment_kg)
        # At the lightest loadable weight there is nothing to drop to, so repeat it instead.
        if new_weight < weight:
            return Suggestion(
                new_weight,
                settings.rep_min,
                Kind.DELOAD,
                f"You've fallen short of {settings.rep_min} reps at {kg} kg twice, "
                f"so drop to {_kg(new_weight)} kg and build back up.",
            )

    return Suggestion(
        weight,
        settings.rep_min,
        Kind.REPEAT,
        f"You did {_reps(reps)} at {kg} kg last time. "
        f"Stay at {kg} kg and aim for {settings.rep_min}.",
    )


def _fell_short_at(session: Session, weight: Decimal, rep_min: int) -> bool:
    return session.top_weight == weight and min(s.reps for s in session.working_sets) < rep_min


def _round_down(value: Decimal, step: Decimal) -> Decimal:
    """Round down to a weight you can actually load, e.g. 72.9 → 72.5 with 2.5 kg steps.

    Never less than one step: 0 kg would turn a weighted exercise into a bodyweight one."""
    rounded = (value / step).to_integral_value(rounding=ROUND_FLOOR) * step
    return max(rounded, step)


def _kg(value: Decimal) -> str:
    """80.00 → '80', 82.50 → '82.5'."""
    return format(value.normalize(), "f")


def _reps(reps: Sequence[int]) -> str:
    return f"{', '.join(map(str, reps))} rep{'s' if reps != [1] else ''}"
