from django.urls import path

from . import views

urlpatterns = [
    path("exercises/", views.ExerciseListCreate.as_view(), name="api-exercises"),
    path("exercises/choices/", views.exercise_choices, name="api-exercise-choices"),
    path("workouts/", views.WorkoutList.as_view(), name="api-workouts"),
]
