from django.contrib import admin
from django.urls import include, path, re_path

from .spa import spa

api_patterns = [
    path("auth/", include("accounts.urls")),
    path("", include("workouts.urls")),
]

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/", include(api_patterns)),
    # Everything else is a React route (/, /login, /exercises, ...).
    re_path(r"^(?!(?:api|admin|static)(?:/|$)).*$", spa, name="spa"),
]
