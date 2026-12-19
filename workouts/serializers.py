from rest_framework import serializers

from .models import Exercise, Workout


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


class WorkoutSummarySerializer(serializers.ModelSerializer):
    set_count = serializers.IntegerField(read_only=True)
    total_volume = serializers.DecimalField(
        source="volume", max_digits=12, decimal_places=2, read_only=True
    )

    class Meta:
        model = Workout
        fields = ["id", "date", "notes", "set_count", "total_volume"]
