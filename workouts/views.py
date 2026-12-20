from decimal import Decimal

from django.db import IntegrityError, transaction
from django.db.models import Count, DecimalField, F, Prefetch, Sum, Value
from django.db.models.functions import Coalesce
from django.shortcuts import get_object_or_404
from rest_framework import generics, status
from rest_framework.decorators import api_view
from rest_framework.request import Request
from rest_framework.response import Response

from .models import Equipment, Exercise, MuscleGroup, Workout, WorkoutSet
from .serializers import (
    ExerciseSerializer,
    WorkoutDetailSerializer,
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


class WorkoutListCreate(generics.ListCreateAPIView):
    """GET: the user's workouts, newest first, with set count and volume.
    POST: start a new workout (409 if one is already in progress)."""

    def get_serializer_class(self):
        if self.request.method == "POST":
            return WorkoutDetailSerializer
        return WorkoutSummarySerializer

    def get_queryset(self):
        return Workout.objects.filter(user=self.request.user).annotate(
            set_count=Count("sets"),
            volume=Coalesce(
                Sum(F("sets__weight_kg") * F("sets__reps"), output_field=DecimalField()),
                Value(Decimal("0")),
                output_field=DecimalField(),
            ),
        )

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
    workout = user_workouts(request).filter(finished_at__isnull=True).first()
    return Response({"workout": WorkoutDetailSerializer(workout).data if workout else None})


class WorkoutDetail(generics.RetrieveUpdateDestroyAPIView):
    """GET a workout with all its sets, PATCH its notes, or DELETE it."""

    serializer_class = WorkoutDetailSerializer
    http_method_names = ["get", "patch", "delete", "head", "options"]

    def get_queryset(self):
        return user_workouts(self.request)


@api_view(["POST"])
def finish_workout(request: Request, pk: int) -> Response:
    workout = get_object_or_404(user_workouts(request), pk=pk)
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
