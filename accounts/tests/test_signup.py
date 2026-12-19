from django.contrib.auth import get_user_model
from django.urls import reverse


def test_signup_creates_user_and_logs_in(client, db):
    response = client.post(
        reverse("signup"),
        {"username": "newlifter", "password1": "S3cure-pass-123", "password2": "S3cure-pass-123"},
    )
    assert response.status_code == 302
    assert response.url == reverse("home")
    assert get_user_model().objects.filter(username="newlifter").exists()

    dashboard = client.get(reverse("home"))
    assert b"Hey newlifter" in dashboard.content


def test_signup_rejects_mismatched_passwords(client, db):
    response = client.post(
        reverse("signup"),
        {"username": "newlifter", "password1": "S3cure-pass-123", "password2": "different-456"},
    )
    assert response.status_code == 200
    assert not get_user_model().objects.filter(username="newlifter").exists()


def test_logged_in_user_is_redirected_away_from_signup(auth_client):
    response = auth_client.get(reverse("signup"))
    assert response.status_code == 302


def test_logout(auth_client):
    response = auth_client.post(reverse("logout"))
    assert response.status_code == 302
    assert b"Get started" in auth_client.get(reverse("home")).content
