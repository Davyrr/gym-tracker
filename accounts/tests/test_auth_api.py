import pytest
from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework.test import APIClient

PASSWORD = "S3cure-pass-123"


def test_me_is_null_when_logged_out(api_client, db):
    response = api_client.get(reverse("api-me"))
    assert response.status_code == 200
    assert response.json() == {"user": None}
    assert "csrftoken" in response.cookies


def test_me_returns_the_logged_in_user(auth_client, user):
    response = auth_client.get(reverse("api-me"))
    assert response.json() == {"user": {"id": user.id, "username": "lifter"}}


def test_signup_creates_user_and_logs_in(api_client, db):
    response = api_client.post(
        reverse("api-signup"), {"username": "newlifter", "password": PASSWORD}, format="json"
    )
    assert response.status_code == 201
    assert response.json()["user"]["username"] == "newlifter"
    assert get_user_model().objects.filter(username="newlifter").exists()
    assert api_client.get(reverse("api-me")).json()["user"]["username"] == "newlifter"


def test_signup_rejects_weak_password(api_client, db):
    response = api_client.post(
        reverse("api-signup"), {"username": "newlifter", "password": "123"}, format="json"
    )
    assert response.status_code == 400
    assert "password" in response.json() or "non_field_errors" in response.json()
    assert not get_user_model().objects.filter(username="newlifter").exists()


def test_signup_rejects_taken_username(api_client, user):
    response = api_client.post(
        reverse("api-signup"), {"username": "lifter", "password": PASSWORD}, format="json"
    )
    assert response.status_code == 400
    assert "username" in response.json()


def test_login_and_logout(api_client, user):
    response = api_client.post(
        reverse("api-login"), {"username": "lifter", "password": "test-pass-123"}, format="json"
    )
    assert response.status_code == 200
    assert response.json()["user"]["username"] == "lifter"

    assert api_client.post(reverse("api-logout")).status_code == 204
    assert api_client.get(reverse("api-me")).json() == {"user": None}


def test_login_with_wrong_password(api_client, user):
    response = api_client.post(
        reverse("api-login"), {"username": "lifter", "password": "nope"}, format="json"
    )
    assert response.status_code == 400
    assert response.json()["detail"] == "Wrong username or password."


def test_logged_in_writes_require_csrf_token(user):
    """The SPA must send the csrftoken cookie back as X-CSRFToken."""
    client = APIClient(enforce_csrf_checks=True)
    client.force_login(user)
    payload = {"name": "Meadows Row", "muscle_group": "back", "equipment": "barbell"}

    assert client.post(reverse("api-exercises"), payload, format="json").status_code == 403

    token = client.get(reverse("api-csrf")).cookies["csrftoken"].value
    response = client.post(reverse("api-exercises"), payload, format="json", HTTP_X_CSRFTOKEN=token)
    assert response.status_code == 201


@pytest.mark.parametrize("url_name", ["api-login", "api-signup"])
def test_login_and_signup_require_csrf_token(user, url_name):
    """Otherwise another site could quietly log you in to someone else's account."""
    client = APIClient(enforce_csrf_checks=True)
    if url_name == "api-login":
        payload = {"username": "lifter", "password": "test-pass-123"}
    else:
        payload = {"username": "newlifter", "password": PASSWORD}

    assert client.post(reverse(url_name), payload, format="json").status_code == 403

    token = client.get(reverse("api-csrf")).cookies["csrftoken"].value
    response = client.post(reverse(url_name), payload, format="json", HTTP_X_CSRFTOKEN=token)
    assert response.status_code in (200, 201)
