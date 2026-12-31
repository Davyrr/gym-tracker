from rest_framework import serializers

from .models import Exercise, ExerciseSettings, Workout, WorkoutExercise, WorkoutSet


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
    exercise_names = serializers.SerializerMethodField()

    def get_exercise_names(self, workout: Workout) -> list[str]:
        """Exercises in the order they were first done (uses prefetched sets)."""
        names: list[str] = []
        for workout_set in sorted(workout.sets.all(), key=lambda s: (s.order, s.id)):
            if workout_set.exercise.name not in names:
                names.append(workout_set.exercise.name)
        return names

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
            "exercise_names",
        ]


class WorkoutSetSerializer(serializers.ModelSerializer):
    exercise_name = serializers.CharField(source="exercise.name", read_only=True)
    muscle_group = serializers.CharField(source="exercise.muscle_group", read_only=True)
    muscle_group_label = serializers.CharField(
        source="exercise.get_muscle_group_display", read_only=True
    )
    estimated_1rm = serializers.DecimalField(max_digits=7, decimal_places=1, read_only=True)

    class Meta:
        model = WorkoutSet
        fields = [
            "id",
            "exercise",
            "exercise_name",
            "muscle_group",
            "muscle_group_label",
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


class WorkoutExerciseSerializer(serializers.ModelSerializer):
    """An exercise added to a workout, with the planned number of sets."""

    exercise_name = serializers.CharField(source="exercise.name", read_only=True)

    class Meta:
        model = WorkoutExercise
        fields = ["exercise", "exercise_name", "target_sets"]
        read_only_fields = ["exercise"]


class WorkoutDetailSerializer(DurationMixin, serializers.ModelSerializer):
    is_active = serializers.BooleanField(read_only=True)
    exercises = WorkoutExerciseSerializer(many=True, read_only=True)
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
            "exercises",
            "sets",
        ]
        read_only_fields = ["date", "started_at", "finished_at"]


class ExerciseSettingsSerializer(serializers.ModelSerializer):
    """The rep range and weight jump used for suggestions on one exercise."""

    is_custom = serializers.SerializerMethodField()

    class Meta:
        model = ExerciseSettings
        fields = ["rep_min", "rep_max", "increment_kg", "is_custom"]

    def get_is_custom(self, obj: ExerciseSettings) -> bool:
        return obj.pk is not None

    def validate(self, attrs):
        rep_min = attrs.get("rep_min", getattr(self.instance, "rep_min", None))
        rep_max = attrs.get("rep_max", getattr(self.instance, "rep_max", None))
        if rep_min is not None and rep_max is not None and rep_min > rep_max:
            raise serializers.ValidationError({"rep_max": ["Must be at least the minimum reps."]})
        return attrs


class SuggestionSerializer(serializers.Serializer):
    """Read-only view of a progression.Suggestion."""

    weight_kg = serializers.DecimalField(max_digits=7, decimal_places=2)
    reps = serializers.IntegerField()
    kind = serializers.CharField()
    reason = serializers.CharField()


class RecordSerializer(serializers.Serializer):
    """Read-only view of a records.Record, with the set that earned it."""

    kind = serializers.CharField()
    value = serializers.CharField()  # kg, or a number of reps
    set_id = serializers.IntegerField(source="set.id")
    weight_kg = serializers.DecimalField(source="set.weight_kg", max_digits=6, decimal_places=2)
    reps = serializers.IntegerField(source="set.reps")


class ExerciseRecordSerializer(RecordSerializer):
    """One of your all-time bests, with the workout it's from."""

    workout_id = serializers.IntegerField(source="set.workout_id")
    date = serializers.DateField(source="set.workout.date")


class NewRecordSerializer(RecordSerializer):
    """A record broken in a workout, with what it beat."""

    previous = serializers.CharField()
    exercise = serializers.IntegerField(source="set.exercise_id")
    exercise_name = serializers.CharField(source="set.exercise.name")


class ProgressPointSerializer(serializers.ModelSerializer):
    """The best set of one workout, as a point on the progress chart."""

    date = serializers.DateField(source="workout.date")
    set_id = serializers.IntegerField(source="id")
    estimated_1rm = serializers.DecimalField(max_digits=7, decimal_places=1)

    class Meta:
        model = WorkoutSet
        fields = ["workout_id", "date", "set_id", "weight_kg", "reps", "estimated_1rm"]


class WeeklyVolumeSerializer(serializers.Serializer):
    """The training done in one week, starting on Monday."""

    week_start = serializers.DateField()
    volume_kg = serializers.DecimalField(max_digits=12, decimal_places=2)
    sets = serializers.IntegerField()
