from django.contrib import admin

from .models import (
    Exercise,
    ExerciseSettings,
    Routine,
    RoutineExercise,
    Workout,
    WorkoutExercise,
    WorkoutSet,
)


@admin.register(Exercise)
class ExerciseAdmin(admin.ModelAdmin):
    list_display = ["name", "muscle_group", "equipment", "owner"]
    list_filter = ["muscle_group", "equipment"]
    search_fields = ["name"]


class WorkoutSetInline(admin.TabularInline):
    model = WorkoutSet
    extra = 1
    autocomplete_fields = ["exercise"]


class WorkoutExerciseInline(admin.TabularInline):
    model = WorkoutExercise
    extra = 0
    autocomplete_fields = ["exercise"]


@admin.register(Workout)
class WorkoutAdmin(admin.ModelAdmin):
    list_display = ["date", "user", "notes"]
    list_filter = ["date"]
    inlines = [WorkoutExerciseInline, WorkoutSetInline]


class RoutineExerciseInline(admin.TabularInline):
    model = RoutineExercise
    extra = 1
    autocomplete_fields = ["exercise"]


@admin.register(Routine)
class RoutineAdmin(admin.ModelAdmin):
    list_display = ["name", "user"]
    inlines = [RoutineExerciseInline]


@admin.register(ExerciseSettings)
class ExerciseSettingsAdmin(admin.ModelAdmin):
    list_display = ["user", "exercise", "rep_min", "rep_max", "increment_kg"]
    autocomplete_fields = ["exercise"]
