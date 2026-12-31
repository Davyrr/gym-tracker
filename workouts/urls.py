from django.urls import path

from . import views

urlpatterns = [
    path("exercises/", views.ExerciseListCreate.as_view(), name="api-exercises"),
    path("exercises/choices/", views.exercise_choices, name="api-exercise-choices"),
    path("exercises/<int:pk>/", views.ExerciseDetail.as_view(), name="api-exercise-detail"),
    path(
        "exercises/<int:pk>/last-performance/",
        views.last_performance,
        name="api-exercise-last-performance",
    ),
    path(
        "exercises/<int:pk>/settings/",
        views.exercise_settings,
        name="api-exercise-settings",
    ),
    path(
        "exercises/<int:pk>/suggestion/",
        views.exercise_suggestion,
        name="api-exercise-suggestion",
    ),
    path(
        "exercises/<int:pk>/records/",
        views.exercise_records,
        name="api-exercise-records",
    ),
    path(
        "exercises/<int:pk>/progress/",
        views.exercise_progress,
        name="api-exercise-progress",
    ),
    path("workouts/", views.WorkoutListCreate.as_view(), name="api-workouts"),
    path("workouts/active/", views.active_workout, name="api-workout-active"),
    path("workouts/<int:pk>/", views.WorkoutDetail.as_view(), name="api-workout-detail"),
    path("workouts/<int:pk>/finish/", views.finish_workout, name="api-workout-finish"),
    path("workouts/<int:pk>/records/", views.workout_records, name="api-workout-records"),
    path("workouts/<int:pk>/sets/", views.WorkoutSetCreate.as_view(), name="api-workout-sets"),
    path("muscles/week/", views.weekly_muscle_sets, name="api-weekly-muscle-sets"),
    path(
        "workouts/<int:pk>/exercises/<int:exercise_pk>/",
        views.workout_exercise,
        name="api-workout-exercise",
    ),
    path("volume/weekly/", views.weekly_volume, name="api-weekly-volume"),
    path("sets/<int:pk>/", views.WorkoutSetDetail.as_view(), name="api-set-detail"),
]
