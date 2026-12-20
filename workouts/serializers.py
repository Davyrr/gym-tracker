from rest_framework import serializers

from .models import Exercise, Workout, WorkoutSet


class ExerciseSerializer(serializers.ModelSerializer):
    is_custom = serializers.BooleanField(read_only=True)
    muscle_group_label = serializers.CharField(source="get_muscle_group_display", read_only=True)
    equipment_label = serializers.CharField(source="get_equipment_display", read_only=True)

    class Meta:
        model = Exercise
        fields = [
            "id",
            "name",
            "muscle_group",
            "muscle_group_label",
            "equipment",
            "equipment_label",
            "is_custom",
        ]

    def validate_name(self, value: str) -> str:
        name = value.strip()
        user = self.context["request"].user
        if Exercise.objects.available_to(user).filter(name__iexact=name).exists():
            raise serializers.ValidationError("You already have an exercise with this name.")
        return name


class DurationMixin(serializers.Serializer):
    duration_seconds = serializers.SerializerMethodField()

    def get_duration_seconds(self, workout: Workout) -> int | None:
        duration = workout.duration
        return None if duration is None else int(duration.total_seconds())


class WorkoutSummarySerializer(DurationMixin, serializers.ModelSerializer):
    set_count = serializers.IntegerField(read_only=True)
    total_volume = serializers.DecimalField(
        source="volume", max_digits=12, decimal_places=2, read_only=True
    )

    class Meta:
        model = Workout
        fields = [
            "id",
            "date",
            "notes",
            "started_at",
            "finished_at",
            "duration_seconds",
            "set_count",
            "total_volume",
        ]


class WorkoutSetSerializer(serializers.ModelSerializer):
    exercise_name = serializers.CharField(source="exercise.name", read_only=True)
    estimated_1rm = serializers.DecimalField(max_digits=7, decimal_places=1, read_only=True)

    class Meta:
        model = WorkoutSet
        fields = [
            "id",
            "exercise",
            "exercise_name",
            "order",
            "weight_kg",
            "reps",
            "rpe",
            "estimated_1rm",
        ]
        read_only_fields = ["order"]

    def validate_exercise(self, exercise: Exercise) -> Exercise:
        # Built-in exercises, or the user's own custom ones; never someone else's.
        user = self.context["request"].user
        if not Exercise.objects.available_to(user).filter(id=exercise.id).exists():
            raise serializers.ValidationError("Unknown exercise.")
        return exercise


class PreviousSetSerializer(serializers.ModelSerializer):
    class Meta:
        model = WorkoutSet
        fields = ["weight_kg", "reps", "rpe"]


class WorkoutDetailSerializer(DurationMixin, serializers.ModelSerializer):
    is_active = serializers.BooleanField(read_only=True)
    sets = WorkoutSetSerializer(many=True, read_only=True)

    class Meta:
        model = Workout
        fields = [
            "id",
            "date",
            "notes",
            "started_at",
            "finished_at",
            "duration_seconds",
            "is_active",
            "sets",
        ]
        read_only_fields = ["date", "started_at", "finished_at"]
