from django.contrib import messages
from django.contrib.auth.decorators import login_required
from django.shortcuts import redirect, render
from django.views.decorators.http import require_http_methods

from .forms import ExerciseForm
from .models import Exercise, MuscleGroup


def home(request):
    if not request.user.is_authenticated:
        return render(request, "workouts/landing.html")
    recent_workouts = request.user.workouts.prefetch_related("sets")[:5]
    return render(request, "workouts/dashboard.html", {"recent_workouts": recent_workouts})


@login_required
def exercise_list(request):
    exercises = Exercise.objects.available_to(request.user)

    query = request.GET.get("q", "").strip()
    muscle = request.GET.get("muscle", "")
    if query:
        exercises = exercises.filter(name__icontains=query)
    if muscle in MuscleGroup.values:
        exercises = exercises.filter(muscle_group=muscle)

    context = {
        "exercises": exercises,
        "query": query,
        "muscle": muscle,
        "muscle_groups": MuscleGroup.choices,
        "form": ExerciseForm(user=request.user),
    }
    # HTMX requests (live search / filter) only need the list itself.
    if request.headers.get("HX-Request") and request.headers.get("HX-Target") == "exercise-results":
        return render(request, "workouts/partials/exercise_results.html", context)
    return render(request, "workouts/exercise_list.html", context)


@login_required
@require_http_methods(["POST"])
def exercise_create(request):
    form = ExerciseForm(request.POST, user=request.user)
    if form.is_valid():
        exercise = form.save()
        messages.success(request, f"Added “{exercise.name}”.")
        if request.headers.get("HX-Request"):
            response = render(
                request,
                "workouts/partials/exercise_form.html",
                {"form": ExerciseForm(user=request.user)},
            )
            response["HX-Trigger"] = "exerciseCreated"
            return response
        return redirect("exercise_list")

    if request.headers.get("HX-Request"):
        return render(request, "workouts/partials/exercise_form.html", {"form": form}, status=422)
    return redirect("exercise_list")
