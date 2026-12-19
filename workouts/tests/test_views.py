import pytest
from django.urls import reverse

from workouts.models import Exercise

HTMX = {"HTTP_HX_REQUEST": "true", "HTTP_HX_TARGET": "exercise-results"}


def test_landing_page_for_anonymous_users(client, db):
    response = client.get(reverse("home"))
    assert response.status_code == 200
    assert b"Get started" in response.content


def test_dashboard_for_logged_in_users(auth_client):
    response = auth_client.get(reverse("home"))
    assert b"Recent workouts" in response.content


def test_exercise_list_requires_login(client, db):
    response = client.get(reverse("exercise_list"))
    assert response.status_code == 302
    assert reverse("login") in response.url


def test_exercise_list_shows_library(auth_client):
    response = auth_client.get(reverse("exercise_list"))
    assert response.status_code == 200
    assert b"Bench Press" in response.content
    assert b"Add a custom exercise" in response.content


def test_htmx_search_returns_only_the_results_partial(auth_client):
    response = auth_client.get(reverse("exercise_list"), {"q": "squat"}, **HTMX)
    content = response.content.decode()

    assert "<html" not in content
    assert "Back Squat" in content
    assert "Bench Press" not in content


def test_filter_by_muscle_group(auth_client):
    response = auth_client.get(reverse("exercise_list"), {"muscle": "calves"}, **HTMX)
    names = [e.name for e in response.context["exercises"]]
    assert names and all("Calf" in n for n in names)


def test_invalid_muscle_filter_is_ignored(auth_client):
    response = auth_client.get(reverse("exercise_list"), {"muscle": "wings"}, **HTMX)
    assert response.context["exercises"].count() == Exercise.objects.filter(owner=None).count()


def test_create_custom_exercise(auth_client, user):
    response = auth_client.post(
        reverse("exercise_create"),
        {"name": "Meadows Row", "muscle_group": "back", "equipment": "barbell"},
        HTTP_HX_REQUEST="true",
    )
    assert response.status_code == 200
    assert response["HX-Trigger"] == "exerciseCreated"
    assert Exercise.objects.get(name="Meadows Row").owner == user


def test_cannot_duplicate_a_builtin_exercise_name(auth_client):
    response = auth_client.post(
        reverse("exercise_create"),
        {"name": "bench press", "muscle_group": "chest", "equipment": "barbell"},
        HTTP_HX_REQUEST="true",
    )
    assert response.status_code == 422
    assert Exercise.objects.filter(name__iexact="bench press").count() == 1


def test_users_do_not_see_each_others_custom_exercises(auth_client, other_user):
    Exercise.objects.create(name="Secret Lift", muscle_group="core", owner=other_user)
    response = auth_client.get(reverse("exercise_list"))
    assert b"Secret Lift" not in response.content


def test_create_requires_post(auth_client):
    assert auth_client.get(reverse("exercise_create")).status_code == 405


@pytest.mark.parametrize("url_name", ["login", "signup"])
def test_auth_pages_render(client, db, url_name):
    assert client.get(reverse(url_name)).status_code == 200
