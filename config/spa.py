"""Serves the React single-page app for every non-API URL."""

from django.conf import settings
from django.http import HttpRequest, HttpResponse
from django.shortcuts import render
from django.views.decorators.csrf import ensure_csrf_cookie

NOT_BUILT = """<!doctype html><title>Gym Tracker</title>
<h1>Frontend not built</h1>
<p>In development, run <code>npm run dev</code> in <code>frontend/</code> and open
<a href="http://localhost:5173">localhost:5173</a>. For production, run
<code>npm run build</code> first.</p>"""


@ensure_csrf_cookie
def spa(request: HttpRequest) -> HttpResponse:
    if not (settings.FRONTEND_DIST / "index.html").exists():
        return HttpResponse(NOT_BUILT)
    return render(request, "index.html")
