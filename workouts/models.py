from datetime import datetime, timedelta
from decimal import Decimal

from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.db.models import F, Q
from django.utils import timezone

from .records import estimate_1rm


class MuscleGroup(models.TextChoices):
    CHEST = "chest", "Chest"
    BACK = "back", "Back"
    SHOULDERS = "shoulders", "Shoulders"
    BICEPS = "biceps", "Biceps"
    TRICEPS = "triceps", "Triceps"
    FOREARMS = "forearms", "Forearms"
    QUADS = "quads", "Quads"
    HAMSTRINGS = "hamstrings", "Hamstrings"
    GLUTES = "glutes", "Glutes"
    CALVES = "calves", "Calves"
    CORE = "core", "Core"
    FULL_BODY = "full_body", "Full body"


class Equipment(models.TextChoices):
    BARBELL = "barbell", "Barbell"
    DUMBBELL = "dumbbell", "Dumbbell"
    MACHINE = "machine", "Machine"
    CABLE = "cable", "Cable"
    BODYWEIGHT = "bodyweight", "Bodyweight"
    OTHER = "other", "Other"


class ExerciseQuerySet(models.QuerySet):
    def available_to(self, user):
        """Built-in exercises plus the user's own custom ones."""
        return self.filter(Q(owner__isnull=True) | Q(owner=user))


class Exercise(models.Model):
    """A lift. owner=None means a built-in exercise shared by everyone."""

    name = models.CharField(max_length=100)
    muscle_group = models.CharField(max_length=20, choices=MuscleGroup.choices)
    equipment = models.CharField(max_length=20, choices=Equipment.choices, default=Equipment.OTHER)
    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.CASCADE,
        related_name="custom_exercises",
    )

    objects = ExerciseQuerySet.as_manager()

    class Meta:
        ordering = ["name"]
        constraints = [
            models.UniqueConstraint(
                fields=["name"],
                condition=Q(owner__isnull=True),
                name="unique_builtin_exercise_name",
            ),
            models.UniqueConstraint(
                fields=["name", "owner"],
                condition=Q(owner__isnull=False),
                name="unique_custom_exercise_name_per_user",
            ),
        ]

    def __str__(self) -> str:
        return self.name

    @property
    def is_custom(self) -> bool:
        return self.owner_id is not None


class Workout(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="workouts"
    )
    date = models.DateField(default=timezone.localdate)
    notes = models.TextField(blank=True)
    started_at = models.DateTimeField(default=timezone.now)
    finished_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-date", "-started_at"]
        constraints = [
            # A user can only have one workout in progress at a time.
            models.UniqueConstraint(
                fields=["user"],
                condition=Q(finished_at__isnull=True),
                name="one_active_workout_per_user",
            ),
            models.CheckConstraint(
                condition=Q(finished_at__isnull=True) | Q(finished_at__gte=F("started_at")),
                name="workout_finishes_after_it_starts",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.user} – {self.date:%Y-%m-%d}"

    @property
    def is_active(self) -> bool:
        return self.finished_at is None

    @property
    def duration(self) -> timedelta | None:
        """How long the workout took, or None while it's still in progress."""
        if self.finished_at is None:
            return None
        return self.finished_at - self.started_at

    def finish(self, at: datetime | None = None) -> None:
        self.finished_at = at or timezone.now()
        self.save(update_fields=["finished_at"])

    @property
    def total_volume(self) -> Decimal:
        """Sum of weight × reps over all sets, in kg."""
        return sum((s.volume for s in self.sets.all()), Decimal("0"))


class WorkoutSet(models.Model):
    """One set of an exercise inside a workout.

    Named WorkoutSet rather than Set to avoid shadowing Python's built-in set.
    """

    workout = models.ForeignKey(Workout, on_delete=models.CASCADE, related_name="sets")
    exercise = models.ForeignKey(Exercise, on_delete=models.PROTECT, related_name="sets")
    order = models.PositiveSmallIntegerField(default=0)
    weight_kg = models.DecimalField(
        max_digits=6,
        decimal_places=2,
        validators=[MinValueValidator(Decimal("0"))],
        help_text="0 for bodyweight exercises.",
    )
    reps = models.PositiveSmallIntegerField(
        validators=[MinValueValidator(1), MaxValueValidator(999)]
    )
    rpe = models.DecimalField(
        "RPE",
        max_digits=3,
        decimal_places=1,
        null=True,
        blank=True,
        validators=[MinValueValidator(Decimal("1")), MaxValueValidator(Decimal("10"))],
        help_text="Rate of perceived exertion, 1–10.",
    )

    class Meta:
        ordering = ["workout", "order", "id"]

    def __str__(self) -> str:
        return f"{self.exercise}: {self.weight_kg} kg × {self.reps}"

    @property
    def volume(self) -> Decimal:
        return self.weight_kg * self.reps

    @property
    def estimated_1rm(self) -> Decimal:
        return estimate_1rm(self.weight_kg, self.reps)


class WorkoutExercise(models.Model):
    """An exercise added to a workout, with how many sets you plan to do.

    The number is only a target: nothing stops you from doing fewer or more sets.
    """

    workout = models.ForeignKey(Workout, on_delete=models.CASCADE, related_name="exercises")
    exercise = models.ForeignKey(Exercise, on_delete=models.CASCADE, related_name="+")
    target_sets = models.PositiveSmallIntegerField(
        validators=[MinValueValidator(1), MaxValueValidator(20)]
    )

    class Meta:
        ordering = ["workout", "id"]  # the order in which they were added
        constraints = [
            models.UniqueConstraint(
                fields=["workout", "exercise"], name="exercise_planned_once_per_workout"
            )
        ]

    def __str__(self) -> str:
        return f"{self.exercise}: {self.target_sets} sets"


class Routine(models.Model):
    """A saved workout template, e.g. "Push day"."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="routines"
    )
    name = models.CharField(max_length=100)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name"]
        constraints = [
            models.UniqueConstraint(fields=["user", "name"], name="unique_routine_name_per_user")
        ]

    def __str__(self) -> str:
        return self.name


class RoutineExercise(models.Model):
    routine = models.ForeignKey(Routine, on_delete=models.CASCADE, related_name="items")
    exercise = models.ForeignKey(Exercise, on_delete=models.PROTECT)
    order = models.PositiveSmallIntegerField(default=0)
    target_sets = models.PositiveSmallIntegerField(default=3)
    target_reps = models.PositiveSmallIntegerField(default=8)

    class Meta:
        ordering = ["routine", "order", "id"]

    def __str__(self) -> str:
        return f"{self.exercise} {self.target_sets}×{self.target_reps}"


class ExerciseSettings(models.Model):
    """A user's own rep range and weight jump for one exercise.

    Without a row here, the defaults from workouts.progression apply.
    """

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="exercise_settings"
    )
    exercise = models.ForeignKey(Exercise, on_delete=models.CASCADE, related_name="settings")
    rep_min = models.PositiveSmallIntegerField(validators=[MinValueValidator(1)])
    rep_max = models.PositiveSmallIntegerField(validators=[MaxValueValidator(100)])
    increment_kg = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        validators=[MinValueValidator(Decimal("0.25")), MaxValueValidator(Decimal("50"))],
    )

    class Meta:
        verbose_name_plural = "exercise settings"
        constraints = [
            models.UniqueConstraint(
                fields=["user", "exercise"], name="one_settings_row_per_user_exercise"
            ),
            models.CheckConstraint(
                condition=Q(rep_min__gte=1) & Q(rep_min__lte=F("rep_max")),
                name="rep_range_is_valid",
            ),
            models.CheckConstraint(condition=Q(increment_kg__gt=0), name="increment_is_positive"),
        ]

    def __str__(self) -> str:
        return f"{self.user} · {self.exercise}: {self.rep_min}–{self.rep_max}"
