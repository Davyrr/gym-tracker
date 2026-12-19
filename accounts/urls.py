from django.urls import path

from . import views

urlpatterns = [
    path("csrf/", views.csrf, name="api-csrf"),
    path("me/", views.me, name="api-me"),
    path("login/", views.login_view, name="api-login"),
    path("logout/", views.logout_view, name="api-logout"),
    path("signup/", views.signup, name="api-signup"),
]
