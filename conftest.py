import pytest
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient

from workouts.models import Exercise, Workout


@pytest.fixture(autouse=True)
def fast_passwords(settings):
    """Real password hashing is slow on purpose; tests don't need that."""
    settings.PASSWORD_HASHERS = ["django.contrib.auth.hashers.MD5PasswordHasher"]


@pytest.fixture
def user(db):
    return get_user_model().objects.create_user(username="lifter", password="test-pass-123")


@pytest.fixture
def other_user(db):
    return get_user_model().objects.create_user(username="someone", password="test-pass-123")


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def auth_client(api_client, user):
    api_client.force_login(user)
    return api_client


@pytest.fixture
def bench(db):
    return Exercise.objects.get(name="Bench Press", owner=None)


@pytest.fixture
def squat(db):
    return Exercise.objects.get(name="Back Squat", owner=None)


@pytest.fixture
def workout(user):
    return Workout.objects.create(user=user)
