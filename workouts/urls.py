from django.urls import path

from . import views

urlpatterns = [
    path("exercises/", views.ExerciseListCreate.as_view(), name="api-exercises"),
    path("exercises/choices/", views.exercise_choices, name="api-exercise-choices"),
    path("workouts/", views.WorkoutListCreate.as_view(), name="api-workouts"),
    path("workouts/active/", views.active_workout, name="api-workout-active"),
    path("workouts/<int:pk>/", views.WorkoutDetail.as_view(), name="api-workout-detail"),
    path("workouts/<int:pk>/finish/", views.finish_workout, name="api-workout-finish"),
]
