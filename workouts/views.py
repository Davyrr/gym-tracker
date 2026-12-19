from decimal import Decimal

from django.db.models import Count, DecimalField, F, Sum, Value
from django.db.models.functions import Coalesce
from rest_framework import generics
from rest_framework.decorators import api_view
from rest_framework.request import Request
from rest_framework.response import Response

from .models import Equipment, Exercise, MuscleGroup, Workout
from .serializers import ExerciseSerializer, WorkoutSummarySerializer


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


class WorkoutList(generics.ListAPIView):
    """The user's workouts, newest first, with set count and volume."""

    serializer_class = WorkoutSummarySerializer

    def get_queryset(self):
        return Workout.objects.filter(user=self.request.user).annotate(
            set_count=Count("sets"),
            volume=Coalesce(
                Sum(F("sets__weight_kg") * F("sets__reps"), output_field=DecimalField()),
                Value(Decimal("0")),
                output_field=DecimalField(),
            ),
        )
