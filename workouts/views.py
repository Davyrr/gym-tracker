from collections import defaultdict
from datetime import date, timedelta
from decimal import Decimal
from itertools import groupby

from django.db import IntegrityError, transaction
from django.db.models import Count, DecimalField, F, Max, Prefetch, Sum, Value
from django.db.models.functions import Coalesce, TruncWeek
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import generics, status
from rest_framework.decorators import api_view
from rest_framework.request import Request
from rest_framework.response import Response

from .models import (
    Equipment,
    Exercise,
    ExerciseSettings,
    MuscleGroup,
    Workout,
    WorkoutExercise,
    WorkoutSet,
)
from .progression import (
    DEFAULT_REP_MAX,
    DEFAULT_REP_MIN,
    SESSIONS_NEEDED,
    LoggedSet,
    Session,
    Settings,
    default_increment,
    suggest_next,
)
from .records import best_sets, new_records, strongest_set
from .serializers import (
    ExerciseRecordSerializer,
    ExerciseSerializer,
    ExerciseSettingsSerializer,
    NewRecordSerializer,
    PreviousSetSerializer,
    ProgressPointSerializer,
    SuggestionSerializer,
    WeeklyVolumeSerializer,
    WorkoutDetailSerializer,
    WorkoutExerciseSerializer,
    WorkoutSetSerializer,
    WorkoutSummarySerializer,
)


class ExerciseListCreate(generics.ListCreateAPIView):
    """GET: built-in + the user's custom exercises (?q=search&muscle=group).
    POST: create a custom exercise owned by the user."""

    serializer_class = ExerciseSerializer

    def get_queryset(self):
        exercises = Exercise.objects.available_to(self.request.user)
        query = self.request.query_params.get("q", "").strip()
        muscle = self.request.query_params.get("muscle", "")
        if query:
            exercises = exercises.filter(name__icontains=query)
        if muscle in MuscleGroup.values:
            exercises = exercises.filter(muscle_group=muscle)
        return exercises

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)


class ExerciseDetail(generics.RetrieveAPIView):
    """GET one built-in exercise, or one of the user's own."""

    serializer_class = ExerciseSerializer

    def get_queryset(self):
        return Exercise.objects.available_to(self.request.user)


@api_view(["GET"])
def exercise_choices(request: Request) -> Response:
    """Muscle groups and equipment types, so the frontend never hardcodes them."""

    def as_options(choices):
        return [{"value": value, "label": label} for value, label in choices.choices]

    return Response({"muscle_groups": as_options(MuscleGroup), "equipment": as_options(Equipment)})


# ---- Workouts -------------------------------------------------------------


def user_workouts(request: Request):
    """Only ever the logged-in user's workouts, with their sets preloaded."""
    sets = WorkoutSet.objects.select_related("exercise")
    return Workout.objects.filter(user=request.user).prefetch_related(
        Prefetch("sets", queryset=sets)
    )


def workouts_in_detail(request: Request):
    """The same, plus the exercises added to each workout."""
    exercises = WorkoutExercise.objects.select_related("exercise")
    return user_workouts(request).prefetch_related(Prefetch("exercises", queryset=exercises))


class WorkoutListCreate(generics.ListCreateAPIView):
    """GET: the user's workouts, newest first, with set count and volume.
    POST: start a new workout (409 if one is already in progress)."""

    def get_serializer_class(self):
        if self.request.method == "POST":
            return WorkoutDetailSerializer
        return WorkoutSummarySerializer

    def get_queryset(self):
        workouts = user_workouts(self.request).annotate(
            set_count=Count("sets"),
            volume=Coalesce(
                Sum(F("sets__weight_kg") * F("sets__reps"), output_field=DecimalField()),
                Value(Decimal("0")),
                output_field=DecimalField(),
            ),
        )
        # Django ignores the model's default ordering in queries that group rows.
        return workouts.order_by("-date", "-started_at")

    def create(self, request: Request, *args, **kwargs) -> Response:
        active = Workout.objects.filter(user=request.user, finished_at__isnull=True).first()
        if active is not None:
            return conflict_with(active)

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            with transaction.atomic():
                workout = serializer.save(user=request.user)
        except IntegrityError:
            # Two "start" taps at once: the database constraint caught the second.
            active = Workout.objects.get(user=request.user, finished_at__isnull=True)
            return conflict_with(active)
        return Response(WorkoutDetailSerializer(workout).data, status=status.HTTP_201_CREATED)


def conflict_with(active: Workout) -> Response:
    return Response(
        {"detail": "You already have a workout in progress.", "active_workout_id": active.id},
        status=status.HTTP_409_CONFLICT,
    )


@api_view(["GET"])
def active_workout(request: Request) -> Response:
    """The workout in progress, so the app can resume it, or null."""
    workout = workouts_in_detail(request).filter(finished_at__isnull=True).first()
    return Response({"workout": WorkoutDetailSerializer(workout).data if workout else None})


class WorkoutDetail(generics.RetrieveUpdateDestroyAPIView):
    """GET a workout with all its sets, PATCH its notes, or DELETE it."""

    serializer_class = WorkoutDetailSerializer
    http_method_names = ["get", "patch", "delete", "head", "options"]

    def get_queryset(self):
        return workouts_in_detail(self.request)


@api_view(["POST"])
def finish_workout(request: Request, pk: int) -> Response:
    workout = get_object_or_404(workouts_in_detail(request), pk=pk)
    if not workout.is_active:
        return Response(
            {"detail": "This workout is already finished."}, status=status.HTTP_400_BAD_REQUEST
        )
    if not workout.sets.exists():
        return Response(
            {"detail": "Log at least one set before finishing, or discard the workout."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    workout.finish()
    return Response(WorkoutDetailSerializer(workout).data)


# ---- Planned sets ----------------------------------------------------------


@api_view(["PUT", "DELETE"])
def workout_exercise(request: Request, pk: int, exercise_pk: int) -> Response:
    """PUT an exercise in the workout with the number of sets you plan to do, or
    change that number later. DELETE takes it out again; logged sets stay."""
    workout = get_object_or_404(Workout, pk=pk, user=request.user)
    exercise = get_object_or_404(Exercise.objects.available_to(request.user), pk=exercise_pk)
    if not workout.is_active:
        return Response(
            {"detail": "This workout is already finished."}, status=status.HTTP_400_BAD_REQUEST
        )

    if request.method == "DELETE":
        workout.exercises.filter(exercise=exercise).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    serializer = WorkoutExerciseSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    planned, created = WorkoutExercise.objects.update_or_create(
        workout=workout, exercise=exercise, defaults=serializer.validated_data
    )
    return Response(
        WorkoutExerciseSerializer(planned).data,
        status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
    )


# ---- Sets ------------------------------------------------------------------


class WorkoutSetCreate(generics.CreateAPIView):
    """POST a set to one of the user's workouts; it goes to the end of the list."""

    serializer_class = WorkoutSetSerializer

    def perform_create(self, serializer):
        with transaction.atomic():
            # Lock the workout row so two quick taps can't get the same position.
            workout = get_object_or_404(
                Workout.objects.select_for_update(),
                pk=self.kwargs["pk"],
                user=self.request.user,
            )
            last = workout.sets.aggregate(last=Max("order"))["last"]
            serializer.save(workout=workout, order=(last or 0) + 1)


class WorkoutSetDetail(generics.RetrieveUpdateDestroyAPIView):
    """PATCH a set (fix a typo) or DELETE it."""

    serializer_class = WorkoutSetSerializer
    http_method_names = ["get", "patch", "delete", "head", "options"]

    def get_queryset(self):
        return WorkoutSet.objects.filter(workout__user=self.request.user).select_related("exercise")


def past_workouts(request: Request, exercise: Exercise):
    """The user's workouts that included this exercise, most recent first.

    ?exclude_workout=<id> skips the workout you're logging right now."""
    workouts = Workout.objects.filter(user=request.user, sets__exercise=exercise)
    exclude = request.query_params.get("exclude_workout", "")
    if exclude.isdecimal():
        workouts = workouts.exclude(pk=int(exclude))
    return workouts.order_by("-started_at").distinct()


@api_view(["GET"])
def last_performance(request: Request, pk: int) -> Response:
    """The sets from the most recent workout that included this exercise, so the
    app can show "Last time: 80 kg × 8, 8, 7" and pre-fill the weight.

    ?exclude_workout=<id> skips the workout you're logging right now."""
    exercise = get_object_or_404(Exercise.objects.available_to(request.user), pk=pk)
    previous = past_workouts(request, exercise).first()
    if previous is None:
        return Response({"last": None})

    sets = previous.sets.filter(exercise=exercise).order_by("order", "id")
    return Response(
        {
            "last": {
                "workout_id": previous.id,
                "date": previous.date,
                "sets": PreviousSetSerializer(sets, many=True).data,
            }
        }
    )


# ---- Per-exercise settings -------------------------------------------------


def default_settings(user, exercise: Exercise) -> ExerciseSettings:
    """An unsaved settings row holding the defaults for this exercise."""
    return ExerciseSettings(
        user=user,
        exercise=exercise,
        rep_min=DEFAULT_REP_MIN,
        rep_max=DEFAULT_REP_MAX,
        increment_kg=default_increment(exercise.muscle_group, exercise.equipment),
    )


def settings_for(user, exercise: Exercise) -> ExerciseSettings:
    """The user's own settings for this exercise, or the defaults."""
    saved = ExerciseSettings.objects.filter(user=user, exercise=exercise).first()
    return saved or default_settings(user, exercise)


@api_view(["GET", "PUT", "DELETE"])
def exercise_settings(request: Request, pk: int) -> Response:
    """GET the rep range and weight jump for an exercise, PUT your own,
    or DELETE to go back to the defaults."""
    exercise = get_object_or_404(Exercise.objects.available_to(request.user), pk=pk)

    if request.method == "DELETE":
        ExerciseSettings.objects.filter(user=request.user, exercise=exercise).delete()
        return Response(ExerciseSettingsSerializer(default_settings(request.user, exercise)).data)

    current = settings_for(request.user, exercise)
    if request.method == "GET":
        return Response(ExerciseSettingsSerializer(current).data)

    serializer = ExerciseSettingsSerializer(current, data=request.data)
    serializer.is_valid(raise_exception=True)
    serializer.save(user=request.user, exercise=exercise)
    return Response(serializer.data)


# ---- Suggestions -----------------------------------------------------------


@api_view(["GET"])
def exercise_suggestion(request: Request, pk: int) -> Response:
    """What to lift next: a weight, a rep target and the reason, or null if
    you haven't done this exercise before.

    ?exclude_workout=<id> skips the workout you're logging right now."""
    exercise = get_object_or_404(Exercise.objects.available_to(request.user), pk=pk)
    sets = WorkoutSet.objects.filter(exercise=exercise).order_by("order", "id")
    workouts = past_workouts(request, exercise).prefetch_related(Prefetch("sets", queryset=sets))
    sessions = [
        Session([LoggedSet(s.weight_kg, s.reps) for s in workout.sets.all()])
        for workout in workouts[:SESSIONS_NEEDED]
    ]

    chosen = settings_for(request.user, exercise)
    suggestion = suggest_next(
        sessions,
        Settings(rep_min=chosen.rep_min, rep_max=chosen.rep_max, increment_kg=chosen.increment_kg),
    )
    return Response({"suggestion": SuggestionSerializer(suggestion).data if suggestion else None})


# ---- Records ---------------------------------------------------------------


def oldest_first(sets):
    """The order in which the sets were done, across workouts."""
    return sets.order_by("workout__started_at", "order", "id")


@api_view(["GET"])
def exercise_records(request: Request, pk: int) -> Response:
    """Your all-time bests for an exercise: heaviest weight and estimated
    1-rep max, and most reps without added weight."""
    exercise = get_object_or_404(Exercise.objects.available_to(request.user), pk=pk)
    sets = WorkoutSet.objects.filter(workout__user=request.user, exercise=exercise)
    records = best_sets(oldest_first(sets.select_related("workout")))
    return Response({"records": ExerciseRecordSerializer(records, many=True).data})


@api_view(["GET"])
def exercise_progress(request: Request, pk: int) -> Response:
    """Your estimated 1-rep max over time: the best set from each workout with
    this exercise, oldest first.

    The workout in progress is left out, because a warm-up set would look like
    a sudden drop. So are workouts where you added no weight."""
    exercise = get_object_or_404(Exercise.objects.available_to(request.user), pk=pk)
    sets = WorkoutSet.objects.filter(
        workout__user=request.user, workout__finished_at__isnull=False, exercise=exercise
    )
    # The workout id keeps sets together if two workouts started at the same moment.
    sets = sets.select_related("workout").order_by(
        "workout__started_at", "workout_id", "order", "id"
    )
    best_per_workout = [
        strongest_set(workout_sets) for _, workout_sets in groupby(sets, key=lambda s: s.workout_id)
    ]
    points = [best for best in best_per_workout if best is not None]
    return Response({"progress": ProgressPointSerializer(points, many=True).data})


@api_view(["GET"])
def workout_records(request: Request, pk: int) -> Response:
    """The records this workout broke, compared with the workouts before it."""
    workout = get_object_or_404(Workout, pk=pk, user=request.user)
    # Exercises in the order they were first done.
    sets_by_exercise = defaultdict(list)
    for workout_set in workout.sets.select_related("exercise").order_by("order", "id"):
        sets_by_exercise[workout_set.exercise_id].append(workout_set)

    earlier_by_exercise = defaultdict(list)
    earlier_sets = WorkoutSet.objects.filter(
        workout__user=request.user,
        workout__started_at__lt=workout.started_at,
        exercise__in=sets_by_exercise,
    )
    for workout_set in oldest_first(earlier_sets):
        earlier_by_exercise[workout_set.exercise_id].append(workout_set)

    records = [
        record
        for exercise_id, sets in sets_by_exercise.items()
        for record in new_records(sets, earlier_by_exercise[exercise_id])
    ]
    return Response({"records": NewRecordSerializer(records, many=True).data})


# ---- Weekly totals ---------------------------------------------------------

DEFAULT_VOLUME_WEEKS = 12
MAX_VOLUME_WEEKS = 52


def this_monday() -> date:
    today = timezone.localdate()
    return today - timedelta(days=today.weekday())


@api_view(["GET"])
def weekly_muscle_sets(request: Request) -> Response:
    """How many sets you did for each muscle group since Monday, most first.

    Each set counts for the main muscle of its exercise. The workout in progress
    is included, so the numbers go up while you train."""
    monday = this_monday()
    rows = (
        WorkoutSet.objects.filter(workout__user=request.user, workout__date__gte=monday)
        .values(muscle_group=F("exercise__muscle_group"))
        .annotate(sets=Count("id"))
        .order_by("-sets", "muscle_group")
    )
    muscles = [{**row, "label": MuscleGroup(row["muscle_group"]).label} for row in rows]
    return Response({"week_start": monday, "muscles": muscles})


@api_view(["GET"])
def weekly_volume(request: Request) -> Response:
    """Training volume (weight x reps, in kg) and number of sets per week, oldest first.

    ?weeks=<1-52> sets how far back to go, counting the current week. Weeks
    without training are included as zeros, so a chart shows the gaps. Sets
    without added weight count as sets but add no volume."""
    try:
        count = int(request.query_params.get("weeks", DEFAULT_VOLUME_WEEKS))
    except ValueError:
        count = 0
    if not 1 <= count <= MAX_VOLUME_WEEKS:
        return Response(
            {"weeks": [f"Must be a whole number from 1 to {MAX_VOLUME_WEEKS}."]},
            status=status.HTTP_400_BAD_REQUEST,
        )

    monday = this_monday()
    starts = [monday - timedelta(weeks=ago) for ago in reversed(range(count))]
    rows = (
        WorkoutSet.objects.filter(workout__user=request.user, workout__date__gte=starts[0])
        .annotate(week_start=TruncWeek("workout__date"))
        .values("week_start")
        .annotate(
            volume_kg=Sum(F("weight_kg") * F("reps"), output_field=DecimalField()),
            sets=Count("id"),
        )
        .order_by("week_start")
    )
    by_week = {row["week_start"]: row for row in rows}
    weeks = [
        by_week.get(start, {"week_start": start, "volume_kg": Decimal("0"), "sets": 0})
        for start in starts
    ]
    return Response({"weeks": WeeklyVolumeSerializer(weeks, many=True).data})
